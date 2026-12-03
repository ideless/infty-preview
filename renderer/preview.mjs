import { createMarkdownRenderer } from "./markdown.mjs";

const article = document.querySelector("main");
const status = document.querySelector("[role=status]");
let lastOptions;
let markdown;
let lastScroll;

globalThis.updatePreview = (source, options, message) => {
  if (message) {
    if (!status.textContent) lastScroll = window.scrollY;
    article.hidden = true;
    status.textContent = message;
    status.hidden = false;
    return;
  }

  const settings = JSON.stringify(options);
  if (settings !== lastOptions) {
    markdown = createMarkdownRenderer(options);
    lastOptions = settings;
  }

  const scroll = lastScroll ?? window.scrollY;
  article.innerHTML = markdown.render(source);
  article.hidden = false;
  status.hidden = true;
  status.textContent = "";
  lastScroll = undefined;
  window.scrollTo(0, scroll);
};
