# 🧠 SummarAIze — AI Webpage Summarizer

> **Summarize any webpage in seconds with GPT-OSS 120B: real-time streaming, 5 summary modes, and output in 13 Indian languages.**

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-GPT--OSS%20120B-F55036?style=for-the-badge)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-34A853?style=for-the-badge)

---

## 📸 Demo

<table>
  <tr>
    <td align="center"><b>English</b></td>
    <td align="center"><b>हिंदी (Hindi)</b></td>
  </tr>
  <tr>
    <td><img src="./assets/demo1.gif" alt="SummarAIze English demo" width="360"></td>
    <td><img src="./assets/demo-hindi.gif" alt="SummarAIze Hindi demo" width="360"></td>
  </tr>
</table>

<p align="center">
  <img src="./assets/screenshot-hindi.png" alt="Hindi summary" width="360">
</p>

---

## 🚀 What It Does

SummarAIze is a Chrome extension that uses **GPT-OSS 120B** (served by Groq) to summarize any webpage. It streams the answer word by word, offers **5 summary modes**, writes in **13 Indian languages**, and keeps the API key off the client with a **Cloudflare Worker proxy**.

---

## ✨ Features

| Feature | Description |
|---|---|
| ⚡ **5 Summary Modes** | Quick, Detailed, Bullets, ELI5, Q&A |
| 🌊 **Streaming Responses** | Text appears word by word as it is generated |
| ✂️ **Summarize Selection** | Right-click any selected text → summarize just that |
| 🌐 **13 Indian Languages** | Hindi, Marathi, Gujarati, Kannada, Tamil, Telugu, Bengali, Punjabi, Malayalam, Odia, Assamese, Urdu, Sanskrit |
| 📚 **Summary History** | Last 10 summaries saved, with view and delete |
| 📤 **Export as .txt** | Download any summary as a text file |
| ⚙️ **Settings Panel** | Set a default mode and preferred language |
| ⌨️ **Keyboard Shortcut** | `Alt+S` opens the extension instantly |
| 🔐 **Secure API Key** | The key lives in a Cloudflare Worker, never in the extension |
| 🕐 **Reading Time** | Shows the estimated reading time of the page |
| 🧹 **Smart Extraction** | Mozilla Readability, with a custom DOM fallback, strips ads and navigation |
| ⚠️ **Graceful Errors** | Clear messages for PDFs, login pages and Chrome internal pages |

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Chrome Extension                      │
│                                                          │
│  popup.js  ──→  content.js (Readability extraction)      │
│      │                                                   │
│      ↓                                                   │
│  Cloudflare Worker (summarizer-proxy)                    │
│      │      ← API key stored here as a secret            │
│      │      ← model and limits fixed server-side         │
│      ↓                                                   │
│  Groq API  →  GPT-OSS 120B                               │
│      │                                                   │
│      ↓  (streaming SSE)                                  │
│  popup.js  →  marked.js  →  Rendered summary             │
└──────────────────────────────────────────────────────────┘
```

**Why this stack?**
- **Groq** → very fast inference and a generous free tier
- **GPT-OSS 120B** → a strong open-weight model that handles multilingual output well
- **Cloudflare Workers** → free, fast to start, keeps the API key off the client
- **Mozilla Readability** → the same library behind Firefox Reader Mode
- **Streaming (SSE)** → the user starts reading immediately instead of waiting for the full response

---

## 🛠️ Tech Stack

- **Frontend:** Vanilla JavaScript, HTML5, CSS3
- **AI Model:** GPT-OSS 120B via Groq
- **Proxy:** Cloudflare Workers
- **Text Extraction:** Mozilla Readability.js
- **Markdown Rendering:** marked.js (bundled locally)
- **Storage:** `chrome.storage.local` (history and settings)
- **Platform:** Chrome Extension, Manifest V3

---

## 📦 Installation (Local Development)

### Prerequisites
- Google Chrome
- A free [Groq API key](https://console.groq.com)
- A free [Cloudflare account](https://workers.cloudflare.com)

### Step 1 — Clone the repo
```bash
git clone https://github.com/LavishDixit/summarAIze-Extension.git
cd summarAIze-Extension
```

### Step 2 — Set up the Cloudflare Worker proxy
1. Go to [workers.cloudflare.com](https://workers.cloudflare.com) → Create Worker
2. Name it `summarizer-proxy`
3. Paste the code from `cloudflare_worker.js`
4. Go to **Settings → Variables and Secrets → Add Secret**
5. Name: `GROQ_API_KEY`, Value: your Groq key
6. Deploy

### Step 3 — Point the extension at your Worker
Open `popup.js` and set `PROXY_URL` in the **CONFIG** section at the top of the file:
```js
const PROXY_URL = "https://<your-worker-name>.<your-subdomain>.workers.dev";
```

### Step 4 — Load it in Chrome
1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the project folder
4. Pin the extension from the puzzle icon in the toolbar

### Step 5 — Try it
Open any article, press `Alt+S` (or click the extension icon) and hit **Summarize This Page**.

---

## 📁 Project Structure

```
summarAIze-Extension/
│
├── popup.html            # Extension popup UI
├── popup.js              # Main logic: modes, streaming, history, settings
├── popup.css             # Styles, with Indian script font support
├── content.js            # Page text extraction (Readability + DOM fallback)
├── background.js         # Service worker: context menu handler
├── manifest.json         # Manifest V3 config
├── cloudflare_worker.js  # Cloudflare Worker proxy
│
├── libs/
│   └── Readability.js    # Mozilla Readability
├── vendor/
│   └── marked.min.js     # Markdown renderer (bundled locally)
├── icons/                # Extension icons
└── assets/               # Demo GIFs
```

---

## 🌐 Supported Languages

**Indian languages:** `Hindi` `Marathi` `Gujarati` `Kannada` `Tamil` `Telugu` `Bengali` `Punjabi` `Malayalam` `Odia` `Assamese` `Urdu` `Sanskrit`

**Global languages:** `English` `Spanish` `French` `German` `Arabic` `Chinese` `Japanese` `Portuguese` `Russian` `Korean`

Pick a language in **Settings (⚙️)**, or leave it on **Auto** to match the language of the page.

---

## ⌨️ Keyboard Shortcut

| Shortcut | Action |
|---|---|
| `Alt + S` | Open the extension popup |

---

## 🔐 Security

The Groq API key is never stored in the extension or in this repository. It lives only as an encrypted secret in the Cloudflare Worker. The extension calls the Worker, and the Worker adds the key server-side before forwarding the request to Groq.

```
Browser → Cloudflare Worker (key added here) → Groq API
```

Because the Worker URL is public, the Worker also limits what a caller can do:

- The **model, temperature and max tokens are fixed on the server.** Clients only supply the messages.
- Requests with an **empty or oversized input** are rejected before they reach Groq.
- Only `POST` requests are accepted, and Groq's real **error status codes are passed through** instead of being hidden behind a 200.

---

## ⚠️ Known Limitations

- On long pages, only the **first part of the article** (roughly 3,500 characters) is sent to the model.
- **PDF pages** are not supported yet (use the right-click selection feature instead).
- The default `PROXY_URL` points to the author's own Worker and may be rate-limited. Deploy your own Worker (Step 2) for regular use.

---

## 🗺️ Roadmap

- [ ] Summarize longer pages by processing them in chunks
- [ ] YouTube video transcripts
- [ ] PDF summarization via pdf.js
- [ ] Side-by-side comparison of modes
- [ ] Share a summary as an image card
- [ ] Publish on the Chrome Web Store
- [ ] Firefox port

---

## 👤 Author

**Lavish Dixit**, built as a portfolio project to practice real-world Chrome extension development with a production AI API.

- GitHub: [LavishDixit](https://github.com/LavishDixit)
- LinkedIn: [Lavish Dixit](https://www.linkedin.com/in/lavish-dixit01)

---

## 📄 License

MIT License. Free to use, modify, and distribute.

---

<div align="center">
  <strong>If this helped you, give it a ⭐ on GitHub!</strong>
</div>