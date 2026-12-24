/**
 * NewsVito MV3 Service Worker.
 * Handles periodic background feed fetching, unread badge updates, and notification clicks.
 */
import { fetchAllFeeds } from "./js/fetcher.js";
import { KEYS, getStorage, loadSettings, updateBadgeCount } from "./js/store.js";

const ALARM_NAME = "newsvito-auto-refresh";
let isRefreshing = false;

async function syncAlarm() {
  const settings = await loadSettings();
  await chrome.alarms.clear(ALARM_NAME);
  const mins = Number(settings.refreshIntervalMin) || 0;
  if (mins >= 5) {
    chrome.alarms.create(ALARM_NAME, {
      delayInMinutes: mins,
      periodInMinutes: mins
    });
  }
}

async function runBackgroundRefresh(trigger = "alarm") {
  if (isRefreshing) return { busy: true };
  isRefreshing = true;
  try {
    return await fetchAllFeeds({ trigger });
  } finally {
    isRefreshing = false;
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await syncAlarm();
  const data = await getStorage([KEYS.ARTICLES, KEYS.READ_IDS]);
  if (!Array.isArray(data[KEYS.ARTICLES]) || data[KEYS.ARTICLES].length === 0) {
    // Seed news immediately on first install so popup/reader feels alive right away
    runBackgroundRefresh("install");
  } else {
    await updateBadgeCount(data[KEYS.ARTICLES], data[KEYS.READ_IDS] || []);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await syncAlarm();
  const data = await getStorage([KEYS.ARTICLES, KEYS.READ_IDS, KEYS.LAST_UPDATED]);
  await updateBadgeCount(data[KEYS.ARTICLES] || [], data[KEYS.READ_IDS] || []);
  const ageMin = (Date.now() - (Number(data[KEYS.LAST_UPDATED]) || 0)) / 60000;
  if (ageMin > 20) {
    runBackgroundRefresh("startup");
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    runBackgroundRefresh("alarm");
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[KEYS.SETTINGS]) {
    syncAlarm();
  }
  if (changes[KEYS.ARTICLES] || changes[KEYS.READ_IDS]) {
    getStorage([KEYS.ARTICLES, KEYS.READ_IDS]).then((d) => {
      updateBadgeCount(d[KEYS.ARTICLES] || [], d[KEYS.READ_IDS] || []);
    });
  }
});

chrome.notifications.onClicked.addListener(async (notifId) => {
  if (!notifId.startsWith("nv_")) return;
  const articleId = notifId.slice(3);
  const url = chrome.runtime.getURL(`app.html?article=${encodeURIComponent(articleId)}`);
  await chrome.tabs.create({ url });
  chrome.notifications.clear(notifId);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return false;

  if (msg.type === "REFRESH_FEEDS") {
    runBackgroundRefresh("manual")
      .then((res) => sendResponse({ ok: true, result: res }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || "Refresh failed" }));
    return true;
  }

  if (msg.type === "SYNC_ALARM") {
    syncAlarm()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message }));
    return true;
  }

  return false;
});
