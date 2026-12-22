import MarkdownIt from "markdown-it";
import { tex } from "@mdit/plugin-tex";
import katex from "katex";
import { frontMatter } from "./front-matter.mjs";
import { htmlComments } from "./html-comments.mjs";

const mathRules = {
  inlineDollar: "math_inline_dollar",
  displayDollar: "math_block_dollar",
  inlineBracket: "math_inline_bracket",
  displayBracket: "math_block_bracket",
};

const documentBase = "infty-preview://document/local/";

function localDestination(reference) {
  if (!reference || /^(?:[a-z][a-z\d+.-]*:|[/\\?#])/i.test(reference)) {
    return reference;
  }
  return new URL(reference, documentBase).href;
}

export function createMarkdownRenderer(options) {
  const markdown = new MarkdownIt({ html: false, breaks: options.hardBreaks });
  markdown.use(frontMatter);
  markdown.use(htmlComments, options.showHTMLComments);
  markdown.use(tex, {
    delimiters: "all",
    render: (source, displayMode) => katex.renderToString(source, {
      displayMode,
      throwOnError: false,
      trust: false,
      maxSize: 20,
    }),
  });
  // The pinned TeX plugin registers one parser rule per delimiter pair.
  markdown.disable(
    Object.entries(mathRules)
      .filter(([option]) => !options[option])
      .map(([, rule]) => rule),
  );

  const renderImage = markdown.renderer.rules.image;
  markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    token.attrSet("src", localDestination(token.attrGet("src")));
    return renderImage(tokens, index, options, env, renderer);
  };
  markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    token.attrSet("href", localDestination(token.attrGet("href")));
    return renderer.renderToken(tokens, index, options);
  };
  markdown.core.ruler.push("heading_ids", ({ tokens }) => {
    const ids = new Set();
    for (let index = 0; index < tokens.length; index += 1) {
      const heading = tokens[index];
      if (heading.type !== "heading_open") continue;
      const text = tokens[index + 1].children.map((token) => token.content).join("");
      const slug = text.toLowerCase().trim()
        .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
        .replace(/\s+/g, "-") || "heading";
      let id = slug;
      for (let suffix = 1; ids.has(id); suffix += 1) id = `${slug}-${suffix}`;
      ids.add(id);
      heading.attrSet("id", id);
    }
  });

  return markdown;
}
