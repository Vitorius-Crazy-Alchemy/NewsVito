/**
 * Smart categorization, CVE extraction, severity tagging, deduplication, and strict chronological sorting.
 */
import { CATEGORIES } from "./categories.js";
import { normalizeTitleKey, normalizeUrlForDedupe } from "./utils.js";

const CVE_REGEX = /\bCVE-\d{4}-\d{4,7}\b/gi;

const CRITICAL_SIGNALS = [
  "actively exploited", "active exploitation", "in the wild", "zero-day", "0-day",
  "unauthenticated rce", "pre-auth rce", "cvss 10", "cvss 9.", "critical vulnerability",
  "cisa adds", "known exploited", "emergency patch", "under active attack", "wormable"
];

const HIGH_SIGNALS = [
  "ransomware", "data breach", "remote code execution", "authentication bypass",
  "privilege escalation", "prompt injection", "supply chain attack", "backdoor",
  "spyware", "extortion", "stolen data", "high-severity", "critical flaw", "urgent"
];

export function extractCves(text) {
  const matches = (text || "").match(CVE_REGEX);
  if (!matches) return [];
  return [...new Set(matches.map((m) => m.toUpperCase()))].slice(0, 8);
}

export function detectSeverity(text, cves = []) {
  const lower = (text || "").toLowerCase();
  if (CRITICAL_SIGNALS.some((kw) => lower.includes(kw))) return "critical";
  if (cves.length > 0 || HIGH_SIGNALS.some((kw) => lower.includes(kw))) return "high";
  return "normal";
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countKeywordHit(haystack, kw) {
  // Prefix stems intentionally match inflections (e.g. "obfuscat" -> obfuscated/obfuscation)
  if (kw === "obfuscat" || kw === "exfiltrat" || kw === "geopolit") {
    return haystack.includes(kw);
  }
  if (kw.includes(" ") || kw.includes("-")) {
    return haystack.includes(kw);
  }
  if (kw.length <= 4) {
    return new RegExp(`\\b${escapeRegExp(kw)}\\b`, "i").test(haystack);
  }
  return haystack.includes(kw);
}

export function classifyArticle(article) {
  const title = (article.title || "").toLowerCase();
  const tags = (article.feedTags || []).join(" ").toLowerCase();
  const body = (article.summary || "").toLowerCase() + " " + (article.content || "").slice(0, 1200).toLowerCase();
  const fullText = `${article.title || ""} ${article.summary || ""} ${(article.content || "").slice(0, 2000)}`;

  const cves = extractCves(fullText);
  const severity = detectSeverity(fullText, cves);

  const scores = new Map();
  for (const cat of CATEGORIES) {
    let score = 0;
    for (const [kw, weight] of cat.keywords) {
      if (countKeywordHit(title, kw)) score += weight * 3.0;
      else if (tags && countKeywordHit(tags, kw)) score += weight * 1.8;
      else if (countKeywordHit(body, kw)) score += weight * 0.9;
    }
    // Slight nudge toward source's primary focus so borderline articles stay accurate
    if (article.defaultCategory === cat.id) score += 2.2;
    scores.set(cat.id, score);
  }

  // If article has explicit CVEs and isn't primarily AI security, boost vulnerabilities
  if (cves.length > 0) {
    scores.set("vulnerabilities", (scores.get("vulnerabilities") || 0) + 7.5);
  }

  // Combine AI + security signal strongly into ai-security
  const aiScore = scores.get("ai") || 0;
  const secSignal =
    (scores.get("exploits") || 0) +
    (scores.get("vulnerabilities") || 0) +
    (scores.get("malware") || 0) +
    (scores.get("breaches") || 0);
  if (aiScore >= 8 && secSignal >= 8) {
    scores.set("ai-security", (scores.get("ai-security") || 0) + 9);
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const primary = ranked[0]?.[1] > 0 ? ranked[0][0] : (article.defaultCategory || "cybersecurity");
  const categories = [primary];

  // Include secondary category when strongly relevant
  for (let i = 1; i < ranked.length && categories.length < 3; i++) {
    const [catId, sc] = ranked[i];
    if (sc >= 9 && sc >= (ranked[0][1] * 0.45)) {
      categories.push(catId);
    }
  }

  return {
    ...article,
    category: primary,
    categories,
    cves,
    severity
  };
}

/**
 * Deduplicate articles by normalized URL and title fingerprint, keeping the richest copy.
 */
export function deduplicateArticles(articles) {
  const entries = [];
  const byUrl = new Map();
  const byTitle = new Map();

  const pickBetter = (a, b) => {
    const scoreA = (a.content?.length || 0) + (a.image ? 400 : 0) + (a.publishedAt > 0 ? 500 : 0);
    const scoreB = (b.content?.length || 0) + (b.image ? 400 : 0) + (b.publishedAt > 0 ? 500 : 0);
    const winner = scoreB > scoreA ? b : a;
    const loser = scoreB > scoreA ? a : b;
    return {
      ...winner,
      publishedAt: winner.publishedAt > 0 ? winner.publishedAt : loser.publishedAt,
      image: winner.image || loser.image,
      cves: [...new Set([...(winner.cves || []), ...(loser.cves || [])])]
    };
  };

  for (const raw of articles) {
    const urlKey = normalizeUrlForDedupe(raw.link);
    const titleKey = normalizeTitleKey(raw.title);

    let idx = urlKey && byUrl.has(urlKey) ? byUrl.get(urlKey) : -1;
    if (idx === -1 && titleKey.length >= 20 && byTitle.has(titleKey)) {
      idx = byTitle.get(titleKey);
    }

    if (idx !== -1) {
      entries[idx] = pickBetter(entries[idx], raw);
      if (urlKey) byUrl.set(urlKey, idx);
      if (titleKey.length >= 20) byTitle.set(titleKey, idx);
    } else {
      const nextIdx = entries.length;
      entries.push(raw);
      if (urlKey) byUrl.set(urlKey, nextIdx);
      if (titleKey.length >= 20) byTitle.set(titleKey, nextIdx);
    }
  }

  return entries;
}

const SEVERITY_RANK = { critical: 3, high: 2, normal: 1 };

/**
 * Sort articles strictly from newest to oldest by default.
 */
export function sortArticles(articles, mode = "newest") {
  const copy = [...articles];
  if (mode === "oldest") {
    return copy.sort((a, b) => {
      const ta = a.publishedAt > 0 ? a.publishedAt : Number.MAX_SAFE_INTEGER;
      const tb = b.publishedAt > 0 ? b.publishedAt : Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return (a.title || "").localeCompare(b.title || "");
    });
  }
  if (mode === "priority") {
    return copy.sort((a, b) => {
      const sa = SEVERITY_RANK[a.severity] || 1;
      const sb = SEVERITY_RANK[b.severity] || 1;
      if (sa !== sb) return sb - sa;
      const ta = a.publishedAt > 0 ? a.publishedAt : 0;
      const tb = b.publishedAt > 0 ? b.publishedAt : 0;
      return tb - ta;
    });
  }
  // Default: newest -> oldest (undated items always fall cleanly to the end)
  return copy.sort((a, b) => {
    const ta = a.publishedAt > 0 ? a.publishedAt : 0;
    const tb = b.publishedAt > 0 ? b.publishedAt : 0;
    if (ta !== tb) return tb - ta;
    return (b.fetchedAt || 0) - (a.fetchedAt || 0);
  });
}
