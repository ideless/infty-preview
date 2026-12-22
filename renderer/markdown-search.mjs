import { markMatches, searchPattern } from "./search.mjs";

// One run of rendered text with offsets back to its original text nodes.
export class TextBlock {
  text = "";
  spans = [];

  append(node, preserveWhitespace = false) {
    const start = this.text.length;
    // Substitute soft breaks without changing the offsets used for highlighting.
    this.text += preserveWhitespace ? node.data : node.data.replace(/[\n\t]/g, " ");
    this.spans.push({ node, start, end: this.text.length });
  }

  *matches(pattern) {
    let first = 0;
    for (const { index: start, 0: found } of this.text.matchAll(pattern)) {
      const end = start + found.length;
      const parts = [];
      // One result can have several marks, one per intersecting text node.
      while (this.spans[first].end <= start) first++;
      for (let i = first; i < this.spans.length && this.spans[i].start < end; i++) {
        const span = this.spans[i];
        parts.push({
          node: span.node,
          start: Math.max(start, span.start) - span.start,
          end: Math.min(end, span.end) - span.start,
        });
      }
      yield parts;
    }
  }
}

// Join inline formatting, but never join separate paragraphs, cells or list items.
function textBlocks(root) {
  const blocks = [];
  let block;

  function visit(element, preserveWhitespace = false) {
    // KaTeX also emits a visually hidden copy of the formula and its TeX source.
    if (element.matches(".katex-mathml, .html-comment > svg")) return;
    const boundary = !element.matches("a, code, em, s, strong, span:not(.katex-display)");
    if (boundary) block = undefined;
    const preserve = preserveWhitespace || element.matches("pre, .front-matter-value, .html-comment");
    for (const node of element.childNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        visit(node, preserve);
      } else if (node.nodeType === Node.TEXT_NODE && node.length) {
        if (!block) {
          if (!preserve && !node.data.trim()) continue;
          block = new TextBlock();
          blocks.push(block);
        }
        block.append(node, preserve);
      }
    }
    if (boundary) block = undefined;
  }

  visit(root);
  return blocks;
}

export function createMarkdownSearch(article) {
  let blocks;
  let matches = [];
  let active = [];
  const originals = new Map();

  function search(query) {
    for (const [wrapper, node] of originals) wrapper.replaceWith(node);
    originals.clear();
    matches = [];
    active = [];
    if (!query) return 0;

    blocks ??= textBlocks(article);
    const pattern = searchPattern(query);
    const highlights = new Map();
    for (const block of blocks) {
      for (const parts of block.matches(pattern)) {
        matches.push(parts);
        for (const part of parts) {
          if (!highlights.has(part.node)) highlights.set(part.node, []);
          highlights.get(part.node).push(part);
        }
      }
    }

    for (const [node, parts] of highlights) {
      const wrapper = document.createElement("span");
      wrapper.append(markMatches(node.data, parts));
      node.replaceWith(wrapper);
      originals.set(wrapper, node);
    }
    return matches.length;
  }

  function showMatch(index) {
    for (const { mark } of active) mark.classList.remove("current-match");
    active = matches[index];
    for (const { mark } of active) mark.classList.add("current-match");
    active[0].mark.scrollIntoView({ block: "center", inline: "nearest" });
  }

  return { search, showMatch };
}
