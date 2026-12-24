/**
 * NewsVito Full 3-Pane Reader Workspace Controller.
 */
import { fetchFullArticleBlocks, blocksToPlainText, rssContentToBlocks } from "./article-extractor.js";
import { CATEGORIES, getCategory } from "./categories.js";
import { sortArticles } from "./categorizer.js";
import { fetchAllFeeds, testSingleFeed } from "./fetcher.js";
import { parseOpmlXml } from "./rss-parser.js";
import {
  KEYS,
  loadAllState,
  resetDefaultFeeds,
  saveFeeds,
  saveReadIds,
  saveSavedIds,
  saveSettings
} from "./store.js";
import { icon } from "./ui-icons.js";
import {
  debounce,
  el,
  escapeXml,
  estimateListenMinutes,
  estimateReadMinutes,
  formatExactDateTime,
  formatRelativeTime,
  hashString,
  isWithinHours,
  sanitizeHttpUrl,
  sourceAccentHue,
  sourceMonogram
} from "./utils.js";
import { VitoTTS } from "./vito-tts.js";

const PAGE_SIZE = 60;
const vito = new VitoTTS();

const state = {
  articles: [],
  readIds: new Set(),
  savedIds: new Set(),
  feeds: [],
  feedHealth: {},
  settings: {},
  lastUpdated: 0,
  // Navigation & filters
  activeNav: "all", // all | today | unread | saved | <categoryId>
  quickFilter: "all", // all | unread | today | cve | critical
  sourceFilter: "all",
  searchQuery: "",
  sortMode: "newest",
  visibleLimit: PAGE_SIZE,
  // Active article reader
  selectedId: "",
  currentBlocks: [],
  currentIsFull: false,
  currentReason: "",
  currentImage: "",
  fetchingArticle: false,
  refreshing: false
};

const els = {
  sidebar: document.getElementById("sidebar"),
  sidebarNav: document.getElementById("sidebarNav"),
  btnRefresh: document.getElementById("btnRefresh"),
  btnBriefing: document.getElementById("btnBriefing"),
  refreshProgress: document.getElementById("refreshProgress"),
  refreshStatusText: document.getElementById("refreshStatusText"),
  refreshProgressFill: document.getElementById("refreshProgressFill"),
  btnVitoStatus: document.getElementById("btnVitoStatus"),
  vitoMiniLabel: document.getElementById("vitoMiniLabel"),
  btnManageFeeds: document.getElementById("btnManageFeeds"),
  btnVoiceSettings: document.getElementById("btnVoiceSettings"),
  btnThemeToggle: document.getElementById("btnThemeToggle"),
  btnMenuMobile: document.getElementById("btnMenuMobile"),
  feedHeading: document.getElementById("feedHeading"),
  feedCountLabel: document.getElementById("feedCountLabel"),
  lastUpdatedLabel: document.getElementById("lastUpdatedLabel"),
  sortSelect: document.getElementById("sortSelect"),
  searchIconSlot: document.getElementById("searchIconSlot"),
  searchInput: document.getElementById("searchInput"),
  btnClearSearch: document.getElementById("btnClearSearch"),
  sourceFilter: document.getElementById("sourceFilter"),
  btnMarkAllRead: document.getElementById("btnMarkAllRead"),
  feedList: document.getElementById("feedList"),
  readerStatusBadge: document.getElementById("readerStatusBadge"),
  btnRefetchArticle: document.getElementById("btnRefetchArticle"),
  btnFontToggle: document.getElementById("btnFontToggle"),
  btnFontDec: document.getElementById("btnFontDec"),
  btnFontInc: document.getElementById("btnFontInc"),
  btnSaveArticle: document.getElementById("btnSaveArticle"),
  btnCopyLink: document.getElementById("btnCopyLink"),
  btnOpenExternal: document.getElementById("btnOpenExternal"),
  readerScroll: document.getElementById("readerScroll"),
  readerContent: document.getElementById("readerContent"),
  vitoDock: document.getElementById("vitoDock"),
  vitoProgressBar: document.getElementById("vitoProgressBar"),
  vitoProgressFill: document.getElementById("vitoProgressFill"),
  vitoEqBars: document.getElementById("vitoEqBars"),
  vitoNowTitle: document.getElementById("vitoNowTitle"),
  vitoNowSub: document.getElementById("vitoNowSub"),
  vitoPrevBtn: document.getElementById("vitoPrevBtn"),
  vitoPlayPauseBtn: document.getElementById("vitoPlayPauseBtn"),
  vitoNextBtn: document.getElementById("vitoNextBtn"),
  vitoStopBtn: document.getElementById("vitoStopBtn"),
  vitoAutoNextBtn: document.getElementById("vitoAutoNextBtn"),
  vitoRateQuick: document.getElementById("vitoRateQuick"),
  vitoDockSettingsBtn: document.getElementById("vitoDockSettingsBtn"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  modalTitle: document.getElementById("modalTitle"),
  modalBody: document.getElementById("modalBody"),
  modalFooter: document.getElementById("modalFooter"),
  modalCloseBtn: document.getElementById("modalCloseBtn"),
  toast: document.getElementById("toast")
};

let toastTimer = null;
function showToast(msg, ms = 2600) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), ms);
}

function hydrateStaticIcons() {
  els.btnRefresh.replaceChildren(icon("refresh", 14), "Refresh All Feeds");
  els.btnBriefing.replaceChildren(icon("headphones", 14), "Vito Briefing");
  els.btnManageFeeds.replaceChildren(icon("rss", 13), "Sources");
  els.btnVoiceSettings.replaceChildren(icon("mic", 15));
  els.btnMenuMobile.replaceChildren(icon("menu", 17));
  els.searchIconSlot.replaceChildren(icon("search", 14));
  els.btnClearSearch.replaceChildren(icon("close", 12));
  els.btnMarkAllRead.replaceChildren(icon("checkAll", 16));
  els.btnRefetchArticle.replaceChildren(icon("refresh", 15));
  els.btnCopyLink.replaceChildren(icon("copy", 15));
  els.btnOpenExternal.replaceChildren(icon("external", 15));
  els.vitoPrevBtn.replaceChildren(icon("prev", 15));
  els.vitoPlayPauseBtn.replaceChildren(icon("play", 16));
  els.vitoNextBtn.replaceChildren(icon("next", 15));
  els.vitoStopBtn.replaceChildren(icon("stop", 13));
  els.vitoDockSettingsBtn.replaceChildren(icon("settings", 15));
  els.modalCloseBtn.replaceChildren(icon("close", 16));
  updateThemeButton();
}

function updateThemeButton() {
  const isLight = state.settings.theme === "light";
  document.documentElement.dataset.theme = isLight ? "light" : "dark";
  els.btnThemeToggle.replaceChildren(icon(isLight ? "moon" : "sun", 15));
}

function getSelectedArticle() {
  return state.articles.find((a) => a.id === state.selectedId) || null;
}

function articleMatchesNav(art, nav) {
  if (nav === "all") return true;
  if (nav === "today") return isWithinHours(art.publishedAt, 24);
  if (nav === "unread") return !state.readIds.has(art.id);
  if (nav === "saved") return state.savedIds.has(art.id);
  return art.category === nav || (art.categories || []).includes(nav);
}

function getFilteredArticles() {
  let list = state.articles.filter((a) => articleMatchesNav(a, state.activeNav));

  if (state.quickFilter === "unread") list = list.filter((a) => !state.readIds.has(a.id));
  else if (state.quickFilter === "today") list = list.filter((a) => isWithinHours(a.publishedAt, 24));
  else if (state.quickFilter === "cve") list = list.filter((a) => (a.cves || []).length > 0);
  else if (state.quickFilter === "critical") list = list.filter((a) => a.severity === "critical");

  if (state.sourceFilter !== "all") {
    list = list.filter((a) => a.sourceId === state.sourceFilter);
  }

  const q = state.searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (a) =>
        (a.title || "").toLowerCase().includes(q) ||
        (a.summary || "").toLowerCase().includes(q) ||
        (a.sourceName || "").toLowerCase().includes(q) ||
        (a.author || "").toLowerCase().includes(q) ||
        (a.cves || []).some((c) => c.toLowerCase().includes(q)) ||
        (a.feedTags || []).some((t) => t.toLowerCase().includes(q))
    );
  }

  return sortArticles(list, state.sortMode || "newest");
}

function navHeadingLabel() {
  if (state.activeNav === "all") return "All News";
  if (state.activeNav === "today") return "Last 24 Hours";
  if (state.activeNav === "unread") return "Unread Stories";
  if (state.activeNav === "saved") return "Saved Bookmarks";
  return getCategory(state.activeNav).label;
}

function renderSidebar() {
  const counts = {
    all: 0,
    today: 0,
    unread: 0,
    saved: state.savedIds.size
  };
  const catUnread = new Map();
  const catTotal = new Map();

  for (const a of state.articles) {
    const isUnread = !state.readIds.has(a.id);
    counts.all++;
    if (isWithinHours(a.publishedAt, 24)) counts.today++;
    if (isUnread) counts.unread++;

    const uniqueCats = new Set([a.category, ...(a.categories || [])]);
    for (const cid of uniqueCats) {
      catTotal.set(cid, (catTotal.get(cid) || 0) + 1);
      if (isUnread) catUnread.set(cid, (catUnread.get(cid) || 0) + 1);
    }
  }

  const makeItem = (id, label, iconName, count, color = "") =>
    el(
      "button",
      {
        class: `nav-item${state.activeNav === id ? " active" : ""}`,
        type: "button",
        onClick: () => {
          state.activeNav = id;
          state.visibleLimit = PAGE_SIZE;
          els.sidebar.classList.remove("open");
          renderSidebar();
          renderFeed();
        }
      },
      el(
        "span",
        { class: "nav-icon", style: color ? { color } : {} },
        icon(iconName, 15)
      ),
      el("span", { class: "nav-label", text: label }),
      el("span", { class: "nav-count", text: count > 0 ? String(count) : "" })
    );

  const frag = document.createDocumentFragment();
  frag.appendChild(el("div", { class: "nav-section-label", text: "Views" }));
  frag.appendChild(makeItem("all", "All News", "all", counts.all));
  frag.appendChild(makeItem("today", "Last 24 Hours", "clock", counts.today, "#2dd4bf"));
  frag.appendChild(makeItem("unread", "Unread", "inbox", counts.unread, "#60a5fa"));
  frag.appendChild(makeItem("saved", "Saved", "bookmark", counts.saved, "#fbbf24"));

  frag.appendChild(el("div", { class: "nav-section-label", text: "Categories" }));
  for (const cat of CATEGORIES) {
    const num = catUnread.get(cat.id) || catTotal.get(cat.id) || 0;
    frag.appendChild(makeItem(cat.id, cat.label, cat.icon, num, cat.color));
  }

  els.sidebarNav.replaceChildren(frag);
}

function populateSourceDropdown() {
  const activeVal = state.sourceFilter;
  const sources = new Map();
  for (const a of state.articles) {
    sources.set(a.sourceId, a.sourceName);
  }
  const sorted = [...sources.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  els.sourceFilter.replaceChildren(el("option", { value: "all", text: "All sources" }));
  for (const [id, name] of sorted) {
    els.sourceFilter.appendChild(el("option", { value: id, text: name }));
  }
  if ([...sources.keys()].includes(activeVal)) {
    els.sourceFilter.value = activeVal;
  } else {
    state.sourceFilter = "all";
    els.sourceFilter.value = "all";
  }
}

function renderFeed() {
  const filtered = getFilteredArticles();
  const vitoSnap = vito.getSnapshot();

  els.feedHeading.textContent = navHeadingLabel();
  els.feedCountLabel.textContent = `${filtered.length} ${filtered.length === 1 ? "article" : "articles"}`;
  els.lastUpdatedLabel.textContent = state.lastUpdated
    ? `Synced ${formatRelativeTime(state.lastUpdated)}`
    : "Not synced yet";

  els.feedList.replaceChildren();

  if (filtered.length === 0) {
    const empty = el(
      "div",
      { class: "empty-state" },
      icon("rss", 34),
      el("strong", {
        text: state.refreshing
          ? "Pulling latest hacking, AI & security feeds…"
          : state.articles.length === 0
            ? "No stories fetched yet"
            : "No articles match your current filter"
      }),
      el("span", {
        text: state.articles.length === 0
          ? "Click Refresh All Feeds to pull live articles from 35 security and AI sources."
          : "Try clearing search or switching categories."
      }),
      state.articles.length === 0 && !state.refreshing
        ? el(
            "button",
            { class: "btn btn-primary", type: "button", onClick: handleRefreshAll },
            icon("refresh", 14),
            "Refresh All Feeds"
          )
        : null
    );
    els.feedList.appendChild(empty);
    return;
  }

  const slice = filtered.slice(0, state.visibleLimit);
  for (const art of slice) {
    const cat = getCategory(art.category);
    const isRead = state.readIds.has(art.id);
    const isSaved = state.savedIds.has(art.id);
    const isSelected = state.selectedId === art.id;
    const isSpeaking = vitoSnap.articleId === art.id && vitoSnap.status !== "idle";
    const hue = sourceAccentHue(art.sourceName);
    const safeThumb = sanitizeHttpUrl(art.image);

    const thumbEl = safeThumb
      ? el("img", {
          class: "card-thumb",
          src: safeThumb,
          alt: "",
          loading: "lazy",
          referrerpolicy: "no-referrer"
        })
      : null;
    if (thumbEl) {
      thumbEl.addEventListener("error", () => thumbEl.remove());
    }

    const card = el(
      "article",
      {
        class: `article-card${isRead ? " read" : ""}${isSelected ? " selected" : ""}${isSpeaking ? " speaking" : ""}`,
        role: "listitem",
        dataset: { articleId: art.id },
        onClick: () => selectArticle(art.id)
      },
      el(
        "div",
        { class: "card-top" },
        !isRead ? el("span", { class: "unread-dot", title: "Unread" }) : null,
        el("span", {
          class: "source-avatar",
          style: { background: `hsl(${hue} 48% 36%)` },
          text: sourceMonogram(art.sourceName)
        }),
        el("span", { class: "card-source", text: art.sourceName }),
        el("span", {
          class: "card-time",
          title: formatExactDateTime(art.publishedAt),
          text: formatRelativeTime(art.publishedAt)
        })
      ),
      el(
        "div",
        { class: "card-body-row" },
        el(
          "div",
          { class: "card-text" },
          el("h3", { class: "card-title", text: art.title }),
          art.summary ? el("p", { class: "card-excerpt", text: art.summary }) : null
        ),
        thumbEl
      ),
      el(
        "div",
        { class: "card-bottom" },
        el("span", {
          class: "cat-pill",
          style: { color: cat.color, background: cat.bg },
          text: cat.shortLabel
        }),
        art.severity === "critical" ? el("span", { class: "sev-badge", text: "Critical" }) : null,
        art.cves?.slice(0, 2).map((cve) => el("span", { class: "cve-pill", text: cve })),
        el(
          "div",
          { class: "card-actions" },
          el(
            "button",
            {
              class: "card-mini-btn play-vito",
              type: "button",
              title: isSpeaking && vitoSnap.status === "speaking" ? "Pause Vito" : "Listen with Vito",
              onClick: (ev) => {
                ev.stopPropagation();
                if (isSpeaking) vito.togglePause();
                else selectArticle(art.id, { autoSpeak: true });
              }
            },
            icon(isSpeaking && vitoSnap.status === "speaking" ? "pause" : "play", 13)
          ),
          el(
            "button",
            {
              class: `card-mini-btn${isSaved ? " saved" : ""}`,
              type: "button",
              title: isSaved ? "Remove bookmark" : "Save bookmark",
              onClick: (ev) => {
                ev.stopPropagation();
                toggleSave(art.id);
              }
            },
            icon(isSaved ? "bookmarkFilled" : "bookmark", 13)
          )
        )
      )
    );

    els.feedList.appendChild(card);
  }

  if (filtered.length > state.visibleLimit) {
    const remaining = filtered.length - state.visibleLimit;
    els.feedList.appendChild(
      el("button", {
        class: "load-more-btn",
        type: "button",
        text: `Load ${Math.min(PAGE_SIZE, remaining)} more (${remaining} remaining)`,
        onClick: () => {
          state.visibleLimit += PAGE_SIZE;
          renderFeed();
        }
      })
    );
  }
}

function renderWelcome() {
  const unread = state.articles.reduce((acc, a) => acc + (state.readIds.has(a.id) ? 0 : 1), 0);
  const todayCount = state.articles.filter((a) => isWithinHours(a.publishedAt, 24)).length;
  const cveCount = state.articles.filter((a) => (a.cves || []).length > 0).length;
  const activeSources = state.feeds.filter((f) => f.enabled !== false).length;

  els.readerStatusBadge.textContent = "Overview";
  els.readerStatusBadge.className = "reader-status-badge";
  els.btnSaveArticle.classList.add("hidden");
  els.btnCopyLink.classList.add("hidden");
  els.btnOpenExternal.classList.add("hidden");
  els.btnRefetchArticle.classList.add("hidden");

  const welcome = el(
    "div",
    { class: "welcome-view" },
    el(
      "div",
      { class: "welcome-hero" },
      el("h2", { text: "Your Hacking, AI & Security Newsroom" }),
      el("p", {
        text: "Stories are fetched live from top infosec blogs, threat intel teams, vulnerability advisories, and AI research labs—automatically sorted from newest to oldest and categorized for fast triage. Click any story to read it cleanly or let Vito read it aloud."
      }),
      el(
        "div",
        { class: "welcome-actions" },
        el(
          "button",
          {
            class: "btn btn-vito",
            type: "button",
            onClick: startBriefingFromCurrentView
          },
          icon("headphones", 15),
          "Start Vito Briefing"
        ),
        el(
          "button",
          {
            class: "btn btn-ghost",
            type: "button",
            onClick: openVoiceSettingsModal
          },
          icon("mic", 14),
          `Voice: ${vito.getSelectedVoiceName()}`
        ),
        el(
          "button",
          {
            class: "btn btn-ghost",
            type: "button",
            onClick: openFeedsManagerModal
          },
          icon("rss", 14),
          `Manage ${activeSources} Sources`
        )
      )
    ),
    el(
      "div",
      { class: "stats-grid" },
      el("div", { class: "stat-card" }, el("strong", { text: String(state.articles.length) }), el("span", { text: "Total Cached Stories" })),
      el("div", { class: "stat-card" }, el("strong", { style: { color: "var(--accent)" }, text: String(todayCount) }), el("span", { text: "Published Last 24h" })),
      el("div", { class: "stat-card" }, el("strong", { style: { color: "var(--warn)" }, text: String(cveCount) }), el("span", { text: "Articles with CVEs" })),
      el("div", { class: "stat-card" }, el("strong", { text: String(unread) }), el("span", { text: "Unread Items" }))
    ),
    el(
      "div",
      { style: { fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.6" } },
      "Shortcuts: ",
      el("strong", { text: "Space" }), " play/pause Vito · ",
      el("strong", { text: "J / K" }), " next/previous story · ",
      el("strong", { text: "[ / ]" }), " previous/next sentence · ",
      el("strong", { text: "S" }), " bookmark · ",
      el("strong", { text: "R" }), " refresh feeds"
    )
  );

  els.readerContent.replaceChildren(welcome);
}

function renderReader() {
  const art = getSelectedArticle();
  if (!art) {
    renderWelcome();
    return;
  }

  const isSaved = state.savedIds.has(art.id);
  const safeUrl = sanitizeHttpUrl(art.link);
  const cat = getCategory(art.category);
  const fullPlain = blocksToPlainText(state.currentBlocks);
  const readMins = estimateReadMinutes(fullPlain || art.content || art.summary);
  const listenMins = estimateListenMinutes(fullPlain || art.content || art.summary, state.settings.vitoRate);
  const vitoSnap = vito.getSnapshot();
  const isThisPlaying = vitoSnap.articleId === art.id && vitoSnap.status === "speaking";
  const isThisPaused = vitoSnap.articleId === art.id && vitoSnap.status === "paused";

  els.btnSaveArticle.classList.remove("hidden");
  els.btnSaveArticle.replaceChildren(icon(isSaved ? "bookmarkFilled" : "bookmark", 15));
  els.btnSaveArticle.classList.toggle("active", isSaved);
  els.btnCopyLink.classList.remove("hidden");
  els.btnRefetchArticle.classList.remove("hidden");
  els.btnRefetchArticle.classList.toggle("spinning", state.fetchingArticle);
  if (safeUrl) {
    els.btnOpenExternal.classList.remove("hidden");
    els.btnOpenExternal.href = safeUrl;
  } else {
    els.btnOpenExternal.classList.add("hidden");
  }

  if (state.fetchingArticle) {
    els.readerStatusBadge.textContent = "Loading full article…";
    els.readerStatusBadge.className = "reader-status-badge";
  } else if (state.currentIsFull) {
    els.readerStatusBadge.textContent = "Full readable article";
    els.readerStatusBadge.className = "reader-status-badge full";
  } else {
    els.readerStatusBadge.textContent = state.currentReason || "Feed summary";
    els.readerStatusBadge.className = "reader-status-badge";
  }

  const coverUrl = sanitizeHttpUrl(state.currentImage || art.image);
  const coverEl = coverUrl
    ? el("img", {
        class: "reader-cover",
        src: coverUrl,
        alt: "",
        referrerpolicy: "no-referrer"
      })
    : null;
  if (coverEl) {
    coverEl.addEventListener("error", () => coverEl.remove());
  }

  const bodyEl = el("div", {
    class: `reader-body${state.settings.fontFamily === "serif" ? " serif" : ""}`,
    style: { "--reader-font-size": `${state.settings.fontSize || 16}px` }
  });

  if (state.currentBlocks.length === 0) {
    bodyEl.appendChild(
      el("p", {
        class: "reader-block",
        text: "No article text was included in this RSS item. Click 'Open original' to read it directly on the publisher's site."
      })
    );
  } else {
    state.currentBlocks.forEach((b, idx) => {
      const active =
        vitoSnap.articleId === art.id &&
        vitoSnap.status !== "idle" &&
        vitoSnap.currentBlockIndex === idx;
      const tag =
        b.type === "code" ? "pre" :
        b.type === "h2" ? "h2" :
        b.type === "h3" ? "h3" :
        b.type === "blockquote" ? "blockquote" : "p";
      bodyEl.appendChild(
        el(tag, {
          class: `reader-block block-${b.type}${active ? " tts-active" : ""}`,
          dataset: { blockIdx: idx },
          title: "Click to have Vito start reading from here",
          text: b.text,
          onClick: () => {
            if (vito.article?.id === art.id && vito.status !== "idle") {
              vito.jumpToBlock(idx);
            } else {
              vito.speakArticleFromBlock(art, state.currentBlocks, idx);
            }
          }
        })
      );
    });
  }

  const secTags = (art.categories || []).slice(1).map((cid) => {
    const sc = getCategory(cid);
    return el("span", {
      class: "cat-pill",
      style: { color: sc.color, background: sc.bg },
      text: sc.shortLabel
    });
  });

  const articleNode = el(
    "article",
    { class: "reader-article" },
    el(
      "div",
      { class: "reader-meta-top" },
      el("span", { class: "cat-pill", style: { color: cat.color, background: cat.bg }, text: cat.label }),
      secTags,
      art.severity === "critical" ? el("span", { class: "sev-badge", text: "Critical" }) : null,
      (art.cves || []).map((c) => el("span", { class: "cve-pill", text: c }))
    ),
    el("h1", { class: "reader-title", text: art.title }),
    el(
      "div",
      { class: "reader-byline" },
      el("strong", { text: art.sourceName }),
      art.author ? el("span", { text: `By ${art.author}` }) : null,
      el("span", { text: formatExactDateTime(art.publishedAt) }),
      el("span", { text: `${readMins} min read` }),
      el("span", { text: `~${listenMins} min audio` })
    ),
    el(
      "div",
      { class: "reader-vito-cta" },
      el(
        "div",
        { class: "reader-vito-info" },
        el("div", { class: "vito-avatar", text: "V" }),
        el(
          "div",
          {},
          el("strong", { text: isThisPlaying ? "Vito is reading this article" : isThisPaused ? "Vito is paused" : "Listen with Vito" }),
          el("span", { text: `${vito.getSelectedVoiceName()} · Click any paragraph below to jump` })
        )
      ),
      el(
        "button",
        {
          class: "btn btn-vito",
          type: "button",
          onClick: () => {
            if (isThisPlaying || isThisPaused) vito.togglePause();
            else vito.speakArticle(art, state.currentBlocks, 0);
          }
        },
        icon(isThisPlaying ? "pause" : "play", 13),
        isThisPlaying ? "Pause Vito" : isThisPaused ? "Resume Vito" : "Play"
      )
    ),
    coverEl,
    bodyEl,
    el(
      "div",
      { class: "reader-note" },
      el("span", {
        text: state.currentIsFull
          ? `Extracted clean reading view from ${art.sourceName}.`
          : `Showing RSS summary (${state.currentReason || "full page unavailable"}).`
      }),
      safeUrl
        ? el(
            "a",
            { class: "btn btn-ghost", href: safeUrl, target: "_blank", rel: "noopener noreferrer", style: { height: "30px" } },
            "Read on publisher site",
            icon("external", 13)
          )
        : null
    )
  );

  els.readerContent.replaceChildren(articleNode);
}

async function selectArticle(id, { autoSpeak = false, forceFetch = false } = {}) {
  const art = state.articles.find((a) => a.id === id);
  if (!art) return;

  state.selectedId = art.id;
  state.currentBlocks = rssContentToBlocks(art);
  state.currentIsFull = false;
  state.currentReason = "Feed summary";
  state.currentImage = art.image || "";

  if (!state.readIds.has(art.id)) {
    state.readIds.add(art.id);
    saveReadIds(state.readIds);
  }

  renderSidebar();
  renderFeed();
  renderReader();
  els.readerScroll.scrollTop = 0;

  if (autoSpeak) {
    vito.speakArticle(art, state.currentBlocks, 0);
  }

  if (state.settings.autoFetchFullArticle !== false || forceFetch) {
    state.fetchingArticle = true;
    renderReader();
    const res = await fetchFullArticleBlocks(art);
    // Guard against user switching articles while fetch was in-flight
    if (state.selectedId === art.id) {
      state.fetchingArticle = false;
      state.currentBlocks = res.blocks;
      state.currentIsFull = res.isFull;
      state.currentReason = res.reason;
      state.currentImage = res.image || art.image || "";
      renderReader();
      if (autoSpeak && res.isFull && vito.article?.id === art.id && vito.status === "speaking" && vito.currentIndex <= 0) {
        vito.speakArticle(art, state.currentBlocks, 0);
      }
    }
  }
}

async function toggleSave(id) {
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
    showToast("Removed from bookmarks");
  } else {
    state.savedIds.add(id);
    showToast("Saved to bookmarks");
  }
  await saveSavedIds(state.savedIds);
  renderSidebar();
  renderFeed();
  if (state.selectedId === id) renderReader();
}

function startBriefingFromCurrentView() {
  const list = getFilteredArticles();
  if (list.length === 0) {
    showToast("No articles available to brief.");
    return;
  }
  vito.speakBriefing(list, 12);
  showToast(`Vito Briefing started (${Math.min(12, list.length)} newest stories)`);
}

async function handleRefreshAll() {
  if (state.refreshing) return;
  state.refreshing = true;
  els.btnRefresh.classList.add("spinning");
  els.refreshProgress.classList.remove("hidden");
  els.refreshStatusText.textContent = "Connecting to sources…";
  els.refreshProgressFill.style.width = "4%";

  try {
    const res = await fetchAllFeeds({
      trigger: "app",
      onProgress: ({ completed, total, feedName }) => {
        const pct = Math.round((completed / Math.max(1, total)) * 100);
        els.refreshProgressFill.style.width = `${pct}%`;
        els.refreshStatusText.textContent = `${completed}/${total} · ${feedName}`;
      }
    });
    state.articles = res.articles;
    state.feedHealth = res.feedHealth;
    state.lastUpdated = res.lastUpdated;
    populateSourceDropdown();
    renderSidebar();
    renderFeed();
    if (!state.selectedId) renderWelcome();
    showToast(
      `Synced ${res.okCount}/${res.totalFeeds} feeds · ${res.newCount} new ${res.newCount === 1 ? "story" : "stories"}`
    );
  } catch (err) {
    showToast(`Refresh error: ${err?.message || "Unknown"}`);
  } finally {
    state.refreshing = false;
    els.btnRefresh.classList.remove("spinning");
    setTimeout(() => els.refreshProgress.classList.add("hidden"), 900);
  }
}

/* ---- Modals ---- */
function openModal(titleText, bodyNode, footerNodes = [], titleIcon = "settings") {
  els.modalTitle.replaceChildren(icon(titleIcon, 17), titleText);
  els.modalBody.replaceChildren(bodyNode);
  els.modalFooter.replaceChildren(...footerNodes.filter(Boolean));
  els.modalBackdrop.classList.remove("hidden");
}

function closeModal() {
  els.modalBackdrop.classList.add("hidden");
}

function openVoiceSettingsModal() {
  const voices = vito.refreshVoices();
  const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "14px" } });

  const voiceSelect = el("select", { class: "select-input" });
  const autoOption = el("option", {
    value: "",
    text: `Auto-select best male voice (${voices[0]?.name || "System Default"})`
  });
  voiceSelect.appendChild(autoOption);

  for (const v of voices) {
    const tag = v.isMale ? " [Male]" : "";
    const opt = el("option", {
      value: v.voiceURI,
      text: `${v.name} — ${v.lang}${tag}`
    });
    voiceSelect.appendChild(opt);
  }
  voiceSelect.value = state.settings.vitoVoiceURI || "";

  voiceSelect.addEventListener("change", async () => {
    state.settings = await saveSettings({ vitoVoiceURI: voiceSelect.value });
    vito.updateSettings(state.settings);
    updateVitoMiniLabel();
    if (getSelectedArticle()) renderReader();
  });

  const pitchVal = el("span", { text: Number(state.settings.vitoPitch).toFixed(2) });
  const pitchSlider = el("input", {
    class: "range-input",
    type: "range",
    min: "0.70",
    max: "1.15",
    step: "0.02",
    value: String(state.settings.vitoPitch),
    onInput: () => {
      pitchVal.textContent = Number(pitchSlider.value).toFixed(2);
      vito.setPitch(Number(pitchSlider.value));
    },
    onChange: async () => {
      state.settings = await saveSettings({ vitoPitch: Number(pitchSlider.value) });
    }
  });

  const rateVal = el("span", { text: `${Number(state.settings.vitoRate).toFixed(2)}×` });
  const rateSlider = el("input", {
    class: "range-input",
    type: "range",
    min: "0.70",
    max: "1.90",
    step: "0.05",
    value: String(state.settings.vitoRate),
    onInput: () => {
      const val = Number(rateSlider.value);
      rateVal.textContent = `${val.toFixed(2)}×`;
      vito.settings.vitoRate = val;
      syncQuickRateSelect(val);
    },
    onChange: async () => {
      state.settings = await saveSettings({ vitoRate: Number(rateSlider.value) });
      vito.updateSettings(state.settings);
    }
  });

  const volVal = el("span", { text: `${Math.round(Number(state.settings.vitoVolume) * 100)}%` });
  const volSlider = el("input", {
    class: "range-input",
    type: "range",
    min: "0",
    max: "1",
    step: "0.05",
    value: String(state.settings.vitoVolume),
    onInput: () => {
      volVal.textContent = `${Math.round(Number(volSlider.value) * 100)}%`;
      vito.setVolume(Number(volSlider.value));
    },
    onChange: async () => {
      state.settings = await saveSettings({ vitoVolume: Number(volSlider.value) });
    }
  });

  const makeToggle = (label, desc, key) => {
    const chk = el("input", {
      type: "checkbox",
      checked: Boolean(state.settings[key]),
      style: { width: "17px", height: "17px", accentColor: "var(--vito)", cursor: "pointer" },
      onChange: async () => {
        state.settings = await saveSettings({ [key]: chk.checked });
        vito.updateSettings(state.settings);
      }
    });
    return el("label", { class: "toggle-row", style: { cursor: "pointer" } }, el("div", {}, el("strong", { text: label }), el("span", { text: desc })), chk);
  };

  body.append(
    el(
      "div",
      { class: "field-group" },
      el("label", { class: "field-label", text: "Vito's Voice (Male Voices Ranked First)" }),
      voiceSelect,
      el("span", {
        class: "field-hint",
        text: "Tip: On Windows, you can install even more natural male voices in Settings → Time & Language → Speech → Manage voices."
      })
    ),
    el("div", { class: "field-group" }, el("div", { class: "field-label" }, el("span", { text: "Tone / Pitch (lower = deeper male timbre)" }), pitchVal), pitchSlider),
    el("div", { class: "field-group" }, el("div", { class: "field-label" }, el("span", { text: "Speaking Speed" }), rateVal), rateSlider),
    el("div", { class: "field-group" }, el("div", { class: "field-label" }, el("span", { text: "Volume" }), volVal), volSlider),
    makeToggle("Auto-play next article", "Vito moves smoothly to the next newest story when finished.", "vitoAutoNext"),
    makeToggle("Pronounce security & AI acronyms cleanly", "Expands CVE-2026-1234, 0-day, RCE, XSS, PoC, LLM, CISA for natural speech.", "vitoPronounceTech"),
    makeToggle("Skip code blocks when reading", "Avoids reading raw scripts and shell commands out loud.", "vitoSkipCode"),
    makeToggle("Read source & headline first", "Introduces each article with its publication and title.", "vitoReadTitleFirst"),
    makeToggle("Auto-fetch full readable article", "Loads the full clean story body when you click an article.", "autoFetchFullArticle")
  );

  const testBtn = el(
    "button",
    { class: "btn btn-vito", type: "button", onClick: () => vito.speakSample() },
    icon("volume", 14),
    "Test Vito's Voice"
  );
  const doneBtn = el("button", { class: "btn btn-ghost", type: "button", text: "Done", onClick: closeModal });
  openModal("Vito Voice & Reader Settings", body, [testBtn, doneBtn], "mic");
}

function openFeedsManagerModal() {
  const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "15px" } });

  // General refresh & alert settings
  const refreshSel = el(
    "select",
    {
      class: "select-input",
      onChange: async () => {
        state.settings = await saveSettings({ refreshIntervalMin: Number(refreshSel.value) });
        chrome.runtime.sendMessage({ type: "SYNC_ALARM" });
        showToast("Auto-refresh interval updated");
      }
    },
    el("option", { value: "0", text: "Manual only" }),
    el("option", { value: "15", text: "Every 15 minutes" }),
    el("option", { value: "30", text: "Every 30 minutes" }),
    el("option", { value: "60", text: "Every hour" }),
    el("option", { value: "120", text: "Every 2 hours" })
  );
  refreshSel.value = String(state.settings.refreshIntervalMin ?? 30);

  const notifChk = el("input", {
    type: "checkbox",
    checked: Boolean(state.settings.notifyCritical),
    style: { width: "16px", height: "16px", accentColor: "var(--accent)", cursor: "pointer" },
    onChange: async () => {
      state.settings = await saveSettings({ notifyCritical: notifChk.checked });
    }
  });

  // Add custom RSS form
  const nameIn = el("input", { class: "text-input", placeholder: "Source name (e.g. Trail Blog)" });
  const urlIn = el("input", { class: "text-input", placeholder: "https://example.com/feed.xml" });
  const catIn = el("select", { class: "select-input" });
  for (const c of CATEGORIES) catIn.appendChild(el("option", { value: c.id, text: c.label }));
  const addStatus = el("div", { class: "field-hint", text: "" });

  const listWrap = el("div", { class: "feed-manager-list" });
  const renderFeedRows = () => {
    listWrap.replaceChildren();
    for (const f of state.feeds) {
      const h = state.feedHealth[f.id];
      const dotCls = h?.status === "ok" ? "ok" : h?.status === "error" ? "error" : "";
      const metaText = h
        ? h.status === "ok"
          ? `${h.count} items · ${h.latencyMs}ms · ${f.url}`
          : `Error: ${h.error} · ${f.url}`
        : f.url;

      const chk = el("input", {
        type: "checkbox",
        checked: f.enabled !== false,
        style: { accentColor: "var(--accent)", cursor: "pointer" },
        onChange: async () => {
          f.enabled = chk.checked;
          await saveFeeds(state.feeds);
        }
      });

      listWrap.appendChild(
        el(
          "div",
          { class: "feed-row" },
          chk,
          el("span", { class: `health-dot ${dotCls}`, title: h?.status === "error" ? h.error : "Feed status" }),
          el("div", { class: "feed-row-info" }, el("strong", { text: f.name }), el("span", { text: metaText })),
          el(
            "button",
            {
              class: "icon-btn",
              type: "button",
              title: "Remove feed",
              onClick: async () => {
                state.feeds = state.feeds.filter((x) => x.id !== f.id);
                await saveFeeds(state.feeds);
                renderFeedRows();
              }
            },
            icon("trash", 14)
          )
        )
      );
    }
  };

  const addBtn = el(
    "button",
    {
      class: "btn btn-primary",
      type: "button",
      style: { height: "36px" },
      onClick: async () => {
        const url = sanitizeHttpUrl(urlIn.value);
        if (!url) {
          addStatus.textContent = "Enter a valid https:// or http:// RSS/Atom URL.";
          return;
        }
        const name = nameIn.value.trim() || new URL(url).hostname;
        addStatus.textContent = "Testing feed…";
        addBtn.disabled = true;
        try {
          const testFeed = {
            id: `custom_${hashString(url)}`,
            name,
            url,
            siteUrl: new URL(url).origin,
            defaultCategory: catIn.value,
            group: "Custom Feeds",
            enabled: true
          };
          const res = await testSingleFeed(testFeed);
          if (state.feeds.some((x) => x.url.toLowerCase() === url.toLowerCase())) {
            addStatus.textContent = "That feed URL is already in your list.";
          } else {
            state.feeds.unshift(testFeed);
            await saveFeeds(state.feeds);
            nameIn.value = "";
            urlIn.value = "";
            addStatus.textContent = `Added! Found ${res.count} items (e.g. "${res.sampleTitle.slice(0, 48)}…").`;
            renderFeedRows();
          }
        } catch (err) {
          addStatus.textContent = `Could not parse feed: ${err?.message || "Invalid RSS/Atom"}`;
        } finally {
          addBtn.disabled = false;
        }
      }
    },
    icon("plus", 14),
    "Test & Add"
  );

  // Import/export OPML
  const fileIn = el("input", {
    type: "file",
    accept: ".opml,.xml",
    class: "hidden",
    onChange: async () => {
      const file = fileIn.files?.[0];
      if (!file) return;
      const xml = await file.text();
      const imported = parseOpmlXml(xml);
      let added = 0;
      for (const imp of imported) {
        if (!state.feeds.some((f) => f.url.toLowerCase() === imp.url.toLowerCase())) {
          state.feeds.push({ ...imp, id: `opml_${hashString(imp.url)}`, group: "Imported", enabled: true });
          added++;
        }
      }
      await saveFeeds(state.feeds);
      renderFeedRows();
      showToast(`Imported ${added} new feed${added === 1 ? "" : "s"} from OPML`);
      fileIn.value = "";
    }
  });

  const exportOpml = () => {
    const outlines = state.feeds
      .map(
        (f) =>
          `    <outline text="${escapeXml(f.name)}" title="${escapeXml(f.name)}" type="rss" xmlUrl="${escapeXml(f.url)}" htmlUrl="${escapeXml(f.siteUrl || "")}"/>`
      )
      .join("\n");
    const opml = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head><title>NewsVito Subscriptions</title></head>\n  <body>\n${outlines}\n  </body>\n</opml>\n`;
    const blob = new Blob([opml], { type: "text/xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "newsvito-feeds.opml";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  renderFeedRows();

  body.append(
    el(
      "div",
      { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" } },
      el("div", { class: "field-group" }, el("label", { class: "field-label", text: "Background Auto-Refresh" }), refreshSel),
      el("label", { class: "toggle-row", style: { cursor: "pointer", alignSelf: "end" } }, el("div", {}, el("strong", { text: "Critical Alerts" }), el("span", { text: "Desktop ping on active zero-days" })), notifChk)
    ),
    el(
      "div",
      { class: "field-group" },
      el("label", { class: "field-label", text: "Add Custom RSS / Atom Feed" }),
      el("div", { class: "form-grid" }, nameIn, urlIn, addBtn),
      el("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, el("span", { class: "field-hint", text: "Default category:" }), catIn),
      addStatus
    ),
    el("div", { class: "field-label", text: `Subscribed Sources (${state.feeds.length})` }),
    listWrap,
    fileIn
  );

  const footerLeft = el(
    "div",
    { style: { display: "flex", gap: "7px", flexWrap: "wrap" } },
    el("button", { class: "btn btn-ghost", type: "button", onClick: () => fileIn.click() }, icon("upload", 13), "Import OPML"),
    el("button", { class: "btn btn-ghost", type: "button", onClick: exportOpml }, icon("download", 13), "Export OPML"),
    el(
      "button",
      {
        class: "btn btn-ghost",
        type: "button",
        onClick: async () => {
          state.feeds = await resetDefaultFeeds();
          state.feedHealth = {};
          renderFeedRows();
          showToast("Restored 35 default feeds");
        }
      },
      "Reset Defaults"
    )
  );
  const closeBtn = el("button", { class: "btn btn-primary", type: "button", text: "Done", onClick: closeModal });
  openModal("Sources & Feed Manager", body, [footerLeft, closeBtn], "rss");
}

function syncQuickRateSelect(rate) {
  const valStr = String(Number(rate) || 1);
  const exists = [...els.vitoRateQuick.options].some((o) => Number(o.value) === Number(rate));
  if (!exists) {
    const customOpt = el("option", { value: valStr, text: `${Number(rate).toFixed(2)}×` });
    els.vitoRateQuick.appendChild(customOpt);
  }
  const match = [...els.vitoRateQuick.options].find((o) => Number(o.value) === Number(rate));
  if (match) els.vitoRateQuick.value = match.value;
}

function updateVitoMiniLabel() {
  const voice = vito.getSelectedVoiceName();
  els.vitoMiniLabel.textContent = `Vito · ${voice}`;
}

/* ---- Vito TTS subscriptions ---- */
vito.onBriefingArticleChange = (art) => {
  selectArticle(art.id, { autoSpeak: false });
};

vito.onArticleFinished = (finished) => {
  const list = getFilteredArticles();
  const idx = list.findIndex((a) => a.id === finished?.id);
  if (idx !== -1 && idx + 1 < list.length) {
    selectArticle(list[idx + 1].id, { autoSpeak: true });
  }
};

vito.subscribe((snap) => {
  updateVitoMiniLabel();
  if (snap.errorMessage && snap.status !== "idle") {
    showToast(snap.errorMessage, 3200);
  }

  if (snap.status === "idle") {
    els.vitoDock.classList.add("hidden");
    els.vitoEqBars.classList.remove("active");
  } else {
    els.vitoDock.classList.remove("hidden");
    els.vitoEqBars.classList.toggle("active", snap.status === "speaking");
    els.vitoPlayPauseBtn.replaceChildren(icon(snap.status === "speaking" ? "pause" : "play", 16));
    els.vitoNowTitle.textContent = snap.articleTitle || "Vito";
    const modeLabel =
      snap.mode === "briefing"
        ? `Briefing ${snap.briefingIndex + 1}/${snap.briefingTotal} · `
        : snap.mode === "sample"
          ? "Preview · "
          : "";
    els.vitoNowSub.textContent = `Vito (${snap.voiceName}) · ${modeLabel}${snap.currentIndex + 1}/${snap.totalSegments}`;
    const pct = snap.totalSegments > 0 ? ((snap.currentIndex + 1) / snap.totalSegments) * 100 : 0;
    els.vitoProgressFill.style.width = `${pct}%`;
    els.vitoAutoNextBtn.classList.toggle("active", Boolean(state.settings.vitoAutoNext));
  }

  // Live highlight active paragraph inside reader
  if (state.selectedId && snap.articleId === state.selectedId) {
    for (const node of els.readerContent.querySelectorAll(".reader-block")) {
      const idx = Number(node.dataset.blockIdx);
      const active = snap.status !== "idle" && idx === snap.currentBlockIndex;
      node.classList.toggle("tts-active", active);
      if (active) {
        node.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }
  // Sync speaking state on feed card
  for (const card of els.feedList.querySelectorAll(".article-card")) {
    card.classList.toggle("speaking", snap.status !== "idle" && card.dataset.articleId === snap.articleId);
  }
});

/* ---- Wire Events ---- */
els.btnRefresh.addEventListener("click", handleRefreshAll);
els.btnBriefing.addEventListener("click", startBriefingFromCurrentView);
els.btnManageFeeds.addEventListener("click", openFeedsManagerModal);
els.btnVoiceSettings.addEventListener("click", openVoiceSettingsModal);
els.btnVitoStatus.addEventListener("click", openVoiceSettingsModal);
els.vitoDockSettingsBtn.addEventListener("click", openVoiceSettingsModal);

els.btnThemeToggle.addEventListener("click", async () => {
  const nextTheme = state.settings.theme === "light" ? "dark" : "light";
  state.settings = await saveSettings({ theme: nextTheme });
  updateThemeButton();
});

els.btnMenuMobile.addEventListener("click", () => {
  els.sidebar.classList.toggle("open");
});

const handleResponsiveMenu = () => {
  els.btnMenuMobile.classList.toggle("hidden", window.innerWidth > 860);
};
window.addEventListener("resize", handleResponsiveMenu);
handleResponsiveMenu();

els.sortSelect.addEventListener("change", async () => {
  state.sortMode = els.sortSelect.value;
  state.settings = await saveSettings({ sortMode: state.sortMode });
  renderFeed();
});

els.searchInput.addEventListener(
  "input",
  debounce(() => {
    state.searchQuery = els.searchInput.value;
    els.btnClearSearch.classList.toggle("hidden", !state.searchQuery);
    state.visibleLimit = PAGE_SIZE;
    renderFeed();
  }, 140)
);
els.btnClearSearch.addEventListener("click", () => {
  els.searchInput.value = "";
  state.searchQuery = "";
  els.btnClearSearch.classList.add("hidden");
  renderFeed();
});

for (const chip of document.querySelectorAll(".filter-strip .chip")) {
  chip.addEventListener("click", () => {
    for (const c of document.querySelectorAll(".filter-strip .chip")) c.classList.remove("active");
    chip.classList.add("active");
    state.quickFilter = chip.dataset.filter;
    state.visibleLimit = PAGE_SIZE;
    renderFeed();
  });
}

els.sourceFilter.addEventListener("change", () => {
  state.sourceFilter = els.sourceFilter.value;
  state.visibleLimit = PAGE_SIZE;
  renderFeed();
});

els.btnMarkAllRead.addEventListener("click", async () => {
  const visible = getFilteredArticles();
  for (const a of visible) state.readIds.add(a.id);
  await saveReadIds(state.readIds);
  renderSidebar();
  renderFeed();
  showToast(`Marked ${visible.length} articles as read`);
});

els.btnRefetchArticle.addEventListener("click", () => {
  if (state.selectedId) selectArticle(state.selectedId, { forceFetch: true });
});
els.btnFontToggle.addEventListener("click", async () => {
  const next = state.settings.fontFamily === "serif" ? "sans" : "serif";
  state.settings = await saveSettings({ fontFamily: next });
  renderReader();
});
els.btnFontDec.addEventListener("click", async () => {
  const next = Math.max(13, (state.settings.fontSize || 16) - 1);
  state.settings = await saveSettings({ fontSize: next });
  renderReader();
});
els.btnFontInc.addEventListener("click", async () => {
  const next = Math.min(22, (state.settings.fontSize || 16) + 1);
  state.settings = await saveSettings({ fontSize: next });
  renderReader();
});
els.btnSaveArticle.addEventListener("click", () => {
  if (state.selectedId) toggleSave(state.selectedId);
});
els.btnCopyLink.addEventListener("click", async () => {
  const art = getSelectedArticle();
  if (!art?.link) return;
  try {
    await navigator.clipboard.writeText(art.link);
    showToast("Article URL copied");
  } catch {
    showToast("Could not copy URL");
  }
});

// Vito Dock Controls
els.vitoPlayPauseBtn.addEventListener("click", () => vito.togglePause());
els.vitoPrevBtn.addEventListener("click", () => vito.prevSentence());
els.vitoNextBtn.addEventListener("click", () => vito.nextSentence());
els.vitoStopBtn.addEventListener("click", () => vito.stop());
els.vitoProgressBar.addEventListener("click", (ev) => {
  const rect = els.vitoProgressBar.getBoundingClientRect();
  const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
  if (vito.segments.length > 0) {
    vito.jumpToIndex(Math.floor(frac * vito.segments.length));
  }
});
els.vitoRateQuick.addEventListener("change", async () => {
  const rate = Number(els.vitoRateQuick.value) || 1;
  state.settings = await saveSettings({ vitoRate: rate });
  vito.setRate(rate);
});
els.vitoAutoNextBtn.addEventListener("click", async () => {
  const next = !state.settings.vitoAutoNext;
  state.settings = await saveSettings({ vitoAutoNext: next });
  vito.updateSettings(state.settings);
  showToast(next ? "Vito auto-next enabled" : "Vito auto-next paused");
});

els.modalCloseBtn.addEventListener("click", closeModal);
els.modalBackdrop.addEventListener("click", (ev) => {
  if (ev.target === els.modalBackdrop) closeModal();
});

// Keyboard shortcuts
document.addEventListener("keydown", (ev) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    if (ev.key === "Escape") document.activeElement.blur();
    return;
  }
  if (!els.modalBackdrop.classList.contains("hidden")) {
    if (ev.key === "Escape") closeModal();
    return;
  }
  if (ev.key === " ") {
    ev.preventDefault();
    if (vito.status !== "idle") vito.togglePause();
    else if (state.selectedId) vito.speakArticle(getSelectedArticle(), state.currentBlocks, 0);
  } else if (ev.key === "j" || ev.key === "J") {
    const list = getFilteredArticles();
    const idx = list.findIndex((a) => a.id === state.selectedId);
    if (idx + 1 < list.length) selectArticle(list[idx + 1].id);
  } else if (ev.key === "k" || ev.key === "K") {
    const list = getFilteredArticles();
    const idx = list.findIndex((a) => a.id === state.selectedId);
    if (idx > 0) selectArticle(list[idx - 1].id);
  } else if (ev.key === "s" || ev.key === "S") {
    if (state.selectedId) toggleSave(state.selectedId);
  } else if (ev.key === "r" || ev.key === "R") {
    handleRefreshAll();
  } else if (ev.key === "[") {
    vito.prevSentence();
  } else if (ev.key === "]") {
    vito.nextSentence();
  }
});

// Deep-link messages from popup tab reuse
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "NAVIGATE") {
    if (msg.briefing) {
      if (msg.category) state.activeNav = msg.category;
      renderSidebar();
      renderFeed();
      startBriefingFromCurrentView();
    } else if (msg.article) {
      selectArticle(msg.article, { autoSpeak: msg.autoplay === "1" });
    }
  }
});

// Sync background auto-refresh changes live
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || state.refreshing) return;
  let dirty = false;
  if (changes[KEYS.ARTICLES]) {
    state.articles = changes[KEYS.ARTICLES].newValue || [];
    dirty = true;
  }
  if (changes[KEYS.FEED_HEALTH]) state.feedHealth = changes[KEYS.FEED_HEALTH].newValue || {};
  if (changes[KEYS.LAST_UPDATED]) {
    state.lastUpdated = Number(changes[KEYS.LAST_UPDATED].newValue) || 0;
    dirty = true;
  }
  if (dirty) {
    populateSourceDropdown();
    renderSidebar();
    renderFeed();
  }
});

async function init() {
  hydrateStaticIcons();
  const loaded = await loadAllState();
  state.articles = loaded.articles;
  state.readIds = loaded.readIds;
  state.savedIds = loaded.savedIds;
  state.feeds = loaded.feeds;
  state.feedHealth = loaded.feedHealth;
  state.settings = loaded.settings;
  state.lastUpdated = loaded.lastUpdated;
  state.sortMode = loaded.settings.sortMode || "newest";

  els.sortSelect.value = state.sortMode;
  syncQuickRateSelect(Number(state.settings.vitoRate) || 1);
  updateThemeButton();
  vito.updateSettings(state.settings);
  updateVitoMiniLabel();

  populateSourceDropdown();
  renderSidebar();
  renderFeed();
  renderWelcome();

  const params = new URLSearchParams(location.search);
  const articleParam = params.get("article");
  const autoplay = params.get("autoplay") === "1";
  const briefing = params.get("briefing") === "1";
  const catParam = params.get("category");

  if (state.articles.length === 0) {
    await handleRefreshAll();
  }

  if (briefing) {
    if (catParam) state.activeNav = catParam;
    renderSidebar();
    renderFeed();
    startBriefingFromCurrentView();
  } else if (articleParam && state.articles.some((a) => a.id === articleParam)) {
    selectArticle(articleParam, { autoSpeak: autoplay });
  }
}

init();
