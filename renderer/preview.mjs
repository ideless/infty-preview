import { createMarkdownRenderer } from "./markdown.mjs";
import { createMarkdownSearch } from "./markdown-search.mjs";
import { renderJSON } from "./json.mjs";

const article = document.querySelector("main");
const status = document.querySelector("[role=status]");
const expandedJSONNodes = new Set([""]);
const findBar = document.querySelector(".find-bar");
const findInput = findBar.querySelector("input");
const findCount = findBar.querySelector("output");
const findButtons = findBar.querySelectorAll("[data-step]");
let preview;
let matchCount = 0;
let matchIndex = 0;
let lastOptions;
let markdown;
let lastScroll;

globalThis.setMarkdownFonts = (text, fallback, code, size, mathScale) => {
  article.style.fontSize = `${size}px`;
  article.style.setProperty("--math-scale", `${mathScale}%`);
  article.style.setProperty("--code-font", code ? `"${CSS.escape(code)}"` : "");
  if (text === "KaTeX_Main") {
    const preferred = fallback ? `"${CSS.escape(fallback)}", ` : "";
    article.style.fontFamily = `KaTeX_Main, ${preferred}"Latin Modern Roman", "CMU Serif", "Times New Roman", serif`;
  } else {
    article.style.fontFamily = text ? `"${CSS.escape(text)}", -apple-system, sans-serif` : "";
  }
};

function showMatch() {
  for (const button of findButtons) button.disabled = matchCount === 0;
  if (matchCount) {
    findCount.textContent = `${matchIndex + 1} of ${matchCount}`;
    preview.showMatch(matchIndex);
  } else {
    findCount.textContent = preview && findInput.value ? "No matches" : "";
  }
}

function refreshSearch() {
  if (findBar.hidden) return;
  matchCount = preview?.search(findInput.value) ?? 0;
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
  preview?.search("");
  article.focus({ preventScroll: true });
}

globalThis.showSearch = () => {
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
  preview = undefined;
  refreshSearch();
}

globalThis.updatePreview = (source, options, message, isJSON) => {
  if (message) return showMessage(message);

  const scroll = lastScroll ?? window.scrollY;
  if (isJSON) {
    try {
      preview = renderJSON(source, expandedJSONNodes);
      article.replaceChildren(preview.tree);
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
    preview = createMarkdownSearch(article);
  }

  article.hidden = false;
  status.hidden = true;
  status.textContent = "";
  lastScroll = undefined;
  window.scrollTo(0, scroll);
  refreshSearch();
};
