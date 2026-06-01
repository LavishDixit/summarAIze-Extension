/* ═══════════════════════════════════════════════════════
   AI Webpage Summarizer — popup.js  v4.0
   
   NEW in v4:
   ✅ 1. Multi-language support (responds in page language)
   ✅ 2. Export as .txt file
   ✅ 3. Summarize selected text (via right-click context menu)
   ✅ 4. Source word count indicator ("Based on ~1,400 words")
   ✅ 5. Keyboard shortcut Alt+S (set in manifest)
   ✅ 6. Options/Settings page (default mode + language override)
   ✅ 7. Graceful error messages for PDFs, login pages, etc.
═══════════════════════════════════════════════════════ */

/* ── Element refs ────────────────────────────────────── */
const summarizeBtn     = document.getElementById("summarizeBtn");
const summaryCard      = document.getElementById("summaryCard");
const summaryDiv       = document.getElementById("summary");
const summaryModeLabel = document.getElementById("summaryModeLabel");
const loadingDiv       = document.getElementById("loading");
const loadingMsg       = document.getElementById("loadingMsg");
const copyBtn          = document.getElementById("copyBtn");
const copyLabel        = document.getElementById("copyLabel");
const exportBtn        = document.getElementById("exportBtn");
const emptyState       = document.getElementById("emptyState");
const errorState       = document.getElementById("errorState");
const errorMsg         = document.getElementById("errorMsg");
const pageInfo         = document.getElementById("pageInfo");
const pageTitle        = document.getElementById("pageTitle");
const wordCountBadge   = document.getElementById("wordCountBadge");
const sourceBadge      = document.getElementById("sourceBadge");
const modeBtns         = document.querySelectorAll(".mode-btn");
const settingsBtn      = document.getElementById("settingsBtn");
const settingsPanel    = document.getElementById("settingsPanel");
const defaultModeSelect= document.getElementById("defaultModeSelect");
const langOverride     = document.getElementById("langOverride");
const saveSettingsBtn  = document.getElementById("saveSettingsBtn");
const selectionBanner  = document.getElementById("selectionBanner");
const clearSelectionBtn= document.getElementById("clearSelectionBtn");

/* ══════════════════════════════════════════════════════
   CONFIG — edit only these lines
══════════════════════════════════════════════════════ */

const PROXY_URL = "https://summarizer-proxy.xavierlala112.workers.dev";


/* ── Internal constants ──────────────────────────────── */
const GROQ_URL      = "https://api.groq.com/openai/v1/chat/completions";
const HISTORY_KEY   = "summary_history";
const SETTINGS_KEY  = "user_settings";
const MAX_HISTORY   = 10;

let currentMode     = "short";
let currentTabUrl   = "";
let pendingText     = null; // holds selected text if coming from context menu
let lastWordCount   = 0;
let lastTitle       = "";
let lastFullText    = "";

/* ══════════════════════════════════════════════════════
   INIT — load settings & check for pending selection
══════════════════════════════════════════════════════ */
async function init() {
  // Load saved settings
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  const settings = result[SETTINGS_KEY] || {};

  // Apply default mode from settings
  if (settings.defaultMode) {
    currentMode = settings.defaultMode;
    modeBtns.forEach(b => {
      b.classList.toggle("active", b.dataset.mode === currentMode);
    });
  }

  // Populate settings panel
  if (defaultModeSelect) defaultModeSelect.value = settings.defaultMode || "short";
  if (langOverride) langOverride.value = settings.langOverride || "auto";

  // Check if user right-clicked selected text → summarize that instead
  const selResult = await chrome.storage.local.get("pendingSelection");
  if (selResult.pendingSelection) {
    pendingText = selResult.pendingSelection;
    await chrome.storage.local.remove("pendingSelection");

    // Show the selection banner
    if (selectionBanner) {
      selectionBanner.classList.remove("hidden");
      const preview = pendingText.text.substring(0, 60);
      selectionBanner.querySelector(".selection-preview").textContent =
        `"${preview}${pendingText.text.length > 60 ? "…" : ""}"`;
    }
  }
}

init();

/* ── Clear selection (go back to full page mode) ─────── */
if (clearSelectionBtn) {
  clearSelectionBtn.addEventListener("click", () => {
    pendingText = null;
    selectionBanner.classList.add("hidden");
  });
}

/* ── Mode selector ───────────────────────────────────── */
modeBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    modeBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;
  });
});

/* ── Tab switcher (Summarize / History) ──────────────── */
const tabSummarize = document.getElementById("tabSummarize");
const tabHistory   = document.getElementById("tabHistory");
const mainContent  = document.getElementById("mainContent");
const historyPanel = document.getElementById("historyPanel");

if (tabSummarize && tabHistory) {
  tabSummarize.addEventListener("click", () => {
    tabSummarize.classList.add("tab-active");
    tabHistory.classList.remove("tab-active");
    mainContent.classList.remove("hidden");
    historyPanel.classList.add("hidden");
    if (settingsPanel) settingsPanel.classList.add("hidden");
  });

  tabHistory.addEventListener("click", async () => {
    tabHistory.classList.add("tab-active");
    tabSummarize.classList.remove("tab-active");
    mainContent.classList.add("hidden");
    historyPanel.classList.remove("hidden");
    if (settingsPanel) settingsPanel.classList.add("hidden");
    await renderHistory();
  });
}

/* ── Settings panel toggle ───────────────────────────── */
if (settingsBtn) {
  settingsBtn.addEventListener("click", () => {
    const isOpen = !settingsPanel.classList.contains("hidden");
    settingsPanel.classList.toggle("hidden", isOpen);
    mainContent.classList.toggle("hidden", !isOpen);
    historyPanel.classList.add("hidden");
    tabSummarize.classList.toggle("tab-active", isOpen);
    tabHistory.classList.remove("tab-active");
  });
}

if (saveSettingsBtn) {
  saveSettingsBtn.addEventListener("click", async () => {
    const settings = {
      defaultMode: defaultModeSelect?.value || "short",
      langOverride: langOverride?.value || "auto"
    };
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });

    // Apply immediately
    currentMode = settings.defaultMode;
    modeBtns.forEach(b => {
      b.classList.toggle("active", b.dataset.mode === currentMode);
    });

    saveSettingsBtn.textContent = "Saved!";
    setTimeout(() => { saveSettingsBtn.textContent = "Save Settings"; }, 1800);
  });
}

/* ── Loading messages ────────────────────────────────── */
const LOADING_STEPS = [
  "Reading page content\u2026",
  "Filtering noise\u2026",
  "Detecting language\u2026",
  "Generating summary\u2026"
];
let loadingInterval = null;

function startLoadingMessages() {
  let i = 0;
  loadingMsg.textContent = LOADING_STEPS[0];
  loadingInterval = setInterval(() => {
    i = Math.min(i + 1, LOADING_STEPS.length - 1);
    loadingMsg.textContent = LOADING_STEPS[i];
  }, 1200);
}
function stopLoadingMessages() { clearInterval(loadingInterval); }

/* ── Split text into chunks ──────────────────────────── */
function splitIntoChunks(text, chunkSize = 3500) {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks = [];
  let currentChunk = "";
  for (const sentence of sentences) {
    if (currentChunk.length + sentence.length > chunkSize) {
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += sentence;
    }
  }
  if (currentChunk.trim()) chunks.push(currentChunk.trim());
  return chunks;
}

/* ── Detect page language ────────────────────────────── */
function detectLanguage() {
  return document.documentElement.lang ||
         document.querySelector("html")?.getAttribute("lang") ||
         navigator.language ||
         "en";
}

/* ── Build language instruction ──────────────────────── */
async function getLanguageInstruction() {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  const settings = result[SETTINGS_KEY] || {};
  const override = settings.langOverride || "auto";

  if (override !== "auto") {
    const names = {
      // Indian languages
      en: "English",
      hi: "Hindi (respond in Devanagari script)",
      mr: "Marathi (respond in Devanagari script, use Marathi vocabulary not Hindi)",
      gu: "Gujarati (respond in Gujarati script)",
      kn: "Kannada (respond in Kannada script)",
      ta: "Tamil (respond in Tamil script)",
      te: "Telugu (respond in Telugu script)",
      bn: "Bengali (respond in Bengali script)",
      pa: "Punjabi (respond in Gurmukhi script)",
      ml: "Malayalam (respond in Malayalam script)",
      or: "Odia (respond in Odia script)",
      as: "Assamese (respond in Bengali script, use Assamese vocabulary)",
      ur: "Urdu (respond in Nastaliq/Arabic script, right-to-left)",
      sa: "Sanskrit (respond in Devanagari script)",
      // Global languages
      es: "Spanish", fr: "French", de: "German",
      ar: "Arabic", zh: "Chinese (Simplified)",
      ja: "Japanese", pt: "Portuguese",
      ru: "Russian", ko: "Korean"
    };
    return `IMPORTANT: You MUST respond in ${names[override] || override} language only.`;
  }

  // Auto-detect: tell AI to match the page language
  return `IMPORTANT: Detect the language of the content and respond in that SAME language. If the content is in Hindi, respond in Hindi. If English, respond in English. Match the source language exactly.`;
}

/* ── Prompt builder ──────────────────────────────────── */
function buildPrompt(mode, title, text) {
  const titleLine = title ? `Page title: "${title}"\n\n` : "";

  const modeInstructions = {
    short: `Write a clear, concise summary (3-5 sentences) of the core topic and key points.
Prioritize the most important information only. Write in a neutral, informative tone.
Do not use bullet points - write flowing prose.`,

    detailed: `Write a comprehensive, well-structured summary with the following sections:
1. **Overview** - What this page is about (2-3 sentences)
2. **Key Points** - The most important facts, arguments, or findings
3. **Details** - Supporting information and context
4. **Conclusion / Takeaway** - Main insight or action for the reader
Use clear headings, write in prose (not bullets), and keep each section focused.`,

    bullets: `Extract and present the key information as a clean bullet-point list.
- Start each bullet with the most important point on that topic
- Be specific - avoid vague or generic bullets
- Include 5-9 bullets depending on content richness
- Order bullets from most to least important
- Each bullet should be 1-2 sentences`,

    eli5: `Explain this webpage content as if talking to a curious 8-year-old child.
- Use simple words and short sentences
- Use fun analogies or comparisons to everyday things
- Avoid jargon entirely
- Make it engaging and easy to understand
- Keep it to 4-6 short paragraphs`,

    keyq: `Read this content and generate exactly 5 questions that this page answers.
For each question:
- Write the question in bold
- Give a direct 1-2 sentence answer right below it
- Make questions specific and insightful, not generic
- Cover different aspects of the content

Format strictly as:
**Question 1?**
Answer here.

**Question 2?**
Answer here.`
  };

  const modeLabels = {
    short:    "Quick Summary",
    detailed: "Detailed Summary",
    bullets:  "Key Bullet Points",
    eli5:     "Simple Explanation",
    keyq:     "Key Questions & Answers"
  };

  return {
    instruction: modeInstructions[mode],
    label: modeLabels[mode],
    content: `${titleLine}${text}`
  };
}

/* ── Graceful error detector ─────────────────────────── */
function getSmartErrorMessage(text, url) {
  if (!text || text.trim().length < 50) {
    if (url?.startsWith("chrome://") || url?.startsWith("chrome-extension://")) {
      return "This extension cannot run on Chrome internal pages.";
    }
    if (url?.includes("accounts.google") || url?.includes("login") || url?.includes("signin")) {
      return "This page requires login. Try summarizing after you're logged in and the content loads.";
    }
    if (url?.endsWith(".pdf")) {
      return "PDF summarization is not supported yet. Try copying the text and using the selection feature.";
    }
    return "Not enough readable content found on this page.";
  }
  return null;
}

/* ── Show / hide helpers ─────────────────────────────── */
function showError(msg) {
  errorMsg.textContent = msg;
  errorState.classList.remove("hidden");
  summaryCard.classList.add("hidden");
  emptyState.classList.add("hidden");
  pageInfo.classList.add("hidden");
}
function resetUI() {
  errorState.classList.add("hidden");
  summaryCard.classList.add("hidden");
  pageInfo.classList.add("hidden");
  emptyState.classList.add("hidden");
}

/* ── Export as .txt ──────────────────────────────────── */
if (exportBtn) {
  exportBtn.addEventListener("click", () => {
    if (!lastFullText) return;

    const safeTitle = lastTitle.replace(/[^a-z0-9]/gi, "_").substring(0, 40);
    const filename  = `summary_${safeTitle || "page"}.txt`;
    const content   = `SUMMARY — ${lastTitle}\n${"=".repeat(60)}\nMode: ${currentMode.toUpperCase()}\nDate: ${new Date().toLocaleString()}\nSource: ${currentTabUrl}\nWords read: ~${lastWordCount}\n${"=".repeat(60)}\n\n${lastFullText}`;

    const blob = new Blob([content], { type: "text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  });
}

/* ── History: save ───────────────────────────────────── */
async function saveToHistory({ url, title, mode, summary, wordCount }) {
  try {
    const result  = await chrome.storage.local.get(HISTORY_KEY);
    const history = result[HISTORY_KEY] || [];
    const filtered = history.filter(h => !(h.url === url && h.mode === mode));
    filtered.unshift({
      id: Date.now(), url,
      title: title || url,
      mode, summary, wordCount,
      savedAt: new Date().toLocaleString()
    });
    if (filtered.length > MAX_HISTORY) filtered.pop();
    await chrome.storage.local.set({ [HISTORY_KEY]: filtered });
  } catch (e) { console.warn("Could not save history:", e); }
}

/* ── History: load & render ──────────────────────────── */
async function loadHistory() {
  try {
    const result = await chrome.storage.local.get(HISTORY_KEY);
    return result[HISTORY_KEY] || [];
  } catch { return []; }
}

async function renderHistory() {
  if (!historyPanel) return;
  const history = await loadHistory();

  if (history.length === 0) {
    historyPanel.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">&#128235;</div>
        <p>No summaries saved yet.<br><strong>Summarize a page to see it here.</strong></p>
      </div>`;
    return;
  }

  const modeLabels = {
    short: "Quick", detailed: "Detailed",
    bullets: "Bullets", eli5: "ELI5", keyq: "Q&A"
  };

  historyPanel.innerHTML = history.map(item => `
    <div class="history-item" data-id="${item.id}">
      <div class="history-header">
        <span class="history-title">${escapeHtml(item.title.substring(0, 50))}${item.title.length > 50 ? "\u2026" : ""}</span>
        <span class="word-badge">${modeLabels[item.mode] || item.mode}</span>
      </div>
      <div class="history-meta">${item.savedAt}${item.wordCount ? ` &middot; ~${item.wordCount} words` : ""}</div>
      <div class="history-preview">${escapeHtml(item.summary.substring(0, 120))}\u2026</div>
      <div class="history-actions">
        <button class="history-view-btn" data-id="${item.id}">View</button>
        <button class="history-del-btn" data-id="${item.id}">Delete</button>
      </div>
    </div>
  `).join("");

  historyPanel.querySelectorAll(".history-view-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id   = Number(btn.dataset.id);
      const hist = await loadHistory();
      const item = hist.find(h => h.id === id);
      if (!item) return;
      tabSummarize?.click();
      resetUI();
      lastFullText = item.summary;
      lastTitle    = item.title;
      summaryModeLabel.textContent = modeLabels[item.mode] || item.mode;
      pageTitle.textContent        = item.title;
      wordCountBadge.textContent   = item.wordCount ? `~${item.wordCount} words` : "from history";
      if (sourceBadge) sourceBadge.textContent = "from history";
      pageInfo.classList.remove("hidden");
      summaryDiv.innerHTML = (typeof marked !== "undefined")
        ? marked.parse(item.summary)
        : item.summary.replace(/\n/g, "<br>");
      summaryCard.classList.remove("hidden");
    });
  });

  historyPanel.querySelectorAll(".history-del-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id      = Number(btn.dataset.id);
      const hist    = await loadHistory();
      const updated = hist.filter(h => h.id !== id);
      await chrome.storage.local.set({ [HISTORY_KEY]: updated });
      await renderHistory();
    });
  });
}

/* ── Utility ─────────────────────────────────────────── */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* ══════════════════════════════════════════════════════
   MAIN: Summarize button
══════════════════════════════════════════════════════ */
summarizeBtn.addEventListener("click", async () => {
  resetUI();
  loadingDiv.classList.remove("hidden");
  summarizeBtn.disabled = true;
  startLoadingMessages();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTabUrl = tab.url || "";

    let text, title, wordCount;

    /* ── A: Use right-click selected text if available ── */
    if (pendingText) {
      text      = pendingText.text;
      title     = pendingText.title;
      wordCount = text.split(/\s+/).filter(Boolean).length;
    } else {
      /* ── B: Extract from full page ─────────────────── */
      let extracted;
      try {
        extracted = await chrome.tabs.sendMessage(tab.id, { action: "extractText" });
      } catch (e) {
        throw new Error("Could not read this page. Try refreshing and clicking again.");
      }

      // Smart error message based on URL type
      const smartErr = getSmartErrorMessage(extracted?.text, currentTabUrl);
      if (smartErr) throw new Error(smartErr);

      ({ text, title, wordCount } = extracted);
    }

    lastWordCount = wordCount;
    lastTitle     = title || tab.title || "Untitled";

    /* Show page metadata */
    const readingMins = Math.ceil(wordCount / 200);
    pageTitle.textContent = lastTitle;
    wordCountBadge.textContent = `${readingMins} min read \u00b7 summarized`;
    if (sourceBadge) {
      sourceBadge.textContent = `Based on ~${wordCount.toLocaleString()} words`;
    }
    pageInfo.classList.remove("hidden");

    /* Build prompt */
    const chunks          = splitIntoChunks(text, 3500);
    const textToSummarize = chunks[0];
    const { instruction, label, content } = buildPrompt(currentMode, title, textToSummarize);
    summaryModeLabel.textContent = label;

    /* Get language instruction */
    const langInstruction = await getLanguageInstruction();

    /* Choose URL + headers */
    const fetchURL     = PROXY_URL;
    const fetchHeaders = { "Content-Type": "application/json" };

    const apiResponse = await fetch(fetchURL, {
      method: "POST",
      headers: fetchHeaders,
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 1024,
        temperature: 0.4,
        stream: true,
        messages: [
          {
            role: "system",
            content: `You are an expert AI that summarizes web content clearly and accurately.
You ignore navigation menus, ads, cookie banners, footers, and boilerplate text.
You focus only on the substantive content of the page.
You never add preambles like "Here is a summary" - just deliver the content directly.
${langInstruction}`
          },
          {
            role: "user",
            content: `${instruction}\n\nContent to summarize:\n\n${content}`
          }
        ]
      })
    });

    if (!apiResponse.ok) {
      const errData = await apiResponse.json();
      throw new Error(errData?.error?.message || `API error ${apiResponse.status}`);
    }

    /* Stream tokens */
    stopLoadingMessages();
    loadingDiv.classList.add("hidden");
    summaryDiv.innerHTML = "";
    summaryCard.classList.remove("hidden");
    copyLabel.textContent = "Copy";
    copyBtn.classList.remove("copied");

    let fullText = "";
    const reader  = apiResponse.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (data === "[DONE]") break;
        try {
          const json  = JSON.parse(data);
          const token = json.choices?.[0]?.delta?.content || "";
          if (!token) continue;
          fullText += token;
          summaryDiv.innerHTML = (typeof marked !== "undefined")
            ? marked.parse(fullText)
            : fullText.replace(/\n/g, "<br>");
          summaryDiv.scrollTop = summaryDiv.scrollHeight;
        } catch { /* skip malformed chunks */ }
      }
    }

    lastFullText = fullText;

    /* Save to history */
    if (fullText.trim()) {
      await saveToHistory({
        url: currentTabUrl,
        title: lastTitle,
        mode: currentMode,
        summary: fullText,
        wordCount
      });
    }

  } catch (err) {
    console.error("Summarizer error:", err);
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    stopLoadingMessages();
    loadingDiv.classList.add("hidden");
    summarizeBtn.disabled = false;
  }
});

/* ── Copy button ─────────────────────────────────────── */
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(summaryDiv.innerText);
    copyLabel.textContent = "Copied!";
    copyBtn.classList.add("copied");
    setTimeout(() => { copyLabel.textContent = "Copy"; copyBtn.classList.remove("copied"); }, 2200);
  } catch (e) {
    copyLabel.textContent = "Failed";
    setTimeout(() => { copyLabel.textContent = "Copy"; }, 2000);
  }
});