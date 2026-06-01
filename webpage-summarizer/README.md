# 🧠 SummarAIze — AI Webpage Summarizer

> **Summarize any webpage in seconds using Llama 3.3, with real-time streaming, 5 summary modes, and support for 13 Indian languages.**

![SummarAIze Banner](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-Llama%203.3-F55036?style=for-the-badge)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-34A853?style=for-the-badge)

---

## 📸 Demo

![Demo](./assets/demo1.gif)
---

## 🚀 What It Does

SummarAIze is a Chrome Extension that uses **Groq's Llama 3.3-70b** model to instantly summarize any webpage. It streams responses word-by-word (like ChatGPT), supports **5 summary modes**, works in **13 Indian languages**, and secures the API key via a **Cloudflare Worker proxy** — meaning the key never touches the browser.

---

## ✨ Features

| Feature | Description |
|---|---|
| ⚡ **5 Summary Modes** | Quick, Detailed, Bullets, ELI5, Q&A |
| 🌊 **Streaming Responses** | Text appears word-by-word in real time |
| ✂️ **Summarize Selection** | Right-click any selected text → summarize it |
| 🌐 **13 Indian Languages** | Hindi, Marathi, Gujarati, Kannada, Tamil, Telugu, Bengali, Punjabi, Malayalam, Odia, Assamese, Urdu, Sanskrit |
| 📚 **Summary History** | Last 10 summaries saved with view/delete |
| 📤 **Export as .txt** | Download any summary as a text file |
| ⚙️ **Settings Panel** | Set default mode and preferred language |
| ⌨️ **Keyboard Shortcut** | `Alt+S` to open the extension instantly |
| 🔐 **Secure API Key** | Key stored in Cloudflare Worker — never in the extension code |
| 🕐 **Reading Time** | Shows "X min read · summarized" for every page |
| 🧹 **Smart Extraction** | Mozilla Readability + custom DOM fallback to strip ads/nav |
| ⚠️ **Graceful Errors** | Specific messages for PDFs, login pages, Chrome internal pages |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Chrome Extension                      │
│                                                         │
│  popup.js  ──→  content.js (Readability extraction)     │
│      │                                                  │
│      ↓                                                  │
│  Cloudflare Worker (summarizer-proxy)                   │
│      │          ← API key stored here as secret         │
│      ↓                                                  │
│  Groq API  →  Llama 3.3-70b-versatile                  │
│      │                                                  │
│      ↓  (streaming SSE)                                 │
│  popup.js  →  marked.js  →  Rendered summary            │
└─────────────────────────────────────────────────────────┘
```

**Why this stack?**
- **Groq** over OpenAI → 10x faster inference, generous free tier
- **Llama 3.3-70b** → Best open-source model for multilingual summarization
- **Cloudflare Workers** → Free, zero cold-start, keeps API key off the client
- **Mozilla Readability** → Same library Firefox Reader Mode uses — battle tested
- **Streaming SSE** → Better UX than waiting for full response

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **AI Model**: Llama 3.3-70b-versatile via Groq API
- **Proxy**: Cloudflare Workers (API key security)
- **Text Extraction**: Mozilla Readability.js
- **Markdown Rendering**: marked.js
- **Storage**: chrome.storage.local (history + settings)
- **Platform**: Chrome Extension Manifest V3

---

## 📦 Installation (Local Development)

### Prerequisites
- Google Chrome browser
- A free [Groq API key](https://console.groq.com)
- A free [Cloudflare account](https://workers.cloudflare.com)

### Step 1 — Clone the repo
```bash
git clone https://github.com/LavishDixit/summaraize-extension.git
cd summaraize-extension
```

### Step 2 — Set up Cloudflare Worker proxy
1. Go to [workers.cloudflare.com](https://workers.cloudflare.com) → Create Worker
2. Name it `summarizer-proxy`
3. Paste the worker code from `cloudflare-worker.js`
4. Go to **Settings → Variables → Add Secret**
5. Name: `GROQ_API_KEY` → Value: your Groq key
6. Deploy

### Step 3 — Update the Worker URL
Open `popup.js` and update line 44:
```js
const PROXY_URL = "https://summarizer-proxy.xavierlala112.workers.dev";
```

### Step 4 — Load in Chrome
1. Open Chrome → go to `chrome://extensions`
2. Enable **Developer Mode** (top right toggle)
3. Click **Load unpacked**
4. Select the project folder
5. Pin the extension from the puzzle icon in the toolbar

### Step 5 — Test it
Navigate to any article → press `Alt+S` or click the extension icon → hit **Summarize This Page**

---

## 📁 Project Structure

```
summaraize-extension/
│
├── popup.html          # Extension popup UI
├── popup.js            # Main logic — modes, streaming, history, settings
├── popup.css           # Styles with Indian script font support
├── content.js          # Page text extraction (Readability + DOM fallback)
├── background.js       # Service worker — context menu handler
├── manifest.json       # Chrome Extension Manifest V3 config
├── cloudflare-worker.js# Cloudflare Worker proxy code
│
├── libs/
│   └── Readability.js  # Mozilla Readability library
│
└── vendor/
    └── marked.min.js   # Markdown renderer (optional, CDN used by default)
```

---

## 🌐 Supported Languages

### Indian Languages
`Hindi` `Marathi` `Gujarati` `Kannada` `Tamil` `Telugu` `Bengali` `Punjabi` `Malayalam` `Odia` `Assamese` `Urdu` `Sanskrit`

### Global Languages
`English` `Spanish` `French` `German` `Arabic` `Chinese` `Japanese` `Portuguese` `Russian` `Korean`

Set your preferred language in **Settings (⚙️)** or use **Auto** to match the page language automatically.

---

## ⌨️ Keyboard Shortcut

| Shortcut | Action |
|---|---|
| `Alt + S` | Open extension popup |

---

## 🔐 Security

This extension does **not** store your API key in the extension code or in any file that ships to the browser. The Groq API key lives exclusively as an encrypted secret in a Cloudflare Worker. The extension calls the Worker URL — the Worker adds the key server-side and forwards to Groq.

```
Browser → Cloudflare Worker (key added here) → Groq API
```

---

## 🗺️ Roadmap

- [ ] Support for YouTube video transcripts
- [ ] PDF summarization via pdf.js
- [ ] Summary comparison (side-by-side modes)
- [ ] Share summary as image card
- [ ] Firefox extension port

---

## 👤 Author

**Lavish Dixit** — built as a portfolio project to demonstrate real-world Chrome Extension development with production AI API integration.

- GitHub: [LavishDixit](https://github.com/LavishDixit)
- LinkedIn: [Lavish Dixit](www.linkedin.com/in/lavish-dixit01)

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

<div align="center">
  <strong>If this helped you, give it a ⭐ on GitHub!</strong>
</div>
