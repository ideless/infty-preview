const commentIcon = '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round">' +
  '<path d="M4.5 2.5h7A2.5 2.5 0 0 1 14 5v4a2.5 2.5 0 0 1-2.5 2.5h-5L2 14V5a2.5 2.5 0 0 1 2.5-2.5Z"/></svg>';

function commentEnd(state, start) {
  if (!state.src.startsWith("<!--", start)) return -1;
  // Avoid rescanning the rest of the document for each unmatched opener.
  if (state.unclosedCommentFrom !== undefined && start >= state.unclosedCommentFrom) return -1;
  const close = state.src.indexOf("-->", start + 4);
  if (close === -1) {
    state.unclosedCommentFrom = start;
    return -1;
  }
  return close + 3;
}

function pushComment(state, tag, source) {
  const text = source.slice(4, -3).trim();
  if (!text) return;
  // Keep review notes out of the text used to generate heading IDs.
  state.push("html_comment", tag, 0).meta = text;
}

export function htmlComments(markdown, show = true) {
  markdown.inline.ruler.before("html_inline", "html_comment", (state, silent) => {
    const end = commentEnd(state, state.pos);
    if (end === -1 || end > state.posMax) return false;
    if (show && !silent) pushComment(state, "span", state.src.slice(state.pos, end));
    state.pos = end;
    return true;
  });

  // Keep blank lines and block syntax inside a comment together.
  markdown.block.ruler.before("table", "html_comment", (state, startLine, endLine, silent) => {
    if (state.sCount[startLine] - state.blkIndent >= 4) return false;
    const end = commentEnd(state, state.bMarks[startLine] + state.tShift[startLine]);
    if (end === -1 || end > state.eMarks[endLine - 1]) return false;

    let last = startLine;
    while (end > state.eMarks[last]) {
      last++;
      if (state.sCount[last] < state.blkIndent && !state.isEmpty(last)) return false;
    }
    const standalone = state.skipSpaces(end) === state.eMarks[last];
    if (!standalone && last === startLine) return false;
    if (silent) return true;

    state.line = last + 1;
    if (!show && standalone) return true;
    const source = state.getLines(startLine, state.line, state.blkIndent, false).trim();
    if (standalone) {
      pushComment(state, "p", source);
      return true;
    }

    // Let the inline rule handle the comment and any prose on its closing line.
    state.push("paragraph_open", "p", 1).map = [startLine, state.line];
    const inline = state.push("inline", "", 0);
    inline.map = [startLine, state.line];
    inline.content = source;
    inline.children = [];
    state.push("paragraph_close", "p", -1);
    return true;
  }, { alt: ["paragraph", "reference", "blockquote"] });

  markdown.renderer.rules.html_comment = (tokens, index) => {
    const { tag, meta, block } = tokens[index];
    const text = markdown.utils.escapeHtml(meta);
    return `<${tag} class="html-comment" role="note">${commentIcon}${text}</${tag}>${block ? "\n" : ""}`;
  };
}
