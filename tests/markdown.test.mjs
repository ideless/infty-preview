import assert from "node:assert/strict";
import { test } from "node:test";
import { createMarkdownRenderer } from "../renderer/markdown.mjs";

const defaults = {
  hardBreaks: false,
  inlineDollar: true,
  displayDollar: true,
  inlineBracket: true,
  displayBracket: true,
};

const pairs = {
  inlineDollar: "$x^2$",
  displayDollar: "$$\nx^2\n$$",
  inlineBracket: String.raw`\(x^2\)`,
  displayBracket: String.raw`\[x^2\]`,
};

test("all four delimiters work together and can be disabled independently", () => {
  const source = Object.values(pairs).join("\n\n");
  const countMath = (output) => (output.match(/class="katex"/g) ?? []).length;
  assert.equal(countMath(createMarkdownRenderer(defaults).render(source)), 4);
  for (const option of Object.keys(pairs)) {
    const renderer = createMarkdownRenderer({ ...defaults, [option]: false });
    assert.equal(countMath(renderer.render(pairs[option])), 0, option);
    assert.equal(countMath(renderer.render(source)), 3, option);
  }
});

test("code, escaped delimiters, and currency are left alone", () => {
  const source = [
    "`$x^2$` and `" + pairs.inlineBracket + "`",
    "```md\n$$\nx^2\n$$\n```",
    String.raw`\$x^2$ and \\(x^2\)`,
    "Budget: $5 to $10.",
  ].join("\n\n");
  const html = createMarkdownRenderer(defaults).render(source);
  assert.doesNotMatch(html, /class="katex"/);
  assert.match(html, /Budget: \$5 to \$10\./);
});

test("ordinary newlines are configurable, explicit hard breaks always work", () => {
  const source = "soft\nline  \nhard\\\nbackslash\n\nnext paragraph";
  assert.equal(createMarkdownRenderer(defaults).render(source),
    "<p>soft\nline<br>\nhard<br>\nbackslash</p>\n<p>next paragraph</p>\n");
  assert.equal(createMarkdownRenderer({ ...defaults, hardBreaks: true }).render(source),
    "<p>soft<br>\nline<br>\nhard<br>\nbackslash</p>\n<p>next paragraph</p>\n");
});

test("HTML stays literal and resource links target the document", () => {
  const html = createMarkdownRenderer(defaults).render(
    "## One & Two\n\n## One & Two\n\n[Jump](#one-two) " +
    "[open](other.md) ![alt](images/my%20image.png) <script>alert(0)</script>",
  );
  assert.match(html, /id="one-two"/);
  assert.match(html, /id="one-two-1"/);
  assert.match(html, /href="#one-two"/);
  assert.match(html, /href="infty-preview:\/\/document\/local\/other\.md"/);
  assert.match(html, /src="infty-preview:\/\/document\/local\/images\/my%20image\.png"/);
  assert.doesNotMatch(html, /<script>/);
});

test("comments default to literal notes without markers and keep heading IDs stable", () => {
  const source = "## Title<!-- **edit** $x$ <img src=x> -->\n\nA<!-- one -->B<!-- two -->C";
  const html = createMarkdownRenderer(defaults).render(source);
  assert.equal(html.match(/<svg aria-hidden="true"/g)?.length, 3);
  assert.equal(html.replace(/<svg .*?<\/svg>/g, ""),
    '<h2 id="title">Title<span class="html-comment" role="note">**edit** $x$ &lt;img src=x&gt;</span></h2>\n' +
    '<p>A<span class="html-comment" role="note">one</span>B<span class="html-comment" role="note">two</span>C</p>\n');
  assert.equal(createMarkdownRenderer({ ...defaults, showHTMLComments: false }).render(source),
    '<h2 id="title">Title</h2>\n<p>ABC</p>\n');
});

test("empty comments leave no icon or empty paragraph", () => {
  const markdown = createMarkdownRenderer(defaults);
  assert.equal(markdown.render("A<!---->B\n\n<!-- \n  -->"), "<p>AB</p>\n");
});

test("multiline comments keep blank lines and block syntax literal, including under hard breaks", () => {
  const source = "Before\n<!--\n# Draft\n\n$$\nx\n$$\n[link](other.md)\n-->\nAfter";
  const markdown = createMarkdownRenderer({ ...defaults, hardBreaks: true, showHTMLComments: true });
  assert.equal(markdown.render(source).replace(/<svg .*?<\/svg>/g, ""),
    '<p>Before</p>\n<p class="html-comment" role="note"># Draft\n\n$$\nx\n$$\n[link](other.md)</p>\n<p>After</p>\n');
  const hidden = createMarkdownRenderer({ ...defaults, showHTMLComments: false });
  assert.equal(hidden.render(source), "<p>Before</p>\n<p>After</p>\n");
  assert.equal(hidden.render("<!-- draft\n\n# note\n-->**Keep**"), "<p><strong>Keep</strong></p>\n");
  assert.equal(hidden.render("One <!-- draft\nnote -->two"), "<p>One two</p>\n");
});

test("code, escaped markers, and unfinished comments stay visible in both modes", () => {
  const source = [
    "`<!-- inline -->`",
    "```md\n<!-- fenced -->\n```",
    "    <!-- indented -->",
    "\\<!-- escaped -->",
    "<!-- unfinished",
    "# Still visible",
  ].join("\n\n");
  for (const showHTMLComments of [true, false]) {
    const html = createMarkdownRenderer({ ...defaults, showHTMLComments }).render(source);
    assert.doesNotMatch(html, /html-comment/);
    for (const note of ["inline", "fenced", "indented", "escaped"]) {
      assert.ok(html.includes(`&lt;!-- ${note} --&gt;`));
    }
    assert.match(html, /&lt;!-- unfinished/);
    assert.match(html, /<h1 id="still-visible">Still visible<\/h1>/);
  }
});

test("YAML front matter displays metadata before the Markdown body", () => {
  const source = [
    "\uFEFF---",
    'title: "Notes: <draft>"',
    "tags: [math, preview]",
    "author:",
    "  name: Ada",
    "description: |-",
    "  First line",
    "  ---",
    "  Second line",
    "---",
    "# Notes",
    "",
    "$x^2$",
  ].join("\r\n");
  const html = createMarkdownRenderer(defaults).render(source);
  assert.match(html, /^<section class="front-matter" aria-label="Document metadata">/);
  assert.match(html, /<dt>title<\/dt><dd><span [^>]+>Notes: &lt;draft&gt;<\/span><\/dd>/);
  assert.match(html, /<dt>tags<\/dt><dd><ul><li>.*>math<\/span><\/li><li>.*>preview<\/span><\/li><\/ul>/);
  assert.match(html, /<dt>author<\/dt><dd><dl><dt>name<\/dt><dd><span [^>]+>Ada<\/span>/);
  assert.match(html, /First line\n---\nSecond line/);
  assert.match(html, /<\/section>\n<h1 id="notes">Notes<\/h1>\n/);
  assert.match(html, /class="katex"/);
});

test("front matter only consumes a complete YAML mapping at the start", () => {
  const markdown = createMarkdownRenderer(defaults);
  for (const source of [
    "---\nOrdinary heading\n---",
    "---\ntitle: [invalid\n---\n\n# Body",
    "---\ntitle: Unclosed\n\n# Body",
    "# Body\n\n---\ntitle: Later\n---",
    "```yaml\n---\ntitle: Fenced\n---\n```",
  ]) {
    assert.doesNotMatch(markdown.render(source), /class="front-matter"/);
  }
  assert.equal(markdown.render("---\nOrdinary heading\n---"),
    '<hr>\n<h2 id="ordinary-heading">Ordinary heading</h2>\n');
});
