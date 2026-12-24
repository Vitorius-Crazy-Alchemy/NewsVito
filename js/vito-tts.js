/**
 * Vito — NewsVito's Male-Voice Text-to-Speech Engine.
 * Powered by the browser Web Speech API (zero API keys, offline-ready inside Brave).
 * Features:
 *  - Smart male voice ranking & detection across Windows, macOS, Linux, Chrome & Brave
 *  - Tech pronunciation smoothing (CVE, RCE, 0-day, XSS, SQLi, LLM, CISA, etc.)
 *  - Sentence-level chunking (< 215 chars) to prevent Chromium's 15-second cutoff
 *  - Pause/resume keepalive guard + session-token cancellation (no overlapping voices)
 *  - Live sentence index callbacks for article highlighting & scrubbing
 *  - Briefing Mode (Vito reads top headlines + summaries sequentially)
 */

const MALE_VOICE_PRIORITY = [
  // Neural / Online natural male English voices (highest priority)
  { match: /andrew.*online|andrew.*natural/i, score: 130 },
  { match: /brian.*online|brian.*natural/i, score: 128 },
  { match: /ryan.*online|ryan.*natural/i, score: 126 },
  { match: /christopher.*online|christopher.*natural/i, score: 125 },
  { match: /guy.*online|guy.*natural/i, score: 124 },
  { match: /eric.*online|eric.*natural/i, score: 122 },
  { match: /davis.*online|davis.*natural/i, score: 120 },
  { match: /steffan.*online|steffan.*natural/i, score: 118 },
  { match: /roger.*online|roger.*natural/i, score: 116 },
  { match: /google uk english male/i, score: 115 },
  // High quality local OS male voices (Windows / macOS / Linux)
  { match: /\b(daniel|george|oliver|arthur|alex)\b/i, score: 96 },
  { match: /\b(david|mark|richard|james|michael|william|thomas|matthew|robert)\b/i, score: 90 },
  { match: /\b(ryan|guy|christopher|eric|andrew|brian|davis|steffan|roger|liam|aaron|nathan|fred|tom|gordon|rishi|lee|paul|sean|sam|stefan|jakob|lucas|hugo|mateo|diego|carlos|marco|luca|vito)\b/i, score: 85 },
  { match: /\bmale\b/i, score: 75 }
];

const FEMALE_VOICE_PATTERNS = [
  /\b(female|woman|zira|hazel|susan|aria|jenny|sonia|libby|samantha|victoria|karen|tessa|moira|fiona|serena|catherine|martha|michelle|emma|ava|mia|clara|sara|sarah|natasha|neerja|heera|linda|laura|anna|katja|amelie|audrey|eva|allison|siri|susan|kate|veena|zoe|nora|helena|elena|sofia|maria|julie|alice|grace|emily|chloe|olivia|maya|leila)\b/i,
  /^google us english$/i, // Chromium's default "Google US English" is female
  /google uk english female/i
];

export function scoreMaleVoice(voice) {
  const name = `${voice.name || ""}`;
  const lang = `${voice.lang || ""}`;
  let score = 0;

  // Prefer English voices for English news feeds
  if (/^en[-_](US|GB|AU|CA|IE|NZ)/i.test(lang)) score += 60;
  else if (/^en/i.test(lang)) score += 45;
  else score -= 40;

  // Check explicit male matches
  for (const rule of MALE_VOICE_PRIORITY) {
    if (rule.match.test(name)) {
      score += rule.score;
      break;
    }
  }

  // Strongly penalize known female voices so Vito always sounds like a man
  if (FEMALE_VOICE_PATTERNS.some((re) => re.test(name))) {
    score -= 220;
  }

  // Bonus for Natural/Neural/Enhanced voices
  if (/natural|neural|online|enhanced|premium/i.test(name)) score += 18;
  // Slightly prefer local voices if scores tie (faster latency, works offline)
  if (voice.localService) score += 4;

  return score;
}

export function isLikelyMaleVoice(voice) {
  const name = `${voice?.name || ""}`;
  if (FEMALE_VOICE_PATTERNS.some((re) => re.test(name))) return false;
  return MALE_VOICE_PRIORITY.some((rule) => rule.match.test(name));
}

export function getRankedVoices() {
  if (typeof speechSynthesis === "undefined") return [];
  const raw = speechSynthesis.getVoices() || [];
  return raw
    .map((voice) => ({
      voice,
      name: voice.name,
      lang: voice.lang,
      voiceURI: voice.voiceURI,
      localService: voice.localService,
      score: scoreMaleVoice(voice),
      isMale: isLikelyMaleVoice(voice)
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

const TECH_REPLACEMENTS = [
  [/\bCVE-(\d{4})-(\d+)\b/gi, "CVE $1, $2"],
  [/\b0-?day(s)?\b/gi, "zero day$1"],
  [/\bPoCs\b/g, "proofs of concept"],
  [/\bPoC\b/g, "proof of concept"],
  [/\bRCE\b/g, "R C E"],
  [/\bXSS\b/g, "X S S"],
  [/\bSQLi\b/gi, "S Q L injection"],
  [/\bSSRF\b/g, "S S R F"],
  [/\bCSRF\b/g, "C S R F"],
  [/\bDDoS\b/gi, "D D O S"],
  [/\bMITM\b/g, "man in the middle"],
  [/\bAPT(\d+)\b/gi, "A P T $1"],
  [/\bIoT\b/g, "I O T"],
  [/\bLLMs\b/g, "L L Ms"],
  [/\bLLM\b/g, "L L M"],
  [/\bAPIs\b/g, "A P Is"],
  [/\bAPI\b/g, "A P I"],
  [/\bGPUs\b/g, "G P Us"],
  [/\bGPU\b/g, "G P U"],
  [/\bCLI\b/g, "C L I"],
  [/\bCISA\b/g, "Sisa"],
  [/\bCVSS\b/g, "C V S S"],
  [/\bKEV\b/g, "K E V"],
  [/\bMFA\b/g, "M F A"],
  [/\bSSO\b/g, "S S O"],
  [/\bVPNs?\b/g, (m) => (m.endsWith("s") ? "V P Ns" : "V P N")],
  [/\bAI\b/g, "A I"],
  [/\bML\b/g, "M L"],
  [/\bGenAI\b/gi, "gen A I"],
  [/\bDevSecOps\b/gi, "Dev Sec Ops"],
  [/\bInfosec\b/gi, "info sec"],
  [/\bOT\b/g, "O T"]
];

export function prepareTextForVito(raw, { pronounceTech = true } = {}) {
  let s = String(raw || "");
  // Remove bare URLs so Vito doesn't spell out https://...
  s = s.replace(/https?:\/\/\S+/gi, "");
  // Convert smart symbols & bullet artifacts
  s = s
    .replace(/[•▪◦▸►]/g, ", ")
    .replace(/[—–]/g, ", ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[`*_#<>[\]{}|\\]/g, " ")
    .replace(/\s+\/\s+/g, " or ")
    .replace(/&/g, " and ");

  if (pronounceTech) {
    for (const [re, rep] of TECH_REPLACEMENTS) {
      s = s.replace(re, rep);
    }
  }
  return s.replace(/\s+/g, " ").trim();
}

/**
 * Split text into speech-friendly sentence segments (<= maxLen chars each).
 */
export function splitIntoSentences(text, maxLen = 215) {
  const cleaned = String(text || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  // Split carefully on sentence boundaries while keeping common abbreviations intact
  const rawParts = cleaned.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g) || [cleaned];
  const sentences = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    // Merge very short abbreviation fragments like "U.S." or "e.g." with next fragment
    if (
      sentences.length > 0 &&
      trimmed.length < 18 &&
      /\b(Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|etc|e\.g|i\.e|U\.S|U\.K|No|Inc|Corp|Ltd)\.$/i.test(sentences[sentences.length - 1])
    ) {
      sentences[sentences.length - 1] += " " + trimmed;
      continue;
    }

    if (trimmed.length <= maxLen) {
      sentences.push(trimmed);
    } else {
      // Break long sentences at clause boundaries so Chromium never times out
      let remaining = trimmed;
      while (remaining.length > maxLen) {
        const slice = remaining.slice(0, maxLen);
        let cut = Math.max(slice.lastIndexOf("; "), slice.lastIndexOf(", "), slice.lastIndexOf(": "));
        if (cut < maxLen * 0.45) cut = slice.lastIndexOf(" ");
        if (cut <= 0) cut = maxLen;
        sentences.push(remaining.slice(0, cut + 1).trim());
        remaining = remaining.slice(cut + 1).trim();
      }
      if (remaining) sentences.push(remaining);
    }
  }
  return sentences;
}

/**
 * Build spoken segment timeline linked directly to article reader block indices.
 */
export function buildSpeechSegments(article, blocks, options = {}) {
  const { readTitleFirst = true, skipCode = true, pronounceTech = true } = options;
  const segments = [];

  if (readTitleFirst && article?.title) {
    const introPrefix = article.sourceName ? `From ${article.sourceName}. ` : "";
    const titleSpoken = prepareTextForVito(introPrefix + article.title, { pronounceTech });
    if (titleSpoken) {
      segments.push({
        index: segments.length,
        blockIndex: -1,
        text: titleSpoken,
        displayText: article.title,
        isHeading: true
      });
    }
  }

  for (let bIdx = 0; bIdx < (blocks || []).length; bIdx++) {
    const block = blocks[bIdx];
    if (!block?.text) continue;
    if (block.type === "code") {
      if (!skipCode) {
        segments.push({
          index: segments.length,
          blockIndex: bIdx,
          text: "Code snippet omitted from speech.",
          displayText: "[Code block]",
          isHeading: false
        });
      }
      continue;
    }
    const prepared = prepareTextForVito(block.text, { pronounceTech });
    const sents = splitIntoSentences(prepared);
    const displaySents = splitIntoSentences(block.text);
    for (let i = 0; i < sents.length; i++) {
      segments.push({
        index: segments.length,
        blockIndex: bIdx,
        subIndex: i,
        text: sents[i],
        displayText: displaySents[i] || sents[i],
        isHeading: block.type === "h2" || block.type === "h3"
      });
    }
  }

  return segments;
}

export class VitoTTS {
  constructor() {
    this.supported = typeof window !== "undefined" && "speechSynthesis" in window;
    this.status = "idle"; // idle | speaking | paused | error
    this.mode = "article"; // article | briefing | sample
    this.article = null;
    this.segments = [];
    this.currentIndex = -1;
    this.briefingArticles = [];
    this.briefingIndex = -1;
    this.errorMessage = "";
    this.sessionId = 0;
    this.keepAliveTimer = null;
    this.listeners = new Set();
    this.settings = {
      vitoVoiceURI: "",
      vitoRate: 1.0,
      vitoPitch: 0.92,
      vitoVolume: 1.0,
      vitoAutoNext: true,
      vitoSkipCode: true,
      vitoPronounceTech: true,
      vitoReadTitleFirst: true
    };
    this.onArticleFinished = null;
    this.onBriefingArticleChange = null;
    this.voices = [];

    if (this.supported) {
      this.refreshVoices();
      speechSynthesis.addEventListener?.("voiceschanged", () => {
        this.refreshVoices();
        this.emit();
      });
    }
  }

  refreshVoices() {
    if (!this.supported) return [];
    this.voices = getRankedVoices();
    return this.voices;
  }

  updateSettings(partial) {
    this.settings = { ...this.settings, ...(partial || {}) };
    this.emit();
  }

  getSelectedVoiceEntry() {
    if (!this.voices.length) this.refreshVoices();
    if (this.settings.vitoVoiceURI) {
      const found = this.voices.find((v) => v.voiceURI === this.settings.vitoVoiceURI);
      if (found) return found;
    }
    return this.voices[0] || null;
  }

  getSelectedVoiceName() {
    const entry = this.getSelectedVoiceEntry();
    return entry ? entry.name : "System Default";
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  getSnapshot() {
    const seg = this.segments[this.currentIndex] || null;
    return {
      supported: this.supported,
      persona: "Vito",
      status: this.status,
      mode: this.mode,
      articleId: this.article?.id || "",
      articleTitle: this.article?.title || "",
      sourceName: this.article?.sourceName || "",
      voiceName: this.getSelectedVoiceName(),
      voiceIsMale: this.getSelectedVoiceEntry()?.isMale ?? false,
      currentIndex: this.currentIndex,
      totalSegments: this.segments.length,
      currentBlockIndex: seg ? seg.blockIndex : -99,
      currentText: seg ? seg.displayText : "",
      briefingIndex: this.briefingIndex,
      briefingTotal: this.briefingArticles.length,
      rate: this.settings.vitoRate,
      pitch: this.settings.vitoPitch,
      volume: this.settings.vitoVolume,
      autoNext: this.settings.vitoAutoNext,
      errorMessage: this.errorMessage
    };
  }

  emit() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // Never break speech engine on UI listener errors
      }
    }
  }

  startKeepAlive() {
    this.stopKeepAlive();
    // Chromium/Brave can freeze long speechSynthesis queues unless nudged periodically
    this.keepAliveTimer = setInterval(() => {
      if (this.status === "speaking" && this.supported && speechSynthesis.speaking && !speechSynthesis.paused) {
        speechSynthesis.pause();
        speechSynthesis.resume();
      }
    }, 10000);
  }

  stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  cancelNative() {
    if (!this.supported) return;
    try {
      speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  stop() {
    this.sessionId++;
    this.stopKeepAlive();
    this.cancelNative();
    this.status = "idle";
    this.currentIndex = -1;
    this.errorMessage = "";
    this.emit();
  }

  speakSample() {
    if (!this.supported) {
      this.status = "error";
      this.errorMessage = "Text-to-speech is not supported in this browser.";
      this.emit();
      return;
    }
    this.sessionId++;
    this.stopKeepAlive();
    this.cancelNative();
    this.mode = "sample";
    this.article = { id: "sample", title: "Vito Voice Preview", sourceName: "NewsVito" };
    this.segments = [
      {
        index: 0,
        blockIndex: -1,
        text: "Hey, I'm Vito, your briefing voice on NewsVito. I read the latest hacking, cybersecurity, and A I stories from newest to oldest.",
        displayText: "Hey, I'm Vito, your briefing voice on NewsVito."
      }
    ];
    this.currentIndex = 0;
    this.status = "speaking";
    this.errorMessage = "";
    this.emit();
    this.speakCurrent(this.sessionId);
  }

  speakArticleFromBlock(article, blocks, blockIdx = 0) {
    if (!this.supported) {
      this.status = "error";
      this.errorMessage = "Text-to-speech is not supported in this browser.";
      this.emit();
      return;
    }
    const segs = buildSpeechSegments(article, blocks, {
      readTitleFirst: this.settings.vitoReadTitleFirst,
      skipCode: this.settings.vitoSkipCode,
      pronounceTech: this.settings.vitoPronounceTech
    });
    const targetIdx = segs.findIndex((s) => s.blockIndex === blockIdx);
    this.speakArticle(article, blocks, targetIdx !== -1 ? targetIdx : 0);
  }

  speakArticle(article, blocks, startIndex = 0) {
    if (!this.supported) {
      this.status = "error";
      this.errorMessage = "Text-to-speech is not supported in this browser.";
      this.emit();
      return;
    }
    const segs = buildSpeechSegments(article, blocks, {
      readTitleFirst: this.settings.vitoReadTitleFirst,
      skipCode: this.settings.vitoSkipCode,
      pronounceTech: this.settings.vitoPronounceTech
    });
    if (segs.length === 0) {
      this.status = "error";
      this.errorMessage = "No readable text found in this article.";
      this.emit();
      return;
    }
    this.sessionId++;
    this.stopKeepAlive();
    this.cancelNative();
    this.mode = "article";
    this.article = article;
    this.segments = segs;
    this.currentIndex = Math.max(0, Math.min(segs.length - 1, startIndex));
    this.status = "speaking";
    this.errorMessage = "";
    this.startKeepAlive();
    this.emit();
    // Tiny delay avoids Chromium canceling the newly queued utterance right after cancel()
    const mySession = this.sessionId;
    setTimeout(() => this.speakCurrent(mySession), 45);
  }

  speakBriefing(articles, maxCount = 12) {
    if (!this.supported || !articles?.length) return;
    const queue = articles.slice(0, maxCount);
    this.sessionId++;
    this.stopKeepAlive();
    this.cancelNative();
    this.mode = "briefing";
    this.briefingArticles = queue;
    this.briefingIndex = 0;
    this.loadBriefingItem(0, this.sessionId, true);
  }

  loadBriefingItem(idx, mySession, includeIntro = false) {
    if (mySession !== this.sessionId) return;
    if (idx < 0 || idx >= this.briefingArticles.length) {
      this.stop();
      return;
    }
    this.briefingIndex = idx;
    const art = this.briefingArticles[idx];
    this.article = art;
    const segs = [];

    if (includeIntro) {
      segs.push({
        index: 0,
        blockIndex: -1,
        text: `Good briefing. I'm Vito. Here are the top ${this.briefingArticles.length} latest stories from NewsVito, ordered newest first.`,
        displayText: `Vito Daily Briefing (${this.briefingArticles.length} stories)`
      });
    }

    const headText = prepareTextForVito(
      `Story ${idx + 1}, from ${art.sourceName}. ${art.title}.`,
      { pronounceTech: this.settings.vitoPronounceTech }
    );
    segs.push({
      index: segs.length,
      blockIndex: -1,
      text: headText,
      displayText: art.title
    });

    const bodySource = art.summary || (art.content || "").slice(0, 320);
    if (bodySource) {
      const sents = splitIntoSentences(prepareTextForVito(bodySource, { pronounceTech: this.settings.vitoPronounceTech }));
      for (const s of sents.slice(0, 3)) {
        segs.push({
          index: segs.length,
          blockIndex: 0,
          text: s,
          displayText: s
        });
      }
    }

    this.segments = segs;
    this.currentIndex = 0;
    this.status = "speaking";
    this.errorMessage = "";
    this.startKeepAlive();
    if (typeof this.onBriefingArticleChange === "function") {
      this.onBriefingArticleChange(art, idx);
    }
    this.emit();
    setTimeout(() => this.speakCurrent(mySession), 45);
  }

  speakCurrent(mySession) {
    if (mySession !== this.sessionId || !this.supported) return;
    const seg = this.segments[this.currentIndex];
    if (!seg) {
      this.handleSequenceComplete(mySession);
      return;
    }

    const utter = new SpeechSynthesisUtterance(seg.text);
    const chosen = this.getSelectedVoiceEntry();
    if (chosen?.voice) {
      utter.voice = chosen.voice;
      utter.lang = chosen.lang || "en-US";
    } else {
      utter.lang = "en-US";
    }
    utter.rate = Math.max(0.6, Math.min(2.2, Number(this.settings.vitoRate) || 1.0));
    utter.pitch = Math.max(0.6, Math.min(1.4, Number(this.settings.vitoPitch) || 0.92));
    utter.volume = Math.max(0, Math.min(1, Number(this.settings.vitoVolume) ?? 1.0));

    utter.onend = () => {
      if (mySession !== this.sessionId) return;
      if (this.status !== "speaking") return;
      if (this.currentIndex + 1 < this.segments.length) {
        this.currentIndex++;
        this.emit();
        this.speakCurrent(mySession);
      } else {
        this.handleSequenceComplete(mySession);
      }
    };

    utter.onerror = (ev) => {
      if (mySession !== this.sessionId) return;
      const errType = ev?.error || "";
      if (errType === "canceled" || errType === "interrupted") return;
      if (errType === "not-allowed") {
        this.status = "paused";
        this.errorMessage = "Click Play to let Vito start speaking.";
      } else {
        this.status = "error";
        this.errorMessage = `Speech error: ${errType || "unknown"}`;
      }
      this.stopKeepAlive();
      this.emit();
    };

    try {
      speechSynthesis.speak(utter);
    } catch (err) {
      this.status = "error";
      this.errorMessage = err?.message || "Could not start speech synthesis.";
      this.stopKeepAlive();
      this.emit();
    }
  }

  handleSequenceComplete(mySession) {
    if (mySession !== this.sessionId) return;
    if (this.mode === "briefing") {
      if (this.briefingIndex + 1 < this.briefingArticles.length) {
        this.loadBriefingItem(this.briefingIndex + 1, mySession, false);
        return;
      }
      this.stop();
      return;
    }

    const finishedArticle = this.article;
    this.stop();
    if (this.mode === "article" && this.settings.vitoAutoNext && typeof this.onArticleFinished === "function") {
      this.onArticleFinished(finishedArticle);
    }
  }

  pause() {
    if (!this.supported || this.status !== "speaking") return;
    this.status = "paused";
    try {
      speechSynthesis.pause();
    } catch {
      // Fallback if pause not supported
    }
    this.stopKeepAlive();
    this.emit();
  }

  resume() {
    if (!this.supported || this.status !== "paused") return;
    this.status = "speaking";
    this.errorMessage = "";
    this.startKeepAlive();
    if (speechSynthesis.paused && speechSynthesis.speaking) {
      try {
        speechSynthesis.resume();
        this.emit();
        return;
      } catch {
        // Fall through to re-speak current segment
      }
    }
    this.sessionId++;
    const mySession = this.sessionId;
    this.emit();
    this.speakCurrent(mySession);
  }

  togglePause() {
    if (this.status === "speaking") this.pause();
    else if (this.status === "paused") this.resume();
  }

  jumpToIndex(idx) {
    if (!this.segments.length) return;
    const clamped = Math.max(0, Math.min(this.segments.length - 1, idx));
    this.sessionId++;
    this.cancelNative();
    this.currentIndex = clamped;
    this.status = "speaking";
    this.errorMessage = "";
    this.startKeepAlive();
    this.emit();
    const mySession = this.sessionId;
    setTimeout(() => this.speakCurrent(mySession), 45);
  }

  nextSentence() {
    if (this.currentIndex + 1 < this.segments.length) {
      this.jumpToIndex(this.currentIndex + 1);
    } else if (this.mode === "briefing" && this.briefingIndex + 1 < this.briefingArticles.length) {
      this.sessionId++;
      this.cancelNative();
      this.loadBriefingItem(this.briefingIndex + 1, this.sessionId, false);
    }
  }

  prevSentence() {
    if (this.currentIndex > 0) {
      this.jumpToIndex(this.currentIndex - 1);
    } else if (this.mode === "briefing" && this.briefingIndex > 0) {
      this.sessionId++;
      this.cancelNative();
      this.loadBriefingItem(this.briefingIndex - 1, this.sessionId, false);
    }
  }

  jumpToBlock(blockIndex) {
    const idx = this.segments.findIndex((s) => s.blockIndex === blockIndex);
    if (idx !== -1) this.jumpToIndex(idx);
  }

  setRate(rate) {
    const clamped = Math.max(0.6, Math.min(2.2, Number(rate) || 1.0));
    this.settings.vitoRate = clamped;
    if (this.status === "speaking" && this.currentIndex >= 0) {
      this.jumpToIndex(this.currentIndex);
    } else {
      this.emit();
    }
  }

  setPitch(pitch) {
    const clamped = Math.max(0.6, Math.min(1.4, Number(pitch) || 0.92));
    this.settings.vitoPitch = clamped;
    this.emit();
  }

  setVolume(volume) {
    const clamped = Math.max(0, Math.min(1, Number(volume) ?? 1.0));
    this.settings.vitoVolume = clamped;
    this.emit();
  }
}
