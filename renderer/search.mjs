export function searchPattern(query) {
  return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
}

export function markMatches(text, matches) {
  const parts = document.createDocumentFragment();
  let offset = 0;
  for (const match of matches) {
    const mark = document.createElement("mark");
    mark.textContent = text.slice(match.start, match.end);
    parts.append(text.slice(offset, match.start), mark);
    match.mark = mark;
    offset = match.end;
  }
  parts.append(text.slice(offset));
  return parts;
}
