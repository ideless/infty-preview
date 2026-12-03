function readJSON(source) {
  source = source.replace(/^\uFEFF/, "");
  // Validate with the native parser, then use source tokens to keep member order,
  // duplicate keys, and numbers exactly as written.
  JSON.parse(source);
  const entries = [];
  const stack = [];
  let key;
  const tokens = /("(?:[^"\\]|\\.)*")([ \t\r\n]*:)?|[{}\[\]]|-?\d[\d.eE+-]*|true|false|null/g;
  for (const [token, string, colon] of source.matchAll(tokens)) {
    if (colon) {
      key = string;
    } else if (token === "}" || token === "]") {
      stack.pop();
    } else {
      const value = token === "{" || token === "["
        ? { opening: token, entries: [] }
        : { text: token, kind: scalarKind(token) };
      const parent = stack.at(-1);
      const entry = { key: key === undefined ? undefined : { text: key, kind: "key" }, value, parent };
      entries.push(entry);
      parent?.value.entries.push(entry);
      key = undefined;
      if (value.entries) stack.push(entry);
    }
  }
  return entries;
}

function scalarKind(value) {
  if (value.startsWith('"')) return "string";
  if (value === "true" || value === "false" || value === "null") return "keyword";
  return "number";
}

export function renderJSON(source, expanded) {
  const entries = readJSON(source);
  const tree = document.createElement("div");
  tree.className = "json-tree";
  const highlights = new Map();
  const revealed = new Set();
  let matches = [];
  let activeMatch;

  function highlight(token) {
    if (!token.element) return;
    const tokenMatches = highlights.get(token);
    if (!tokenMatches) {
      token.element.textContent = token.text;
      return;
    }
    const parts = document.createDocumentFragment();
    let offset = 0;
    for (const match of tokenMatches) {
      const mark = document.createElement("mark");
      mark.textContent = token.text.slice(match.start, match.end);
      parts.append(token.text.slice(offset, match.start), mark);
      match.mark = mark;
      offset = match.end;
    }
    parts.append(token.text.slice(offset));
    token.element.replaceChildren(parts);
  }

  function appendToken(row, token) {
    token.element = document.createElement("span");
    token.element.className = `json-${token.kind}`;
    highlight(token);
    row.append(token.element);
  }

  function renderNode({ key, value }, path, index) {
    const hasChildren = value.entries?.length > 0;
    const row = document.createElement(hasChildren ? "summary" : "div");
    if (key) appendToken(row, key);
    else if (index !== undefined) row.append(String(index));
    if (key || index !== undefined) row.append(": ");
    if (!value.entries) {
      appendToken(row, value);
      return row;
    }

    const closing = value.opening === "{" ? "}" : "]";
    row.append(value.opening);
    if (!hasChildren) {
      row.append(closing);
      return row;
    }

    const details = document.createElement("details");
    const collapsed = document.createElement("span");
    collapsed.className = "json-collapsed";
    collapsed.textContent = `…${closing}`;
    row.append(collapsed);

    const children = document.createElement("div");
    children.className = "json-children";
    details.append(row, children, closing);

    function populate() {
      if (children.hasChildNodes()) return;
      const occurrences = new Map();
      for (const [index, entry] of value.entries.entries()) {
        let segment = index;
        if (entry.key) {
          const key = JSON.parse(entry.key.text);
          const occurrence = occurrences.get(key) ?? 0;
          occurrences.set(key, occurrence + 1);
          segment = [key, occurrence];
        }
        children.append(renderNode(entry, `${path}${JSON.stringify(segment)}/`, index));
      }
    }

    let open;
    function setOpen(next) {
      open = next;
      details.open = next;
      if (next) populate();
    }
    const restore = () => setOpen(expanded.has(path));
    value.reveal = () => {
      if (details.open) {
        populate();
        return;
      }
      revealed.add(restore);
      setOpen(true);
    };
    restore();
    details.addEventListener("toggle", () => {
      // Search opens branches temporarily; only user toggles change saved state.
      if (!details.isConnected || details.open === open) return;
      revealed.delete(restore);
      if (details.open) expanded.add(path);
      else expanded.delete(path);
      setOpen(details.open);
    });
    return details;
  }

  function search(query) {
    const previousTokens = [...highlights.keys()];
    highlights.clear();
    for (const token of previousTokens) highlight(token);
    for (const restore of revealed) restore();
    revealed.clear();
    matches = [];
    activeMatch = undefined;
    if (!query) return 0;

    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
    for (const entry of entries) {
      for (const token of [entry.key, entry.value]) {
        if (!token || token.entries) continue;
        const tokenMatches = [];
        for (const { 0: text, index } of token.text.matchAll(pattern)) {
          const match = { entry, start: index, end: index + text.length };
          tokenMatches.push(match);
          matches.push(match);
        }
        if (!tokenMatches.length) continue;
        highlights.set(token, tokenMatches);
        highlight(token);
      }
    }
    return matches.length;
  }

  function showMatch(index) {
    activeMatch?.mark.classList.remove("json-current-match");
    activeMatch = matches[index];
    const ancestors = [];
    for (let parent = activeMatch.entry.parent; parent; parent = parent.parent) {
      ancestors.push(parent.value);
    }
    for (const ancestor of ancestors.reverse()) ancestor.reveal();
    activeMatch.mark.classList.add("json-current-match");
    activeMatch.mark.scrollIntoView({ block: "center", inline: "nearest" });
  }

  tree.append(renderNode(entries[0], ""));
  return { tree, search, showMatch };
}
