/**
 * Curated hacking, cybersecurity, vulnerability, privacy, and AI RSS/Atom feeds.
 * All URLs verified as active primary feeds; users can toggle, edit, add, or import custom feeds.
 */
export const DEFAULT_FEEDS = [
  // --- Hacking, Exploits & Offensive Security ---
  {
    id: "the-hacker-news",
    name: "The Hacker News",
    url: "https://feeds.feedburner.com/TheHackersNews",
    siteUrl: "https://thehackernews.com",
    defaultCategory: "exploits",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "bleepingcomputer",
    name: "BleepingComputer",
    url: "https://www.bleepingcomputer.com/feed/",
    siteUrl: "https://www.bleepingcomputer.com",
    defaultCategory: "cybersecurity",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "hackread",
    name: "Hackread",
    url: "https://hackread.com/feed/",
    siteUrl: "https://hackread.com",
    defaultCategory: "exploits",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "portswigger-daily-swig",
    name: "PortSwigger Daily Swig",
    url: "https://portswigger.net/daily-swig/rss",
    siteUrl: "https://portswigger.net/daily-swig",
    defaultCategory: "exploits",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "portswigger-research",
    name: "PortSwigger Research",
    url: "https://portswigger.net/research/rss",
    siteUrl: "https://portswigger.net/research",
    defaultCategory: "tools",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "google-project-zero",
    name: "Google Project Zero",
    url: "https://googleprojectzero.blogspot.com/feeds/posts/default",
    siteUrl: "https://googleprojectzero.blogspot.com",
    defaultCategory: "exploits",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "darknet-uk",
    name: "Darknet",
    url: "https://www.darknet.org.uk/feed/",
    siteUrl: "https://www.darknet.org.uk",
    defaultCategory: "tools",
    group: "Hacking & Exploits",
    enabled: true
  },
  {
    id: "trail-of-bits",
    name: "Trail of Bits",
    url: "https://blog.trailofbits.com/feed/",
    siteUrl: "https://blog.trailofbits.com",
    defaultCategory: "tools",
    group: "Hacking & Exploits",
    enabled: true
  },

  // --- Vulnerabilities, Advisories & Threat Intel ---
  {
    id: "cisa-advisories",
    name: "CISA Advisories",
    url: "https://www.cisa.gov/cybersecurity-advisories/all.xml",
    siteUrl: "https://www.cisa.gov/news-events/cybersecurity-advisories",
    defaultCategory: "vulnerabilities",
    group: "Threat Intel & CVEs",
    enabled: true
  },
  {
    id: "sans-isc",
    name: "SANS ISC Diary",
    url: "https://isc.sans.edu/rssfeed_full.xml",
    siteUrl: "https://isc.sans.edu",
    defaultCategory: "vulnerabilities",
    group: "Threat Intel & CVEs",
    enabled: true
  },
  {
    id: "cisco-talos",
    name: "Cisco Talos",
    url: "https://blog.talosintelligence.com/rss/",
    siteUrl: "https://blog.talosintelligence.com",
    defaultCategory: "malware",
    group: "Threat Intel & CVEs",
    enabled: true
  },
  {
    id: "unit-42",
    name: "Palo Alto Unit 42",
    url: "https://unit42.paloaltonetworks.com/feed/",
    siteUrl: "https://unit42.paloaltonetworks.com",
    defaultCategory: "malware",
    group: "Threat Intel & CVEs",
    enabled: true
  },
  {
    id: "microsoft-security",
    name: "Microsoft Security",
    url: "https://www.microsoft.com/en-us/security/blog/feed/",
    siteUrl: "https://www.microsoft.com/en-us/security/blog/",
    defaultCategory: "cybersecurity",
    group: "Threat Intel & CVEs",
    enabled: true
  },
  {
    id: "google-security",
    name: "Google Security Blog",
    url: "https://security.googleblog.com/feeds/posts/default",
    siteUrl: "https://security.googleblog.com",
    defaultCategory: "cybersecurity",
    group: "Threat Intel & CVEs",
    enabled: true
  },

  // --- Cybersecurity Journalism ---
  {
    id: "krebs-on-security",
    name: "Krebs on Security",
    url: "https://krebsonsecurity.com/feed/",
    siteUrl: "https://krebsonsecurity.com",
    defaultCategory: "breaches",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "dark-reading",
    name: "Dark Reading",
    url: "https://www.darkreading.com/rss.xml",
    siteUrl: "https://www.darkreading.com",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "securityweek",
    name: "SecurityWeek",
    url: "https://www.securityweek.com/feed/",
    siteUrl: "https://www.securityweek.com",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "the-record",
    name: "The Record",
    url: "https://therecord.media/feed",
    siteUrl: "https://therecord.media",
    defaultCategory: "policy",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "cyberscoop",
    name: "CyberScoop",
    url: "https://www.cyberscoop.com/feed/",
    siteUrl: "https://www.cyberscoop.com",
    defaultCategory: "policy",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "the-register-security",
    name: "The Register Security",
    url: "https://www.theregister.com/security/headlines.atom",
    siteUrl: "https://www.theregister.com/security/",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "ars-security",
    name: "Ars Technica Security",
    url: "https://arstechnica.com/security/feed/",
    siteUrl: "https://arstechnica.com/security/",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "wired-security",
    name: "WIRED Security",
    url: "https://www.wired.com/feed/category/security/rss",
    siteUrl: "https://www.wired.com/category/security/",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },
  {
    id: "graham-cluley",
    name: "Graham Cluley",
    url: "https://grahamcluley.com/feed/",
    siteUrl: "https://grahamcluley.com",
    defaultCategory: "cybersecurity",
    group: "Cybersecurity News",
    enabled: true
  },

  // --- Privacy, Cryptography & Policy ---
  {
    id: "schneier-security",
    name: "Schneier on Security",
    url: "https://www.schneier.com/blog/atom.xml",
    siteUrl: "https://www.schneier.com",
    defaultCategory: "privacy",
    group: "Privacy & Policy",
    enabled: true
  },
  {
    id: "eff-deeplinks",
    name: "EFF Deeplinks",
    url: "https://www.eff.org/rss/updates.xml",
    siteUrl: "https://www.eff.org/deeplinks",
    defaultCategory: "privacy",
    group: "Privacy & Policy",
    enabled: true
  },

  // --- AI, LLMs & AI Security ---
  {
    id: "openai-news",
    name: "OpenAI News",
    url: "https://openai.com/news/rss.xml",
    siteUrl: "https://openai.com/news/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "google-deepmind",
    name: "Google DeepMind",
    url: "https://deepmind.google/blog/rss.xml",
    siteUrl: "https://deepmind.google/blog/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "hugging-face",
    name: "Hugging Face Blog",
    url: "https://huggingface.co/blog/feed.xml",
    siteUrl: "https://huggingface.co/blog",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "techcrunch-ai",
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    siteUrl: "https://techcrunch.com/category/artificial-intelligence/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "mit-tech-review-ai",
    name: "MIT Tech Review AI",
    url: "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
    siteUrl: "https://www.technologyreview.com/topic/artificial-intelligence/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "ars-ai",
    name: "Ars Technica AI",
    url: "https://arstechnica.com/ai/feed/",
    siteUrl: "https://arstechnica.com/ai/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "simon-willison",
    name: "Simon Willison",
    url: "https://simonwillison.net/atom/everything/",
    siteUrl: "https://simonwillison.net",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "marktechpost",
    name: "MarkTechPost",
    url: "https://www.marktechpost.com/feed/",
    siteUrl: "https://www.marktechpost.com",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "nvidia-dev-blog",
    name: "NVIDIA Dev Blog",
    url: "https://developer.nvidia.com/blog/feed/",
    siteUrl: "https://developer.nvidia.com/blog/",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  },
  {
    id: "venturebeat",
    name: "VentureBeat",
    url: "https://venturebeat.com/feed/",
    siteUrl: "https://venturebeat.com",
    defaultCategory: "ai",
    group: "AI & AI Security",
    enabled: true
  }
];
