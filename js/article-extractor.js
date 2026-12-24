/**
 * Full-article readable content extractor (runs in extension pages where DOMParser is available).
 * Produces safe structured blocks (no raw HTML injection) ready for both Reader UI and Vito TTS.
 */
import { sanitizeHttpUrl } from "./utils.js";

const BLOCK_CACHE = new Map();
const MAX_CACHE = 80;

const JUNK_SELECTOR = [
  "script", "style", "noscript", "iframe", "svg", "canvas", "form", "button",
  "nav", "header", "footer", "aside", "menu", "figure figcaption .credit",
  "[role='navigation']", "[role='banner']", "[role='contentinfo']", "[role='complementary']",
  "[aria-hidden='true']",
  ".ad", ".ads", ".advert", ".advertisement", ".sponsored", ".sponsor",
  ".sidebar", ".side-bar", ".widget", ".newsletter", ".subscribe", ".signup",
  ".social", ".share", ".sharing", ".related", ".recommended", ".comments",
  ".comment-section", ".cookie", ".consent", ".popup", ".modal", ".paywall",
  ".breadcrumb", ".breadcrumbs", ".author-bio", ".byline", ".meta", ".tags",
  ".post-tags", ".entry-footer", ".article-footer", ".read-more", ".more-stories",
  ".promo", ".cta", ".pagination", ".skip-link", ".sr-only"
].join(",");

const NOISE_LINE_RE = /^(advertisement|sponsored|share this|follow us|subscribe|sign up|read more|related articles|related stories|comments|cookie policy|accept all|privacy policy|copyright \d{4}|all rights reserved|click here|continue reading|loading\.{0,3}|image credit|photo by|credit:|getty images|shutterstock)$/i;

function normalizeSpaces(s) {
  return (s || "").replace(/\u00a0/g, " ").replace(/[ \t\r\n]+/g, " ").trim();
}

function linkDensity(node) {
  const textLen = normalizeSpaces(node.textContent).length;
  if (textLen === 0) return 1;
  let linkLen = 0;
  for (const a of node.querySelectorAll("a")) {
    linkLen += normalizeSpaces(a.textContent).length;
  }
  return linkLen / textLen;
}

function scoreContainer(node) {
  const paragraphs = node.querySelectorAll("p");
  let pTextLen = 0;
  let goodParagraphs = 0;
  for (const p of paragraphs) {
    const len = normalizeSpaces(p.textContent).length;
    if (len >= 50) {
      pTextLen += Math.min(len, 600);
      goodParagraphs++;
    }
  }
  if (pTextLen < 120) return 0;

  let score = pTextLen + goodParagraphs * 45;
  const tag = node.tagName.toLowerCase();
  if (tag === "article") score += 450;
  else if (tag === "main") score += 260;

  const hint = `${node.id || ""} ${node.className || ""}`.toLowerCase();
  if (/article|entry-content|post-content|story-body|article-body|main-content|content-body|blog-post|markdown|prose/.test(hint)) {
    score += 360;
  }
  if (/comment|sidebar|footer|header|nav|related|recommend|widget|promo|newsletter|author|menu/.test(hint)) {
    score -= 600;
  }

  const ld = linkDensity(node);
  score *= Math.max(0.15, 1 - ld * 0.85);
  return score;
}

function extractBlocksFromContainer(container) {
  const blocks = [];
  const seen = new Set();

  const pushBlock = (type, text) => {
    const clean = type === "code" ? text.trim() : normalizeSpaces(text);
    if (!clean) return;
    if (type !== "code") {
      if (clean.length < 3) return;
      if (NOISE_LINE_RE.test(clean)) return;
      if (type === "p" && clean.length < 28 && !/[.!?]$/.test(clean)) return;
    }
    const key = clean.toLowerCase().slice(0, 140);
    if (seen.has(key)) return;
    seen.add(key);
    blocks.push({ type, text: clean });
  };

  const candidates = container.querySelectorAll("h2, h3, h4, p, blockquote, li, pre");
  for (const node of candidates) {
    // Avoid duplicating paragraphs nested inside blockquotes or li/pre
    if (node.tagName === "P" && node.closest("blockquote, pre")) continue;
    if (node.tagName === "LI" && node.closest("nav, header, footer")) continue;
    if (node.closest("pre") && node.tagName !== "PRE") continue;

    const tag = node.tagName.toLowerCase();
    if (tag === "pre") {
      const codeText = (node.textContent || "").trim();
      if (codeText.length > 0 && codeText.length < 3500) {
        pushBlock("code", codeText);
      }
      continue;
    }

    // Skip navigation-like list items packed with links
    if (tag === "li" && linkDensity(node) > 0.72 && normalizeSpaces(node.textContent).length < 140) {
      continue;
    }

    const txt = normalizeSpaces(node.textContent);
    if (tag === "h2") pushBlock("h2", txt);
    else if (tag === "h3" || tag === "h4") pushBlock("h3", txt);
    else if (tag === "blockquote") pushBlock("blockquote", txt);
    else if (tag === "li") pushBlock("li", txt);
    else pushBlock("p", txt);
  }

  return blocks;
}

/**
 * Fallback: turn plain RSS text into structured reader blocks.
 */
export function rssContentToBlocks(article) {
  const source = (article?.content || article?.summary || "").trim();
  if (!source) return [];
  const paragraphs = source
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => normalizeSpaces(p))
    .filter((p) => p.length > 0 && !NOISE_LINE_RE.test(p));

  return paragraphs.map((p) => {
    if (p.startsWith("• ")) return { type: "li", text: p.slice(2).trim() };
    return { type: "p", text: p };
  });
}

function extractLeadImage(doc, baseUrl) {
  const meta =
    doc.querySelector('meta[property="og:image"]') ||
    doc.querySelector('meta[name="twitter:image"]') ||
    doc.querySelector('meta[property="og:image:url"]');
  if (meta) {
    const raw = meta.getAttribute("content") || "";
    try {
      const abs = sanitizeHttpUrl(new URL(raw, baseUrl).href);
      if (abs && !/1x1|pixel|spacer|blank\.gif/i.test(abs)) return abs;
    } catch {
      // ignore
    }
  }
  return "";
}

/**
 * Fetch and extract the full readable article from its URL.
 */
export async function fetchFullArticleBlocks(article) {
  const safeUrl = sanitizeHttpUrl(article?.link);
  const fallbackBlocks = rssContentToBlocks(article);
  if (!safeUrl) {
    return { blocks: fallbackBlocks, isFull: false, image: article?.image || "", reason: "No URL" };
  }

  if (BLOCK_CACHE.has(safeUrl)) {
    return BLOCK_CACHE.get(safeUrl);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const res = await fetch(safeUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("html") && !contentType.includes("xml")) {
      throw new Error("Non-HTML response");
    }
    const html = await res.text();
    if (!html || html.length < 300) throw new Error("Short response");

    const doc = new DOMParser().parseFromString(html, "text/html");
    const leadImage = extractLeadImage(doc, safeUrl);

    // Remove clutter before scoring
    for (const el of doc.querySelectorAll(JUNK_SELECTOR)) {
      el.remove();
    }

    const candidates = doc.querySelectorAll("article, main, [role='main'], div, section");
    let bestEl = null;
    let bestScore = 0;
    for (const cand of candidates) {
      const sc = scoreContainer(cand);
      if (sc > bestScore) {
        bestScore = sc;
        bestEl = cand;
      }
    }

    const blocks = bestEl ? extractBlocksFromContainer(bestEl) : [];
    const totalChars = blocks.reduce((sum, b) => sum + b.text.length, 0);
    const rssChars = fallbackBlocks.reduce((sum, b) => sum + b.text.length, 0);

    // Check if extracted text looks like a Cloudflare / cookie gate rather than the article
    const combinedPreview = blocks.slice(0, 3).map((b) => b.text).join(" ").toLowerCase();
    const isBlocked = /just a moment|enable javascript and cookies|checking your browser|access denied|are you a robot|subscribe to continue reading/.test(combinedPreview);

    if (isBlocked || blocks.length < 2 || totalChars < Math.max(240, rssChars * 0.7)) {
      const resObj = {
        blocks: fallbackBlocks,
        isFull: false,
        image: article?.image || leadImage,
        reason: isBlocked ? "Site blocked automated reader fetch" : "Using feed summary"
      };
      return resObj;
    }

    const result = {
      blocks,
      isFull: true,
      image: article?.image || leadImage,
      reason: "Full article loaded"
    };

    if (BLOCK_CACHE.size >= MAX_CACHE) {
      const firstKey = BLOCK_CACHE.keys().next().value;
      BLOCK_CACHE.delete(firstKey);
    }
    BLOCK_CACHE.set(safeUrl, result);
    return result;
  } catch (err) {
    return {
      blocks: fallbackBlocks,
      isFull: false,
      image: article?.image || "",
      reason: err?.name === "AbortError" ? "Fetch timed out" : (err?.message || "Using feed summary")
    };
  } finally {
    clearTimeout(timer);
  }
}

export function blocksToPlainText(blocks) {
  return (blocks || []).map((b) => b.text).join("\n\n");
}
