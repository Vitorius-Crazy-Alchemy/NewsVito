/**
 * Storage layer backed by chrome.storage.local (shared across service worker, popup, side panel, and full app).
 */
import { DEFAULT_FEEDS } from "./feeds.js";

export const DEFAULT_SETTINGS = {
  theme: "dark",
  fontFamily: "sans",
  fontSize: 16,
  refreshIntervalMin: 30,
  maxArticles: 1000,
  autoFetchFullArticle: true,
  notifyCritical: false,
  sortMode: "newest",
  // Vito TTS voice settings (male voice persona)
  vitoVoiceURI: "",
  vitoRate: 1.0,
  vitoPitch: 0.92,
  vitoVolume: 1.0,
  vitoAutoNext: true,
  vitoSkipCode: true,
  vitoPronounceTech: true,
  vitoReadTitleFirst: true
};

export const KEYS = {
  ARTICLES: "nv_articles",
  READ_IDS: "nv_read_ids",
  SAVED_IDS: "nv_saved_ids",
  FEEDS: "nv_feeds",
  FEED_HEALTH: "nv_feed_health",
  SETTINGS: "nv_settings",
  LAST_UPDATED: "nv_last_updated",
  NOTIFIED_IDS: "nv_notified_ids",
  PENDING_ACTION: "nv_pending_action"
};

export async function getStorage(keys) {
  return chrome.storage.local.get(keys);
}

export async function setStorage(obj) {
  return chrome.storage.local.set(obj);
}

export async function loadSettings() {
  const data = await getStorage([KEYS.SETTINGS]);
  return { ...DEFAULT_SETTINGS, ...(data[KEYS.SETTINGS] || {}) };
}

export async function saveSettings(partial) {
  const current = await loadSettings();
  const next = { ...current, ...partial };
  await setStorage({ [KEYS.SETTINGS]: next });
  return next;
}

export async function loadFeeds() {
  const data = await getStorage([KEYS.FEEDS]);
  if (Array.isArray(data[KEYS.FEEDS]) && data[KEYS.FEEDS].length > 0) {
    return data[KEYS.FEEDS];
  }
  const cloned = DEFAULT_FEEDS.map((f) => ({ ...f }));
  await setStorage({ [KEYS.FEEDS]: cloned });
  return cloned;
}

export async function saveFeeds(feeds) {
  await setStorage({ [KEYS.FEEDS]: feeds });
  return feeds;
}

export async function resetDefaultFeeds() {
  const cloned = DEFAULT_FEEDS.map((f) => ({ ...f }));
  await setStorage({ [KEYS.FEEDS]: cloned, [KEYS.FEED_HEALTH]: {} });
  return cloned;
}

export async function loadAllState() {
  const data = await getStorage([
    KEYS.ARTICLES,
    KEYS.READ_IDS,
    KEYS.SAVED_IDS,
    KEYS.FEEDS,
    KEYS.FEED_HEALTH,
    KEYS.SETTINGS,
    KEYS.LAST_UPDATED
  ]);

  let feeds = data[KEYS.FEEDS];
  if (!Array.isArray(feeds) || feeds.length === 0) {
    feeds = DEFAULT_FEEDS.map((f) => ({ ...f }));
    await setStorage({ [KEYS.FEEDS]: feeds });
  }

  return {
    articles: Array.isArray(data[KEYS.ARTICLES]) ? data[KEYS.ARTICLES] : [],
    readIds: new Set(Array.isArray(data[KEYS.READ_IDS]) ? data[KEYS.READ_IDS] : []),
    savedIds: new Set(Array.isArray(data[KEYS.SAVED_IDS]) ? data[KEYS.SAVED_IDS] : []),
    feeds,
    feedHealth: data[KEYS.FEED_HEALTH] || {},
    settings: { ...DEFAULT_SETTINGS, ...(data[KEYS.SETTINGS] || {}) },
    lastUpdated: Number(data[KEYS.LAST_UPDATED]) || 0
  };
}

export async function saveReadIds(readSet) {
  // Cap history at 4000 IDs to keep storage compact
  const arr = [...readSet];
  const trimmed = arr.length > 4000 ? arr.slice(arr.length - 4000) : arr;
  await setStorage({ [KEYS.READ_IDS]: trimmed });
}

export async function saveSavedIds(savedSet) {
  await setStorage({ [KEYS.SAVED_IDS]: [...savedSet] });
}

export async function updateBadgeCount(articles, readIds) {
  try {
    const readSet = readIds instanceof Set ? readIds : new Set(readIds || []);
    const unread = (articles || []).reduce((acc, a) => acc + (readSet.has(a.id) ? 0 : 1), 0);
    const text = unread <= 0 ? "" : unread > 999 ? "999+" : String(unread);
    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({ color: "#0f766e" });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: "#f8fafc" });
    }
  } catch {
    // Badge API unavailable in some contexts — ignore safely
  }
}
