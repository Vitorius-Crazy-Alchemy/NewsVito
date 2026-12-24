/**
 * NewsVito category definitions, colors, and keyword classification weights.
 */
export const CATEGORIES = [
  {
    id: "exploits",
    label: "Hacking & Exploits",
    shortLabel: "Exploits",
    color: "#fb7185",
    bg: "rgba(251, 113, 133, 0.14)",
    icon: "crosshair",
    description: "Zero-days, PoCs, red teaming, web hacking, pentesting, and offensive security.",
    keywords: [
      ["zero-day", 5], ["zero day", 5], ["0-day", 5], ["0day", 5],
      ["exploit", 4], ["exploited", 4], ["exploitation", 4],
      ["rce", 4], ["remote code execution", 5], ["privilege escalation", 4],
      ["sql injection", 4], ["sqli", 4], ["xss", 4], ["ssrf", 4], ["csrf", 3],
      ["buffer overflow", 4], ["use-after-free", 4], ["heap overflow", 4],
      ["jailbreak", 3], ["rootkit", 3], ["shellcode", 4], ["pentest", 4],
      ["penetration test", 4], ["red team", 4], ["bug bounty", 3], ["ctf", 3],
      ["proof of concept", 4], ["poc", 2], ["bypass", 2], ["backdoor", 3],
      ["auth bypass", 5], ["authentication bypass", 5], ["command injection", 4],
      ["deserialization", 4], ["hacked", 2], ["hacking", 3], ["hacker", 2],
      ["hackers", 2], ["reverse engineer", 3], ["binary", 2], ["pwn", 3]
    ]
  },
  {
    id: "vulnerabilities",
    label: "Vulnerabilities & CVEs",
    shortLabel: "CVEs",
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.14)",
    icon: "alert",
    description: "CVEs, security advisories, CISA KEV alerts, critical flaws, and patch Tuesdays.",
    keywords: [
      ["cve-", 6], ["cvss", 5], ["cisa", 5], ["kev", 4],
      ["patch tuesday", 5], ["advisory", 4], ["security update", 4],
      ["security patch", 4], ["patched", 3], ["patches", 3],
      ["vulnerability", 4], ["vulnerabilities", 4], ["flaw", 3], ["flaws", 3],
      ["critical bug", 4], ["out-of-bounds", 4], ["nvd", 4], ["cert", 2],
      ["hotfix", 3], ["disclosure", 3], ["unpatched", 4], ["mitigation", 2],
      ["affected versions", 4], ["upgrade immediately", 4]
    ]
  },
  {
    id: "ai-security",
    label: "AI Security",
    shortLabel: "AI Sec",
    color: "#e879f9",
    bg: "rgba(232, 121, 249, 0.14)",
    icon: "shieldSpark",
    description: "Prompt injection, LLM jailbreaks, adversarial ML, AI safety, deepfakes, and AI-powered attacks.",
    keywords: [
      ["prompt injection", 7], ["indirect prompt injection", 8],
      ["llm security", 7], ["ai security", 7], ["ai safety", 5],
      ["adversarial attack", 6], ["adversarial machine learning", 6],
      ["model poisoning", 7], ["data poisoning", 6], ["model jailbreak", 7],
      ["deepfake", 5], ["voice cloning", 5], ["ai-powered attack", 6],
      ["ai-powered malware", 7], ["ai phishing", 6], ["ai scam", 5],
      ["ai cyber", 6], ["ai vulnerability", 7], ["ai red team", 7],
      ["mcp vulnerability", 7], ["agent hijacking", 7], ["agentic security", 7],
      ["shadow ai", 6], ["ai guardrail", 5], ["guardrails", 4],
      ["hallucination exploit", 6], ["slopsquatting", 7], ["weight exfiltration", 6],
      ["alignment faking", 5], ["bioweapon", 4], ["frontier safety", 5]
    ]
  },
  {
    id: "ai",
    label: "AI & LLMs",
    shortLabel: "AI",
    color: "#a78bfa",
    bg: "rgba(167, 139, 250, 0.14)",
    icon: "cpu",
    description: "Foundation models, LLMs, AI agents, research papers, open weights, and AI industry news.",
    keywords: [
      ["openai", 5], ["anthropic", 5], ["claude", 5], ["chatgpt", 5], ["gpt-", 5],
      ["gemini", 4], ["deepmind", 5], ["llama", 4], ["mistral", 4], ["deepseek", 5],
      ["hugging face", 5], ["huggingface", 5], ["qwen", 4], ["grok", 3],
      ["llm", 5], ["large language model", 6], ["foundation model", 5],
      ["generative ai", 5], ["genai", 5], ["artificial intelligence", 5],
      ["machine learning", 4], ["neural network", 4], ["transformer", 3],
      ["ai agent", 5], ["agentic", 4], ["diffusion", 3], ["fine-tuning", 4],
      ["fine-tune", 4], ["open-weights", 5], ["open weights", 5], ["open-source ai", 5],
      ["benchmark", 3], ["reasoning model", 5], ["multimodal", 4], ["rag", 3],
      ["inference", 3], ["nvidia", 3], ["gpu", 2], ["cuda", 3], ["copilot", 3],
      ["sora", 4], ["whisper", 3], ["embedding", 3], ["token", 2], ["prompt", 2],
      ["ai model", 5], ["ai chip", 4], ["ai startup", 4], ["ai tool", 4]
    ]
  },
  {
    id: "malware",
    label: "Malware & Ransomware",
    shortLabel: "Malware",
    color: "#f87171",
    bg: "rgba(248, 113, 113, 0.14)",
    icon: "bug",
    description: "Ransomware gangs, APT threat actors, trojans, infostealers, spyware, and botnets.",
    keywords: [
      ["ransomware", 6], ["malware", 5], ["trojan", 5], ["infostealer", 6],
      ["info-stealer", 6], ["stealer", 4], ["spyware", 5], ["pegasus", 5],
      ["botnet", 5], ["ddos", 4], ["wiper", 5], ["keylogger", 5],
      ["rat", 3], ["remote access trojan", 6], ["c2", 3], ["command-and-control", 5],
      ["apt", 4], ["threat actor", 4], ["threat group", 4], ["lazarus", 5],
      ["sandworm", 5], ["volt typhoon", 6], ["salt typhoon", 6], ["lockbit", 6],
      ["blackcat", 6], ["alphv", 6], ["clop", 5], ["cl0p", 5], ["akira", 5],
      ["ransomhub", 6], ["phishing", 4], ["spear-phishing", 5], ["loader", 3],
      ["dropper", 4], ["campaign", 2], ["lumma", 5], ["cobalt strike", 5],
      ["webshell", 4], ["obfuscat", 3], ["payload", 3]
    ]
  },
  {
    id: "breaches",
    label: "Data Breaches",
    shortLabel: "Breaches",
    color: "#fb923c",
    bg: "rgba(251, 146, 60, 0.14)",
    icon: "database",
    description: "Data leaks, extortion dumps, corporate intrusions, exposed databases, and cyber incidents.",
    keywords: [
      ["data breach", 6], ["breach", 4], ["breached", 5], ["data leak", 6],
      ["leaked", 4], ["leak", 3], ["extortion", 5], ["stolen data", 6],
      ["exposed database", 6], ["million records", 6], ["million users", 5],
      ["personal data", 4], ["customer data", 5], ["credentials exposed", 5],
      ["dark web", 4], ["cyberattack", 4], ["cyber attack", 4],
      ["security incident", 4], ["incident", 2], ["outage", 3],
      ["disrupted", 3], ["compromised", 4], ["compromise", 3],
      ["ransom", 4], ["exfiltrat", 5], ["defaced", 4], ["misconfigured bucket", 5]
    ]
  },
  {
    id: "privacy",
    label: "Privacy & Crypto",
    shortLabel: "Privacy",
    color: "#34d399",
    bg: "rgba(52, 211, 153, 0.14)",
    icon: "lock",
    description: "Digital privacy, surveillance, end-to-end encryption, VPNs, Tor, and cryptocurrency security.",
    keywords: [
      ["privacy", 5], ["surveillance", 5], ["encryption", 5], ["encrypted", 4],
      ["end-to-end", 4], ["e2ee", 5], ["post-quantum", 5], ["cryptography", 5],
      ["crypto", 3], ["cryptocurrency", 4], ["bitcoin", 4], ["ethereum", 4],
      ["defi", 4], ["smart contract", 5], ["wallet", 3], ["web3", 4],
      ["vpn", 4], ["tor", 3], ["signal", 3], ["tracker", 4], ["tracking", 3],
      ["fingerprinting", 4], ["wiretap", 5], ["gdpr", 4], ["data broker", 5],
      ["censorship", 4], ["anonymity", 4], ["passkey", 4], ["zero-knowledge", 5]
    ]
  },
  {
    id: "cloud",
    label: "Cloud & DevSecOps",
    shortLabel: "Cloud",
    color: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.14)",
    icon: "cloud",
    description: "AWS/Azure/GCP security, Kubernetes, Docker, supply chain attacks, npm/PyPI, and CI/CD.",
    keywords: [
      ["supply chain", 5], ["supply-chain", 5], ["npm", 5], ["pypi", 5],
      ["rubygems", 5], ["crates.io", 5], ["github", 3], ["gitlab", 4],
      ["ci/cd", 5], ["devsecops", 6], ["kubernetes", 5], ["k8s", 5],
      ["docker", 4], ["container", 4], ["aws", 4], ["azure", 4], ["gcp", 4],
      ["cloud security", 5], ["cloud", 2], ["s3 bucket", 5], ["terraform", 4],
      ["iam", 3], ["oauth", 4], ["oidc", 4], ["sso", 3], ["active directory", 4],
      ["entra id", 4], ["okta", 4], ["api key", 4], ["secret leak", 5],
      ["malicious package", 6], ["typosquat", 5], ["sbom", 4], ["open source", 2]
    ]
  },
  {
    id: "hardware",
    label: "Hardware & IoT",
    shortLabel: "Hardware",
    color: "#818cf8",
    bg: "rgba(129, 140, 248, 0.14)",
    icon: "chip",
    description: "Firmware, routers, chip flaws, side-channel attacks, mobile iOS/Android, and embedded devices.",
    keywords: [
      ["firmware", 5], ["bios", 5], ["uefi", 5], ["iot", 5], ["router", 4],
      ["smart tv", 4], ["camera", 3], ["automotive", 4], ["vehicle", 3],
      ["bluetooth", 5], ["wi-fi", 4], ["wifi", 4], ["zigbee", 5], ["rfid", 5],
      ["side-channel", 5], ["spectre", 5], ["rowhammer", 6], ["intel", 3],
      ["amd", 3], ["arm", 2], ["qualcomm", 4], ["apple silicon", 4],
      ["iphone", 3], ["ios", 3], ["android", 3], ["modem", 4], ["baseband", 5],
      ["jtag", 5], ["hardware", 3], ["embedded", 4], ["ics", 4], ["scada", 5],
      ["ot security", 5], ["industrial control", 5], ["usb", 3]
    ]
  },
  {
    id: "policy",
    label: "Policy & Law",
    shortLabel: "Policy",
    color: "#94a3b8",
    bg: "rgba(148, 163, 184, 0.16)",
    icon: "scale",
    description: "Arrests, takedowns, cyber law, sanctions, government regulations, and geopolitics.",
    keywords: [
      ["fbi", 5], ["doj", 5], ["europol", 5], ["interpol", 5], ["nsa", 4],
      ["gchq", 4], ["arrested", 5], ["indicted", 5], ["indictment", 5],
      ["sentenced", 5], ["seized", 4], ["takedown", 5], ["sanctions", 5],
      ["regulation", 5], ["regulatory", 4], ["legislation", 5], ["lawsuit", 4],
      ["sued", 4], ["fine", 3], ["fined", 4], ["penalty", 4], ["court", 3],
      ["ftc", 4], ["sec", 3], ["eu ai act", 6], ["executive order", 5],
      ["congress", 4], ["senate", 4], ["parliament", 4], ["ban", 3],
      ["banned", 3], ["geopolit", 4], ["espionage", 4], ["nation-state", 4],
      ["copyright", 3], ["antitrust", 4], ["white house", 4]
    ]
  },
  {
    id: "tools",
    label: "Tools & Research",
    shortLabel: "Research",
    color: "#2dd4bf",
    bg: "rgba(45, 212, 191, 0.14)",
    icon: "wrench",
    description: "Open-source security tools, deep technical writeups, whitepapers, and defensive frameworks.",
    keywords: [
      ["open-source tool", 5], ["tool release", 5], ["toolkit", 4],
      ["framework", 3], ["scanner", 4], ["burp suite", 5], ["wireshark", 5],
      ["nmap", 5], ["metasploit", 5], ["ghidra", 5], ["frida", 5], ["radare", 5],
      ["yara", 5], ["sigma rule", 5], ["detection rule", 5], ["playbook", 4],
      ["tutorial", 4], ["guide", 2], ["deep dive", 3], ["how to", 2],
      ["writeup", 4], ["write-up", 4], ["research paper", 4], ["whitepaper", 4],
      ["arxiv", 5], ["case study", 3], ["analysis", 2], ["benchmarking", 3],
      ["honeypot", 5], ["dfir", 5], ["forensic", 4]
    ]
  },
  {
    id: "cybersecurity",
    label: "Cybersecurity",
    shortLabel: "Security",
    color: "#60a5fa",
    bg: "rgba(96, 165, 250, 0.14)",
    icon: "shield",
    description: "General enterprise security, defense strategy, SOC operations, MFA, and industry briefings.",
    keywords: [
      ["cybersecurity", 4], ["cyber security", 4], ["infosec", 4],
      ["ciso", 5], ["soc", 3], ["siem", 4], ["edr", 4], ["xdr", 4],
      ["zero trust", 5], ["mfa", 4], ["firewall", 4], ["antivirus", 4],
      ["endpoint", 3], ["defender", 3], ["enterprise security", 4],
      ["security team", 3], ["defense", 2], ["defensive", 3],
      ["threat intelligence", 4], ["threat report", 4], ["security posture", 4],
      ["identity", 2], ["email security", 4], ["dns", 2], ["browser security", 4]
    ]
  }
];

export const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id) {
  return CATEGORY_MAP.get(id) || CATEGORY_MAP.get("cybersecurity");
}
