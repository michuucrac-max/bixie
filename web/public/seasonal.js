(() => {
  "use strict";

  const decorationPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\uFE0E\u200D♡✦☑]/gu;
  const excluded = [
    "script", "style", "textarea", "input", "select", "option", "code", "pre", "svg",
    "[contenteditable='true']", ".user-generated-content", ".user-content",
    ".update-copy", ".bio", ".profile-bio", ".username", ".user-name",
    ".guild-name", ".server-name", ".channel-name", ".role-name",
    ".message-content", ".post-content", ".comment-content", ".feed-item",
    ".tower-block", ".babel-block",
    "[data-user-content='true']"
  ].join(",");

  function cleanTextNode(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest(excluded) || parent.isContentEditable) return;
    const current = node.nodeValue || "";
    const cleaned = current
      .replace(decorationPattern, "")
      .replace(/[ \\t]{2,}/g, " ");
    if (cleaned !== current) node.nodeValue = cleaned;
  }

  function cleanStaticText(root = document.body) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      cleanTextNode(root);
      return;
    }
    if (!(root instanceof Element || root instanceof Document)) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(cleanTextNode);
  }

  function start() {
    const root = document.documentElement;
    const isBabelPage = document.body?.classList.contains("babel-page") === true;

    // Standard Bixie pages use a flat, dark background with no seasonal scenes.
    // The Babel Tower retains its own independent presentation.
    if (!isBabelPage) {
      root.dataset.animation = "none";
      root.dataset.particles = "none";
      root.dataset.oceanEvents = "false";
      root.dataset.background = "solid";
      root.style.setProperty("--molly-season-accent", "#a5afff");
    }

    if (!document.body || isBabelPage || root.dataset.bixieTextCleaned === "true") return;
    root.dataset.bixieTextCleaned = "true";
    cleanStaticText();

    if (!("MutationObserver" in window)) return;
    let pending = false;
    const observer = new MutationObserver(records => {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(() => {
        pending = false;
        for (const record of records) {
          for (const node of record.addedNodes) cleanStaticText(node);
        }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
