/* ═══════════════════════════════════════════════════════
   content.js — Text Extraction
   Uses Mozilla Readability first, falls back to smart DOM extraction
   Fixed: removed duplicate code that caused syntax errors
═══════════════════════════════════════════════════════ */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "extractText") {
    try {
      const extracted = extractSmartText();
      sendResponse({
        text: extracted.text,
        title: extracted.title,
        wordCount: extracted.wordCount
      });
    } catch (e) {
      console.error("extractText error:", e);
      const fallback = document.body.innerText || "";
      sendResponse({
        text: fallback.substring(0, 8000),
        title: document.title,
        wordCount: fallback.split(/\s+/).filter(Boolean).length
      });
    }
    return true;
  }
  return true;
});

function extractSmartText() {
  const title = document.title || "";

  /* ── 1. Try Mozilla Readability first (best quality) ── */
  try {
    if (typeof Readability !== "undefined") {
      const documentClone = document.cloneNode(true);
      const reader  = new Readability(documentClone);
      const article = reader.parse();

      if (article && article.textContent && article.textContent.length > 500) {
        const cleanText = article.textContent.replace(/\s+/g, " ").trim();
        return {
          text:      cleanText.substring(0, 12000),
          title:     article.title || title,
          wordCount: cleanText.split(/\s+/).filter(Boolean).length
        };
      }
    }
  } catch (err) {
    console.warn("Readability failed, using fallback:", err);
  }

  /* ── 2. Fallback: smart DOM extraction ─────────────── */
  const NOISE_TAGS = [
    "script", "style", "noscript", "iframe", "nav", "footer", "header",
    "aside", "form", "button", "input", "select", "textarea",
    "svg", "canvas", "figure", "figcaption", "menu", "menuitem",
    "dialog", "details", "summary"
  ];

  const NOISE_PATTERNS = [
    /nav/i, /menu/i, /sidebar/i, /footer/i, /header/i, /banner/i,
    /adverti/i, /promo/i, /cookie/i, /popup/i, /modal/i, /overlay/i,
    /social/i, /share/i, /comment/i, /related/i, /recommended/i,
    /newsletter/i, /subscribe/i, /signin/i, /login/i, /breadcrumb/i
  ];

  function isNoisy(el) {
    const id  = (el.id || "").toLowerCase();
    const cls = (el.className && typeof el.className === "string"
      ? el.className : "").toLowerCase();
    return NOISE_PATTERNS.some(p => p.test(id) || p.test(cls));
  }

  const candidateSelectors = [
    "article", "[role='main']", "main",
    ".post-content", ".entry-content", ".article-body", ".article-content",
    ".story-body", ".post-body", ".content-body", ".page-content",
    "#article", "#content", "#main-content", "#post-content"
  ];

  let contentEl = null;
  for (const sel of candidateSelectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText && el.innerText.trim().length > 200) {
      contentEl = el;
      break;
    }
  }

  if (!contentEl) {
    contentEl = document.body.cloneNode(true);
    NOISE_TAGS.forEach(tag => contentEl.querySelectorAll(tag).forEach(el => el.remove()));
    contentEl.querySelectorAll("*").forEach(el => { if (isNoisy(el)) el.remove(); });
  } else {
    const clone = contentEl.cloneNode(true);
    NOISE_TAGS.forEach(tag => clone.querySelectorAll(tag).forEach(el => el.remove()));
    clone.querySelectorAll("*").forEach(el => { if (isNoisy(el)) el.remove(); });
    contentEl = clone;
  }

  const rawText  = contentEl.innerText || contentEl.textContent || "";
  const lines    = rawText.split("\n").map(l => l.trim()).filter(l => l.length > 30);
  const cleanText = lines.join("\n");
  const cappedText = cleanText.substring(0, 12000);

  return {
    text:      cappedText,
    title,
    wordCount: cappedText.split(/\s+/).filter(Boolean).length
  };
}