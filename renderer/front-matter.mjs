import { isMap, isScalar, isSeq, parseDocument } from "yaml";

function nodeText(node, source) {
  if (isScalar(node) || !node) return String(node?.value ?? null);
  // Keep aliases and complex keys as written instead of expanding references.
  return source.slice(node.range[0], node.range[1]).trim();
}

export function frontMatter(markdown) {
  markdown.block.ruler.before("table", "front_matter", (state, startLine, endLine) => {
    if (startLine !== 0) return false;
    const { src, bMarks, eMarks } = state;
    if (!/^\uFEFF?---[ \t]*$/.test(src.slice(0, eMarks[0]))) return false;

    let end = 1;
    while (end < endLine && !/^---[ \t]*$/.test(src.slice(bMarks[end], eMarks[end]))) {
      end += 1;
    }
    if (end === endLine) return false;

    const source = src.slice(bMarks[1], bMarks[end]);
    const { contents, errors } = parseDocument(source, { intAsBigInt: true, prettyErrors: false });
    if (errors.length || !isMap(contents)) return false;

    state.line = end + 1;
    const token = state.push("front_matter", "", 0);
    token.map = [0, state.line];
    token.meta = { contents, source };
    return true;
  });

  const { escapeHtml } = markdown.utils;
  markdown.renderer.rules.front_matter = (tokens, index) => {
    const { contents, source } = tokens[index].meta;
    function renderValue(node) {
      if (isMap(node) && node.items.length) {
        const entries = node.items.map(({ key, value }) =>
          `<dt>${escapeHtml(nodeText(key, source))}</dt><dd>${renderValue(value)}</dd>`);
        return `<dl>${entries.join("")}</dl>`;
      }
      if (isSeq(node) && node.items.length) {
        const items = node.items.map((item) => `<li>${renderValue(item)}</li>`);
        return `<ul>${items.join("")}</ul>`;
      }
      return `<span class="front-matter-value">${escapeHtml(nodeText(node, source))}</span>`;
    }

    return `<section class="front-matter" aria-label="Document metadata">${renderValue(contents)}</section>\n`;
  };
}
