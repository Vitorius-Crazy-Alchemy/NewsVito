/**
 * Shared utility helpers for NewsVito (safe across service worker and browser pages).
 */

export function sanitizeHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

export function normalizeUrlForDedupe(raw) {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return "";
  try {
    const u = new URL(safe);
    const trackingParams = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "rss", "source"
    ];
    for (const p of trackingParams) u.searchParams.delete(p);
    u.hash = "";
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    const path = u.pathname.replace(/\/+$/, "") || "/";
    const query = u.searchParams.toString();
    return `${host}${path}${query ? "?" + query : ""}`;
  } catch {
    return safe.toLowerCase();
  }
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function normalizeTitleKey(title) {
  return (title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 72);
}

export function formatRelativeTime(ts, now = Date.now()) {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return "Undated";
  const diffSec = Math.floor((now - ts) / 1000);
  if (diffSec < 0) return "Just now";
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() !== new Date(now).getFullYear() ? "numeric" : undefined });
}

export function formatExactDateTime(ts) {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return "Publication date unavailable";
  return new Date(ts).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function isSameLocalDay(ts, now = Date.now()) {
  if (!ts || ts <= 0) return false;
  const a = new Date(ts);
  const b = new Date(now);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isWithinHours(ts, hours = 24, now = Date.now()) {
  if (!ts || ts <= 0) return false;
  return now - ts <= hours * 3600 * 1000 && ts <= now + 3600 * 1000;
}

export function estimateReadMinutes(text, wordsPerMinute = 220) {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / wordsPerMinute));
}

export function estimateListenMinutes(text, rate = 1.0) {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  const wpm = 158 * Math.max(0.6, Math.min(2.2, rate || 1));
  return Math.max(1, Math.round(words / wpm));
}

export function truncateText(text, max = 220) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim() + "…";
}

export function sourceMonogram(name) {
  const words = (name || "NV").replace(/[^a-zA-Z0-9\s]/g, "").trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] || "NV").slice(0, 2).toUpperCase();
}

export function sourceAccentHue(name) {
  let hash = 0;
  for (let i = 0; i < (name || "").length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 360;
}

/**
 * Helper to safely create DOM elements without ever parsing untrusted HTML.
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k === "dataset" && typeof v === "object") {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, "");
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
  return node;
}

export function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function debounce(fn, ms = 160) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
