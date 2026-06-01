/* ══════════════════════════════════════════════════════
   background.js — Service Worker
   Handles: context menu "Summarize Selection"
══════════════════════════════════════════════════════ */

// Create right-click context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "summarizeSelection",
    title: "Summarize selected text",
    contexts: ["selection"]
  });
});

// When user right-clicks and picks "Summarize selected text"
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "summarizeSelection" && info.selectionText) {
    // Store the selected text so popup.js can read it
    chrome.storage.local.set({
      pendingSelection: {
        text: info.selectionText,
        title: tab.title || "Selected Text",
        url: tab.url
      }
    });
    // Open the popup
    chrome.action.openPopup();
  }
});