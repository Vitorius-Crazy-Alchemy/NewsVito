/**
 * NewsVito Brave Native Side Panel Controller.
 * Single-column feed + readable article view with persistent Vito male TTS.
 */
import { fetchFullArticleBlocks, rssContentToBlocks } from "./article-extractor.js";
import { CATEGORIES, getCategory } from "./categories.js";
import { sortArticles } from "./categorizer.js";
import { fetchAllFeeds } from "./fetcher.js";
import { KEYS, loadAllState, saveReadIds } from "./store.js";
import { icon } from "./ui-icons.js";
import {
  debounce,
  el,
  formatExactDateTime,
  formatRelativeTime,
  sanitizeHttpUrl
} from "./utils.js";
import { VitoTTS } from "./vito-tts.js";

const vito = new VitoTTS();

const state = {
  articles: [],
  readIds: new Set(),
  settings: {},
  category: "all",
  query: "",
  selectedArticle: null,
  blocks: [],
  isFull: false,
  refreshing: false
};

const els = {
  btnBack: document.getElementById("btnBack"),
  btnRefresh: document.getElementById("btnRefresh"),
  btnOpenFull: document.getElementById("btnOpenFull"),
  spControls: document.getElementById("spControls"),
  catSelect: document.getElementById("catSelect"),
  btnBriefing: document.getElementById("btnBriefing"),
  searchInput: document.getElementById("searchInput"),
  spView: document.getElementById("spView"),
  vitoBar: document.getElementById("vitoBar"),
  vitoFill: document.getElementById("vitoFill"),
  btnPlayPause: document.getElementById("btnPlayPause"),
  vitoTitle: document.getElementById("vitoTitle"),
  vitoMeta: document.getElementById("vitoMeta"),
  btnPrev: document.getElementById("btnPrev"),
  btnNext: document.getElementById("btnNext"),
  btnStop: document.getElementById("btnStop")
};

els.btnBack.appendChild(icon("back", 16));
els.btnRefresh.appendChild(icon("refresh", 15));
els.btnOpenFull.appendChild(icon("maximize", 15));
els.btnBriefing.append(icon("headphones", 13), "Vito");
els.btnPrev.appendChild(icon("prev", 13));
els.btnNext.appendChild(icon("next", 13));
els.btnStop.appendChild(icon("stop", 12));

function populateCategories() {
  els.catSelect.replaceChildren(el("option", { value: "all", text: "All News" }));
  for (const cat of CATEGORIES) {
    els.catSelect.appendChild(el("option", { value: cat.id, text: cat.label }));
  }
  els.catSelect.value = state.category;
}

function getFiltered() {
  let list = state.articles;
  if (state.category !== "all") {
    list = list.filter((a) => a.category === state.category || (a.categories || []).includes(state.category));
  }
  const q = state.query.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.summary || "").toLowerCase().includes(q) ||
        (a.sourceName || "").toLowerCase().includes(q) ||
        (a.cves || []).some((c) => c.toLowerCase().includes(q))
    );
  }
  return sortArticles(list, "newest");
}

function renderList() {
  els.btnBack.classList.add("hidden");
  els.spControls.classList.remove("hidden");
  const list = getFiltered();
  const wrap = el("div", { class: "sp-list" });

  if (list.length === 0) {
    wrap.appendChild(
      el(
        "div",
        { style: { padding: "28px 16px", textAlign: "center", color: "var(--text-muted)" } },
        state.refreshing ? "Loading feeds…" : "No matching stories found."
      )
    );
  } else {
    for (const art of list.slice(0, 80)) {
      const cat = getCategory(art.category);
      const isRead = state.readIds.has(art.id);
      wrap.appendChild(
        el(
          "div",
          {
            class: `sp-item${isRead ? " read" : ""}`,
            onClick: () => openArticle(art)
          },
          el(
            "div",
            { class: "sp-item-top" },
            !isRead ? el("span", { style: { width: "6px", height: "6px", borderRadius: "50%", background: "var(--accent)" } }) : null,
            el("span", { text: art.sourceName }),
            el("span", { class: "time", text: formatRelativeTime(art.publishedAt) })
          ),
          el("h3", { class: "sp-title", text: art.title }),
          el(
            "div",
            { class: "sp-item-bot" },
            el("span", {
              class: "cat-pill",
              style: { color: cat.color, background: cat.bg, fontSize: "10px", padding: "1px 6px" },
              text: cat.shortLabel
            }),
            art.cves?.length ? el("span", { class: "cve-pill", text: art.cves[0] }) : null,
            el(
              "button",
              {
                class: "icon-btn vito-active",
                type: "button",
                style: { marginLeft: "auto", width: "24px", height: "24px" },
                title: "Listen with Vito",
                onClick: (ev) => {
                  ev.stopPropagation();
                  openArticle(art, true);
                }
              },
              icon("play", 11)
            )
          )
        )
      );
    }
  }
  els.spView.replaceChildren(wrap);
}

async function openArticle(art, autoSpeak = false) {
  state.selectedArticle = art;
  state.blocks = rssContentToBlocks(art);
  state.isFull = false;

  if (!state.readIds.has(art.id)) {
    state.readIds.add(art.id);
    saveReadIds(state.readIds);
  }

  renderReader();
  if (autoSpeak) {
    vito.speakArticle(art, state.blocks, 0);
  }

  if (state.settings.autoFetchFullArticle !== false) {
    const res = await fetchFullArticleBlocks(art);
    if (state.selectedArticle?.id === art.id && res.blocks.length > 0) {
      state.blocks = res.blocks;
      state.isFull = res.isFull;
      renderReader();
      if (autoSpeak && vito.article?.id === art.id && vito.status === "speaking" && res.isFull) {
        // Restart cleanly only if still on the title intro
        if (vito.currentIndex <= 0) {
          vito.speakArticle(art, state.blocks, 0);
        }
      }
    }
  }
}

function renderReader() {
  const art = state.selectedArticle;
  if (!art) return renderList();
  els.btnBack.classList.remove("hidden");
  els.spControls.classList.add("hidden");

  const cat = getCategory(art.category);
  const safeUrl = sanitizeHttpUrl(art.link);
  const snap = vito.getSnapshot();

  const body = el("div", { class: "sp-body" });
  state.blocks.forEach((b, idx) => {
    const isActive = snap.articleId === art.id && snap.currentBlockIndex === idx && snap.status !== "idle";
    body.appendChild(
      el("div", {
        class: `sp-block block-${b.type}${isActive ? " tts-active" : ""}`,
        dataset: { blockIdx: idx },
        text: b.text,
        onClick: () => {
          if (vito.article?.id === art.id && vito.status !== "idle") {
            vito.jumpToBlock(idx);
          } else {
            vito.speakArticleFromBlock(art, state.blocks, idx);
          }
        }
      })
    );
  });

  const view = el(
    "div",
    { class: "sp-reader" },
    el("span", { class: "cat-pill", style: { color: cat.color, background: cat.bg }, text: cat.label }),
    el("h2", { class: "sp-reader-title", text: art.title }),
    el(
      "div",
      { class: "sp-reader-meta" },
      el("strong", { text: art.sourceName }),
      el("span", { text: formatExactDateTime(art.publishedAt) })
    ),
    el(
      "div",
      { class: "sp-reader-actions" },
      el(
        "button",
        {
          class: "btn btn-vito",
          type: "button",
          style: { height: "30px", fontSize: "12px" },
          onClick: () => {
            if (vito.article?.id === art.id && vito.status !== "idle") vito.togglePause();
            else vito.speakArticle(art, state.blocks, 0);
          }
        },
        icon(vito.article?.id === art.id && vito.status === "speaking" ? "pause" : "play", 12),
        vito.article?.id === art.id && vito.status === "speaking" ? "Pause Vito" : "Listen with Vito"
      ),
      safeUrl
        ? el(
            "a",
            {
              class: "btn btn-ghost",
              href: safeUrl,
              target: "_blank",
              rel: "noopener noreferrer",
              style: { height: "30px", fontSize: "12px" }
            },
            "Original",
            icon("external", 12)
          )
        : null
    ),
    body
  );

  els.spView.replaceChildren(view);
}

vito.onBriefingArticleChange = (art) => {
  state.selectedArticle = art;
  state.blocks = rssContentToBlocks(art);
  renderReader();
};

vito.onArticleFinished = (finished) => {
  const list = getFiltered();
  const idx = list.findIndex((a) => a.id === finished?.id);
  if (idx !== -1 && idx + 1 < list.length) {
    openArticle(list[idx + 1], true);
  }
};

vito.subscribe((snap) => {
  if (snap.status === "idle") {
    els.vitoBar.classList.add("hidden");
  } else {
    els.vitoBar.classList.remove("hidden");
    els.btnPlayPause.replaceChildren(icon(snap.status === "speaking" ? "pause" : "play", 13));
    els.vitoTitle.textContent = snap.articleTitle || "Vito";
    const pct = snap.totalSegments > 0 ? ((snap.currentIndex + 1) / snap.totalSegments) * 100 : 0;
    els.vitoFill.style.width = `${pct}%`;
    els.vitoMeta.textContent =
      snap.mode === "briefing"
        ? `Vito Briefing ${snap.briefingIndex + 1}/${snap.briefingTotal}`
        : `Vito · ${snap.currentIndex + 1}/${snap.totalSegments}`;
  }

  // Highlight active block if reading current article
  if (state.selectedArticle && snap.articleId === state.selectedArticle.id) {
    for (const node of els.spView.querySelectorAll(".sp-block")) {
      const idx = Number(node.dataset.blockIdx);
      const active = snap.status !== "idle" && idx === snap.currentBlockIndex;
      node.classList.toggle("tts-active", active);
      if (active) node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
});

els.btnBack.addEventListener("click", () => {
  state.selectedArticle = null;
  renderList();
});
els.btnRefresh.addEventListener("click", async () => {
  if (state.refreshing) return;
  state.refreshing = true;
  els.btnRefresh.classList.add("spinning");
  try {
    const res = await fetchAllFeeds({ trigger: "sidepanel" });
    state.articles = res.articles;
    if (!state.selectedArticle) renderList();
  } finally {
    state.refreshing = false;
    els.btnRefresh.classList.remove("spinning");
  }
});
els.btnOpenFull.addEventListener("click", () => {
  const url = state.selectedArticle
    ? chrome.runtime.getURL(`app.html?article=${encodeURIComponent(state.selectedArticle.id)}`)
    : chrome.runtime.getURL("app.html");
  chrome.tabs.create({ url });
});
els.catSelect.addEventListener("change", () => {
  state.category = els.catSelect.value;
  renderList();
});
els.searchInput.addEventListener(
  "input",
  debounce(() => {
    state.query = els.searchInput.value;
    renderList();
  }, 150)
);
els.btnBriefing.addEventListener("click", () => {
  const list = getFiltered();
  if (list.length) vito.speakBriefing(list, 10);
});
els.btnPlayPause.addEventListener("click", () => vito.togglePause());
els.btnPrev.addEventListener("click", () => vito.prevSentence());
els.btnNext.addEventListener("click", () => vito.nextSentence());
els.btnStop.addEventListener("click", () => vito.stop());

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[KEYS.ARTICLES]) {
    state.articles = changes[KEYS.ARTICLES].newValue || [];
    if (!state.selectedArticle) renderList();
  }
  if (changes[KEYS.READ_IDS]) state.readIds = new Set(changes[KEYS.READ_IDS].newValue || []);
  if (changes[KEYS.SETTINGS]) {
    state.settings = changes[KEYS.SETTINGS].newValue || {};
    document.documentElement.dataset.theme = state.settings.theme || "dark";
    vito.updateSettings(state.settings);
  }
});

async function init() {
  const loaded = await loadAllState();
  state.articles = sortArticles(loaded.articles, "newest");
  state.readIds = loaded.readIds;
  state.settings = loaded.settings;
  document.documentElement.dataset.theme = loaded.settings.theme || "dark";
  vito.updateSettings(loaded.settings);
  populateCategories();
  renderList();
}

init();
