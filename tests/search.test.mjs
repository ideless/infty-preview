import assert from "node:assert/strict";
import { test } from "node:test";
import { TextBlock } from "../renderer/markdown-search.mjs";
import { searchPattern } from "../renderer/search.mjs";

function find(parts, query, preserveWhitespace = false) {
  const block = new TextBlock();
  for (const data of parts) block.append({ data }, preserveWhitespace);
  return [...block.matches(searchPattern(query))].map((match) =>
    match.map(({ node, start, end }) => node.data.slice(start, end)));
}

test("a phrase spanning inline nodes is a single result with one mark per node", () => {
  const parts = ["Read the ", "Quick", " start", " guide. The quick start guide."];
  assert.deepEqual(find(parts, "the quick start"), [
    ["the ", "Quick", " start"],
    ["The quick start"],
  ]);
  assert.deepEqual(find(["a", "ba", "b", "ab"], "ab"), [["a", "b"], ["a", "b"], ["ab"]]);
});

test("search is literal and case-insensitive, preserving Unicode offsets", () => {
  assert.deepEqual(find(["🔎 É.[", "x]+ é.[X]+ éax"], "é.[x]+"), [
    ["É.[", "x]+"],
    ["é.[X]+"],
  ]);
  assert.deepEqual(find(["abc"], ".*"), []);
});

test("soft breaks match spaces while preformatted line breaks stay literal", () => {
  const parts = ["first\nline ", "here"];
  assert.deepEqual(find(parts, "first line here"), [["first\nline ", "here"]]);
  assert.deepEqual(find(parts, "first line here", true), []);
});
