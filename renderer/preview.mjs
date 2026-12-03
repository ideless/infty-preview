import { createMarkdownRenderer } from "./markdown.mjs";
import { renderJSON } from "./json.mjs";

const article = document.querySelector("main");
const status = document.querySelector("[role=status]");
const expandedJSONNodes = new Set([""]);
let lastOptions;
let markdown;
let lastScroll;

function showMessage(message) {
  if (!status.textContent) lastScroll = window.scrollY;
  article.hidden = true;
  status.textContent = message;
  status.hidden = false;
}

globalThis.updatePreview = (source, options, message, isJSON) => {
  if (message) return showMessage(message);

  const scroll = lastScroll ?? window.scrollY;
  if (isJSON) {
    try {
      article.replaceChildren(renderJSON(source, expandedJSONNodes));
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
};
