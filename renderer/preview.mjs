import { createMarkdownRenderer } from "./markdown.mjs";
import { renderJSON } from "./json.mjs";

const article = document.querySelector("main");
const status = document.querySelector("[role=status]");
const expandedJSONNodes = new Set([""]);
const findBar = document.querySelector(".json-find");
const findInput = findBar.querySelector("input");
const findCount = findBar.querySelector("output");
const findButtons = findBar.querySelectorAll("[data-step]");
let jsonPreview;
let matchCount = 0;
let matchIndex = 0;
let lastOptions;
let markdown;
let lastScroll;

function showMatch() {
  for (const button of findButtons) button.disabled = matchCount === 0;
  if (matchCount) {
    findCount.textContent = `${matchIndex + 1} of ${matchCount}`;
    jsonPreview.showMatch(matchIndex);
  } else {
    findCount.textContent = jsonPreview && findInput.value ? "No matches" : "";
  }
}

function refreshSearch() {
  if (findBar.hidden) return;
  matchCount = jsonPreview?.search(findInput.value) ?? 0;
  if (matchCount) matchIndex = Math.min(matchIndex, matchCount - 1);
  showMatch();
}

function stepMatch(step) {
  if (!matchCount) return;
  matchIndex = (matchIndex + step + matchCount) % matchCount;
  showMatch();
}

function closeSearch() {
  findBar.hidden = true;
  jsonPreview?.search("");
  article.focus({ preventScroll: true });
}

globalThis.showJSONSearch = () => {
  if (findBar.hidden) {
    findBar.hidden = false;
    refreshSearch();
  }
  findInput.focus({ preventScroll: true });
  findInput.select();
};

findInput.addEventListener("input", () => {
  matchIndex = 0;
  refreshSearch();
});
for (const button of findButtons) {
  button.addEventListener("click", () => stepMatch(Number(button.dataset.step)));
}
findBar.querySelector("[data-close]").addEventListener("click", closeSearch);
document.addEventListener("keydown", (event) => {
  if (findBar.hidden || event.isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeSearch();
  } else if (event.key === "Enter" && event.target === findInput) {
    event.preventDefault();
    stepMatch(event.shiftKey ? -1 : 1);
  }
});

function showMessage(message) {
  if (!status.textContent) lastScroll = window.scrollY;
  article.hidden = true;
  status.textContent = message;
  status.hidden = false;
  jsonPreview = undefined;
  refreshSearch();
}

globalThis.updatePreview = (source, options, message, isJSON) => {
  if (message) return showMessage(message);

  const scroll = lastScroll ?? window.scrollY;
  if (isJSON) {
    try {
      jsonPreview = renderJSON(source, expandedJSONNodes);
      article.replaceChildren(jsonPreview.tree);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return showMessage(`Invalid JSON.\n${error.message}`);
    }
  } else {
    const settings = JSON.stringify(options);
    if (settings !== lastOptions) {
      markdown = createMarkdownRenderer(options);
      lastOptions = settings;
    }
    article.innerHTML = markdown.render(source);
  }

  article.hidden = false;
  status.hidden = true;
  status.textContent = "";
  lastScroll = undefined;
  window.scrollTo(0, scroll);
  refreshSearch();
};
