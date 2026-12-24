/**
 * Concurrent RSS/Atom feed fetcher with timeouts, deduplication, auto-categorization,
 * chronological sorting (newest -> oldest), and optional breaking-alert notifications.
 */
import { classifyArticle, deduplicateArticles, sortArticles } from "./categorizer.js";
import { parseFeedXml } from "./rss-parser.js";
import {
  KEYS,
  getStorage,
  loadFeeds,
  loadSettings,
  setStorage,
  updateBadgeCount
} from "./store.js";

const FETCH_TIMEOUT_MS = 10000;
const CONCURRENCY = 6;
const MAX_ITEMS_PER_FEED = 35;

async function fetchWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (!text || text.length < 40) throw new Error("Empty feed response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function testSingleFeed(feedMeta) {
  const started = Date.now();
  const xml = await fetchWithTimeout(feedMeta.url, 12000);
  const items = parseFeedXml(xml, feedMeta, started);
  if (items.length === 0) {
    throw new Error("No RSS/Atom entries found at that URL.");
  }
  return {
    ok: true,
    count: items.length,
    sampleTitle: items[0].title,
    latencyMs: Date.now() - started
  };
}

export async function fetchAllFeeds({ onProgress, trigger = "manual" } = {}) {
  const startedAt = Date.now();
  const [feeds, settings, storage] = await Promise.all([
    loadFeeds(),
    loadSettings(),
    getStorage([KEYS.ARTICLES, KEYS.READ_IDS, KEYS.SAVED_IDS, KEYS.FEED_HEALTH, KEYS.NOTIFIED_IDS])
  ]);

  const activeFeeds = feeds.filter((f) => f.enabled !== false);
  const existingArticles = Array.isArray(storage[KEYS.ARTICLES]) ? storage[KEYS.ARTICLES] : [];
  const readSet = new Set(Array.isArray(storage[KEYS.READ_IDS]) ? storage[KEYS.READ_IDS] : []);
  const savedSet = new Set(Array.isArray(storage[KEYS.SAVED_IDS]) ? storage[KEYS.SAVED_IDS] : []);
  const prevHealth = storage[KEYS.FEED_HEALTH] || {};
  const notifiedSet = new Set(Array.isArray(storage[KEYS.NOTIFIED_IDS]) ? storage[KEYS.NOTIFIED_IDS] : []);

  const health = { ...prevHealth };
  const collected = [];
  let completed = 0;
  let okCount = 0;
  let failCount = 0;

  let cursor = 0;
  async function worker() {
    while (cursor < activeFeeds.length) {
      const idx = cursor++;
      const feed = activeFeeds[idx];
      const t0 = Date.now();
      try {
        const xml = await fetchWithTimeout(feed.url);
        const parsed = parseFeedXml(xml, feed, Date.now()).slice(0, MAX_ITEMS_PER_FEED);
        const classified = parsed.map(classifyArticle);
        collected.push(...classified);
        okCount++;
        health[feed.id] = {
          status: "ok",
          count: classified.length,
          lastFetched: Date.now(),
          latencyMs: Date.now() - t0,
          error: ""
        };
      } catch (err) {
        failCount++;
        health[feed.id] = {
          status: "error",
          count: prevHealth[feed.id]?.count || 0,
          lastFetched: Date.now(),
          latencyMs: Date.now() - t0,
          error: err?.name === "AbortError" ? "Timed out" : (err?.message || "Fetch failed")
        };
      } finally {
        completed++;
        if (typeof onProgress === "function") {
          onProgress({
            completed,
            total: activeFeeds.length,
            feedName: feed.name,
            okCount,
            failCount
          });
        }
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, activeFeeds.length)) }, () => worker());
  await Promise.all(workers);

  const prevIds = new Set(existingArticles.map((a) => a.id));
  const merged = deduplicateArticles([...collected, ...existingArticles]);
  const sorted = sortArticles(merged, "newest");

  // Cap cache while always keeping saved articles
  const maxItems = Math.max(200, Math.min(2500, settings.maxArticles || 1000));
  const savedItems = sorted.filter((a) => savedSet.has(a.id));
  const unsavedItems = sorted.filter((a) => !savedSet.has(a.id)).slice(0, Math.max(0, maxItems - savedItems.length));
  const finalArticles = sortArticles([...savedItems, ...unsavedItems], "newest");

  const newItems = finalArticles.filter((a) => !prevIds.has(a.id));
  const now = Date.now();

  await setStorage({
    [KEYS.ARTICLES]: finalArticles,
    [KEYS.FEED_HEALTH]: health,
    [KEYS.LAST_UPDATED]: now
  });

  await updateBadgeCount(finalArticles, readSet);

  // Optional critical zero-day / exploited CVE alert on background refresh
  if (settings.notifyCritical && trigger === "alarm" && prevIds.size > 0 && newItems.length > 0) {
    const criticalNew = newItems.filter(
      (a) => a.severity === "critical" && !notifiedSet.has(a.id) && !readSet.has(a.id)
    );
    if (criticalNew.length > 0) {
      const top = criticalNew[0];
      notifiedSet.add(top.id);
      const trimNotified = [...notifiedSet].slice(-300);
      await setStorage({ [KEYS.NOTIFIED_IDS]: trimNotified });
      try {
        chrome.notifications.create(`nv_${top.id}`, {
          type: "basic",
          iconUrl: "icons/icon128.png",
          title: `Critical Security Alert • ${top.sourceName}`,
          message: top.title,
          priority: 2
        });
      } catch {
        // Notification permission unavailable
      }
    }
  }

  return {
    articles: finalArticles,
    newCount: newItems.length,
    okCount,
    failCount,
    totalFeeds: activeFeeds.length,
    feedHealth: health,
    lastUpdated: now,
    durationMs: now - startedAt
  };
}
