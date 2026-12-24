# NewsVito — Brave Browser Extension

A zero-dependency, local-first Brave/Chromium (Manifest V3) extension that aggregates **hacking, cybersecurity, vulnerability/CVE, privacy, and AI news** from **35 curated primary sources**, classifies articles into **12 categories**, orders every view from **newest to oldest**, extracts a clean **readable article view**, and includes **Vito** — a male-voice text-to-speech narrator.

## Features

- **35 Built-In Curated Sources** (plus custom RSS/Atom feeds, per-source toggles, feed health/latency checks, and OPML import/export).
- **12 Smart Categories** plus *All News*, *Last 24 Hours*, *Unread*, and *Saved* views, with automatic `CVE-YYYY-NNNN` badge extraction and `Critical` alerts for active zero-days/exploits.
- **Newest → Oldest Sorting & Deduplication**: Pure-JS RSS 2.0, RSS 1.0/RDF, and Atom 1.0 parser with reliable date parsing, cross-feed URL/title deduplication (retaining the richest copy and merging CVEs), and optional *Oldest → Newest* or *Threat Priority* sort modes.
- **Clean Readable Article View**: Fetches and extracts the full article body locally inside Brave (gracefully falling back to the RSS summary when a site uses a paywall or blocks automated fetches), with dark/light themes, sans/serif toggle, and adjustable font size (`13px–22px`).
- **Search & Quick Filters**: Instant search across headlines, summaries, sources, authors, CVEs, and feed tags, combined with `All`, `Unread`, `Today`, `Has CVE`, `Critical`, and per-source dropdown filters.
- **Vito Male-Voice Text-to-Speech**:
  - Automatically ranks and selects the best available male English voice on your system (prioritizing neural/natural male voices like Andrew, Brian, Ryan, Christopher, Guy, George, Daniel, David, Mark, and `Google UK English Male`, while penalizing known female voices including Chromium's default `Google US English`).
  - Sentence-level chunking (`≤ 215` characters per utterance) with a pause/resume keepalive guard to prevent Brave/Chromium's 15-second speech cutoff.
  - Tech pronunciation smoothing (`CVE-2026-1234`, `0-day`, `PoC`, `RCE`, `XSS`, `SQLi`, `SSRF`, `DDoS`, `LLM`, `API`, `CISA`, `CVSS`, `MFA`, etc.).
  - **Click any paragraph** in the reader to start or jump Vito straight to that exact block, with live amber highlighting and auto-scroll.
  - **Vito Briefing Mode**: reads up to 12 newest headlines and summaries from the active view/category sequentially.
  - **Customizable Controls**: voice picker, tone/pitch (`0.70–1.15`, default `0.92` for a deeper male timbre), speaking speed (`0.70×–1.90×` slider; `0.75×–2.0×` quick dock selector), volume (`0%–100%`), auto-play next article, code-block skipping, source/headline intro toggle, and a **Test Vito's Voice** preview button.
- **Three Brave Views**:
  - **Toolbar Popup** (`popup.html`) — quick glance at newest stories, category chips, unread badge, one-click Vito launch, and side-panel shortcut.
  - **Full 3-Pane Reader Tab** (`app.html`) — complete newsroom workspace that keeps Vito speaking uninterrupted while you switch to other browser tabs.
  - **Brave Side Panel** (`sidepanel.html`) — read and listen beside any website.
- **Background Sync & Alerts**: Periodic auto-refresh (`Manual only`, `15 min`, `30 min` default, `1 hr`, or `2 hr`), toolbar unread count badge, and optional desktop notifications for newly discovered `Critical` stories.

## Categories

| Category | Focus |
| --- | --- |
| Hacking & Exploits | Zero-days, PoCs, red teaming, web hacking, pentesting, offensive security |
| Vulnerabilities & CVEs | CVEs, security advisories, CISA KEV alerts, critical flaws, Patch Tuesday |
| Cybersecurity | Enterprise defense, SOC operations, SIEM/EDR/XDR, zero trust, MFA |
| AI & LLMs | Foundation models, LLMs, AI agents, research, open weights, industry news |
| AI Security | Prompt injection, LLM jailbreaks, adversarial ML, AI phishing, deepfakes |
| Malware & Ransomware | Ransomware gangs, APT groups, trojans, infostealers, spyware, botnets |
| Data Breaches | Data leaks, extortion dumps, corporate intrusions, exposed databases |
| Privacy & Crypto | Privacy, surveillance, encryption, VPNs, Tor, Web3/crypto security |
| Cloud & DevSecOps | AWS/Azure/GCP security, Kubernetes, Docker, npm/PyPI supply chain, CI/CD |
| Hardware & IoT | Firmware, routers, chip flaws, side-channel attacks, mobile, ICS/SCADA |
| Policy & Law | Arrests, takedowns, regulations, sanctions, court rulings, geopolitics |
| Tools & Research | Open-source tools, technical writeups, whitepapers, DFIR, detection rules |

## Curated Sources (35)

| Group | Sources |
| --- | --- |
| Hacking & Exploits (8) | The Hacker News, BleepingComputer, Hackread, PortSwigger Daily Swig, PortSwigger Research, Google Project Zero, Darknet, Trail of Bits |
| Threat Intel & CVEs (6) | CISA Advisories, SANS ISC Diary, Cisco Talos, Palo Alto Unit 42, Microsoft Security, Google Security Blog |
| Cybersecurity News (9) | Krebs on Security, Dark Reading, SecurityWeek, The Record, CyberScoop, The Register Security, Ars Technica Security, WIRED Security, Graham Cluley |
| Privacy & Policy (2) | Schneier on Security, EFF Deeplinks |
| AI & AI Security (10) | OpenAI News, Google DeepMind, Hugging Face Blog, TechCrunch AI, MIT Tech Review AI, Ars Technica AI, Simon Willison, MarkTechPost, NVIDIA Dev Blog, VentureBeat |

See [js/feeds.js](js/feeds.js) for the full list of verified RSS/Atom URLs.

## Install in Brave

1. Open Brave and navigate to `brave://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select the `e:\Vitorius\NewsVito` folder.
5. Pin **NewsVito** from the Brave toolbar extensions menu.

On first install, NewsVito fetches feeds automatically in the background and keeps up to `1,000` recent articles cached locally (bookmarked stories are always preserved).

### Updating the Extension

After pulling or editing files, go to `brave://extensions` and click the **Reload** icon on the **NewsVito** card.

## Managing Sources & OPML

Open **Sources** in the bottom-left sidebar of the full reader to:
- Toggle any built-in source on or off and inspect live feed status (`ok`/error, item count, latency).
- Add a custom RSS or Atom feed with live **Test & Add** validation and a default category.
- **Import / Export OPML** files to migrate or back up subscriptions.
- **Reset Defaults** to restore all 35 built-in feeds.
- Configure the **Background Auto-Refresh** interval and **Critical Alerts** desktop notifications.

## Getting More Male Voices for Vito

NewsVito runs 100% locally with no API keys using Brave's built-in Web Speech API.

- **Windows**: Open **Settings → Time & Language → Speech → Manage voices → Add voices**, install additional English voice packs, restart Brave, then pick your preferred male voice in **NewsVito → Vito Voice Settings** and click **Test Vito's Voice**.
- **macOS**: Open **System Settings → Accessibility → Spoken Content → System Voice → Manage Voices** to download enhanced male voices (e.g., Daniel, Oliver, Arthur).
- **Linux**: Install speech-dispatcher / espeak-ng voices or Chromium-provided voices.

## Keyboard Shortcuts (Full Reader)

| Key | Action |
| --- | --- |
| `Space` | Play / Pause Vito |
| `J` / `K` | Next / Previous article |
| `[` / `]` | Previous / Next sentence |
| `S` | Save / Remove bookmark |
| `R` | Refresh all feeds |
| `Esc` | Close modal / blur search |

## Privacy & Permissions

- **Zero backend, zero telemetry, zero API keys.** All feed parsing, categorization, article extraction, storage, and text-to-speech run locally inside Brave.
- **Safe rendering**: Remote feed HTML and extracted article pages are never injected as raw HTML; the UI renders sanitized structured text nodes under a strict Manifest V3 Content Security Policy (`script-src 'self'; object-src 'self'; img-src 'self' https: http: data:;`).
- **Extension permissions**:
  - `storage` / `unlimitedStorage` — caches articles, read/bookmark states, feed list, health status, and Vito settings locally.
  - `alarms` — schedules periodic background feed refreshes.
  - `sidePanel` — enables Brave's native Side Panel view.
  - `notifications` — powers optional critical zero-day alerts.
  - `host_permissions` (`https://*/*`, `http://*/*`) — allows fetching RSS/Atom feeds, custom user feeds, and full readable article pages without CORS restrictions.

## Project Structure

```text
NewsVito/
├── manifest.json            # Manifest V3 configuration for Brave/Chromium
├── background.js            # Service worker (alarms, background fetch, badge, notifications)
├── app.html                 # Full 3-pane NewsVito Reader & Vito audio workspace
├── popup.html               # Compact browser toolbar popup
├── sidepanel.html           # Brave native side-panel reader
├── icons/                   # Multi-size PNG icons (16, 32, 48, 128)
├── styles/
│   ├── tokens.css           # Dark/light theme tokens, badges, buttons, animations
│   ├── app.css              # Full 3-pane reader, Vito dock, and modal styles
│   ├── popup.css            # Toolbar popup styles
│   └── sidepanel.css        # Side-panel styles
├── js/
│   ├── app.js               # Full reader controller & modals
│   ├── popup.js             # Toolbar popup controller
│   ├── sidepanel.js         # Side-panel controller
│   ├── vito-tts.js          # Vito male-voice ranking, chunking, and playback engine
│   ├── article-extractor.js # Local readable article extractor with RSS fallback
│   ├── rss-parser.js        # Pure-JS RSS 2.0 / RDF / Atom 1.0 & OPML parser
│   ├── categorizer.js       # Auto-classification, CVE/severity tagging, dedupe, sorting
│   ├── categories.js        # 12 category definitions, icons, colors, keyword weights
│   ├── feeds.js             # 35 curated default RSS/Atom feed definitions
│   ├── fetcher.js           # Concurrent batched feed fetcher with timeouts
│   ├── store.js             # chrome.storage.local persistence & unread badge sync
│   ├── ui-icons.js          # Inline SVG icon registry
│   └── utils.js             # Safe DOM helpers, URL normalization, date/time formatting
└── scripts/
    └── generate_icons.py    # Pillow script to regenerate anti-aliased PNG icons
```

## Regenerating Icons

If you tweak `scripts/generate_icons.py` (requires Python 3 and Pillow):

```powershell
python scripts/generate_icons.py
```

## Troubleshooting

- **A story only shows a short summary**: Some sites block automated fetching (e.g., Cloudflare/bot checks) or sit behind paywalls. NewsVito falls back cleanly to the RSS summary and provides an **Open original** link.
- **Vito doesn't auto-play when launched from the popup**: Brave may occasionally block immediate autoplay until the tab has a direct interaction. Click **Play** in the reader or press `Space`.
- **A feed shows a red dot in Sources**: Temporary server outages, rate limits, or changed feed URLs are reported per source with the exact HTTP/timeout error so you can inspect or toggle it off without affecting other feeds.
