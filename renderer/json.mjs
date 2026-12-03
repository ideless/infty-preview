function readJSON(source) {
  source = source.replace(/^\uFEFF/, "");
  // Validate with the native parser, then use source tokens to keep member order,
  // duplicate keys, and numbers exactly as written.
  JSON.parse(source);
  const root = [];
  const stack = [root];
  let key;
  const tokens = /("(?:[^"\\]|\\.)*")([ \t\r\n]*:)?|[{}\[\]]|-?\d[\d.eE+-]*|true|false|null/g;
  for (const [token, string, colon] of source.matchAll(tokens)) {
    if (colon) {
      key = string;
    } else if (token === "}" || token === "]") {
      stack.pop();
    } else {
      const value = token === "{" || token === "[" ? { opening: token, entries: [] } : token;
      stack.at(-1).push({ key, value });
      key = undefined;
      if (typeof value !== "string") stack.push(value.entries);
    }
  }
  return root[0].value;
}

function appendToken(row, kind, text) {
  const token = document.createElement("span");
  token.className = `json-${kind}`;
  token.textContent = text;
  row.append(token);
}

function scalarKind(value) {
  if (value.startsWith('"')) return "string";
  if (value === "true" || value === "false" || value === "null") return "keyword";
  return "number";
}

export function renderJSON(source, expanded) {
  const tree = document.createElement("div");
  tree.className = "json-tree";

  function renderNode(value, path, label) {
    const isScalar = typeof value === "string";
    const hasChildren = !isScalar && value.entries.length > 0;
    const row = document.createElement(hasChildren ? "summary" : "div");
    if (label !== undefined) {
      if (typeof label === "string") appendToken(row, "key", label);
      else row.append(String(label));
      row.append(": ");
    }
    if (isScalar) {
      appendToken(row, scalarKind(value), value);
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
        if (entry.key !== undefined) {
          const key = JSON.parse(entry.key);
          const occurrence = occurrences.get(key) ?? 0;
          occurrences.set(key, occurrence + 1);
          segment = [key, occurrence];
        }
        children.append(renderNode(entry.value, `${path}${JSON.stringify(segment)}/`, entry.key ?? index));
      }
    }

    details.open = expanded.has(path);
    if (details.open) populate();
    details.addEventListener("toggle", () => {
      if (!details.isConnected) return;
      if (details.open) {
        expanded.add(path);
        populate();
      } else {
        expanded.delete(path);
      }
    });
    return details;
  }

  tree.append(renderNode(readJSON(source), ""));
  return tree;
}
