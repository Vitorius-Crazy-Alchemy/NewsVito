/**
 * NewsVito Compact Popup Controller.
 */
import { CATEGORIES, getCategory } from "./categories.js";
import { sortArticles } from "./categorizer.js";
import { fetchAllFeeds } from "./fetcher.js";
import { KEYS, loadAllState } from "./store.js";
import { icon } from "./ui-icons.js";
import {
  el,
  formatRelativeTime,
  sourceAccentHue,
  sourceMonogram
} from "./utils.js";

const state = {
  articles: [],
  readIds: new Set(),
  feeds: [],
  settings: {},
  lastUpdated: 0,
  category: "all",
  refreshing: false
};

const els = {
  btnRefresh: document.getElementById("btnRefresh"),
  btnSidePanel: document.getElementById("btnSidePanel"),
  btnOpenApp: document.getElementById("btnOpenApp"),
  btnBriefing: document.getElementById("btnBriefing"),
  catStrip: document.getElementById("catStrip"),
  articleList: document.getElementById("articleList"),
  footerStats: document.getElementById("footerStats"),
  footerUpdated: document.getElementById("footerUpdated"),
  popupSub: document.getElementById("popupSub")
};

els.btnRefresh.appendChild(icon("refresh", 16));
els.btnSidePanel.appendChild(icon("sidePanel", 16));
els.btnBriefing.append(icon("headphones", 14), "Vito Briefing");

if (!chrome.sidePanel?.open) {
  els.btnSidePanel.classList.add("hidden");
}

async function openReaderTab(params = {}) {
  const baseUrl = chrome.runtime.getURL("app.html");
  const query = new URLSearchParams(params).toString();
  const targetUrl = query ? `${baseUrl}?${query}` : baseUrl;

  try {
    const existing = await chrome.tabs.query({ url: `${baseUrl}*` });
    if (existing.length > 0) {
      const tab = existing[0];
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      if (params.article || params.briefing) {
        await chrome.tabs.sendMessage(tab.id, { type: "NAVIGATE", ...params });
      }
      window.close();
      return;
    }
  } catch {
    // Fall through to creating a new tab
  }

  await chrome.tabs.create({ url: targetUrl });
  window.close();
}

function renderCategories() {
  els.catStrip.replaceChildren();
  const items = [
    { id: "all", label: "All" },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel }))
  ];
  for (const item of items) {
    const btn = el("button", {
      class: `chip${state.category === item.id ? " active" : ""}`,
      type: "button",
      text: item.label,
      onClick: () => {
        state.category = item.id;
        renderCategories();
        renderList();
      }
    });
    els.catStrip.appendChild(btn);
  }
}

function getFiltered() {
  const base =
    state.category === "all"
      ? state.articles
      : state.articles.filter(
          (a) => a.category === state.category || (a.categories || []).includes(state.category)
        );
  return sortArticles(base, "newest");
}

function renderList() {
  const filtered = getFiltered();
  els.articleList.replaceChildren();

  if (filtered.length === 0) {
    const empty = el(
      "div",
      { class: "popup-empty" },
      icon("rss", 28),
      el("div", {
        text: state.refreshing
          ? "Fetching the latest hacking, AI & security feeds…"
          : state.articles.length === 0
            ? "No articles cached yet. Hit Refresh to pull all sources."
            : "No stories in this category yet."
      }),
      state.articles.length === 0 && !state.refreshing
        ? el(
            "button",
            {
              class: "btn btn-primary",
              type: "button",
              onClick: handleRefresh
            },
            "Fetch News Now"
          )
        : null
    );
    els.articleList.appendChild(empty);
  } else {
    for (const art of filtered.slice(0, 20)) {
      const cat = getCategory(art.category);
      const isRead = state.readIds.has(art.id);
      const hue = sourceAccentHue(art.sourceName);

      const card = el(
        "div",
        {
          class: `popup-item${isRead ? " read" : ""}`,
          onClick: () => openReaderTab({ article: art.id })
        },
        el(
          "div",
          { class: "popup-item-top" },
          !isRead ? el("span", { class: "unread-dot" }) : null,
          el("span", {
            class: "source-avatar",
            style: { width: "17px", height: "17px", fontSize: "8px", background: `hsl(${hue} 48% 36%)` },
            text: sourceMonogram(art.sourceName)
          }),
          el("span", { class: "popup-source", text: art.sourceName }),
          el("span", { class: "popup-time", text: formatRelativeTime(art.publishedAt) })
        ),
        el("h3", { class: "popup-title", text: art.title }),
        el(
          "div",
          { class: "popup-item-bot" },
          el("span", {
            class: "cat-pill",
            style: { color: cat.color, background: cat.bg, fontSize: "10px", padding: "1px 6px" },
            text: cat.shortLabel
          }),
          art.severity === "critical" ? el("span", { class: "sev-badge", text: "Critical" }) : null,
          art.cves?.length ? el("span", { class: "cve-pill", text: art.cves[0] }) : null,
          el(
            "button",
            {
              class: "popup-play",
              type: "button",
              title: "Listen with Vito",
              onClick: (ev) => {
                ev.stopPropagation();
                openReaderTab({ article: art.id, autoplay: "1" });
              }
            },
            icon("play", 9),
            "Vito"
          )
        )
      );
      els.articleList.appendChild(card);
    }
  }

  const unread = state.articles.reduce((acc, a) => acc + (state.readIds.has(a.id) ? 0 : 1), 0);
  const activeCount = state.feeds.filter((f) => f.enabled !== false).length;
  els.popupSub.textContent = `${unread} unread · ${activeCount} sources`;
  els.footerStats.textContent = `${filtered.length} shown · Newest first`;
  els.footerUpdated.textContent = state.lastUpdated
    ? `Updated ${formatRelativeTime(state.lastUpdated)}`
    : "Not synced yet";
}

async function handleRefresh() {
  if (state.refreshing) return;
  state.refreshing = true;
  els.btnRefresh.classList.add("spinning");
  renderList();
  try {
    const res = await fetchAllFeeds({ trigger: "popup" });
    state.articles = res.articles;
    state.lastUpdated = res.lastUpdated;
  } finally {
    state.refreshing = false;
    els.btnRefresh.classList.remove("spinning");
    renderList();
  }
}

els.btnRefresh.addEventListener("click", handleRefresh);
els.btnOpenApp.addEventListener("click", () => openReaderTab());
els.btnBriefing.addEventListener("click", () =>
  openReaderTab({ briefing: "1", category: state.category })
);
els.btnSidePanel.addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.windowId) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      window.close();
    }
  } catch {
    openReaderTab();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[KEYS.ARTICLES]) state.articles = changes[KEYS.ARTICLES].newValue || [];
  if (changes[KEYS.READ_IDS]) state.readIds = new Set(changes[KEYS.READ_IDS].newValue || []);
  if (changes[KEYS.LAST_UPDATED]) state.lastUpdated = Number(changes[KEYS.LAST_UPDATED].newValue) || 0;
  renderList();
});

async function init() {
  const loaded = await loadAllState();
  state.articles = sortArticles(loaded.articles, "newest");
  state.readIds = loaded.readIds;
  state.feeds = loaded.feeds;
  state.settings = loaded.settings;
  state.lastUpdated = loaded.lastUpdated;
  document.documentElement.dataset.theme = loaded.settings.theme || "dark";
  renderCategories();
  renderList();
  if (state.articles.length === 0) {
    handleRefresh();
  }
}

init();
