/**
 * Pure-JavaScript RSS 2.0 / RSS 1.0 (RDF) / Atom 1.0 parser.
 * Zero DOMParser dependency so it runs identically in MV3 service workers and extension pages.
 */
import { hashString, sanitizeHttpUrl, truncateText } from "./utils.js";

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C",
  mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", bull: "\u2022",
  copy: "\u00A9", reg: "\u00AE", trade: "\u2122", euro: "\u20AC",
  pound: "\u00A3", yen: "\u00A5", times: "\u00D7", divide: "\u00F7",
  deg: "\u00B0", middot: "\u00B7", laquo: "\u00AB", raquo: "\u00BB",
  prime: "\u2032", Prime: "\u2033", thinsp: " ", ensp: " ", emsp: " ",
  zwj: "", zwnj: "", shy: ""
};

export function decodeHtmlEntities(input) {
  if (!input) return "";
  let out = String(input);
  // Decode up to twice for double-encoded RSS descriptions
  for (let pass = 0; pass < 2; pass++) {
    const next = out
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        const code = parseInt(hex, 16);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = parseInt(dec, 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
      })
      .replace(/&([a-zA-Z]+);/g, (m, name) => (name in NAMED_ENTITIES ? NAMED_ENTITIES[name] : m));
    if (next === out) break;
    out = next;
  }
  return out;
}

export function stripCdata(raw) {
  if (!raw) return "";
  return String(raw).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

export function htmlToCleanParagraphs(html) {
  if (!html) return [];
  let text = decodeHtmlEntities(stripCdata(html));
  // Remove scripts, styles, comments, hidden tags
  text = text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|iframe|svg|form)[^>]*>[\s\S]*?<\/\1>/gi, " ");
  // Convert block boundaries to double newlines
  text = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr|section|article)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ");
  // Decode again in case escaped tags were inside CDATA
  text = decodeHtmlEntities(text);
  // Normalize whitespace per paragraph
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.replace(/[ \t\r\n]+/g, " ").trim())
    .filter((p) => p.length > 0 && !/^(continue reading|read more|advertisement|sponsored)\.?$/i.test(p));
}

export function htmlToPlainText(html) {
  return htmlToCleanParagraphs(html).join("\n\n");
}

function extractFirstImageFromHtml(html) {
  if (!html) return "";
  const decoded = decodeHtmlEntities(stripCdata(html));
  const m = decoded.match(/<img[^>]+src\s*=\s*["']([^"']+)["'][^>]*>/i);
  if (!m) return "";
  const url = sanitizeHttpUrl(m[1]);
  // Skip tiny tracking pixels / gravatars / spacer gifs
  if (/1x1|pixel|spacer|blank\.gif|feedburner\.com\/~|doubleclick|googlesyndication/i.test(url)) {
    return "";
  }
  return url;
}

const TZ_OFFSETS = {
  UTC: "+0000", GMT: "+0000", Z: "+0000",
  EST: "-0500", EDT: "-0400", CST: "-0600", CDT: "-0500",
  MST: "-0700", MDT: "-0600", PST: "-0800", PDT: "-0700",
  CET: "+0100", CEST: "+0200", WET: "+0000", WEST: "+0100",
  BST: "+0100", IST: "+0530", JST: "+0900", AEST: "+1000"
};

export function parseFeedDate(raw, now = Date.now()) {
  if (!raw) return 0;
  let s = decodeHtmlEntities(stripCdata(raw)).trim();
  if (!s) return 0;

  let ts = Date.parse(s);
  if (!Number.isFinite(ts)) {
    // Handle RFC822 timezone names Date.parse may miss
    const normalized = s.replace(/\b([A-Z]{2,4})\b$/, (m) => TZ_OFFSETS[m] || m);
    ts = Date.parse(normalized);
  }
  if (!Number.isFinite(ts)) {
    // Strip ordinal suffixes (e.g., "24th Dec 2026")
    const cleaned = s.replace(/(\d+)(st|nd|rd|th)/gi, "$1");
    ts = Date.parse(cleaned);
  }
  if (!Number.isFinite(ts) || ts <= 0) return 0;
  // Guard against wildly future dates from buggy RSS feeds
  if (ts > now + 24 * 3600 * 1000) return now;
  return ts;
}

function getTagContent(block, tagNames) {
  for (const tag of tagNames) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i");
    const m = block.match(re);
    if (m && m[1] !== undefined) {
      const value = stripCdata(m[1]).trim();
      if (value) return value;
    }
  }
  return "";
}

function getAllTagContents(block, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "gi");
  const results = [];
  let m;
  while ((m = re.exec(block)) !== null) {
    const val = decodeHtmlEntities(stripCdata(m[1])).trim();
    if (val) results.push(val);
  }
  return results;
}

function getAttr(tagFragment, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tagFragment.match(re);
  return m ? decodeHtmlEntities(m[1] ?? m[2] ?? "").trim() : "";
}

function extractAtomLink(entryXml) {
  const linkTags = entryXml.match(/<link\b[^>]*\/?>/gi) || [];
  let alternate = "";
  let first = "";
  for (const tag of linkTags) {
    const href = sanitizeHttpUrl(getAttr(tag, "href"));
    if (!href) continue;
    if (!first) first = href;
    const rel = getAttr(tag, "rel").toLowerCase();
    const type = getAttr(tag, "type").toLowerCase();
    if ((!rel || rel === "alternate") && (!type || type.includes("html"))) {
      alternate = href;
      break;
    }
  }
  return alternate || first;
}

function extractAtomCategories(entryXml) {
  const tags = entryXml.match(/<category\b[^>]*\/?>/gi) || [];
  const terms = [];
  for (const tag of tags) {
    const label = getAttr(tag, "label") || getAttr(tag, "term");
    if (label) terms.push(label);
  }
  return terms;
}

function extractMediaImage(block) {
  const candidates = [
    ...(block.match(/<media:thumbnail\b[^>]*\/?>/gi) || []),
    ...(block.match(/<media:content\b[^>]*\/?>/gi) || []),
    ...(block.match(/<enclosure\b[^>]*\/?>/gi) || [])
  ];
  for (const tag of candidates) {
    const url = sanitizeHttpUrl(getAttr(tag, "url"));
    if (!url) continue;
    const type = getAttr(tag, "type").toLowerCase();
    const medium = getAttr(tag, "medium").toLowerCase();
    if (
      medium === "image" ||
      type.startsWith("image/") ||
      /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(url)
    ) {
      if (!/1x1|pixel|spacer|blank\.gif/i.test(url)) return url;
    }
  }
  return "";
}

/**
 * Parse RSS 2.0, RSS 1.0/RDF, or Atom 1.0 XML string into normalized raw articles.
 */
export function parseFeedXml(xmlText, feedMeta, now = Date.now()) {
  if (!xmlText || typeof xmlText !== "string") return [];
  const cleanXml = xmlText.replace(/^\uFEFF/, "").trim();
  const isAtom = /<feed[\s>]/i.test(cleanXml) && !/<channel[\s>]/i.test(cleanXml);

  const items = [];
  if (isAtom) {
    const entries = cleanXml.match(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi) || [];
    for (const entry of entries) {
      const title = htmlToPlainText(getTagContent(entry, ["title"])).replace(/\s+/g, " ").trim();
      const link = extractAtomLink(entry);
      if (!title && !link) continue;

      const rawContent = getTagContent(entry, ["content", "atom:content"]);
      const rawSummary = getTagContent(entry, ["summary", "atom:summary"]);
      const rawDate = getTagContent(entry, ["published", "atom:published", "updated", "atom:updated", "dc:date"]);
      const authorBlock = getTagContent(entry, ["author"]);
      const author = htmlToPlainText(getTagContent(authorBlock, ["name"]) || getTagContent(entry, ["dc:creator"])).trim();
      const feedCategories = extractAtomCategories(entry);
      const guid = getTagContent(entry, ["id"]) || link || title;

      const contentText = htmlToPlainText(rawContent);
      const summaryText = htmlToPlainText(rawSummary);
      const bestBody = contentText.length >= summaryText.length ? contentText : summaryText;
      const image =
        extractMediaImage(entry) ||
        extractFirstImageFromHtml(rawContent) ||
        extractFirstImageFromHtml(rawSummary);

      const safeLink = sanitizeHttpUrl(link) || sanitizeHttpUrl(feedMeta.siteUrl) || "";
      const publishedAt = parseFeedDate(rawDate, now);

      items.push({
        id: `nv_${hashString(feedMeta.id + "|" + guid)}`,
        sourceId: feedMeta.id,
        sourceName: feedMeta.name,
        sourceSite: sanitizeHttpUrl(feedMeta.siteUrl),
        defaultCategory: feedMeta.defaultCategory || "cybersecurity",
        title: title || "Untitled",
        link: safeLink,
        author: author.slice(0, 80),
        publishedAt,
        fetchedAt: now,
        summary: truncateText(summaryText || bestBody, 280),
        content: bestBody.slice(0, 14000),
        image,
        feedTags: feedCategories.slice(0, 6)
      });
    }
  } else {
    // RSS 2.0 / RSS 1.0 RDF
    const rawItems = cleanXml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
    for (const item of rawItems) {
      const title = htmlToPlainText(getTagContent(item, ["title"])).replace(/\s+/g, " ").trim();
      const rawLink =
        getTagContent(item, ["feedburner:origLink", "link"]) ||
        extractAtomLink(item);
      const safeLink = sanitizeHttpUrl(decodeHtmlEntities(rawLink)) || sanitizeHttpUrl(feedMeta.siteUrl) || "";
      if (!title && !safeLink) continue;

      const rawContent = getTagContent(item, ["content:encoded", "content"]);
      const rawDesc = getTagContent(item, ["description", "summary"]);
      const rawDate = getTagContent(item, ["pubDate", "dc:date", "published", "updated", "atom:updated"]);
      const author = htmlToPlainText(getTagContent(item, ["dc:creator", "author"])).replace(/\s+/g, " ").trim();
      const feedCategories = getAllTagContents(item, "category");
      const guid = getTagContent(item, ["guid"]) || safeLink || title;

      const contentText = htmlToPlainText(rawContent);
      const descText = htmlToPlainText(rawDesc);
      const bestBody = contentText.length >= descText.length ? contentText : descText;
      const image =
        extractMediaImage(item) ||
        extractFirstImageFromHtml(rawContent) ||
        extractFirstImageFromHtml(rawDesc);

      const publishedAt = parseFeedDate(rawDate, now);

      items.push({
        id: `nv_${hashString(feedMeta.id + "|" + guid)}`,
        sourceId: feedMeta.id,
        sourceName: feedMeta.name,
        sourceSite: sanitizeHttpUrl(feedMeta.siteUrl),
        defaultCategory: feedMeta.defaultCategory || "cybersecurity",
        title: title || "Untitled",
        link: safeLink,
        author: author.slice(0, 80),
        publishedAt,
        fetchedAt: now,
        summary: truncateText(descText || bestBody, 280),
        content: bestBody.slice(0, 14000),
        image,
        feedTags: feedCategories.slice(0, 6)
      });
    }
  }

  return items;
}

/**
 * Parse OPML XML for feed import.
 */
export function parseOpmlXml(xmlText) {
  if (!xmlText) return [];
  const outlines = xmlText.match(/<outline\b[^>]*\/?>/gi) || [];
  const feeds = [];
  const seen = new Set();
  for (const tag of outlines) {
    const url = sanitizeHttpUrl(getAttr(tag, "xmlUrl"));
    if (!url || seen.has(url.toLowerCase())) continue;
    seen.add(url.toLowerCase());
    const name = getAttr(tag, "title") || getAttr(tag, "text") || new URL(url).hostname;
    const siteUrl = sanitizeHttpUrl(getAttr(tag, "htmlUrl")) || "";
    feeds.push({ name: name.slice(0, 60), url, siteUrl, defaultCategory: "cybersecurity" });
  }
  return feeds;
}
