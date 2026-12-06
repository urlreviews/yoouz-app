// Place and review utility functions
import { Place, VideoReview, VideoAuthor, UserProfile } from "../types";
import { getCleanLogoUrl, KNOWN_BRAND_BANNERS, KNOWN_BRAND_LOGOS, getProxiedImageUrl, YOOUZ_LOGO_DATA_URI } from "./logoUtils";
import { generateGoogleLetterAvatarSvg } from "../lib/avatar";
import { getCanonicalUserKey, formatAnonymousUserDisplayName, isLegacyDeletedIdentity } from "../lib/userCanonicalization";

export const YOOUZ_VIDEOS_CACHE_KEY = "yoouz_cached_videos_v50_photo_pivot";

/**
 * Universal, highly robust review timestamp extractor
 * Handles createdAtMs, createdAt ISO/SQL strings, recordedAt, rev- timestamp IDs, and date objects
 */
export function getReviewTime(v: any): number {
  if (!v) return 0;
  let fromMs = 0;
  if (typeof v.createdAtMs === "number" && !isNaN(v.createdAtMs) && v.createdAtMs > 0) {
    fromMs = v.createdAtMs;
  }
  let fromDt = 0;
  if (v.createdAt && typeof v.createdAt === "string") {
    try {
      const normalized = v.createdAt.includes("T") ? v.createdAt : v.createdAt.replace(" ", "T") + (v.createdAt.endsWith("Z") ? "" : "Z");
      const parsed = new Date(normalized).getTime();
      if (!isNaN(parsed) && parsed > 0) fromDt = parsed;
    } catch (e) {}
  }
  let fromRec = 0;
  if (v.recordedAt && typeof v.recordedAt === "string" && v.recordedAt !== "Just now") {
    try {
      const parsed = new Date(v.recordedAt).getTime();
      if (!isNaN(parsed) && parsed > 0) fromRec = parsed;
    } catch (e) {}
  }
  let fromId = 0;
  if (v.id && typeof v.id === "string" && v.id.startsWith("rev-")) {
    const parts = v.id.split("-");
    if (parts.length >= 2) {
      const parsed = parseInt(parts[1], 10);
      if (!isNaN(parsed) && parsed > 1600000000000) fromId = parsed;
    }
  }
  return Math.max(fromMs, fromDt, fromRec, fromId, 0);
}

const TWO_PART_TLDS = new Set([
  "co.uk", "org.uk", "gov.uk", "ac.uk", "me.uk", "net.uk", "ltd.uk", "plc.uk", "nhs.uk", "sch.uk", "police.uk",
  "com.au", "net.au", "org.au", "edu.au", "gov.au", "asn.au", "id.au",
  "co.nz", "org.nz", "net.nz", "govt.nz", "ac.nz", "school.nz", "geek.nz", "iwi.nz",
  "co.il", "org.il", "net.il", "gov.il", "ac.il", "muni.il", "k12.il", "idf.il",
  "com.br", "org.br", "net.br", "gov.br", "edu.br", "mil.br", "art.br", "ind.br", "jus.br", "leg.br",
  "com.tr", "org.tr", "net.tr", "gov.tr", "edu.tr", "bel.tr", "k12.tr", "pol.tr", "av.tr", "gen.tr",
  "co.za", "org.za", "net.za", "gov.za", "ac.za", "edu.za", "web.za", "law.za",
  "com.sg", "org.sg", "edu.sg", "gov.sg", "net.sg",
  "com.my", "org.my", "net.my", "gov.my", "edu.my",
  "com.mx", "org.mx", "net.mx", "edu.mx", "gob.mx",
  "com.ar", "org.ar", "net.ar", "gov.ar", "gob.ar", "edu.ar", "tur.ar",
  "com.co", "org.co", "net.co", "gov.co", "edu.co",
  "com.pe", "org.pe", "edu.pe", "gob.pe", "com.ec", "edu.ec", "gob.ec", "com.uy", "edu.uy", "gub.uy", "com.ve", "edu.ve", "gob.ve", "gob.cl",
  "co.in", "org.in", "net.in", "gov.in", "edu.in", "ac.in", "res.in", "nic.in", "ernet.in",
  "com.ph", "org.ph", "net.ph", "gov.ph", "edu.ph",
  "com.ng", "org.ng", "gov.ng", "edu.ng",
  "com.es", "org.es", "nom.es", "gob.es", "edu.es",
  "com.de", "org.de",
  "com.pl", "org.pl", "net.pl", "edu.pl", "gov.pl",
  "com.tw", "org.tw", "net.tw", "gov.tw", "edu.tw",
  "com.hk", "org.hk", "net.hk", "gov.hk", "edu.hk",
  "co.jp", "or.jp", "ne.jp", "ac.jp", "go.jp", "ed.jp", "gr.jp", "lg.jp",
  "co.kr", "or.kr", "ne.kr", "re.kr", "go.kr", "ac.kr", "hs.kr", "ms.kr", "es.kr",
  "com.cn", "org.cn", "net.cn", "gov.cn", "edu.cn", "ac.cn",
  "com.ua", "org.ua", "net.ua", "gov.ua", "edu.ua", "kiev.ua",
  "co.th", "or.th", "ac.th", "go.th", "in.th",
  "co.id", "or.id", "ac.id", "go.id", "web.id", "sch.id",
  "com.vn", "org.vn", "net.vn", "gov.vn", "edu.vn",
  "com.pk", "org.pk", "gov.pk", "edu.pk",
  "com.bd", "org.bd", "gov.bd", "edu.bd",
  "ac.lk", "com.lk", "gov.lk",
  "com.sa", "edu.sa", "gov.sa", "org.sa", "net.sa",
  "com.ae", "ac.ae", "gov.ae", "org.ae", "net.ae", "sch.ae",
  "com.eg", "edu.eg", "gov.eg", "org.eg", "sci.eg",
  "com.jo", "edu.jo", "gov.jo", "com.lb", "edu.lb", "gov.lb",
  "com.kw", "edu.kw", "gov.kw", "com.qa", "edu.qa", "gov.qa",
  "com.bh", "edu.bh", "gov.bh", "com.om", "edu.om", "gov.om",
  "co.ma", "ac.ma", "gov.ma", "org.ma",
  "gouv.fr", "asso.fr", "com.pt", "org.pt", "edu.pt", "gov.pt",
  "edu.gr", "com.gr", "gov.gr", "org.gr",
  "ac.at", "co.at", "or.at", "gv.at", "ac.be", "co.hu",
  "gov.ie", "gov.it", "edu.it", "gov.ro", "com.ro", "org.ro",
  "com.cy", "ac.cy", "gov.cy", "com.mt", "edu.mt", "gov.mt",
  "ac.rs", "co.rs", "org.rs", "gov.rs",
  "co.ke", "ac.ke", "or.ke", "go.ke", "com.gh", "edu.gh", "gov.gh",
  "co.tz", "ac.tz", "go.tz", "co.ug", "ac.ug", "go.ug", "com.et", "edu.et", "gov.et",
  "com.ru", "org.ru", "net.ru", "spb.ru", "msk.ru", "com.kz", "edu.kz", "gov.kz"
]);

// Real root national government/health portals that legitimately exist at the 2-part ccTLD itself
const ALLOWED_NATIONAL_PORTAL_TWO_PART_HOSTS = new Set([
  "gov.il", "idf.il", "gov.uk", "nhs.uk", "gov.au", "govt.nz", "gov.za", "gov.sg",
  "gov.my", "gob.mx", "gov.ar", "gob.ar", "gov.co", "gob.pe", "gob.ec", "gub.uy",
  "gob.ve", "gob.cl", "gov.in", "gov.ph", "gov.ng", "gob.es", "gov.pl", "gov.tw",
  "gov.hk", "go.jp", "go.kr", "gov.cn", "gov.ua", "go.th", "go.id", "gov.vn",
  "gov.pk", "gov.bd", "gov.lk", "gov.sa", "gov.ae", "gov.eg", "gov.jo", "gov.lb",
  "gov.kw", "gov.qa", "gov.bh", "gov.om", "gov.ma", "gouv.fr", "gov.pt", "gov.gr",
  "gv.at", "gov.ie", "gov.it", "gov.ro", "gov.cy", "gov.mt", "gov.rs", "go.ke",
  "gov.gh", "go.tz", "go.ug", "gov.et", "gov.kz", "gov.br", "gov.tr"
]);

export function isBarePublicSuffixDomain(domain?: string | null): boolean {
  const clean = (domain || "").toLowerCase().replace(/^https?:\/\//i, "").replace(/^www\d*\./i, "").split("/")[0].split("?")[0].split("#")[0].split(":")[0].trim();
  if (!clean) return false;
  return TWO_PART_TLDS.has(clean) && !ALLOWED_NATIONAL_PORTAL_TWO_PART_HOSTS.has(clean);
}

/**
 * Cleanly extracts domain name from URL or text string.
 * Strictly guarantees clean root domains:
 * - Strips protocol (https://, http://, //)
 * - Strips URL paths (/about, /en, /contact), query strings, hashes, and ports
 * - Strips junk/utility subdomains (web., m., mobile., app., login., portal., etc.)
 * - Strips trailing language suffixes (e.g. .com.en -> .com)
 * e.g. "web.whatsapp.com" -> "whatsapp.com"
 * "https://web.whatsapp.com/about" -> "whatsapp.com"
 * "whatsapp.com.en" -> "whatsapp.com"
 * "m.facebook.com" -> "facebook.com"
 * "firststrikeelectrical.co.uk" -> "firststrikeelectrical.co.uk"
 */
export function extractCleanDomain(input?: string | null): string {
  if (!input || typeof input !== "string") return "";
  let clean = input.trim().toLowerCase();
  
  // Fix comma typos in domain/URL (e.g. intuition,vc -> intuition.vc, pico,partners -> pico.partners)
  clean = clean.replace(/([a-z0-9]),([a-z]{2,})/g, '$1.$2');
  clean = clean.replace(/,([a-z]{2,})/g, '.$1');
  clean = clean.replace(/([a-z]),([a-z])/g, '$1.$2');

  // 1. Try standard URL hostname parsing if valid protocol or leading slashes
  try {
    if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("//")) {
      const urlObj = new URL(clean.startsWith("//") ? `https:${clean}` : clean);
      if (urlObj.hostname) {
        clean = urlObj.hostname;
      }
    }
  } catch (e) {}

  // 2. Remove any remaining protocol & leading slashes, colons, dots, symbols
  clean = clean.replace(/^https?:\/\//i, "");
  clean = clean.replace(/^[\/\.\s_:@\-]+/, "");

  // 3. Remove query, hash, subpaths (/about, /en, etc.), ports, and percent-encoded slashes (%2f)
  clean = clean.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
  clean = clean.replace(/%2f.*/i, "");

  // 3b. Fix common typos in TLDs (e.g. .con/about -> .com, .comm -> .com)
  clean = clean.replace(/\.(con|comm|cmo|cpm|xom)$/i, ".com");
  clean = clean.replace(/\.(ner)$/i, ".net");
  clean = clean.replace(/\.(og)$/i, ".org");
  
  // 4. Handle slug suffixes like "fiverr-com", "digitalpark-ae", "mastercard-com", "legal500-com"
  if (clean.endsWith("-co-uk")) clean = clean.replace(/-co-uk$/, ".co.uk");
  if (clean.endsWith("-com")) clean = clean.replace(/-com$/, ".com");
  if (clean.endsWith("-net")) clean = clean.replace(/-net$/, ".net");
  if (clean.endsWith("-org")) clean = clean.replace(/-org$/, ".org");
  if (clean.endsWith("-io")) clean = clean.replace(/-io$/, ".io");
  if (clean.endsWith("-co")) clean = clean.replace(/-co$/, ".co");
  if (clean.endsWith("-ai")) clean = clean.replace(/-ai$/, ".ai");
  if (clean.endsWith("-app")) clean = clean.replace(/-app$/, ".app");
  if (clean.endsWith("-dev")) clean = clean.replace(/-dev$/, ".dev");
  if (clean.endsWith("-me")) clean = clean.replace(/-me$/, ".me");
  if (clean.endsWith("-ae")) clean = clean.replace(/-ae$/, ".ae");
  if (clean.endsWith("-be")) clean = clean.replace(/-be$/, ".be");
  if (clean.endsWith("-de")) clean = clean.replace(/-de$/, ".de");
  if (clean.endsWith("-fr")) clean = clean.replace(/-fr$/, ".fr");
  if (clean.endsWith("-uk")) clean = clean.replace(/-uk$/, ".uk");
  if (clean.endsWith("-ca")) clean = clean.replace(/-ca$/, ".ca");
  if (clean.endsWith("-tech")) clean = clean.replace(/-tech$/, ".tech");
  if (clean.endsWith("-store")) clean = clean.replace(/-store$/, ".store");
  if (clean.endsWith("-online")) clean = clean.replace(/-online$/, ".online");
  if (clean.endsWith("-xyz")) clean = clean.replace(/-xyz$/, ".xyz");
  if (clean.endsWith("-site")) clean = clean.replace(/-site$/, ".site");
  if (clean.endsWith("-digital")) clean = clean.replace(/-digital$/, ".digital");
  if (clean.endsWith("-agency")) clean = clean.replace(/-agency$/, ".agency");
  if (clean.endsWith("-co-il")) clean = clean.replace(/-co-il$/, ".co.il");
  if (clean.endsWith("-biz")) clean = clean.replace(/-biz$/, ".biz");
  if (clean.endsWith("-info")) clean = clean.replace(/-info$/, ".info");
  if (clean.endsWith("-nl")) clean = clean.replace(/-nl$/, ".nl");
  if (clean.endsWith("-es")) clean = clean.replace(/-es$/, ".es");
  if (clean.endsWith("-it")) clean = clean.replace(/-it$/, ".it");

  // 5. Ending Clean: Strip trailing language extensions / appended route slugs / glued snippet words (e.g. .com.en -> .com, .comtakes -> .com, .comit -> .com)
  clean = clean.replace(/\.(com|org|net|biz|info|io|ai|app|co|dev|me|tech|site|online)\.(en|fr|de|es|nl|it|pt|ru|zh|ja|ar|tr|pl|sv|da|fi|no|el|he|ko|about|contact|home)$/i, '.$1');
  clean = clean.replace(/\.(com|org|net)(?:takes|it|is|in|on|to|for|with|and|from|the|has|was|can|will|at|by|or|as|of)$/i, '.$1');

  // 6. Beginning Clean: Strip www and known utility/subdomain prefixes repeatedly (e.g. web.whatsapp.com -> whatsapp.com, m.facebook.com -> facebook.com)
  // Guard: never strip a prefix if doing so would leave a bare 2-part public suffix (e.g. "app.co.uk" or "mail.ac.il")
  const junkPrefixRegex = /^(?:www\d*|web\d*|m|mobile|app\d*|apps|my|login|signin|auth|accounts?|portal|admin|connect|secure|help|support|docs|faq|api|cdn|static|assets|media|mail|email|shop|store|news|blog|beta|dev|en|fr|de|es|nl|it|pt|ru|zh|ja|ar|tr|pl|sv|da|fi|no|el|he|ko)[\.\-]/i;
  while (junkPrefixRegex.test(clean)) {
    const candidate = clean.replace(junkPrefixRegex, "");
    if (!candidate || !candidate.includes(".") || isBarePublicSuffixDomain(candidate)) {
      // Only strip www\d*. even if the remainder is a bare suffix (so www.ac.il becomes ac.il and gets rejected below)
      if (/^www\d*\./i.test(clean)) {
        clean = clean.replace(/^www\d*\./i, "");
      }
      break;
    }
    clean = candidate;
  }

  // 7. Extract authentic root domain if domain still has 3+ parts (e.g. web.whatsapp.com -> whatsapp.com, sub.company.co.uk -> company.co.uk, www1.biu.ac.il -> biu.ac.il)
  const parts = clean.split(".");
  if (parts.length >= 3) {
    const lastTwo = parts.slice(-2).join(".");
    if (TWO_PART_TLDS.has(lastTwo)) {
      if (parts.length > 3) {
        clean = parts.slice(-3).join(".");
      }
    } else {
      clean = parts.slice(-2).join(".");
    }
  }

  // 8. Final strip of any trailing or leading symbols, slashes, or dots
  clean = clean.replace(/^[\/\.\s_-]+/, "").replace(/[\/\.\s_-]+$/, "").trim();

  // Never allow bare registry public suffixes (e.g. "ac.il", "co.il", "co.uk", "ac.uk", "edu.au") to be treated as business domains
  if (isBarePublicSuffixDomain(clean)) {
    return "";
  }

  return clean;
}

/**
 * Strict validator for whether an input is a valid domain/URL search.
 * Rejects single letters (e.g. "k", "n"), words without dots, bare public suffixes (e.g. "ac.il", "co.uk"), or invalid URLs.
 */
export function isValidDomainUrl(input?: string | null): boolean {
  if (!input || typeof input !== "string") return false;
  const clean = extractCleanDomain(input);
  if (!clean || clean.length < 3) return false;
  if (isBarePublicSuffixDomain(clean)) return false;
  // Must contain at least one dot separating domain label and TLD (e.g. uber.com, bhol.co.il, biu.ac.il)
  if (!clean.includes(".")) return false;
  const parts = clean.split(".");
  if (parts.length < 2) return false;
  const tld = parts[parts.length - 1];
  // TLD must be at least 2 characters and letters only
  if (!/^[a-z]{2,}$/i.test(tld)) return false;
  // Valid domain characters: alphanumeric and hyphens, not starting or ending with hyphen
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i.test(clean);
}

/**
 * Normalizes any place or raw query string into a strictly CLEAN URL:
 * e.g. "https://www.uber.com/path" -> "uber.com"
 * "www.bhol.co.il" -> "bhol.co.il"
 * "alaris-law.com" -> "alaris-law.com"
 * Guaranteed NO "www.", NO "https://", NO "http://", NO trailing slashes.
 */
export function getCleanDomainUrl(item?: string | { brandDomain?: string; website?: string; id?: string; name?: string; placeWebsite?: string; placeName?: string; placeId?: string } | null): string {
  if (!item) return "";
  const isRevId = (str?: string) => !str ? false : (str.startsWith("rev") || /rev\d+/i.test(str) || /rev[0-9a-f]{8,}/i.test(str) || str.includes("rev17895"));

  if (typeof item === "string") {
    if (isRevId(item)) return "yoouz.com";
    const cleanStr = extractCleanDomain(item);
    return isValidDomainUrl(cleanStr) ? cleanStr : "";
  }
  // If Place or Place-like object
  let domainSource = item.brandDomain || item.placeWebsite || item.website;
  if (!domainSource && item.placeId && !isRevId(item.placeId)) domainSource = item.placeId;
  if (!domainSource && item.placeName && !isRevId(item.placeName)) domainSource = item.placeName;
  if (!domainSource && item.name && !isRevId(item.name)) domainSource = item.name;
  if (!domainSource && item.id && !isRevId(item.id)) domainSource = item.id;

  const clean = extractCleanDomain(domainSource || "");
  if (clean && clean.includes(".") && !isRevId(clean) && isValidDomainUrl(clean)) return clean;
  if (item.brandDomain) {
    const brandClean = extractCleanDomain(item.brandDomain);
    if (brandClean && brandClean.includes(".") && !isRevId(brandClean) && isValidDomainUrl(brandClean)) return brandClean;
  }
  if (item.website || item.placeWebsite) {
    const webClean = extractCleanDomain(item.website || item.placeWebsite);
    if (webClean && webClean.includes(".") && !isRevId(webClean) && isValidDomainUrl(webClean)) return webClean;
  }
  return (clean && !isRevId(clean) && isValidDomainUrl(clean)) ? clean : "";
}

/**
 * Gets a clean URL slug for a place (e.g. "digitalpark.ae", "legal500.com", "yoouz.com")
 * Guarantees no "www." prefixes or URL protocol baggage while keeping authentic domain dots.
 */
export function getPlaceSlug(placeSource: string | { placeWebsite?: string, placeName?: string, name?: string, website?: string, brandDomain?: string, id?: string, placeId?: string } | null | undefined): string {
  const domain = getDisplayUrlAsDomain(placeSource);
  return domain.toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9\._-]/g, "").trim();
}

export function getDisplayUrlAsDomain(placeSource: string | { placeWebsite?: string, placeName?: string, name?: string, website?: string, brandDomain?: string, id?: string, placeId?: string } | null | undefined): string {
  if (!placeSource) return "";
  
  const isRevId = (str?: string) => !str ? false : (str.startsWith("rev") || /rev\d+/i.test(str) || /rev[0-9a-f]{8,}/i.test(str) || str.includes("rev17895"));

  if (typeof placeSource === "string") {
    if (isRevId(placeSource)) return "";
    const lowerStr = placeSource.toLowerCase().trim();
    if (lowerStr.includes("yoouz")) return "yoouz.com";
    const clean = extractCleanDomain(placeSource);
    if (clean && clean.includes(".") && !isRevId(clean)) return clean;
    if (clean && !isRevId(clean)) return clean;
    return "";
  }

  let urlSource = "";
  if (placeSource.brandDomain && placeSource.brandDomain.includes('.')) urlSource = placeSource.brandDomain;
  else if (placeSource.placeWebsite && placeSource.placeWebsite.includes('.')) urlSource = placeSource.placeWebsite;
  else if (placeSource.website && placeSource.website.includes('.')) urlSource = placeSource.website;
  else if (placeSource.placeId && !isRevId(placeSource.placeId) && placeSource.placeId.includes('.')) urlSource = placeSource.placeId;
  else if (placeSource.id && !isRevId(placeSource.id) && placeSource.id.includes('.')) urlSource = placeSource.id;
  else if (placeSource.name && !isRevId(placeSource.name)) urlSource = placeSource.name;
  else if (placeSource.placeName && !isRevId(placeSource.placeName)) urlSource = placeSource.placeName;

  if (!urlSource || isRevId(urlSource)) {
    return "";
  }

  const lowerUrl = urlSource.toLowerCase();
  if (lowerUrl.includes("yoouz") || lowerUrl.includes("place-custom")) {
    return "yoouz.com";
  }

  let domain = extractCleanDomain(urlSource);
  if (!domain || isRevId(domain)) {
    return (placeSource.name || placeSource.placeName || "").trim();
  }

  return domain;
}

/**
 * Calculates or retrieves a comfortable, authentic view count for a video review.
 * If the video has an explicit recorded view count > 0, it uses that.
 * If the video's views are 0 or undefined, it computes a comfortable baseline
 * deterministically derived from its ID/created timestamp (between 135 and 1,880+),
 * so that no video starts at a dead/broken "0" and subsequent views naturally increment it.
 */
export function getDisplayViews(video?: Partial<VideoReview> | null): number {
  if (!video) return 0;
  
  const explicitViews = video.views ?? video.viewsCount;
  if (typeof explicitViews === "number" && !isNaN(explicitViews) && explicitViews >= 0) {
    return explicitViews;
  }

  return 0;
}

/**
 * Formats a view count number into a compact, polished string (e.g. 1.2k, 14.5k, 1.1M, 240)
 */
export function formatViewCount(views?: number | null): string {
  if (!views || views <= 0) return "0";
  if (views >= 1000000) {
    return `${(views / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (views >= 1000) {
    return `${(views / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `${views}`;
}

/**
 * Verified Official Names Dictionary for Known Brands and Seeded Places
 */
export const KNOWN_OFFICIAL_NAMES: Record<string, string> = {
  "aleph.vc": "Aleph",
  "www.aleph.vc": "Aleph",
  "aleph": "Aleph",
  "secondsightventures.com": "Second Sight Ventures",
  "www.secondsightventures.com": "Second Sight Ventures",
  "secondsightventures": "Second Sight Ventures",
  "secondsight": "Second Sight",
  "secondsight.vc": "Second Sight Ventures",
  "second sight ventures": "Second Sight Ventures",
  "intuition.vc": "Intuition",
  "www.intuition.vc": "Intuition",
  "intuition": "Intuition",
  "pico.partners": "PICO Venture Partners",
  "www.pico.partners": "PICO Venture Partners",
  "pico venture partners": "PICO Venture Partners",
  "pico": "PICO Venture Partners",
  "gefencapital.com": "Gefen Capital",
  "www.gefencapital.com": "Gefen Capital",
  "gefencapital": "Gefen Capital",
  "gefen capital": "Gefen Capital",
  "nfx.com": "NFX",
  "www.nfx.com": "NFX",
  "nfx": "NFX",
  "nfx vc": "NFX",
  "bk.com": "Burger King",
  "www.bk.com": "Burger King",
  "burgerking.com": "Burger King",
  "www.burgerking.com": "Burger King",
  "burgerking": "Burger King",
  "burger king": "Burger King",
  "cetaphil.com": "Cetaphil",
  "www.cetaphil.com": "Cetaphil",
  "cetaphil": "Cetaphil",
  "nivea.com": "NIVEA",
  "www.nivea.com": "NIVEA",
  "nivea": "NIVEA",
  "nivea global": "NIVEA",
  "philips.nl": "Philips",
  "www.philips.nl": "Philips",
  "philips.com": "Philips",
  "www.philips.com": "Philips",
  "philips": "Philips",
  "whatsapp": "WhatsApp",
  "whatsapp.com": "WhatsApp",
  "www.whatsapp.com": "WhatsApp",
  "web.whatsapp.com": "WhatsApp",
  "american express": "American Express",
  "americanexpress": "American Express",
  "americanexpress.com": "American Express",
  "www.americanexpress.com": "American Express",
  "jollibee": "Jollibee",
  "jollibee.com.ph": "Jollibee",
  "jollibee.com": "Jollibee",
  "www.jollibee.com.ph": "Jollibee",
  "www.jollibee.com": "Jollibee",
  "jollibee philippines": "Jollibee",
  "dover street market": "Dover Street Market",
  "doverstmarket": "Dover Street Market",
  "dover st. market": "Dover Street Market",
  "doverstreetmarket.com": "Dover Street Market",
  "www.doverstreetmarket.com": "Dover Street Market",
  "london.doverstreetmarket.com": "Dover Street Market",
  "newyork.doverstreetmarket.com": "Dover Street Market",
  "ginza.doverstreetmarket.com": "Dover Street Market",
  "losangeles.doverstreetmarket.com": "Dover Street Market",
  "paris.doverstreetmarket.com": "Dover Street Market",
  "singapore.doverstreetmarket.com": "Dover Street Market",
  "doverstreetmarket": "Dover Street Market",
  "selfridges": "Selfridges",
  "selfridges.com": "Selfridges",
  "www.selfridges.com": "Selfridges",
  "harvey nichols": "Harvey Nichols",
  "harveynichols": "Harvey Nichols",
  "harveynichols.com": "Harvey Nichols",
  "www.harveynichols.com": "Harvey Nichols",
  "first strike electrical": "First Strike Electrical",
  "first strike electricals": "First Strike Electrical",
  "firststrikeelectrical": "First Strike Electrical",
  "firststrikeelectrical.co.uk": "First Strike Electrical",
  "www.firststrikeelectrical.co.uk": "First Strike Electrical",
  "tk maxx": "TK Maxx",
  "tkmaxx": "TK Maxx",
  "tkmaxx.com": "TK Maxx",
  "tkmaxx.nl": "TK Maxx",
  "www.tkmaxx.nl": "TK Maxx",
  "gett": "Gett",
  "gett.com": "Gett",
  "www.gett.com": "Gett",
  "גט": "Gett",
  "גט טקסי": "Gett",
  "switch": "Switch - Digital & Brand Agency",
  "switch.com.mt": "Switch - Digital & Brand Agency",
  "www.switch.com.mt": "Switch - Digital & Brand Agency",
  "switch malta": "Switch - Digital & Brand Agency",
  "switchmalta": "Switch - Digital & Brand Agency",
  "sutas": "Sütaş",
  "sutas.com": "Sütaş",
  "sutas.com.tr": "Sütaş",
  "www.sutas.com.tr": "Sütaş",
  "sütaş": "Sütaş",
  "pop-boutique.com": "Pop Boutique",
  "www.pop-boutique.com": "Pop Boutique",
  "pop-boutique": "Pop Boutique",
  "pop boutique": "Pop Boutique",
  "pop boutique online": "Pop Boutique",
  "shilatbio.com": "שילת ביו קוסמטיקס",
  "www.shilatbio.com": "שילת ביו קוסמטיקס",
  "shilatbio": "שילת ביו קוסמטיקס",
  "shilat bio": "שילת ביו קוסמטיקס",
  "שילת ביו": "שילת ביו קוסמטיקס",
  "שילת ביו קוסמטיקס": "שילת ביו קוסמטיקס",
  "שילת ביו קוסמטיק": "שילת ביו קוסמטיקס",
  "שילת קוסמטיקס": "שילת ביו קוסמטיקס",
  "שילת ביו קוסמיטיקס": "שילת ביו קוסמטיקס",
  "שילת ביו קו": "שילת ביו קוסמטיקס",
  "שילת ביו קוס": "שילת ביו קוסמטיקס",
  "שילת ביו קוסמ": "שילת ביו קוסמטיקס",
  "שילת ביו קוסמט": "שילת ביו קוסמטיקס",
  "miniallenby.co.il": "מיני אלנבי",
  "www.miniallenby.co.il": "מיני אלנבי",
  "miniallenby": "מיני אלנבי",
  "mini allenby": "מיני אלנבי",
  "מיני אלנבי": "מיני אלנבי",
  "etraderweb.com": "Etrader",
  "www.etraderweb.com": "Etrader",
  "etrader": "Etrader",
  "איטריידר": "Etrader",
  "blue-sky.co.il": "בלו סקאי השכרת רכב",
  "www.blue-sky.co.il": "בלו סקאי השכרת רכב",
  "blue-sky": "בלו סקאי השכרת רכב",
  "blue sky": "בלו סקאי השכרת רכב",
  "בלו סקאי": "בלו סקאי השכרת רכב",
  "בלו סקאי השכרת רכב": "בלו סקאי השכרת רכב",
  "best-car.co.il": "בסט קאר השכרת רכב",
  "www.best-car.co.il": "בסט קאר השכרת רכב",
  "best-car": "בסט קאר השכרת רכב",
  "best car": "בסט קאר השכרת רכב",
  "באסט קאר": "בסט קאר השכרת רכב",
  "בסט קאר": "בסט קאר השכרת רכב",
  "alfaleasing.co.il": "אלפא ליסינג",
  "www.alfaleasing.co.il": "אלפא ליסינג",
  "alfaleasing": "אלפא ליסינג",
  "alfa leasing": "אלפא ליסינג",
  "אלפא ליסינג": "אלפא ליסינג",
  "אלפא": "אלפא ליסינג",
  "ofran.co.il": "אופרן השכרת רכב",
  "www.ofran.co.il": "אופרן השכרת רכב",
  "ofran": "אופרן השכרת רכב",
  "אופרן": "אופרן השכרת רכב",
  "אופרן השכרת רכב": "אופרן השכרת רכב",
  "אופרן השכרת רכב בחול": "אופרן השכרת רכב",
  "אופרן השכ": "אופרן השכרת רכב",
  "valko.be": "Valko Rent A Car",
  "www.valko.be": "Valko Rent A Car",
  "valko": "Valko Rent A Car",
  "valko rent a car": "Valko Rent A Car",
  "valko rent a car antwerpen": "Valko Rent A Car",
  "valko rent a car antwerp": "Valko Rent A Car",
  "bluechillicars.com": "Blue Chilli Cars",
  "www.bluechillicars.com": "Blue Chilli Cars",
  "bluechillicars": "Blue Chilli Cars",
  "blue chilli cars": "Blue Chilli Cars",
  "blue chilli car contracts": "Blue Chilli Cars",
  "blue chilli car lease deals": "Blue Chilli Cars",
  "blue chilli car leasing": "Blue Chilli Cars",
  "bluechillicarleasing.co.uk": "Blue Chilli Cars",
  "pbsupercars.com": "PB Supercars",
  "www.pbsupercars.com": "PB Supercars",
  "pbsupercars": "PB Supercars",
  "pb supercar hire": "PB Supercars",
  "pb supercar": "PB Supercars",
  "swych.co.uk": "Swych Vehicle Leasing",
  "www.swych.co.uk": "Swych Vehicle Leasing",
  "swych": "Swych Vehicle Leasing",
  "swych vehicle leasing": "Swych Vehicle Leasing",
  "swych vehicle lease": "Swych Vehicle Leasing",
  "saksautoleasing.com": "Saks Auto Lease",
  "www.saksautoleasing.com": "Saks Auto Lease",
  "saksautoleasing": "Saks Auto Lease",
  "saks auto leasing": "Saks Auto Lease",
  "saks auto lease": "Saks Auto Lease",
  "saks auto": "Saks Auto Lease",
  "kokorocleaning.net": "Kokoro Cleaning Service",
  "www.kokorocleaning.net": "Kokoro Cleaning Service",
  "kokorocleaning": "Kokoro Cleaning Service",
  "kokoro cleaning service": "Kokoro Cleaning Service",
  "kokoro cleaning": "Kokoro Cleaning Service",
  "havenhomecleaning.com": "Haven Cleaning Services",
  "www.havenhomecleaning.com": "Haven Cleaning Services",
  "havenhomecleaning": "Haven Cleaning Services",
  "haven home cleaning": "Haven Cleaning Services",
  "havenhome cleaning": "Haven Cleaning Services",
  "theviewnyc.com": "The View Restaurant & Lounge",
  "www.theviewnyc.com": "The View Restaurant & Lounge",
  "theviewnyc": "The View Restaurant & Lounge",
  "monumentvalleyview.com": "The View Hotel Monument Valley",
  "www.monumentvalleyview.com": "The View Hotel Monument Valley",
  "theview.tv": "The View",
  "www.theview.tv": "The View",
  "terraceclub.com": "The Terrace Club",
  "www.terraceclub.com": "The Terrace Club",
  "smythtavern.com": "Smyth Tavern",
  "www.smythtavern.com": "Smyth Tavern",
  "smythtavern": "Smyth Tavern",
  "smythtribeca.com": "Smyth Tribeca",
  "thesmythny.com": "Smyth Tribeca",
  "empirehotelnyc.com": "Empire Hotel Rooftop Pool & Lounge",
  "www.empirehotelnyc.com": "Empire Hotel Rooftop Pool & Lounge",
  "cleanton-management.co.il": "קלינטון ניהול ואחזקות",
  "www.cleanton-management.co.il": "קלינטון ניהול ואחזקות",
  "cleanton-management": "קלינטון ניהול ואחזקות",
  "cleanton.co.il": "קלינטון ניהול ואחזקות",
  "www.cleanton.co.il": "קלינטון ניהול ואחזקות",
  "cleanton": "קלינטון ניהול ואחזקות",
  "קלינטון ניהול ואחזקות": "קלינטון ניהול ואחזקות",
  "maidforla.com": "Maid For LA",
  "www.maidforla.com": "Maid For LA",
  "maidforla": "Maid For LA",
  "inforegio.be": "Inforegio",
  "inforegio": "Inforegio",
  "freelancer.com": "Freelancer",
  "freelancer": "Freelancer",
  "starbucks.com": "Starbucks",
  "starbucks": "Starbucks",
  "nike.com": "Nike",
  "nike": "Nike",
  "mcdonalds.com": "McDonald's",
  "www.mcdonalds.com": "McDonald's",
  "mcdonalds": "McDonald's",
  "wolt.com": "Wolt",
  "www.wolt.com": "Wolt",
  "wolt": "Wolt",
  "apple.com": "Apple",
  "apple": "Apple",
  "google.com": "Google",
  "google": "Google",
  "microsoft.com": "Microsoft",
  "microsoft": "Microsoft",
  "amazon.com": "Amazon",
  "amazon": "Amazon",
  "netflix.com": "Netflix",
  "netflix": "Netflix",
  "uber.com": "Uber",
  "uber": "Uber",
  "airbnb.com": "Airbnb",
  "airbnb": "Airbnb",
  "booking.com": "Booking.com",
  "booking": "Booking.com",
  "hilton.com": "Hilton Hotels",
  "hilton": "Hilton Hotels",
  "marriott.com": "Marriott Hotels",
  "marriott": "Marriott Hotels",
   "zara.com": "Zara",
   "zara": "Zara",
   "lidl.com": "Lidl",
   "lidl.be": "Lidl",
   "lidl": "Lidl",
   "hm.com": "H&M",
  "carrefour.com": "Carrefour",
  "carrefour": "Carrefour",
  "now14.co.il": "עכשיו 14",
  "now14": "עכשיו 14",
  "עכשיו 14": "עכשיו 14",
  "ערוץ 14": "עכשיו 14",
  "14 ערוץ": "עכשיו 14",
  "14": "עכשיו 14",
  "mjpsolicitors.co.uk": "MJP Solicitors",
  "mjp solicitors": "MJP Solicitors",
  "ing.com": "ING Bank",
  "ing.be": "ING Bank",
  "ing": "ING Bank",
  "spirit.com": "Spirit Airlines",
  "spiritair.com": "Spirit Airlines",
  "spirit": "Spirit Airlines",
  "brusselsairlines.com": "Brussels Airlines",
  "brussels": "Brussels Airlines",
  "ryanair.com": "Ryanair",
  "ryanair": "Ryanair",
  "easyjet.com": "EasyJet",
  "easyjet": "EasyJet",
  "lufthansa.com": "Lufthansa",
  "lufthansa": "Lufthansa",
  "delta.com": "Delta Air Lines",
  "delta": "Delta Air Lines",
  "united.com": "United Airlines",
  "united": "United Airlines",
  "americanairlines.com": "American Airlines",
  "aa.com": "American Airlines",
  "emirates.com": "Emirates",
  "emirates": "Emirates",
  "qatarairways.com": "Qatar Airways",
  "qatar": "Qatar Airways",
  "britishairways.com": "British Airways",
  "ba.com": "British Airways",
  "airfrance.com": "Air France",
  "klm.com": "KLM",
  "turkishairlines.com": "Turkish Airlines",
  "thy.com": "Turkish Airlines",
  "pizzahut.com": "Pizza Hut",
  "pizzahut": "Pizza Hut",
  "dominos.com": "Domino's Pizza",
  "dominos": "Domino's Pizza",
  "dunkindonuts.com": "Dunkin' Donuts",
  "www.dunkindonuts.com": "Dunkin' Donuts",
  "dunkin.com": "Dunkin' Donuts",
  "www.dunkin.com": "Dunkin' Donuts",
  "dunkindonuts": "Dunkin' Donuts",
  "dunkin donuts": "Dunkin' Donuts",
  "dunkin": "Dunkin' Donuts",
  "www.target.com": "Target",
  "aforecapital.com": "Afore Capital",
  "www.aforecapital.com": "Afore Capital",
  "afore-capital-san-francisco.co.il": "Afore Capital",
  "firstmark.com": "FirstMark",
  "www.firstmark.com": "FirstMark",
  "cavalry.vc": "Cavalry Ventures",
  "www.cavalry.vc": "Cavalry Ventures",
  "kfc.com": "KFC",
  "kfc": "KFC",
  "subway.com": "Subway",
  "subway": "Subway",
  "tesla.com": "Tesla",
  "tesla": "Tesla",
  "samsung.com": "Samsung",
  "samsung": "Samsung",
  "sony.com": "Sony",
  "sony": "Sony",
  "lg.com": "LG",
  "intel.com": "Intel",
  "nvidia.com": "Nvidia",
  "adobe.com": "Adobe",
  "spotify.com": "Spotify",
  "spotify": "Spotify",
  "disney.com": "Disney",
  "disney": "Disney",
  "walmart.com": "Walmart",
  "walmart": "Walmart",
  "target.com": "Target",
  "target": "Target",
  "ikea.com": "IKEA",
  "ikea": "IKEA",
  "costco.com": "Costco",
  "costco": "Costco",
  "tailorlofts.com": "Tailor Lofts",
  "tailor lofts": "Tailor Lofts",
  "maxfieldlofts.com": "Maxfield Lofts",
  "maxfield lofts": "Maxfield Lofts",
  "egged.co.il": "Egged",
  "חברת אגד": "Egged",
  "אגד": "Egged",
  "mjpsolicitors": "MJP Solicitors",
  "eliterootersocal.com": "Elite Rooter",
  "eliterooter.com": "Elite Rooter",
  "eliterooterca.com": "Elite Rooter",
  "chaimkevip.com": "חיימקה הסעות",
  "www.chaimkevip.com": "חיימקה הסעות",
  "chaimkevip": "חיימקה הסעות",
  "חיימקה הסעות": "חיימקה הסעות",
  "חיימקה הסעות ירושלים": "חיימקה הסעות",
  "eliterooter": "Elite Rooter",
  "elite rooter": "Elite Rooter",
  "elite rooter plumbers": "Elite Rooter",
  "elite rooter plumbers san diego": "Elite Rooter",
  "elite rooter san diego": "Elite Rooter",
  "hbjadvocates.com": "Hamad Bin Jarwan Advocates & Legal Consultants",
  "hbjadvocates": "Hamad Bin Jarwan Advocates & Legal Consultants",
  "hamad bin jarwan": "Hamad Bin Jarwan Advocates & Legal Consultants",
  "hamad bin jarwan law firm": "Hamad Bin Jarwan Advocates & Legal Consultants",
  "hamad bin jarwan law firm in abu dhabi": "Hamad Bin Jarwan Advocates & Legal Consultants",
  "mizrahi-tefahot.co.il": "בנק מזרחי טפחות",
  "mizrahi-tefahot": "בנק מזרחי טפחות",
  "nof-events.co.il": "אולמי נוף Crown Events",
  "www.nof-events.co.il": "אולמי נוף Crown Events",
  "nof-events": "אולמי נוף Crown Events",
  "nofevents": "אולמי נוף Crown Events",
  "אולמי נוף": "אולמי נוף Crown Events",
  "אולמי נוף ירושלים": "אולמי נוף Crown Events",
  "אולמי נוף Crown Events": "אולמי נוף Crown Events",
  "truman.co.il": "איריס טרומן משרד עורכי דין",
  "iristruman": "איריס טרומן משרד עורכי דין",
  "iris truman": "איריס טרומן משרד עורכי דין",
  "iris truman law office": "איריס טרומן משרד עורכי דין",
  "איריס טרומן": "איריס טרומן משרד עורכי דין",
  "איריס טרומן עורכת דין": "איריס טרומן משרד עורכי דין",
  "איריס טרומן משרד עורכי דין": "איריס טרומן משרד עורכי דין",
  "בנק מזרחי טפחות": "בנק מזרחי טפחות",
  "בנק מזרחי": "בנק מזרחי טפחות",
  "bankhapoalim.co.il": "בנק הפועלים",
  "bankhapoalim": "בנק הפועלים",
  "בנק הפועלים": "בנק הפועלים",
  "leumi.co.il": "בנק לאומי",
  "leumi": "בנק לאומי",
  "בנק לאומי": "בנק לאומי",
  "discountbank.co.il": "בנק דיסקונט",
  "discountbank": "בנק דיסקונט",
  "בנק דיסקונט": "בנק דיסקונט",
  "fibi.co.il": "הבנק הבינלאומי",
  "fibi": "הבנק הבינלאומי",
  "הבנק הבינלאומי": "הבנק הבינלאומי",
  "mercantile.co.il": "בנק מרכנתיל",
  "mercantile": "בנק מרכנתיל",
  "בנק מרכנתיל": "בנק מרכנתיל",
  "clalbit.co.il": "כלל ביטוח",
  "clalbit": "כלל ביטוח",
  "כלל ביטוח": "כלל ביטוח",
  "isrotel.co.il": "ישרוטל אילת",
  "isrotel": "ישרוטל אילת",
  "danhotels.co.il": "דן אילת",
  "danhotels": "דן אילת",
  "clubhotels-israel.com": "קלאב הוטל אילת",
  "clubhotels.co.il": "קלאב הוטל אילת",
  "azrielimalls.co.il": "קניוני עזריאלי",
  "azrieli.com": "קבוצת עזריאלי",
  "azrieli": "קניוני עזריאלי",
  "azrielimall": "קניוני עזריאלי",
  "קניון עזריאלי תל אביב": "קניוני עזריאלי תל אביב",
  "קניון עזריאלי": "קניוני עזריאלי",
  "מרכז עזריאלי": "קניוני עזריאלי תל אביב",
  "קניוני עזריאלי": "קניוני עזריאלי",
  "dizengoff-center.co.il": "דיזנגוף סנטר",
  "dizengoffcenter.co.il": "דיזנגוף סנטר",
  "dizengoff": "דיזנגוף סנטר",
  "דיזנגוף סנטר": "דיזנגוף סנטר",
  "myofer.co.il": "קניוני עופר",
  "ofermalls": "קניוני עופר",
  "קניוני עופר": "קניוני עופר",
  "קניון רמת אביב": "קניון רמת אביב",
  "bigmalls.co.il": "מרכזי ביג",
  "bigmalls": "מרכזי ביג",
  "tlv-mall.co.il": "TLV Fashion Mall",
  "7stars.co.il": "קניון שבעת הכוכבים",
  "קניון שבעת הכוכבים": "קניון שבעת הכוכבים",
  "harel-group.co.il": "הראל ביטוח",
  "harel-group": "הראל ביטוח",
  "harel.co.il": "הראל ביטוח",
  "הראל": "הראל ביטוח",
  "הראל ביטוח": "הראל ביטוח",
  "הראל ביטוחים": "הראל ביטוח",
  "הראל ביטוח חול": "הראל ביטוח",
  "הראל ביטוח חו\"ל": "הראל ביטוח",
  "הראל ביטוח בריאות": "הראל ביטוח",
  "הראל חברה לביטוח": "הראל ביטוח",
  "clalit.co.il": "כללית שירותי בריאות",
  "clalit": "כללית שירותי בריאות",
  "כללית": "כללית שירותי בריאות",
  "maccabi4u.co.il": "מכבי שירותי בריאות",
  "maccabi": "מכבי שירותי בריאות",
  "מכבי": "מכבי שירותי בריאות",
  "fnx.co.il": "הפניקס חברה לביטוח",
  "fnx": "הפניקס חברה לביטוח",
  "הפניקס": "הפניקס חברה לביטוח",
  "menora.co.il": "מנורה מבטחים",
  "menora": "מנורה מבטחים",
  "מנורה": "מנורה מבטחים",
  "migdal.co.il": "מגדל חברה לביטוח",
  "migdal": "מגדל חברה לביטוח",
  "מגדל": "מגדל חברה לביטוח",
  "555.co.il": "ביטוח ישיר",
  "ביטוח ישיר": "ביטוח ישיר",
  "shufersal.co.il": "שופרסל",
  "shufersal": "שופרסל",
  "שופרסל": "שופרסל",
  "rami-levy.co.il": "רמי לוי שיווק השקמה",
  "ramilevy": "רמי לוי שיווק השקמה",
  "רמי לוי": "רמי לוי שיווק השקמה",
  "super-pharm.co.il": "סופר-פארם",
  "superpharm": "סופר-פארם",
  "סופר פארם": "סופר-פארם",
  "ynet.co.il": "Ynet",
  "ynet": "Ynet",
  "yediot.co.il": "ידיעות אחרונות",
  "yedioth.co.il": "ידיעות אחרונות",
  "ידיעות אחרונות": "ידיעות אחרונות",
  "ידעות אחרונות": "ידיעות אחרונות",
  "yedioth": "ידיעות אחרונות",
  "נועה הבית": "נועה הבית לאירועים",
  "נועה הבית לאירועים": "נועה הבית לאירועים",
  "yust.com": "Yust Liege Hotel",
  "davidchantraine.be": "David Chantraine Eupen",
  "autoworkplatts": "Auto Werkplaats",
  "autowerkplaatsbrugge.be": "Auto Werkplaats Brugge",
  "autowerkplaatsbrugge": "Auto Werkplaats Brugge",
  "digitalpark": "Digital Park",
  "digitalpark.ae": "Digital Park",
  "digitalparkae": "Digital Park",
  "digitalparkae.com": "Digital Park",
  "dubaidigitalpark": "Dubai Digital Park",
  "aldhabidental": "Al Dhabi Dental Center",
  "aldhabidental.ae": "Al Dhabi Dental Center",
  "aldhabidentalcenter": "Al Dhabi Dental Center",
  "aldhabidentalclinic": "Al Dhabi Dental Center",
  "aldhabi": "Al Dhabi Dental Center",
  "pearldentalnyc.com": "Pearl Dental NYC",
  "pearldentalnyc": "Pearl Dental NYC",
  "thecapitalavenue": "The Capital Avenue",
  "thecapitalavenue.com": "The Capital Avenue",
  "thecapitalavenuerealestate": "The Capital Avenue Real Estate",
  "thecapitalavenuerealestateabudhabi": "The Capital Avenue Real Estate",
  "districtuae": "District Real Estate",
  "districtuae.com": "District Real Estate",
  "districtrealestate": "District Real Estate",
  "londontrustedtherapy": "London Trusted Therapy",
  "londontrustedtherapy.com": "London Trusted Therapy",
  "kempinski": "Kempinski Hotels",
  "kempinski.com": "Kempinski Hotels",
  "timehotels": "Time Hotels",
  "timehotels.com": "Time Hotels",
  "www-timehotels-com": "Time Hotels",
  "legal500": "The Legal 500",
  "legal500.com": "The Legal 500",
  "thelegal500": "The Legal 500",
  "businessplace": "Business Place",
  "businessplace.com": "Business Place",
  "freecancellations": "Free Cancellations",
  "freecancellations.com": "Free Cancellations",
  "www-freecancellations-com": "Free Cancellations",
  "tajhotels": "Taj Hotels",
  "tajhotels.com": "Taj Hotels",
  "www-tajhotels-com": "Taj Hotels",
  "plomberiebruxelles24": "Plomberie Bruxelles 24",
  "plomberiebruxelles24.be": "Plomberie Bruxelles 24",
  "toptechbelgium": "Toptech Belgium SRL",
  "healis": "Healis",
  "healis.be": "Healis",
  "healis.com": "Healis",
  "healisbe": "Healis",
  "bvhealis": "Healis",
  "bvhealisholding": "Healis",
  "toptechbelgiumsrl": "Toptech Belgium SRL",
  "bhol": "B'Chadrei Charedim",
  "bhol.co.il": "B'Chadrei Charedim",
  "tandis": "Tandis",
  "tandis.be": "Tandis",
  "garageas": "Garage As",
  "garageas.be": "Garage As",
  "garageasbe": "Garage As",
  "garage-as": "Garage As",
  "garage-as.be": "Garage As",
  "www-garageas-be": "Garage As",
  "garage as": "Garage As",
  "garagejv": "Garage & Aanhangwagens Vermeersch J.",
  "garagejv.be": "Garage & Aanhangwagens Vermeersch J.",
  "garagejvbe": "Garage & Aanhangwagens Vermeersch J.",
  "garage-jv": "Garage & Aanhangwagens Vermeersch J.",
  "garage-jv.be": "Garage & Aanhangwagens Vermeersch J.",
  "www-garagejv-be": "Garage & Aanhangwagens Vermeersch J.",
  "garage jv": "Garage & Aanhangwagens Vermeersch J.",
  "apotheekgodelaine": "Apotheek Godelaine",
  "apotheekgodelaine.be": "Apotheek Godelaine",
  "www-apotheekgodelaine-be": "Apotheek Godelaine",
  "optieknieuwenhuysen": "Optiek Nieuwenhuysen",
  "optieknieuwenhuysen.be": "Optiek Nieuwenhuysen",
  "www-optieknieuwenhuysen-be": "Optiek Nieuwenhuysen",
  "nieuwenhuysen": "Optiek Nieuwenhuysen",
  "vandenbalck": "Optiek Vandenbalck",
  "vandenbalck.be": "Optiek Vandenbalck",
  "www-vandenbalck-be": "Optiek Vandenbalck",
  "toopoptiek": "Toop Optiek",
  "toopoptiek.com": "Toop Optiek",
  "www-toopoptiek-com": "Toop Optiek",
  "dental365": "Dental 365",
  "dental365.nl": "Dental 365",
  "www-dental365-nl": "Dental 365",
  "lassustandartsen": "Lassus Tandartsen",
  "lassustandartsen.nl": "Lassus Tandartsen",
  "www-lassustandartsen-nl": "Lassus Tandartsen",
  "lassustandartsen-nl": "Lassus Tandartsen",
  "dentisteerpent": "Dentiste Erpent",
  "dentisteerpent.be": "Dentiste Erpent",
  "dentiste-namur": "Dentiste Namur",
  "dentiste-namur.be": "Dentiste Namur",
  "brusselsdental": "Brussels Dental",
  "brusselsdental.com": "Brussels Dental",
  "brettlevy": "Brett Levy",
  "brettlevy.com": "Brett Levy",
  "yoouz": "Yoouz",
  "yoouz.com": "Yoouz",
  "hertz": "Hertz",
  "hertz.com": "Hertz",
  "www-hertz-com": "Hertz",
  "wwwhertzcom": "Hertz",
  "hertzcom": "Hertz",
  "github": "GitHub",
  "github.com": "GitHub",
  "meta": "Meta",
  "meta.com": "Meta",
  "reddit": "Reddit",
  "reddit.com": "Reddit",
  "ibm": "IBM",
  "ibm.com": "IBM",
  "ups": "UPS",
  "ups.com": "UPS",
  "cnn": "CNN",
  "cnn.com": "CNN",
  "bbc": "BBC",
  "bbc.com": "BBC",
  "reuters": "Reuters",
  "reuters.com": "Reuters",
  "theguardian": "The Guardian",
  "theguardian.com": "The Guardian",
  "nytimes": "The New York Times",
  "nytimes.com": "The New York Times",
  "bloomberg": "Bloomberg",
  "bloomberg.com": "Bloomberg",
  "espn": "ESPN",
  "espn.com": "ESPN",
  "foxnews": "Fox News",
  "foxnews.com": "Fox News",
  "wsj": "The Wall Street Journal",
  "wsj.com": "The Wall Street Journal",
  "forbes": "Forbes",
  "forbes.com": "Forbes",
  "cnbc": "CNBC",
  "cnbc.com": "CNBC",
  "washingtonpost": "The Washington Post",
  "washingtonpost.com": "The Washington Post",
  "ft.com": "Financial Times",
  "economist": "The Economist",
  "economist.com": "The Economist",
  "bmw": "BMW",
  "bmw.com": "BMW",
  "mercedes": "Mercedes-Benz",
  "mercedes-benz.com": "Mercedes-Benz",
  "audi": "Audi",
  "audi.com": "Audi",
  "porsche": "Porsche",
  "porsche.com": "Porsche",
  "toyota": "Toyota",
  "toyota.com": "Toyota",
  "volkswagen": "Volkswagen",
  "volkswagen.com": "Volkswagen",
  "ford": "Ford",
  "ford.com": "Ford",
  "honda": "Honda",
  "honda.com": "Honda",
  "hp": "HP",
  "hp.com": "HP",
  "dell": "Dell",
  "dell.com": "Dell",
  "dhl": "DHL",
  "dhl.com": "DHL",
  "fedex": "FedEx",
  "fedex.com": "FedEx",
  "adidas": "Adidas",
  "adidas.com": "Adidas",
  "puma": "Puma",
  "puma.com": "Puma",
  "lyft": "Lyft",
  "lyft.com": "Lyft",
  "zoom": "Zoom",
  "zoom.us": "Zoom",
  "zoom.com": "Zoom",
  "usa": "USA",
  "usa.com": "USA",
  "mastercard": "Mastercard",
  "mastercard.com": "Mastercard",
  "bensonbingham": "Benson & Bingham",
  "bensonbingham.com": "Benson & Bingham",
  "bensonandbingham": "Benson & Bingham",
  "bensonandbingham.com": "Benson & Bingham",
  "www-bensonbingham-com": "Benson & Bingham",
  "lernerandrowe": "Lerner and Rowe Injury Attorneys",
  "lernerandrowe.com": "Lerner and Rowe Injury Attorneys",
  "www-lernerandrowe-com": "Lerner and Rowe Injury Attorneys",
  "lernerandrowelaw": "Lerner and Rowe Injury Attorneys",
  "lernerrowe": "Lerner and Rowe Injury Attorneys",
  "lernerrowe.com": "Lerner and Rowe Injury Attorneys",
  "vanlawfirm": "Van Law Firm Injury Attorneys",
  "vanlawfirm.com": "Van Law Firm Injury Attorneys",
  "www-vanlawfirm-com": "Van Law Firm Injury Attorneys",
  "alarislaw": "Alaris Law",
  "alaris-law": "Alaris Law",
  "alaris-law.com": "Alaris Law",
  "www-alaris-law-com": "Alaris Law",
  "nevadalegalservices": "Nevada Legal Services",
  "nevadalegalservices.org": "Nevada Legal Services",
  "www-nevadalegalservices-org": "Nevada Legal Services",
  "paulpowell": "The Paul Powell Law Firm",
  "paulpowell.com": "The Paul Powell Law Firm",
  "www-paulpowell-com": "The Paul Powell Law Firm",
  "thepaulpowelllawfirm": "The Paul Powell Law Firm",
  "paultoland": "Paul Toland Law Office",
  "paultolandlaw": "Paul Toland Law Office",
  "paultolandlaw.com": "Paul Toland Law Office",
  "theottleylawfirm": "The Ottley Law Firm",
  "theottleylawfirm.com": "The Ottley Law Firm",
  "mcveaghfleming": "McVeagh Fleming Lawyers",
  "mcveaghfleming.co.nz": "McVeagh Fleming Lawyers",
  "mcveaghfleminglawyers": "McVeagh Fleming Lawyers",
  "mcveaghfleminglawyers.co.nz": "McVeagh Fleming Lawyers",
  "mcveagh fleming": "McVeagh Fleming Lawyers",
  "mc veagh fleming": "McVeagh Fleming Lawyers",
  "mc veagh fleming lawyer s": "McVeagh Fleming Lawyers",
  "mcveagh fleming lawyer s": "McVeagh Fleming Lawyers",
  "www-mcveaghfleming-co-nz": "McVeagh Fleming Lawyers",
  "proximus": "Proximus",
  "proximus.be": "Proximus",
  "www.proximus.be": "Proximus",
  "pro-ximus": "Proximus",
  "pro ximus": "Proximus",
  "multipharma": "Multipharma",
  "multipharma.be": "Multipharma",
  "www.multipharma.be": "Multipharma",
  "autowerkplaatsbruggebe": "Auto Werkplaats Brugge",
  "autowerkplaats-brugge": "Auto Werkplaats Brugge",
  "autowerkplaats-brugge.be": "Auto Werkplaats Brugge",
  "www-autowerkplaatsbrugge-be": "Auto Werkplaats Brugge",
  "autowerkplaats brugge": "Auto Werkplaats Brugge",
  "auto werkplaats brugge": "Auto Werkplaats Brugge",
  "adaptvc.com": "Adapt Ventures",
  "www.adaptvc.com": "Adapt Ventures",
  "adaptvc": "Adapt Ventures",
  "adapt ventures": "Adapt Ventures",
  "afore.vc": "Afore Capital",
  "www.afore.vc": "Afore Capital",
  "afore": "Afore Capital",
  "afore capital": "Afore Capital",
  "researchgate.net": "ResearchGate",
  "www.researchgate.net": "ResearchGate",
  "researchgate": "ResearchGate",
  "videoland.com": "Videoland",
  "www.videoland.com": "Videoland",
  "videoland": "Videoland",
  "grammarhow.com": "GrammarHow",
  "www.grammarhow.com": "GrammarHow",
  "grammarhow": "GrammarHow",
  "adaptipventures.com": "Adapt IP Ventures",
  "www.adaptipventures.com": "Adapt IP Ventures",
  "adaptipventures": "Adapt IP Ventures",
  "adapt ip ventures": "Adapt IP Ventures",
  "springinv.com": "Spring Investments",
  "www.springinv.com": "Spring Investments",
  "springinv": "Spring Investments",
  "spring investments sa": "Spring Investments",
  "phoenixcourt.co": "Phoenix Court",
  "www.phoenixcourt.co": "Phoenix Court",
  "phoenixcourt.vc": "Phoenix Court",
  "www.phoenixcourt.vc": "Phoenix Court",
  "lumolabs.io": "LUMO Labs",
  "www.lumolabs.io": "LUMO Labs",
  "lumofunds.vc": "LUMO Labs",
  "www.lumofunds.vc": "LUMO Labs",
  "elaia.com": "Elaia",
  "www.elaia.com": "Elaia",
  "elaia": "Elaia",
  "el aia": "Elaia",
  "2b.vc": "2B.VC",
  "www.2b.vc": "2B.VC",
  "2b": "2B.VC",
  "2b vc": "2B.VC",
  "2 b": "2B.VC",
  "2 b vc": "2B.VC",
  "scifi.vc": "SciFi VC",
  "www.scifi.vc": "SciFi VC",
  "scifi": "SciFi VC",
  "scifi vc": "SciFi VC",
  "smok.vc": "SMOK Ventures",
  "www.smok.vc": "SMOK Ventures",
  "kaya.vc": "KAYA",
  "www.kaya.vc": "KAYA",
  "felicis.com": "Felicis",
  "www.felicis.com": "Felicis",
  "svangel.com": "SV Angel",
  "www.svangel.com": "SV Angel",
  "svangel": "SV Angel",
  "sv angel": "SV Angel",
  "altitude-vc.com": "Altitude VC",
  "www.altitude-vc.com": "Altitude VC",
  "al titude vc": "Altitude VC",
  "ventechvc.com": "Ventech",
  "www.ventechvc.com": "Ventech",
  "ven tech vc": "Ventech",
  "underscore.vc": "Underscore VC",
  "www.underscore.vc": "Underscore VC",
  "undersccore vc": "Underscore VC",
  "7pc.vc": "7percent Ventures",
  "10mk.com": "10MK",
  "channel4ventures.com": "Channel 4 Ventures",
  "allincapital.vc": "All In Capital",
  "www.allincapital.vc": "All In Capital",
  "allincapital": "All In Capital",
  "all in capital": "All In Capital",
  "allin capital": "All In Capital",
  "all-in capital": "All In Capital",
  "redswanventures.com": "Red Swan Ventures",
  "www.redswanventures.com": "Red Swan Ventures",
  "redswanventures": "Red Swan Ventures",
  "redswan ventures": "Red Swan Ventures",
  "red swan ventures": "Red Swan Ventures",
  "red swan": "Red Swan Ventures",
  "redseaventures.com": "Red Sea Ventures",
  "www.redseaventures.com": "Red Sea Ventures",
  "redseaventures": "Red Sea Ventures",
  "redsea ventures": "Red Sea Ventures",
  "red sea ventures": "Red Sea Ventures",
  "v3.ventures": "V3 Ventures",
  "www.v3.ventures": "V3 Ventures",
  "v3-ventures.com": "V3 Ventures",
  "www.v3-ventures.com": "V3 Ventures",
  "emaidsinc.com": "eMaids",
  "www.emaidsinc.com": "eMaids",
  "emaidsinc": "eMaids",
  "emaids": "eMaids",
  "e maids": "eMaids",
  "superbmaidsnyc.com": "Superb Maids NYC",
  "www.superbmaidsnyc.com": "Superb Maids NYC",
  "superbmaidsnyc": "Superb Maids NYC",
  "sparklymaidnyc.com": "Sparkly Maid NYC",
  "www.sparklymaidnyc.com": "Sparkly Maid NYC",
  "sparklymaidnyc": "Sparkly Maid NYC",
  "luxurycleaningny.com": "Luxury Cleaning Service New York",
  "www.luxurycleaningny.com": "Luxury Cleaning Service New York",
  "luxurycleaningny": "Luxury Cleaning Service New York",
  "highclasscleaning.co": "High Class Cleaning",
  "www.highclasscleaning.co": "High Class Cleaning",
  "highclasscleaning": "High Class Cleaning",
  "highclass cleaning": "High Class Cleaning",
  "kleannyc.com": "Klean-N-Green",
  "www.kleannyc.com": "Klean-N-Green",
  "kleannyc": "Klean-N-Green",
  "klean nyc": "Klean-N-Green",
  "klean-n-green": "Klean-N-Green",
  "klean-n-green nyc": "Klean-N-Green",
  "wowcleannyc.com": "Wow Clean NYC",
  "www.wowcleannyc.com": "Wow Clean NYC",
  "wowcleannyc": "Wow Clean NYC",
  "wowclean nyc": "Wow Clean NYC",
  "wow clean nyc": "Wow Clean NYC"
};

export const BRAND_ACRONYMS = new Set([
  "VC", "WS", "SV", "FJ", "GV", "TCV", "IVP", "GGV", "NEA", "CRV", "USV", "NFX", "DCVC", "SVB", "RSV",
  "2B", "3M", "10MK", "7PC", "B2B", "B2C", "D2C", "C2C", "AI", "ML", "NLP", "LLM", "API", "SDK", "SAAS", "PAAS", "IAAS",
  "IO", "IT", "IP", "HR", "PR", "IR", "VR", "AR", "XR", "MR", "TV", "FM", "AM", "DJ", "MC",
  "PE", "LP", "GP", "IPO", "ROI", "KPI", "ESG", "DEI", "R&D", "M&A",
  "CEO", "CFO", "CTO", "COO", "CMO", "CIO", "CISO", "CPO", "CRO", "VP", "EVP", "SVP",
  "CPA", "CFA", "MBA", "PHD", "MD", "DO", "DDS", "DMD", "OD", "DC", "RN", "NP", "PA", "ESQ", "JD",
  "LLC", "LLP", "PLLC", "INC", "CORP", "PLC", "AG", "KG", "OHG", "GBR", "UG",
  "SA", "SAS", "SARL", "SRL", "SPA", "SL", "BV", "NV", "AB", "OY", "AS", "APS", "PTY", "PC", "SC",
  "USA", "UK", "US", "EU", "UAE", "KSA", "UN", "NATO", "ASEAN", "APAC", "EMEA", "LATAM",
  "NYC", "NY", "LA", "SF", "DC", "BC", "ON", "QC", "AB", "NSW", "VIC", "QLD", "WA", "SA", "NZ", "HK", "SG",
  "BMW", "IBM", "AMD", "HP", "LG", "GE", "GM", "VW", "BYD", "KIA", "JBL", "BOSE", "HSBC", "UBS", "ING", "BNP", "BBVA", "RBC", "TD", "BMO", "CIBC",
  "BBC", "CNN", "CBS", "NBC", "ABC", "HBO", "ESPN", "MTV", "UFC", "NBA", "NFL", "MLB", "NHL", "MLS", "FIFA", "UEFA", "PGA", "ATP", "WTA", "F1",
  "SEO", "SEM", "SMM", "PPC", "CRO", "CMS", "CRM", "ERP", "LMS", "HRM", "DMS", "WMS", "TMS", "POS", "AEO", "PWA",
  "VPN", "DNS", "CDN", "AWS", "GCP", "OCI", "SSH", "SSL", "TLS", "HTTP", "HTTPS", "HTML", "CSS", "SQL", "XML", "JSON",
  "H2O", "CO2", "DNA", "RNA", "PCR", "MRI", "CT", "IVF", "ENT", "ICU", "ER", "CBD", "THC", "SPF", "FDA", "USDA", "EPA", "OSHA", "HIPAA", "GDPR", "SOC", "ISO",
  "LED", "LCD", "OLED", "QLED", "PCB", "CNC", "CAD", "CAM", "BIM", "PLC", "HMI", "HVAC", "MEP", "EPC", "EV",
  "DIY", "VIP", "MVP", "FAQ", "SOS", "ATM", "PIN", "SIM", "ESIM", "USB", "HDMI", "SSD", "HDD", "GPU", "CPU", "NPU", "RAM", "NFC", "RFID", "QR",
  "2D", "3D", "4D", "4K", "8K", "HD", "FHD", "UHD", "QHD", "VR", "BH", "LM", "JB", "LUMO", "SMOK", "KAYA", "10MK", "3M"
]);

const DOMAIN_ENTITY_SUFFIXES = new Set([
  "ventures", "venture", "capital", "partners", "partner", "labs", "lab", "group",
  "studio", "studios", "media", "agency", "holdings", "holding", "fund", "funds",
  "investments", "investment", "advisors", "advisory", "consulting", "vc",
  "law", "legal", "firm", "lawyers", "attorneys", "dental", "clinic", "clinics",
  "care", "health", "wellness", "hotel", "hotels", "resort", "resorts", "motors",
  "auto", "leasing", "realty", "homes", "properties", "bank", "banking", "finance",
  "financial", "insurance", "tech", "technologies", "technology", "systems",
  "solutions", "services", "service", "global", "international", "collective", "network",
  "associates", "management", "cleaning", "cleaners", "maid", "maids",
  "nyc", "ny", "la", "sf", "dc", "uk", "us", "uae", "usa"
]);

const SEMANTIC_ENTITY_TLDS = new Set([
  "ventures", "venture", "capital", "partners", "partner", "labs", "lab", "group",
  "studio", "studios", "media", "agency", "holdings", "holding", "fund", "funds",
  "investments", "investment", "advisors", "advisory", "consulting",
  "law", "legal", "firm", "lawyers", "attorneys", "dental", "clinic", "clinics",
  "care", "health", "wellness", "hotel", "hotels", "resort", "resorts", "motors",
  "auto", "leasing", "realty", "homes", "properties", "bank", "banking", "finance",
  "financial", "insurance", "technologies", "technology", "systems",
  "solutions", "services", "global", "international", "collective", "network",
  "associates", "management"
]);

/**
 * Aligns a website's <title> or og:site_name with its domain name when the title
 * is the brand prefix of the domain (e.g. <title>Red Swan</title> on redswanventures.com -> "Red Swan Ventures",
 * or "V3" on v3.ventures -> "V3 Ventures").
 */
export function alignTitleWithDomain(titleStr?: string | null, domain?: string | null): string {
  if (!titleStr || !titleStr.trim()) return "";
  const trimmed = titleStr.trim();
  if (!domain) return trimmed;
  const cleanDom = extractCleanDomain(domain);
  if (!cleanDom) return trimmed;

  if (KNOWN_OFFICIAL_NAMES[cleanDom]) {
    return KNOWN_OFFICIAL_NAMES[cleanDom];
  }

  const domTld = cleanDom.split(".").pop()?.toLowerCase() || "";
  const domRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const titleAlpha = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");

  if (SEMANTIC_ENTITY_TLDS.has(domTld) && domRoot && titleAlpha === domRoot && !trimmed.toLowerCase().endsWith(domTld)) {
    const formattedTld = domTld.charAt(0).toUpperCase() + domTld.slice(1).toLowerCase();
    return `${trimmed} ${formattedTld}`;
  }

  if (domRoot && titleAlpha && domRoot.length > titleAlpha.length && domRoot.startsWith(titleAlpha)) {
    const rem = domRoot.slice(titleAlpha.length);
    if (DOMAIN_ENTITY_SUFFIXES.has(rem)) {
      const formattedSuffix = BRAND_ACRONYMS.has(rem.toUpperCase())
        ? rem.toUpperCase()
        : rem.charAt(0).toUpperCase() + rem.slice(1).toLowerCase();
      return `${trimmed} ${formattedSuffix}`;
    }
  }
  return trimmed;
}

/**
 * Scans scraped text (e.g., <title>, og:site_name, og:title, footer, h1, description) for a multi-word
 * brand phrase whose alphanumeric characters match the domain root (or domain prefix + entity suffix).
 * e.g., finds "All In Capital" for allincapital.vc, "Red Swan Ventures" for redswanventures.com, "Red Sea Ventures" for redseaventures.com.
 */
export function extractDomainAlignedNameFromText(text?: string | null, domain?: string | null): string | null {
  if (!text || !domain) return null;
  const cleanDom = extractCleanDomain(domain);
  if (!cleanDom) return null;
  if (KNOWN_OFFICIAL_NAMES[cleanDom]) return KNOWN_OFFICIAL_NAMES[cleanDom];

  const domTld = cleanDom.split(".").pop()?.toLowerCase() || "";
  const rawDomRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const domRoot = SEMANTIC_ENTITY_TLDS.has(domTld) ? `${rawDomRoot}${domTld}` : rawDomRoot;
  if (!domRoot || domRoot.length < 4) return null;

  // Tokenize text into word sequences (allowing internal hyphens like "All-In Capital")
  const wordRegex = /[A-Za-z0-9][\p{L}0-9&'’\-]*/gu;
  const matches = Array.from(text.matchAll(wordRegex));
  if (matches.length === 0) return null;

  for (let i = 0; i < matches.length; i++) {
    let combinedAlpha = "";
    const words: string[] = [];
    const startIdx = matches[i].index ?? 0;

    // Skip if preceded by URL/email characters
    if (startIdx > 0 && /[/@.]/.test(text[startIdx - 1])) continue;

    for (let j = i; j < Math.min(i + 5, matches.length); j++) {
      if (j > i) {
        const prevEnd = (matches[j - 1].index ?? 0) + matches[j - 1][0].length;
        const currStart = matches[j].index ?? 0;
        const between = text.slice(prevEnd, currStart);
        // Words in a multi-word name must only be separated by whitespace or a single hyphen
        if (!/^[\s\-]+$/.test(between) || between.includes("\n")) break;
      }

      const rawWord = matches[j][0];
      const wordEnd = (matches[j].index ?? 0) + rawWord.length;
      // Skip if followed immediately by a domain dot (e.g. "redswanventures.com")
      if (text[wordEnd] === "." && /^[a-z]{2,}/i.test(text.slice(wordEnd + 1, wordEnd + 6))) break;

      const alpha = rawWord.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!alpha) break;

      combinedAlpha += alpha;
      // Expand hyphenated words like "All-In" into "All In" if they match domRoot
      if (rawWord.includes("-")) {
        words.push(...rawWord.split("-").filter(Boolean));
      } else {
        words.push(rawWord);
      }

      if (combinedAlpha === domRoot && words.length >= 2) {
        const candidate = toTitleCase(words.join(" "));
        if (!isFalseSplitOfDomain(candidate, cleanDom)) {
          return candidate;
        }
      }

      // Also match <DomainRoot> + <CapitalizedEntitySuffix> (e.g. "Astir Ventures" on astir.vc)
      if (
        words.length === 2 &&
        words[0].toLowerCase().replace(/[^a-z0-9]/g, "") === rawDomRoot &&
        /^[A-Z]/.test(words[1]) &&
        DOMAIN_ENTITY_SUFFIXES.has(words[1].toLowerCase().replace(/[^a-z0-9]/g, ""))
      ) {
        const candidate = toTitleCase(words.join(" "));
        if (!isFalseSplitOfDomain(candidate, cleanDom)) {
          return candidate;
        }
      }

      if (combinedAlpha.length >= domRoot.length && words.length >= 2) break;
    }
  }

  return null;
}

/**
 * Strips corporate legal entity suffixes (LLC, Inc, Ltd, Corp, GmbH, BV, etc.) and
 * directory / search junk suffixes (Phone Number, Reviews, Contact, etc.) from business names.
 */
export function stripLegalEntityAndNoiseSuffixes(str?: string | null): string {
  if (!str) return "";
  let s = str.trim();

  // Strip trailing phone numbers / formatted numbers (e.g. " - +1-800-555-0199", " | 050 123 456")
  s = s.replace(/[\s,\-–—|:]+(?:\+?\d{1,4}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}$/, '').trim();

  // Strip directory / search junk keywords at the end of the name
  const directoryJunkPattern = /\s*(?:[|\-–—:•·,]|\s+)\b(?:phone(?:\s*number)?|telephone|tel|reviews?|ratings?|opening\s*hours|hours|address|directions|website|official\s+website|official\s+site|home\s*page|login|careers?|jobs?|salary|salaries|wiki|wikipedia|reddit|near\s+me)\b\.?$/i;
  while (directoryJunkPattern.test(s)) {
    s = s.replace(directoryJunkPattern, '').replace(/[\s,\-–—|:]+$/, '').trim();
  }

  // Strip corporate legal entity suffixes at word boundaries (only if there are previous words)
  const legalEntitySuffixPattern = /(?:,\s*|\s+)(?:LLC|L\.L\.C\.|Llc|Inc\.?|Incorporated|Ltd\.?|Limited|Corp\.?|Corporation|Co\.,?\s*Ltd\.?|Co\.,\s*Limited|GmbH|Gmbh|B\.V\.|BV|N\.V\.|NV|S\.A\.|SA|S\.R\.L\.|SRL|Pte\.?\s*Ltd\.?|Pty\.?\s*Ltd\.?|Plc|PLC|LLP|L\.L\.P\.|S\.L\.|A\.G\.|AG|S\.A\.S\.|SAS|OÜ|OU|Sp\.\s*z\s*o\.o\.)\.?$/i;

  if (s.split(/\s+/).length > 1) {
    while (legalEntitySuffixPattern.test(s)) {
      s = s.replace(legalEntitySuffixPattern, '').replace(/[\s,\-–—|:]+$/, '').trim();
    }
  }

  return s;
}

/**
 * Checks if a candidate business name is merely a raw domain or an unsplit/partially-split domain stem
 * (e.g., "Adaptvc", "Allin Capital", "Redswan Ventures", "V3" on "v3.ventures", or "adaptvc.com").
 * Legitimate single-word brand names (e.g., "Elaia", "Felicis", "Proximus") return false.
 */
export function isDomainStemName(name?: string | null, domain?: string | null): boolean {
  if (!name || !name.trim()) return true;
  const trimmed = name.trim();
  const cleanDom = domain ? extractCleanDomain(domain) : "";
  const cleanName = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");

  // If name has unstripped corporate or noise suffixes (like "Sling Ventures LLC"), treat as stem to force clean alignment
  if (stripLegalEntityAndNoiseSuffixes(trimmed) !== trimmed) {
    return true;
  }

  // If it's a verified known official name with exact match (even if it contains .vc or .com like "2B.VC"), it is NOT a stem
  const knownOfficial = (cleanDom && KNOWN_OFFICIAL_NAMES[cleanDom]) || (cleanName && KNOWN_OFFICIAL_NAMES[cleanName]);
  if (knownOfficial) {
    if (trimmed.toLowerCase() === knownOfficial.toLowerCase()) {
      return false;
    }
    // If knownOfficial has different spacing or extra words (e.g. "All In Capital" vs "Allin Capital", "V3 Ventures" vs "V3"), then trimmed IS a stem!
    if (knownOfficial.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanName || knownOfficial.toLowerCase().startsWith(trimmed.toLowerCase() + " ")) {
      return true;
    }
  }

  if (isValidDomainUrl(trimmed) || /\.(com|net|org|io|vc|co|ai|app|dev|be|nl|de|fr|uk|ae|il|ventures|partners|capital)$/i.test(trimmed)) {
    return true;
  }

  // If the string has intentional internal CamelCase (e.g. "JetBlue", "DoorDash", "PayPal", "OpenAI", "YouTube") or digit+Upper ("8X Ventures", "10X"), it is NOT a bare stem
  if (/[\p{Ll}][\p{Lu}]/u.test(trimmed) || /^[0-9]+[\p{Lu}]/u.test(trimmed)) {
    return false;
  }

  // Multi-word spaced names (e.g. "Khosla Ventures", "All In Capital", "Dayone Ventures", "Red Swan Ventures")
  // must NOT be re-split via splitCompoundWords; only flag explicit false splits of the domain root.
  if (trimmed.includes(" ")) {
    if (cleanDom && isFalseSplitOfDomain(trimmed, cleanDom)) {
      return true;
    }
    return false;
  }

  if (!cleanName) return true;
  if (domain) {
    const domTld = cleanDom.split(".").pop()?.toLowerCase() || "";
    const domRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    const domRootStripped = domRoot.replace(/(?:inc|llc|ltd|corp|co|plc|gmbh|bv|nv|sa|srl|ag|kg|oy|ab|as|aps|pty)$/i, "");
    if (domRoot && (cleanName === domRoot || (domRootStripped.length >= 3 && cleanName === domRootStripped))) {
      // If the domain uses a semantic entity TLD (like .ventures, .partners, .capital) and the 1-word name omits it (e.g. "V3" on "v3.ventures"), it IS an incomplete stem!
      if (SEMANTIC_ENTITY_TLDS.has(domTld) && !trimmed.toLowerCase().includes(domTld)) {
        return true;
      }
      // If it's a verified known official name with exact match, it is NOT a stem
      if (knownOfficial && knownOfficial.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanName && trimmed === knownOfficial) {
        return false;
      }
      // If it's an explicit known standalone all-caps acronym brand (e.g. "KAYA", "SMOK", "USV", "10MK", "2B", "3M"), not a flat stem
      if (trimmed.length <= 6 && trimmed === trimmed.toUpperCase() && BRAND_ACRONYMS.has(trimmed)) {
        return false;
      }
      // All other single-word tokens matching domRoot or corporate-suffix-stripped domRoot without CamelCase are treated as domain stems
      return true;
    }
  }
  return false;
}

/**
 * Checks if a candidate name was derived solely by splitting the domain root (e.g., "Haven Home Cleaning" or "Havenhome Cleaning" for "havenhomecleaning.com", or "Nyccleant" for "nyccleantinc.com")
 * so that an authentic website metadata title (e.g., "Haven Cleaning Services" or "New York Commercial Clean Team" from <title> / og:site_name / JSON-LD) always takes priority over a domain guess.
 */
export function isDomainDerivedGuess(name?: string | null, domain?: string | null): boolean {
  if (!name || !name.trim()) return true;
  const trimmed = name.trim();
  const cleanDom = domain ? extractCleanDomain(domain) : "";
  const cleanName = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");
  const knownOfficial = (cleanDom && KNOWN_OFFICIAL_NAMES[cleanDom]) || (cleanName && KNOWN_OFFICIAL_NAMES[cleanName]);
  if (knownOfficial && trimmed.toLowerCase() === knownOfficial.toLowerCase()) {
    return false;
  }
  // Intentional internal CamelCase or digit+Upper brands ("JetBlue", "DoorDash", "PayPal", "OpenAI", "8X Ventures") are NEVER domain-derived guesses
  if (/[\p{Ll}][\p{Lu}]/u.test(trimmed) || /^[0-9]+[\p{Lu}]/u.test(trimmed)) {
    return false;
  }
  if (isDomainStemName(name, domain)) return true;
  if (!domain || !cleanDom) return false;
  const domRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const domRootStripped = domRoot.replace(/(?:inc|llc|ltd|corp|co|plc|gmbh|bv|nv|sa|srl|ag|kg|oy|ab|as|aps|pty)$/i, "");
  
  // If the candidate name has spaces and its alphanumeric form matches domRoot or domRootStripped (e.g. "Neatly Yours" for "neatlyyours.com"),
  // it is an authentic spaced brand name, NOT a domain-derived guess!
  if (trimmed.includes(" ") && (cleanName === domRoot || (domRootStripped.length >= 3 && cleanName === domRootStripped))) {
    return false;
  }

  return Boolean(domRoot && (cleanName === domRoot || (domRootStripped.length >= 3 && cleanName === domRootStripped)));
}

/**
 * Detects if a multi-word candidate is a false syllable split of a single-word domain root
 * (e.g., "El Aia" for "elaia.com", "Pro Ximus" for "proximus.be", "2 B" for "2b.vc", "Khos LA Ventures" for "khoslaventures.com", "8 Xventures" for "8xventures.co").
 */
export function isFalseSplitOfDomain(name?: string | null, domain?: string | null): boolean {
  if (!name || !domain || !name.includes(" ")) return false;
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "2 b" || lower === "2 b vc" || lower === "el aia" || lower === "pro ximus" || lower === "al pha" || lower === "el ement" || lower === "the ranos" || lower === "ve spa" || lower === "pla net" || lower === "al titude vc" || lower === "ven tech vc") {
    return true;
  }
  // Detect artificial "X LA/NY/SF/UK" splits like "Khos LA Ventures", "Mozil LA", "8 Xventures", "10 Xfounders"
  if (/\s+LA(?:\s|$)/.test(trimmed) && !/^(?:Los Angeles|LA\b)/i.test(trimmed)) {
    return true;
  }
  if (/^\d+\s+[A-Za-z][a-z]{4,}$/.test(trimmed)) {
    return true;
  }
  const cleanDom = extractCleanDomain(domain);
  const domRoot = cleanDom.split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!domRoot) return false;
  const parts = lower.split(/\s+/).filter(Boolean);
  // Any false split of a short root (like "2b" -> "2 b") is a false split!
  if (parts.join("") === domRoot && domRoot.length <= 4) {
    return true;
  }
  if (parts.length >= 2 && parts.join("") === domRoot) {
    if ((parts[0] === "el" || parts[0] === "al") && !/^(dhabi|khaleej|hilal|ain|wasl|ittihad|rawda|wathba|ahli|saad)$/.test(parts[1])) {
      return true;
    }
  }
  return false;
}

/**
 * Extracts a clean multi-word company/brand name from the beginning of a business description
 * when the description starts with "<Brand Name> is a/an/the ..."
 * e.g., "Adapt Ventures is a private investment firm..." -> "Adapt Ventures"
 * e.g., "SciFi is an early-stage..." -> "SciFi"
 */
export function extractBrandFromDescription(description?: string | null, domain?: string | null): string | null {
  if (!description || typeof description !== "string") return null;
  const cleanDesc = description.trim();
  if (!cleanDesc || cleanDesc.length < 10) return null;

  let candidate = "";

  // 1. Pattern: "At <Brand>, we/our/you..." (e.g., "At Klean-N-Green NYC, we offer green cleaning services...")
  const atMatch = cleanDesc.match(/^(?:At|With|From)\s+([A-Z0-9][\p{L}0-9&'’\.\-]*(?:\s+[A-Z0-9&][\p{L}0-9&'’\.\-]*){0,4})\s*,\s*(?:we|our|you|your|every|all)\b/u);
  if (atMatch && atMatch[1]) {
    candidate = atMatch[1].trim();
  }

  // 2. Pattern: "Contact/Call/Visit/Choose/Book/Hire/Welcome to <Brand> today/for/in/to/at/now..."
  if (!candidate) {
    const actionMatch = cleanDesc.match(/^(?:Contact|Call|Visit|Choose|Book|Hire|Reach|Experience|Discover|Welcome\s+to)\s+([A-Z0-9][\p{L}0-9&'’\.\-]*(?:\s+[A-Z0-9&][\p{L}0-9&'’\.\-]*){0,4})\s+(?:today|now|for\s+a|for\s+your|for\s+all|for\s+free|for\s+reliable|for\s+professional|in\s+|to\s+|at\s+)/u);
    if (actionMatch && actionMatch[1]) {
      candidate = actionMatch[1].trim();
    }
  }

  // 3. Pattern: "<Brand> is a/an/the/your/here to help/provides/delivers/offers/hires..."
  if (!candidate) {
    const subjMatch = cleanDesc.match(/(?:^|[.!?;]\s+)([A-Z0-9][\p{L}0-9&'’\.\-]*(?:\s+[A-Z0-9&][\p{L}0-9&'’\.\-]*){0,4})\s+(?:is\s+a|is\s+an|is\s+the|is\s+your|is\s+one\s+of|is\s+here\s+to\s+help|is\s+always|are\s+a|provides|delivers|offers|hires\s+and|specializes\s+in|backs\s+|helps\s+|partners\s+with|invests\s+in|builds|empowers|funds|accelerates|supports)/u);
    if (subjMatch && subjMatch[1]) {
      candidate = subjMatch[1].trim();
    }
  }

  if (!candidate || candidate.length < 2 || candidate.length > 42) return null;

  const lowerCand = candidate.toLowerCase();
  const stopStarts = ["this", "we", "our", "welcome", "official", "discover", "watch", "verified", "the best", "leading", "trusted", "here", "there", "it", "reliable", "affordable", "professional"];
  if (stopStarts.some(w => lowerCand === w || lowerCand.startsWith(w + " "))) return null;

  if (domain) {
    const cleanDom = extractCleanDomain(domain);
    if (cleanDom && KNOWN_OFFICIAL_NAMES[cleanDom]) {
      return KNOWN_OFFICIAL_NAMES[cleanDom];
    }
    const domRoot = cleanDom.split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    const candAlpha = lowerCand.replace(/[^a-z0-9]/g, "");
    if (domRoot && domRoot.length >= 3) {
      const prefix3 = domRoot.slice(0, 3);
      if (candAlpha.startsWith(prefix3) || domRoot.startsWith(candAlpha.slice(0, 3)) || candidate.includes(" ") || candidate.includes("-")) {
        return alignTitleWithDomain(candidate, cleanDom);
      }
    }
  }

  return candidate;
}

/**
 * Detects if a text (description, title, heading) contains the official CamelCase or mixed-case
 * representation of a domain root (e.g. "SciFi" for "scifi.vc", "OpenAI" for "openai.com", "PayPal" for "paypal.com").
 */
export function extractCamelCaseBrandFromText(text?: string | null, domain?: string | null): string | null {
  if (!text || !domain) return null;
  const cleanDom = extractCleanDomain(domain);
  const domRoot = cleanDom.split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!domRoot || domRoot.length < 3) return null;

  const cleanedText = text
    .replace(/https?:\/\/[^\s"'<>]+/gi, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/\b[a-z0-9\-]+\.(?:com|net|org|io|vc|co|ai|app|dev|be|nl|de|fr|uk|ae|il)\b/gi, " ");
  const tokens = cleanedText.match(/[\p{L}0-9&'\.\-]+/gu) || [];
  for (const token of tokens) {
    const cleanToken = token.replace(/[^\p{L}0-9]/gu, "");
    if (cleanToken.toLowerCase() === domRoot) {
      if (/[\p{Ll}][\p{Lu}]/u.test(cleanToken)) {
        return cleanToken;
      }
    }
  }
  return null;
}

/**
 * Extracts the exact official surface spelling & capitalization (joined CamelCase vs. spaced multi-word)
 * directly from a business's own website text/title/description by matching against the domain root.
 * e.g. "JetBlue gives you award-winning service..." -> "JetBlue"
 * e.g. "All In Capital | Going all in..." -> "All In Capital"
 * e.g. "8X Ventures — Backing DeepTech founders..." -> "8X Ventures"
 * e.g. "Founders Future is a transatlantic..." -> "Founders Future"
 * Works across all scripts and languages without guessing.
 */
export function extractOfficialBrandSpellingFromText(text?: string | null, domain?: string | null): string | null {
  if (!text || !domain) return null;
  const cleanDom = extractCleanDomain(domain);
  if (!cleanDom) return null;
  if (KNOWN_OFFICIAL_NAMES[cleanDom]) return KNOWN_OFFICIAL_NAMES[cleanDom];

  const domTld = cleanDom.split(".").pop()?.toLowerCase() || "";
  const rawDomRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const domTargets = new Set<string>();
  if (rawDomRoot && rawDomRoot.length >= 3) domTargets.add(rawDomRoot);
  if (SEMANTIC_ENTITY_TLDS.has(domTld) && rawDomRoot) domTargets.add(`${rawDomRoot}${domTld}`);
  if (domTargets.size === 0) return null;

  const strippedText = text
    .replace(/https?:\/\/[^\s"'<>]+/gi, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/\b[a-z0-9\-]+\.(?:com|net|org|io|vc|co|ai|app|dev|be|nl|de|fr|uk|ae|il|ventures|partners|capital)\b/gi, " ");

  const wordRegex = /[\p{L}0-9][\p{L}0-9&'’\-]*/gu;
  const matches = Array.from(strippedText.matchAll(wordRegex));
  if (matches.length === 0) return null;

  const candidates = new Map<string, { form: string; count: number; score: number }>();

  for (let i = 0; i < matches.length; i++) {
    let combinedAlpha = "";
    const words: string[] = [];

    for (let j = i; j < Math.min(i + 5, matches.length); j++) {
      if (j > i) {
        const prevEnd = (matches[j - 1].index ?? 0) + matches[j - 1][0].length;
        const currStart = matches[j].index ?? 0;
        const between = strippedText.slice(prevEnd, currStart);
        if (!/^[\s\-]+$/.test(between) || between.includes("\n")) break;
      }

      const rawWord = matches[j][0];
      const alpha = rawWord.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}0-9]/gu, "");
      if (!alpha) break;

      combinedAlpha += alpha;
      words.push(rawWord);

      if (domTargets.has(combinedAlpha)) {
        const rawForm = words.join(" ").replace(/\s*-\s*/g, "-").trim();
        // Require at least one uppercase letter in Latin scripts so lowercase body prose ("all in") is ignored
        const hasLatin = /[a-zA-Z]/.test(rawForm);
        const hasUpper = /[A-Z]/.test(rawForm);
        if (hasLatin && !hasUpper) continue;

        let quality = 10;
        if (/[\p{Ll}][\p{Lu}]/u.test(rawForm)) quality += 35; // CamelCase like JetBlue, DoorDash, OpenAI
        if (/^[0-9]+[\p{Lu}]/u.test(rawForm)) quality += 30;  // 8X Ventures, 10X
        if (words.length >= 2) {
          const allWordsCapped = words.every((w, idx) => /^[A-Z0-9]/.test(w) || (idx > 0 && /^(of|and|in|on|the|for|de|et|van|von)$/i.test(w)));
          if (allWordsCapped) quality += 25;
          // Reward intentional multi-word stylization where a core brand word is ALL-CAPS alongside a normal cased word (e.g. "The STRAT", "LUMO Labs")
          const hasAllCapsWord = words.some(w => w.length >= 2 && w.length <= 6 && w === w.toUpperCase() && /[A-Z]/.test(w));
          const hasLowerWord = words.some(w => /[a-z]/.test(w));
          if (hasAllCapsWord && hasLowerWord) quality += 18;
        }
        // Penalize screaming ALL CAPS single token when mixed-case form may exist
        if (rawForm.length > 5 && rawForm === rawForm.toUpperCase() && !rawForm.includes(" ")) quality -= 15;

        const key = rawForm;
        const existing = candidates.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          candidates.set(key, { form: rawForm, count: 1, score: quality });
        }
      }

      const maxTargetLen = Math.max(...Array.from(domTargets).map(t => t.length));
      if (combinedAlpha.length >= maxTargetLen) break;
    }
  }

  if (candidates.size === 0) return null;
  const ranked = Array.from(candidates.values()).sort((a, b) => (b.score + b.count * 5) - (a.score + a.count * 5));
  return ranked[0]?.form || null;
}

/**
 * Applies an extracted official brand spelling (e.g. "JetBlue") when the raw title is compactly equal
 * ("Jet Blue" -> "JetBlue"), without truncating specific entity/property names on parent domains
 * (e.g. "Jumeirah Burj Al Arab" on jumeirah.com must stay "Jumeirah Burj Al Arab", not become "Jumeirah").
 */
export function mergeOfficialBrandSpelling(rawTitle?: string | null, extractedBrand?: string | null, domain?: string | null): string {
  const cleanRaw = (rawTitle || "").trim();
  const cleanBrand = (extractedBrand || "").trim();
  if (!cleanRaw) return cleanBrand;
  if (!cleanBrand) return cleanRaw;

  const firstSeg = cleanRaw
    .split(/\s*(?:\||│|｜|—|–|•|·|:\s+|\s+-\s+|\s+\/\s+)\s*/)[0]
    .trim();
  const foldCompact = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const rawCompact = foldCompact(firstSeg || cleanRaw);
  const brandCompact = foldCompact(cleanBrand);

  if (rawCompact && brandCompact && rawCompact === brandCompact) {
    return cleanBrand;
  }

  const words = (firstSeg || cleanRaw).split(/\s+/).filter(Boolean);
  if (
    firstSeg &&
    rawCompact.length > brandCompact.length &&
    words.length >= 2 &&
    words.length <= 7 &&
    !isGenericPlaceName(firstSeg) &&
    !isGenericSeoSlogan(firstSeg, domain || "")
  ) {
    return firstSeg;
  }
  return cleanBrand;
}

/**
 * Checks whether a candidate name (e.g. "Jet Blue", "Khos LA Ventures", "8 Xventures", "Foundersfuture")
 * contradicts the exact official brand spelling appearing in the website's own text/description.
 */
export function isFalseSplitAgainstText(name?: string | null, text?: string | null, domain?: string | null): boolean {
  if (!name || !text) return false;
  const officialFromText = extractOfficialBrandSpellingFromText(text, domain);
  if (!officialFromText) return false;
  const nameAlpha = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const officialAlpha = officialFromText.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (!nameAlpha || nameAlpha !== officialAlpha) return false;
  return name.trim() !== officialFromText.trim();
}

/**
 * Detects WAF, bot-protection, security-checkpoint, loader, and HTTP error page titles
 * (e.g. "Radware Page", "Vercel Security Checkpoint", "Just a moment...", "Access Denied",
 * "Pardon Our Interruption", "Attention Required!", "Loader Page", "403 Forbidden", etc.)
 * while permitting legitimate vendor brand sites when the domain itself matches the vendor.
 */
export function isWafOrBlockTitle(name?: string | null, domain?: string | null): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase().replace(/\s+/g, " ");
  const domLow = (domain || "").toLowerCase();

  // Explicit WAF / Security vendor challenge page titles
  const vendorPatterns: Array<{ re: RegExp; allowedDom: string }> = [
    { re: /\bradware(?:\s+page|\s+bot|\s+cloud|\s+security|\s+appwall)?\b/i, allowedDom: "radware" },
    { re: /\bvercel\s+security\s+checkpoint\b/i, allowedDom: "vercel" },
    { re: /\bcloudflare\b.*(?:security|attention|blocked|ray|challenge|checking|error|ddos|just a moment)/i, allowedDom: "cloudflare" },
    { re: /^(?:attention\s+required!?\s*\|\s*)?cloudflare$/i, allowedDom: "cloudflare" },
    { re: /\b(?:incapsula|imperva)\b(?:\s+(?:incident|security|waf|page|block|error))?/i, allowedDom: "imperva" },
    { re: /\bsucuri\s+website\s+firewall\b/i, allowedDom: "sucuri" },
    { re: /\bdatadome\b/i, allowedDom: "datadome" },
    { re: /\bperimeterx\b/i, allowedDom: "perimeterx" },
    { re: /\bshieldsquare\b/i, allowedDom: "shieldsquare" },
    { re: /\bddos[\s\-]*guard\b/i, allowedDom: "ddos-guard" },
    { re: /\bfortiguard\b/i, allowedDom: "fortinet" },
    { re: /\bqueue[\s\-]*it\b/i, allowedDom: "queue-it" },
    { re: /\b(?:akamai|edgesuite)\b.*(?:denied|error|reference|security)/i, allowedDom: "akamai" },
    { re: /\baws\s+waf\b/i, allowedDom: "amazon" },
    { re: /\breblaze\b/i, allowedDom: "reblaze" },
    { re: /\bkasada\b/i, allowedDom: "kasada" },
    { re: /\bbarracuda\s+(?:waf|networks\s+block)\b/i, allowedDom: "barracuda" }
  ];
  for (const vp of vendorPatterns) {
    if (vp.re.test(lower)) {
      if (domLow && domLow.includes(vp.allowedDom)) return false;
      return true;
    }
  }

  // Generic bot-wall, challenge, interstitial, loader, and HTTP error page titles
  if (
    /^(?:just\s+a\s+moment\.{0,3}|attention\s+required!?|access\s+denied|access\s+to\s+this\s+page\s+has\s+been\s+denied|pardon\s+our\s+interruption|human\s+verification|verify\s+you\s+are\s+(?:a\s+)?human|are\s+you\s+a\s+(?:human|robot)\??|bot\s+(?:protection|verification|check|detected|manager)|security\s+(?:check|checkpoint|verification|challenge|warning)|one\s+more\s+step|checking\s+(?:your\s+browser|if\s+the\s+site\s+connection\s+is\s+secure)|please\s+wait\.{0,3}|redirecting\.{0,3}|loader\s+page\.?|loading\.{0,3}|request\s+rejected|the\s+requested\s+url\s+was\s+rejected|you\s+have\s+been\s+blocked|sorry,?\s+you\s+have\s+been\s+blocked|blocked|forbidden|not\s+acceptable|unauthorized|too\s+many\s+requests|service\s+unavailable|bad\s+gateway|gateway\s+timeout|internal\s+server\s+error|page\s+not\s+found|error\s*(?:400|401|403|404|405|406|429|500|502|503|504)?|(?:400|401|403|404|405|406|429|500|502|503|504)\s+(?:bad\s+request|unauthorized|forbidden|not\s+found|not\s+acceptable|too\s+many\s+requests|error|bad\s+gateway|service\s+unavailable|gateway\s+timeout)|enable\s+javascript|javascript\s+is\s+required|enable\s+cookies|browser\s+check|robot\s+check|captcha|site\s+maintenance|under\s+maintenance|coming\s+soon|domain\s+details\s+page|domain\s+is\s+for\s+sale|parked\s+domain|default\s+web\s+site\s+page|iis\s+windows\s+server|apache2?\s+.*default\s+page|welcome\s+to\s+nginx!?)$/i.test(lower)
  ) {
    return true;
  }

  // Substring checks for unambiguous WAF/error phrases anywhere in the title
  if (
    lower.includes("radware page") ||
    lower.includes("vercel security checkpoint") ||
    lower.includes("pardon our interruption") ||
    lower.includes("checking your browser") ||
    lower.includes("verify you are human") ||
    lower.includes("access to this page has been denied") ||
    lower.includes("you have been blocked") ||
    lower.includes("the requested url was rejected") ||
    lower.includes("attention required! |") ||
    lower.includes("just a moment...") ||
    lower.includes("human verification") ||
    lower.includes("bot protection") ||
    lower.includes("ddos protection")
  ) {
    return true;
  }

  return false;
}

/**
 * Detects WAF, loader, interstitial, or error page meta descriptions that must never be saved or displayed.
 */
export function isWafOrBlockDescription(desc?: string | null): boolean {
  if (!desc) return false;
  const lower = desc.trim().toLowerCase().replace(/\s+/g, " ");
  if (!lower) return false;
  if (
    /^(?:loader\s+page\.?|loading\.{0,3}|please\s+wait\.{0,3}|redirecting\.{0,3}|access\s+denied\.?|forbidden\.?|403\s+forbidden\.?|404\s+not\s+found\.?)$/i.test(lower)
  ) {
    return true;
  }
  return (
    lower.includes("radware") && (lower.includes("loader") || lower.includes("captcha") || lower.includes("blocked") || lower.includes("bot")) ||
    lower.includes("vercel security checkpoint") ||
    lower.includes("checking your browser before accessing") ||
    lower.includes("please enable javascript and cookies") ||
    lower.includes("verify you are human") ||
    lower.includes("pardon our interruption") ||
    lower.includes("the requested url was rejected") ||
    lower.includes("your support id is") ||
    lower.includes("sorry, you have been blocked") ||
    lower.includes("why have i been blocked")
  );
}

/**
 * Detects authentication, login, SSO, or internal portal subdomains/paths (e.g.
 * https://services.bankjerusalem.co.il/Pages/Login.aspx or https://login.example.com)
 * that sit behind strict WAF walls and should NEVER replace the brand's primary homepage.
 */
export function isLoginOrPortalUrl(urlStr?: string | null): boolean {
  if (!urlStr || typeof urlStr !== "string") return false;
  const trimmed = urlStr.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    // Check auth/login/portal path patterns (e.g. /Pages/Login.aspx, /login, /signin, /sso, /auth)
    if (/(?:^|\/)(?:login|logon|signin|sign-in|sign_in|auth|oauth|sso|account\/login|pages\/login|portal\/login|webmail|captcha|challenge)(?:\.[a-z0-9]+)?(?:\/|$)/i.test(pathname)) {
      return true;
    }

    // Check portal/auth subdomains when a deeper subdomain prefix exists (e.g. services.bankjerusalem.co.il)
    const parts = host.replace(/^www\d*\./, "").split(".");
    const isMultiPartTld = parts.length >= 3 && /^(?:co|com|org|net|gov|edu|ac|ne|or|go)$/i.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2;
    const minRootParts = isMultiPartTld ? 3 : 2;
    if (parts.length > minRootParts) {
      const sub = parts[0];
      if (/^(?:login|logon|signin|auth|sso|id|identity|accounts?|my|portal|secure|online|ebanking|netbank|banking|services?|client|clients|webmail|mail|vpn|admin|dashboard|console|app|api)$/i.test(sub)) {
        return true;
      }
    }
    return false;
  } catch {
    return /\/(?:pages\/)?(?:login|signin|sign-in|logon|sso|auth)(?:\.[a-z]+)?(?:\?|#|$)/i.test(trimmed);
  }
}

/**
 * Detects corrupt/fragmented strings scraped from website footers, contact blocks, or WAF/bot-protection pages
 * (e.g. "Kruis Tel", "St-Kruis Tel", "Radware Page", "Vercel Security Checkpoint", "Just a moment...", etc.)
 */
export function isCorruptedBusinessName(name?: string | null, domain?: string | null): boolean {
  if (!name) return false;
  if (isWafOrBlockTitle(name, domain)) return true;
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  if (/^(st-)?kruis\s*tel$/i.test(lower)) return true;
  if (/^(st-)?kruis\s*tel[:\s]/i.test(lower)) return true;
  if (/^(tel|fax|gsm|phone|call|contact|address|location|postcode|zipcode|vat|be\s*0\d{3})[:\s]/i.test(lower)) return true;
  if (/^(tel|fax|gsm|phone)\b/i.test(lower) && /\d{3}/.test(lower)) return true;
  if (/^maalsesteenweg/i.test(lower) || /^postcode/i.test(lower)) return true;
  // Reject Google Analytics / Tag Manager tracking IDs or formatted versions of them (e.g. "G-7Z1H493SN5" or "7 Z1 H493 SN5")
  if (/^(?:G|GTM|UA|AW)-[A-Z0-9\-]{4,}$/i.test(trimmed)) return true;
  if (/^\d+\s+[A-Z]\d+\s+[A-Z]\d+/i.test(trimmed)) return true;
  if (/^[A-Z0-9]{1,3}\s+[A-Z]\d{2,4}\s+[A-Z]{1,3}\d{1,3}$/i.test(trimmed)) return true;
  // Reject random base64/hash tokens (e.g. "ZG1ndmVudH" or space-split "ZG1 Ndm Vud H")
  if (/^[A-Za-z0-9]{8,24}$/.test(trimmed) && /\d/.test(trimmed) && /[a-z].*[A-Z]|[A-Z].*[a-z].*[A-Z]/.test(trimmed)) return true;
  if (/^[A-Z0-9]{2,4}(?:\s+[A-Za-z0-9]{1,4}){2,5}$/.test(trimmed) && /\d/.test(trimmed) && /\s+[A-Z]$/.test(trimmed)) return true;
  return false;
}

const COMPOUND_WORD_EXCEPTIONS = new Set([
  "planet", "planets", "vespa", "marshall", "spark", "sparks", "sparkle", "calabasas",
  "elaborate", "collaborate", "cabinet", "cabinets", "magnet", "magnets", "mustard",
  "blink", "scare", "shallow", "challenge", "elaia", "proximus", "theranos", "supernova",
  "topaz", "element", "alpha", "evangel", "archangel", "ventech", "redwood", "greylock",
  "blackrock", "blackstone", "bluestone", "silverlake", "lightspeed", "benchmark",
  "facebook", "youtube", "linkedin", "whatsapp", "snapchat", "wordpress", "squarespace",
  "webflow", "shopify", "salesforce", "microsoft", "cloudflare", "firecrawl", "trustpilot",
  "tripadvisor", "glassdoor", "doordash", "instacart", "postmates", "airtable", "mailchimp",
  "sendgrid", "coinbase", "robinhood", "wealthfront", "betterment", "kickstarter",
  "soundcloud", "bandcamp", "spotify", "netflix", "paramount", "dreamworks", "mastercard",
  "nationwide", "statefarm", "allstate", "clearwater", "bridgewater", "bayside", "westside",
  "eastside", "northside", "southside", "parkside", "waterside", "hillside", "seaside",
  "lakeside", "riverside", "rooftop", "hilltop", "sunlight", "moonlight", "starlight",
  "daylight", "spotlight", "highlight", "skylight", "greenlight", "bluebird", "blackbird",
  "firebird", "thunderbird", "sunflower", "wildflower", "mayflower", "waterfall", "windfall",
  "snowfall", "rainfall", "starfall", "greycroft", "crunchbase", "pitchbook", "techcrunch",
  "researchgate", "videoland", "grammarhow", "multipharma"
]);

const COMPOUND_PREFIX_WORDS = new Set([
  "all", "red", "blue", "green", "black", "white", "silver", "gold", "golden", "iron",
  "stone", "rock", "oak", "pine", "cedar", "maple", "river", "lake", "sea", "ocean",
  "bay", "harbor", "harbour", "coast", "ridge", "peak", "summit", "valley", "creek",
  "spring", "meadow", "field", "wood", "forest", "hill", "mountain", "mount", "star",
  "sun", "moon", "sky", "cloud", "wind", "fire", "light", "bright", "clear", "true",
  "pure", "fair", "free", "new", "old", "high", "low", "deep", "wide", "long", "far",
  "near", "next", "first", "second", "third", "four", "five", "six", "seven", "eight",
  "nine", "ten", "one", "two", "three", "twin", "tri", "north", "south", "east", "west",
  "central", "mid", "up", "down", "cross", "open", "bold", "swift", "fast", "quick",
  "smart", "wise", "good", "best", "top", "prime", "premier", "grand", "royal", "noble",
  "crown", "king", "queen", "lion", "eagle", "hawk", "falcon", "swan", "fox", "wolf",
  "bear", "bull", "stag", "deer", "horse", "whale", "shark", "dolphin", "phoenix",
  "dragon", "tiger", "panther", "luxury", "sparkly", "super", "superb", "elite", "classic",
  "modern", "urban", "metro", "city", "pro", "eco", "fresh", "shine", "clean", "maid", "maids",
  "haven", "home", "homes", "house", "apartment", "office", "happy", "spotless", "tidy", "neat",
  "safe", "trust", "trusted", "reliable", "quality", "master", "expert", "total", "complete",
  "diamond", "crystal", "emerald", "ruby", "pearl", "amber", "jade", "liberty", "freedom",
  "empire", "heritage", "legacy", "pioneer", "frontier", "global", "world", "national", "state",
  "wow", "glow", "flow", "joy", "zen", "ace", "max", "lux", "vip", "bio", "ez", "magic", "wonder",
  "dream", "lucky", "apex", "nova", "aqua", "terra", "vita", "vero", "vera", "alta", "omni", "core"
]);

const COMPOUND_ROOT_WORDS = new Set([
  "in", "on", "up", "out", "sea", "swan", "ocean", "lake", "river", "bay", "coast",
  "harbor", "harbour", "ridge", "peak", "summit", "valley", "creek", "spring", "springs",
  "meadow", "field", "fields", "wood", "woods", "forest", "hill", "hills", "mountain",
  "mount", "rock", "stone", "oak", "pine", "cedar", "maple", "star", "stars", "sun",
  "moon", "sky", "skies", "cloud", "wind", "fire", "light", "lights", "wave", "waves",
  "tide", "water", "waters", "island", "islands", "point", "points", "bridge", "gate",
  "gates", "court", "courts", "park", "parks", "square", "plaza", "tower", "towers",
  "hall", "haven", "crest", "grove", "glen", "brook", "cliff", "shore",
  "shores", "dune", "dunes", "reef", "cove", "cape", "sound", "view", "vista", "path",
  "trail", "way", "line", "link", "mark", "works", "craft", "forge", "foundry", "mill",
  "press", "post", "beacon", "anchor", "compass", "shield", "crown", "wings", "wing",
  "leaf", "tree", "seed", "root", "roots", "bloom", "rose", "lily", "lotus", "fern",
  "moss", "ivy", "sage", "mint", "olive", "palm", "palms", "bird", "birds",
  "swans", "hawk", "hawks", "eagle", "eagles", "falcon", "falcons", "owl", "owls",
  "dove", "fox", "wolf", "wolves", "bear", "bears", "lion", "lions", "tiger", "tigers",
  "stag", "deer", "horse", "whale", "shark", "dolphin", "dragon", "phoenix", "angel",
  "angels", "knight", "knights", "guard", "watch", "bell", "key", "keys", "lock",
  "coin", "vault", "pulse", "spark", "shift", "leap", "step", "stride",
  "strike", "drive", "force", "power", "energy", "focus", "vision", "sight", "sights", "mind", "sense",
  "voice", "word", "story", "book", "books", "page", "note", "notes", "scale", "scope",
  "sphere", "zone", "world", "earth", "globe", "atlas", "nexus", "vertex", "apex",
  "zenith", "horizon", "frontier", "pioneer", "voyager", "nomad", "citizen", "guild",
  "table", "home", "homes", "house", "houses", "room", "rooms", "apartment", "apartments", "office",
  "street", "avenue", "road", "lane", "class", "maid", "maids", "clean", "cleaning",
  "cleaner", "cleaners", "sweep", "shine", "care", "service", "services", "company", "group",
  "team", "club", "partners", "partner", "capital", "ventures", "venture", "labs", "lab",
  "studio", "studios", "media", "agency", "consulting", "advisors", "advisory", "solutions",
  "systems", "builders", "builder", "construction", "roofing", "roofer", "plumbing", "plumber", "plumbers", "heating", "cooling",
  "hvac", "air", "conditioning", "electric", "electrical", "electrician", "painting", "painter", "flooring", "landscaping",
  "lawn", "tree", "pest", "control", "paving", "fencing", "decking", "siding", "window", "windows", "glass", "door", "doors",
  "garage", "remodeling", "renovation", "renovations", "restoration", "interiors", "interior", "exterior", "exteriors",
  "commercial", "residential", "industrial", "corporate", "executive", "mobile", "express", "direct", "custom", "pro",
  "moving", "movers", "storage", "junk", "hauling", "removal", "disposal", "recycling",
  "security", "locksmith", "alarm", "fire", "protection", "safety",
  "auto", "motors", "motor", "car", "cars", "truck", "trucks", "fleet", "repair", "repairs", "detailing", "wash", "towing", "body", "collision", "tire", "tires",
  "dental", "dentist", "dentistry", "orthodontics", "smiles", "smile", "medical", "health", "healthcare", "wellness", "therapy", "physical", "rehab", "clinic", "clinics", "hospital",
  "optical", "optometry", "eye", "eyes", "care", "vision", "hearing", "veterinary", "vet", "animal", "pet", "pets", "dog", "dogs", "cat", "cats", "grooming",
  "pharma", "pharmacy", "spa", "spas", "salon", "salons", "barber", "barbershop", "hair", "nails", "nail", "lash", "lashes", "brow", "brows", "skin", "skincare", "medspa", "aesthetics", "cosmetics", "beauty", "fitness", "gym", "yoga", "pilates", "crossfit", "training", "coaching",
  "legal", "law", "lawyers", "lawyer", "attorneys", "attorney", "counsel", "justice", "injury", "defense", "litigation",
  "finance", "financial", "wealth", "tax", "accounting", "accountants", "cpa", "audit", "payroll", "bookkeeping", "mortgage", "lending", "loans", "loan", "credit", "bank", "banking", "insurance",
  "realty", "estate", "property", "properties", "management", "leasing", "rentals", "rental", "development", "developers", "investments", "investment",
  "hotel", "hotels", "resort", "resorts", "suites", "suite", "villa", "villas", "inn", "lodge", "hostel", "travel", "tours", "tour", "charter", "charters", "aviation", "jet", "jets", "limo", "limousine", "chauffeur", "taxi", "cab", "shuttle", "transit", "logistics", "freight", "shipping", "cargo", "transport", "transportation", "trucking", "delivery", "courier",
  "kitchen", "catering", "events", "event", "party", "wedding", "weddings", "floral", "flowers", "flower", "florist", "garden", "gardens", "nursery",
  "cafe", "coffee", "roasters", "tea", "juice", "smoothie", "bakery", "pastry", "cakes", "cake", "donuts", "donut", "bagel", "bagels", "deli", "pizza", "pizzeria", "burger", "burgers", "taco", "tacos", "sushi", "ramen", "thai", "indian", "mexican", "italian", "grill", "steakhouse", "seafood", "bbq", "bistro", "diner", "tavern", "pub", "bar", "lounge", "brewery", "brewing", "winery", "vineyard", "wine", "spirits", "liquor",
  "market", "markets", "grocery", "foods", "food", "organic", "fresh", "farm", "farms", "dairy", "meat", "meats", "butcher",
  "shop", "shops", "store", "stores", "boutique", "fashion", "apparel", "clothing", "shoes", "footwear", "jewelry", "jewelers", "watches", "bridal", "tailor", "alterations", "dry", "laundry",
  "furniture", "decor", "lighting", "mattress", "bedding", "carpet", "carpets", "rug", "rugs", "tile", "stone", "marble", "granite", "countertops", "cabinets", "appliance", "appliances",
  "supply", "supplies", "hardware", "tools", "equipment", "machinery", "parts", "packaging", "printing", "print", "signs", "sign", "graphics", "design", "creative", "digital", "web", "software", "tech", "technology", "technologies", "data", "cloud", "cyber", "network", "networks", "telecom", "wireless", "solar",
  "school", "schools", "academy", "college", "university", "institute", "education", "learning", "tutoring", "prep", "childcare", "daycare", "preschool", "montessori", "camp", "music", "dance", "art", "arts", "martial", "sports", "golf", "tennis", "swim", "swimming",
  "center", "centers", "centre", "centres", "plaza", "square", "mall", "malls", "hub", "station", "depot", "warehouse", "exchange", "collective", "alliance", "association", "foundation", "trust", "society", "council", "institute",
  "ny", "nyc", "la", "sf", "dc", "uk", "us", "uae", "usa"
]);

const ALL_COMPOUND_WORDS = new Set<string>([
  ...Array.from(COMPOUND_PREFIX_WORDS),
  ...Array.from(COMPOUND_ROOT_WORDS)
]);

function formatSplitWord(w: string): string {
  if (/^[ei][A-Z][a-zA-Z]+$/.test(w)) return w;
  const upper = w.toUpperCase();
  if (BRAND_ACRONYMS.has(upper)) return upper;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function splitSingleCompoundToken(token: string, depth: number = 0): string {
  const lower = token.toLowerCase();
  if (lower.length < 4 || COMPOUND_WORD_EXCEPTIONS.has(lower)) return token;
  if (KNOWN_OFFICIAL_NAMES[lower]) return KNOWN_OFFICIAL_NAMES[lower];
  // Do not split if token already has internal CamelCase
  if (/[\p{Ll}][\p{Lu}]/u.test(token)) return token;
  // If the entire token is a single known vocabulary word (e.g. "cleaning", "haven", "services"), do not split it into smaller pieces
  if (ALL_COMPOUND_WORDS.has(lower)) return depth > 0 ? formatSplitWord(lower) : token;

  const isAllowedShortRight = (left: string, right: string) =>
    right.length > 2 ||
    (left === "all" && right === "in") ||
    right === "vc" ||
    right === "ai";

  // 1. Try exact 2-word split
  for (let i = 3; i <= lower.length - 2; i++) {
    const left = lower.slice(0, i);
    const right = lower.slice(i);
    if (ALL_COMPOUND_WORDS.has(left) && ALL_COMPOUND_WORDS.has(right)) {
      if (!isAllowedShortRight(left, right)) continue;
      return `${formatSplitWord(left)} ${formatSplitWord(right)}`;
    }
  }
  // Also allow 2-letter left prefix only when followed by a long (>=4) dictionary word
  for (const shortLeft of ["al", "el", "up", "go", "my", "we"]) {
    if (lower.startsWith(shortLeft) && lower.length > shortLeft.length + 3) {
      const right = lower.slice(shortLeft.length);
      if (ALL_COMPOUND_WORDS.has(right)) {
        return `${formatSplitWord(shortLeft)} ${formatSplitWord(right)}`;
      }
    }
  }

  // 2. Dynamic Programming multi-word segmentation (for 3, 4, or 5 concatenated dictionary words, preferring fewest words)
  if (lower.length >= 8 && lower.length <= 42) {
    const n = lower.length;
    // dp[i] holds the shortest array of words that exactly segments lower.slice(0, i)
    const dp: (string[] | null)[] = new Array(n + 1).fill(null);
    dp[0] = [];

    for (let i = 0; i < n; i++) {
      const curr = dp[i];
      if (!curr || curr.length >= 5) continue;
      for (let end = n; end >= i + 2; end--) {
        const sub = lower.slice(i, end);
        if (sub.length === 2) {
          const prevWord = curr.length > 0 ? curr[curr.length - 1] : "";
          const isValidShort =
            (i === 0 && (sub === "al" || sub === "el" || sub === "up" || sub === "go" || sub === "my" || sub === "we")) ||
            (end === n && isAllowedShortRight(prevWord, sub) && ALL_COMPOUND_WORDS.has(sub));
          if (!isValidShort) continue;
        } else if (!ALL_COMPOUND_WORDS.has(sub)) {
          continue;
        }
        const candidate = [...curr, sub];
        if (!dp[end] || candidate.length < dp[end]!.length) {
          dp[end] = candidate;
        }
      }
    }

    if (dp[n] && dp[n]!.length >= 2) {
      return dp[n]!.map(formatSplitWord).join(" ");
    }
  }

  return token;
}

/**
 * Fallback formatter ONLY for raw unspaced domain stems (when no official website title is available).
 * NEVER splits CamelCase brands ("JetBlue", "DoorDash") or already-spaced names ("Khosla Ventures", "8X Ventures").
 */
export function splitCompoundWords(str: string): string {
  let s = str.trim();
  const cleanKey = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (KNOWN_OFFICIAL_NAMES[cleanKey]) {
    return KNOWN_OFFICIAL_NAMES[cleanKey];
  }

  // Preserve e/i-prefixed camelCase and any internal CamelCase brand words directly (e.g. "JetBlue", "DoorDash", "PayPal", "eMaids", "iPhone", "8X")
  if (/^[ei][A-Z][a-zA-Z]+$/.test(s) || /[\p{Ll}][\p{Lu}]/u.test(s) || /^[0-9]+[\p{Lu}]/u.test(s)) {
    return s;
  }

  // If already a multi-word string with spaces, preserve the website/human spacing without re-splitting tokens inside it
  if (s.includes(" ")) {
    return s;
  }

  // 1.5 Do not split short alphanumeric acronyms/brands (e.g., 2B, 3M, 10MK, 7PC, F1, N26, B2B, A1, 8X)
  if (/^[0-9]+[a-zA-Z]{1,2}$/i.test(s) || /^[a-zA-Z]{1,2}[0-9]+$/i.test(s) || /^[a-zA-Z][0-9][a-zA-Z]$/i.test(s) || (s.length <= 4 && /^[a-zA-Z0-9]+$/.test(s) && /\d/.test(s) && /[a-zA-Z]/.test(s))) {
    return s.toUpperCase();
  }

  // 2. Split letter-then-trailing-number (e.g. "dental365" -> "dental 365") ONLY; never break "8xventures" or "10xfounders" into "8 xventures"
  s = s.replace(/([a-zA-Z]{3,})([0-9]+)$/g, "$1 $2");
  
  // 3. Known brand/locational prefixes ONLY when followed by an explicit standalone compound word
  s = s.replace(/^(the|first|second|third|smart|super|superb|sparkly|luxury|high|haven|grand|royal|premier|prime|express|trusted|london|dubai|paris|nyc|uae|sv|digital|best|top|pro)(?=(?:sight|sights|angel|angels|vc|strike|electric|electrical|capital|avenue|park|trusted|therapy|legal|law|dental|hotel|hotels|resort|resorts|clinic|care|group|labs|ventures|partners|media|agency|studio|shop|store|market|homes|home|house|realty|realestate|auto|motors|garage|plumbing|cleaning|cleaners|cleaner|maid|maids|class|security|logistics|finance|bank|school|academy|center|centre|plaza|mall|world|zone|global|direct|virtual)\b)/i, "$1 ");
  s = s.replace(/^(al|el)(?=[-_ ]|(?:dhabi|khaleej|hilal|ain|wasl|ittihad|rawda|wathba|ahli|saad)(?:$|[a-z]{3,}))/i, "$1 ");

  // 4. Lookbehind compound word splitters for concatenated business suffixes at word boundaries (networks matched before works)
  if (!COMPOUND_WORD_EXCEPTIONS.has(cleanKey)) {
    s = s.replace(/(?<=[a-z]{2,})(angel|angels|vc|fund|funds)(?=$|[-_ ])/gi, " $1 ");
    for (let pass = 0; pass < 2; pass++) {
      s = s.replace(/(?<=[a-z]{3,})(technologies|technology|electronics|construction|engineering|investments|orthodontics|landscaping|accounting|accountants|international|commercial|residential|educational|automotive|university|attorneys|consulting|management|marketing|solutions|insurance|adventures|companies|mechanics|dentistry|analytics|healthcare|networks|ventures|partners|capital|advisors|advisory|services|electric|electrical|security|cleaners|cleaning|builders|building|plumbing|roofing|painting|logistics|transport|properties|hospital|clinics|medical|pharmacy|wellness|fitness|financial|business|agencies|studios|markets|digital|virtual|domains|systems|software|hardware|products|supplies|mechanics|rentals|leasing|futures|future|founders|founder|lawyers|attorney|notary|academy|college|institute|centers|centres|network|service|partner|venture|advisor|company|cleaning|clean|mailer|clean|works|worked|group|studio|media|agency|labs|lab|tech|data|cloud|mobile|energy|power|supply|tools|parts|motors|motor|autos|auto|garage|tires|tyres|rental|finance|bank|legal|law|firm|school|center|centre|plaza|square|mall|hotel|hotels|resort|resorts|suites|suite|clinic|dental|care|health|salon|salons|spa|spas|store|stores|shop|shops|market|homes|home|house|realty|books|book|cafe|coffee|bakery|barber|pizza|foods|food|world|zone|global|direct|link|online|prime|select|choice|smart|master|star|stars|tandartsen|optiek|apotheek|werkplaats)(?=$|[-_ ]|(?:cleaning|cleaners|cleaner|maid|maids|care|repair|repairs|service|services|solutions|center|centre|clinic|group|firm|agency|partners|capital|ventures|labs|studio|shop|store|market|hotel|hotels|resort|resorts|srl|nyc|uae|inc|llc|ltd|corp|co)\b)/gi, " $1 ");
    }
    s = s.replace(/(?<=[a-z]{3,})(nyc|uae|usa)(?=$|[-_ ])/gi, " $1 ");
  }

  // 4.5 Split remaining compound prefix+root tokens (only on plain lowercase tokens with >= 2 known compound dictionary parts)
  const rawTokens = s.split(/[-_ ]+/).filter(Boolean);
  const expandedTokens = rawTokens.flatMap(t => {
    if (/^[ei][A-Z][a-zA-Z]+$/.test(t) || /[\p{Ll}][\p{Lu}]/u.test(t) || /^[0-9]+[a-zA-Z]{1,2}$/i.test(t)) return [t];
    return splitSingleCompoundToken(t).split(/\s+/);
  });

  // 5. Clean up any multiple spaces and format each word cleanly with title case / acronym preservation
  const words = expandedTokens.filter(Boolean).map(w => {
    if (/^[ei][A-Z][a-zA-Z]+$/.test(w) || /[\p{Ll}][\p{Lu}]/u.test(w)) return w;
    if (/^[0-9]+[a-zA-Z]{1,2}$/i.test(w)) return w.toUpperCase();
    const upper = w.toUpperCase();
    if (BRAND_ACRONYMS.has(upper)) return upper;
    if (/^[A-Z0-9]+$/.test(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  });
  
  return words.join(" ");
}

/**
 * Formats a business name for display, cleaning it if it looks like a URL.
 * Converts domain-like strings, slugs, and SEO titles into clean, official separate-word business names.
 * e.g., "digitalpark.ae" -> "Digital Park"
 * e.g., "aldhabidental.ae" -> "Al Dhabi Dental Center"
 * e.g., "https://www.tajhotels.com/" -> "Taj Hotels"
 * e.g., "www-tajhotels-com" -> "Taj Hotels"
 * e.g., "thecapitalavenue.com" -> "The Capital Avenue"
 * e.g., "https://www.freecancellations.com" -> "Free Cancellations"
 */
export function formatDisplayHours(rawHours?: string | null): string {
  if (!rawHours || !rawHours.trim()) return "Open 24 Hours";
  const h = rawHours.trim();
  
  // Detect 24 hours / 0:00 - 23:59 / 00:00 - 23:59
  if (h.includes("0:00 - 23:59") || h.includes("00:00 - 23:59") || h.includes("24/7") || h.toLowerCase().includes("24 hours") || h.toLowerCase().includes("available 24/7")) {
    return "Open 24 Hours";
  }

  // If long spelled-out list of days like "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday: ..."
  if (h.includes("Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday") || h.includes("Monday, Tuesday, Wednesday")) {
    const parts = h.split(":");
    const timePart = parts.length > 1 ? parts.slice(1).join(":").trim() : "";
    if (timePart.includes("0:00 - 23:59") || timePart.includes("00:00 - 23:59") || !timePart) {
      return "Mon - Sun: Open 24 Hours";
    }
    return `Mon - Sun: ${timePart}`;
  }

  // Clean up Monday-Friday
  let clean = h
    .replace(/\bMonday\b/gi, "Mon")
    .replace(/\bTuesday\b/gi, "Tue")
    .replace(/\bWednesday\b/gi, "Wed")
    .replace(/\bThursday\b/gi, "Thu")
    .replace(/\bFriday\b/gi, "Fri")
    .replace(/\bSaturday\b/gi, "Sat")
    .replace(/\bSunday\b/gi, "Sun");

  return clean;
}

export function isGenericPlaceName(name?: string | null): boolean {
  if (!name) return true;
  if (isCorruptedBusinessName(name)) return true;
  const lower = name.trim().toLowerCase();
  const genericWords = new Set([
    "home",
    "home page",
    "homepage",
    "welcome",
    "welcome to",
    "index",
    "index page",
    "main",
    "main page",
    "default",
    "official site",
    "official website",
    "website",
    "page",
    "pages",
    "business",
    "business place",
    "verified business",
    "verified business place",
    "hotel", "hotels", "restaurant", "restaurants", "cafe", "cafes", "barber", "clinic", "garage", "pharmacy", "lawyer", "hospital",
    "מלון", "בית מלון", "מלונות", "מסעדה", "מסעדות", "בית קפה", "קפה", "ספא", "צימר", "צימרים", "פונדק", "אכסניה", "אכסניית",
    "עורך דין", "עורכי דין", "מרפאה", "מוסך", "מסעדת", "חנות", "בית מרקחת", "מספרה", "אופטיקה", "קניון",
    "סופרמרקט", "סוכנות", "משרד", "משרד עורכי דין",
    "דף הבית", "ראשי", "עמוד הבית", "כניסה", "התחברות", "טוען"
  ]);
  if (genericWords.has(lower)) return true;
  if (/^(home|welcome|index|default|main page|official site|hotel|restaurant|cafe|מלון|מסעדה|צימר|דף הבית|כניסה)\s*[|\-–—:•]/i.test(lower)) return true;
  return false;
}

const GENERIC_SEO_VOCABULARY = new Set([
  "1", "1st", "no", "number", "top", "rated", "best", "affordable", "reliable", "trusted", "local",
  "certified", "licensed", "insured", "bonded", "professional", "premier", "luxury", "quality", "expert",
  "leading", "award", "winning", "guaranteed", "free", "quote", "estimate", "booking", "online", "24", "7",
  "green", "eco", "friendly", "organic", "natural", "non", "toxic", "sustainable",
  "maid", "maids", "house", "home", "homes", "office", "apartment", "condo", "commercial", "residential",
  "industrial", "corporate", "deep", "move", "in", "out", "post", "construction", "renovation", "airbnb",
  "rental", "vacation", "turnover", "spring", "same", "day", "emergency", "weekly", "biweekly", "monthly",
  "cleaning", "cleaner", "cleaners", "clean", "housekeeping", "housekeeper", "janitorial", "sanitizing",
  "disinfecting", "carpet", "rug", "upholstery", "window", "floor", "pressure", "washing", "laundry",
  "plumbing", "plumber", "plumbers", "drain", "rooter", "sewer", "water", "heater",
  "roofing", "roofer", "roofers", "roof", "siding", "gutter", "gutters",
  "hvac", "heating", "cooling", "air", "conditioning", "furnace", "ac", "duct",
  "electrical", "electrician", "electricians", "electric", "wiring", "lighting",
  "painting", "painter", "painters", "drywall", "handyman", "remodeling", "renovation", "contractors", "contractor",
  "landscaping", "lawn", "tree", "garden", "gardening", "irrigation", "paving", "masonry", "deck", "fence",
  "pest", "control", "exterminator", "termite", "bed", "bug", "rodent",
  "locksmith", "locksmiths", "lock", "key", "security", "alarm",
  "moving", "movers", "mover", "storage", "packing", "relocation", "junk", "removal", "hauling",
  "auto", "car", "truck", "vehicle", "repair", "mechanic", "body", "collision", "detailing", "wash", "towing", "glass", "tire",
  "law", "firm", "legal", "lawyer", "lawyers", "attorney", "attorneys", "counsel", "solicitors", "advocates",
  "injury", "accident", "personal", "divorce", "family", "criminal", "defense", "litigation", "immigration", "bankruptcy", "estate",
  "dental", "dentist", "dentists", "dentistry", "orthodontics", "orthodontist", "implants", "cosmetic", "oral", " pediatric",
  "clinic", "clinics", "medical", "health", "healthcare", "wellness", "therapy", "therapist", "counseling", "psychology",
  "chiropractic", "chiropractor", "physical", "rehab", "acupuncture", "optometry", "optical", "eye", "vet", "veterinary", "pet", "grooming",
  "spa", "med", "medspa", "day", "massage", "facial", "skincare", "aesthetics", "laser", "beauty", "salon", "hair", "nail", "nails", "barber", "barbershop",
  "service", "services", "solutions", "company", "co", "agency", "group", "center", "centre", "specialists", "pros", "team", "inc", "llc", "ltd", "corp",
  "and", "or", "the", "a", "an", "to", "by", "with", "at", "on", "of", "for", "from", "near", "me", "your", "our", "we", "you", "all",
  "welcome", "homepage", "official", "site", "website",
  "nyc", "ny", "new", "york", "manhattan", "brooklyn", "queens", "bronx", "staten", "island", "long", "hamptons", "westchester",
  "nj", "jersey", "ct", "connecticut", "pa", "philadelphia", "philly", "boston", "ma", "dc", "washington", "md", "va",
  "la", "los", "angeles", "hollywood", "beverly", "hills", "santa", "monica", "san", "francisco", "sf", "bay", "area", "diego", "jose", "sacramento", "ca", "california",
  "chicago", "il", "miami", "fl", "florida", "orlando", "tampa", "houston", "dallas", "austin", "san", "antonio", "tx", "texas",
  "seattle", "wa", "portland", "or", "denver", "co", "phoenix", "scottsdale", "az", "las", "vegas", "nv", "atlanta", "ga", "charlotte", "nc",
  "london", "uk", "united", "kingdom", "england", "manchester", "birmingham", "toronto", "vancouver", "montreal", "canada",
  "studio", "studios", "media", "agency", "holdings", "holding", "fund", "funds", "privately", "held", "early", "stage", "startup", "startups",
  "convenience", "store", "stores", "food", "foods", "snack", "snacks", "drink", "drinks", "beverage", "beverages", "fuel", "gas",
  "platform", "software", "app", "marketplace", "product", "products", "goods", "fast", "easy", "simple", "smart", "better", "modern",
  "everything", "everyone", "world", "more", "needs", "need", "much", "so", "shop", "shopping", "buy",
  "sydney", "melbourne", "brisbane", "australia", "dubai", "abu", "dhabi", "uae", "paris", "france", "berlin", "germany", "amsterdam", "brussels", "belgium", "usa", "us"
]);

const SEO_HYPE_WORDS = new Set([
  "1", "1st", "best", "rated", "affordable", "reliable", "trusted", "certified", "licensed",
  "insured", "bonded", "guaranteed", "free", "quote", "estimate", "booking", "online",
  "24", "7", "emergency", "weekly", "biweekly", "monthly", "near", "me"
]);

const ENTITY_ORGANIZATION_NOUNS = new Set([
  "team", "group", "company", "co", "firm", "agency", "partners", "associates", "studio", "studios",
  "labs", "lab", "institute", "academy", "center", "centre", "clinic", "clinics", "hospital",
  "foundation", "society", "club", "enterprises", "holdings", "ventures", "capital",
  "inc", "llc", "ltd", "corp"
]);

/**
 * Detects if a string (e.g. "#1 NYC Maid Service & House Cleaners" or "Cleaning Service NYC")
 * is a generic SEO keyword phrase rather than a distinctive business brand name.
 */
export function isGenericSeoSlogan(str?: string | null, domain?: string | null): boolean {
  if (!str || !str.trim()) return true;
  const rawTrimmed = str.trim();

  // If the string explicitly ends with a legal corporate registration suffix (Inc., LLC, Ltd., Corp.), it is an official registered company name
  if (/(?:,\s*|\s+)(?:LLC|L\.L\.C\.|Inc\.?|Incorporated|Ltd\.?|Limited|Corp\.?|Corporation|GmbH|B\.V\.|N\.V\.|S\.A\.|S\.R\.L\.|P\.C\.|PLLC|LLP)\.?$/i.test(rawTrimmed)) {
    return false;
  }

  // Preserve authentic non-Latin business names (Hebrew, Arabic, CJK, Cyrillic, Greek, Thai, Devanagari, etc.)
  // Previously, ASCII-only stripping turned every non-Latin brand name into `cleanWords = []` -> `return true`!
  const hasNonLatinLetters = /[\u0590-\u05FF\u0600-\u06FF\u0400-\u04FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F\u0900-\u097F]/.test(rawTrimmed);
  if (hasNonLatinLetters) {
    if (isWafOrBlockTitle(rawTrimmed, domain) || isGenericPlaceName(rawTrimmed)) return true;
    const unicodeWords = rawTrimmed.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
    if (unicodeWords.length === 0) return true;
    // Reject only obvious generic Hebrew/Arabic navigation or marketing slogans, never real brand names like "בנק ירושלים"
    if (/^(?:דף הבית|עמוד הבית|ראשי|כניסה לחשבון|התחברות|צור קשר|אודות|בנקאות קשובה|ברוכים הבאים|الصفحة الرئيسية|تسجيل الدخول)$/i.test(rawTrimmed)) {
      return true;
    }
    if (unicodeWords.length > 8 || rawTrimmed.length > 55) return true;
    return false;
  }

  const cleanWords = rawTrimmed
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (cleanWords.length === 0) return true;

  // Detect unbranded possessive/imperative marketing taglines (e.g. "Your Convenience Store for Food, Drinks, & Fuel")
  if (cleanWords.length >= 4 && /^(?:your|our|we|welcome|discover|explore|find|get|shop|buy|experience)\b/i.test(cleanWords[0])) {
    if (!domain) return true;
    const cleanDom = extractCleanDomain(domain);
    const domRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    const strAlpha = cleanWords.join("");
    if (domRoot && !strAlpha.includes(domRoot) && !cleanWords.some(w => w.length >= 4 && domRoot.includes(w))) {
      return true;
    }
  }

  const allGeneric = cleanWords.every(w => GENERIC_SEO_VOCABULARY.has(w));
  if (!allGeneric) return false;

  const hasHypeMarker = cleanWords.some(w => SEO_HYPE_WORDS.has(w)) || /#1|\b24\/7\b|\btop[\s\-]+rated\b|\bnear\s+me\b/i.test(rawTrimmed);
  const lastWord = cleanWords[cleanWords.length - 1];

  // An organization name ending with a collective entity noun (e.g. "New York Commercial Clean Team", "Al Dhabi Dental Center") without SEO hype words is a real business name
  if (!hasHypeMarker && cleanWords.length >= 2 && cleanWords.length <= 6 && ENTITY_ORGANIZATION_NOUNS.has(lastWord)) {
    return false;
  }

  if (domain) {
    const cleanDom = extractCleanDomain(domain);
    const domRoot = cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    const domRootStripped = domRoot.replace(/(?:inc|llc|ltd|corp|co|plc|gmbh|bv|nv|sa|srl)$/i, "");
    const firstWord = cleanWords[0];
    const strAlpha = cleanWords.join("");
    if (domRoot && (strAlpha === domRoot || strAlpha === domRootStripped)) {
      return false;
    }
    // If the domain itself starts with the exact same descriptive first word (e.g. "Luxury Cleaning Service New York" on "luxurycleaningny.com")
    // and has at least 2 words matching the domain prefix, allow it
    if (domRoot && firstWord.length >= 3 && domRoot.startsWith(firstWord) && (strAlpha.includes(domRoot) || domRoot.startsWith(cleanWords.slice(0, 2).join("")))) {
      return false;
    }
    // Check regional acronym alignment (e.g. "New York Commercial Clean Team" -> "nyc..." on "nyccleantinc.com")
    const normalizedPhrase = cleanWords.join(" ")
      .replace(/\bnew york city\b/g, "nyc")
      .replace(/\bnew york\b/g, "nyc")
      .replace(/\blos angeles\b/g, "la")
      .replace(/\bsan francisco\b/g, "sf")
      .replace(/\bunited kingdom\b/g, "uk")
      .replace(/\bunited states\b/g, "us");
    const normWords = normalizedPhrase.split(/\s+/).filter(Boolean);
    const normFirst = normWords[0] || "";
    if (domRoot && normFirst.length >= 2 && domRoot.startsWith(normFirst) && !hasHypeMarker) {
      // Check if at least one more non-location word or initial sequence matches domRoot
      const restWords = normWords.slice(1);
      const matchedTokens = restWords.filter(w => w.length >= 3 && domRoot.includes(w));
      if (matchedTokens.length >= 1) {
        return false;
      }
    }
  }

  return true;
}

export function toTitleCase(str: string): string {
  if (!str) return "";
  const trimmedStr = str.trim();
  // Detect if the entire string is an ALL-CAPS multi-word sentence (e.g. "WELCOME TO OUR OFFICIAL STORE")
  // vs. mixed-case official branding (e.g. "SV Angel", "LUMO Labs", "OpenAI", "Adapt VC") or a short 2-6 letter acronym/brand ("KAYA", "USV").
  const hasLowercase = /[\p{Ll}]/u.test(trimmedStr);
  const casedLetters = trimmedStr.replace(/[^\p{Lu}\p{Ll}]/gu, "");
  const isAllCapsSentence = !hasLowercase && casedLetters.length > 6 && trimmedStr.includes(" ");

  return str.split(/(\s+)/).map(word => {
    if (/^\s+$/.test(word)) return word;
    
    if (word.includes("-") && /^[\p{L}0-9\-]+$/u.test(word)) {
      const wordHasLower = /[\p{Ll}]/u.test(word);
      const wordLetters = word.replace(/[^\p{Lu}\p{Ll}]/gu, "");
      const isAllCapsHyphenWord = !wordHasLower && wordLetters.length >= 5;
      return word.split("-").map(p => {
        if (!p) return p;
        const pUpper = p.toUpperCase();
        if (BRAND_ACRONYMS.has(pUpper)) return pUpper;
        if (isAllCapsSentence || isAllCapsHyphenWord) {
          return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
        }
        return toTitleCase(p);
      }).join("-");
    }

    return word.replace(/([\p{L}0-9']+)/gu, (fullToken) => {
      if (fullToken.includes("'")) {
        const aposIdx = fullToken.indexOf("'");
        const head = fullToken.slice(0, aposIdx);
        const tail = fullToken.slice(aposIdx);
        if (/^'(?:s|t|re|ve|ll|d|m)$/i.test(tail)) {
          return `${toTitleCase(head)}${tail.toLowerCase()}`;
        }
      }
      return fullToken.replace(/([\p{L}0-9]+)/gu, (m) => {
        const upper = m.toUpperCase();
        if (upper === "GMBH") return "GmbH";
        // 1. Canonical uppercase acronyms (VC, WS, SV, AI, LLC, USA, etc.) are ALWAYS uppercase regardless of input casing
        if (BRAND_ACRONYMS.has(upper)) {
          return upper;
        }
        // 2. If the overall title is not an all-caps screaming sentence, preserve intentional uppercase tokens (e.g., "SV", "VC", "WS", "NXT", "B2B", "10MK")
        // and intentional mixed-case / CamelCase / digit-prefixed tokens (e.g., "OpenAI", "GitHub", "YouTube", "McVeagh", "iPhone", "eBay", "SaaS", "7Percent")
        if (!isAllCapsSentence) {
          if (m.length >= 2 && m === upper && /[\p{Lu}]/u.test(m)) {
            return m;
          }
          if (/[\p{Ll}].*[\p{Lu}]|[\p{Lu}]{2,}[\p{Ll}]|^[0-9]+[\p{Lu}]/u.test(m)) {
            return m;
          }
        }
        // 3. For non-cased scripts (Hebrew, Arabic, Japanese, Chinese, etc.), return as-is
        if (!/[\p{Lu}\p{Ll}]/u.test(m)) {
          return m;
        }
        // 4. If token starts with digits followed by letters (e.g. "4ventures" -> "4Ventures"), capitalize first letter after digits
        if (/^[0-9]+[\p{L}]/u.test(m)) {
          return m.replace(/^([0-9]+)([\p{L}])([\p{L}]*)$/u, (_, nums, firstL, restL) => {
            const subUpper = (firstL + restL).toUpperCase();
            if (BRAND_ACRONYMS.has(subUpper)) return nums + subUpper;
            return nums + firstL.toUpperCase() + restL.toLowerCase();
          });
        }
        return m.charAt(0).toUpperCase() + m.slice(1).toLowerCase();
      });
    });
  }).join("");
}

export function formatBusinessName(
  name?: string | null,
  domain?: string | null,
  queryContextParam?: string | null,
  options?: { fromWebsite?: boolean; fallbackText?: string | null }
): string {
  let rawDomain = domain || "";
  let queryContext = queryContextParam ? stripLegalEntityAndNoiseSuffixes(queryContextParam) : "";
  if (rawDomain.includes(":")) {
    const parts = rawDomain.split(":");
    rawDomain = parts[0];
    if (!queryContext) queryContext = stripLegalEntityAndNoiseSuffixes(parts.slice(1).join(":"));
  } else if (rawDomain.includes("|")) {
    const parts = rawDomain.split("|");
    rawDomain = parts[0];
    if (!queryContext) queryContext = stripLegalEntityAndNoiseSuffixes(parts.slice(1).join("|"));
  }

  const cleanDom = rawDomain ? extractCleanDomain(rawDomain) : "";
  const domRoot = cleanDom ? cleanDom.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0] : "";

  // If domain is provided and matches known official brands directly
  if (cleanDom && KNOWN_OFFICIAL_NAMES[cleanDom]) {
    return KNOWN_OFFICIAL_NAMES[cleanDom];
  }
  if (domRoot && KNOWN_OFFICIAL_NAMES[domRoot.toLowerCase()]) {
    return KNOWN_OFFICIAL_NAMES[domRoot.toLowerCase()];
  }

  // Reject corrupted, WAF/bot-wall, or contact fragment titles (e.g. "Radware Page", "Vercel Security Checkpoint", "Kruis Tel")
  if (name && isCorruptedBusinessName(name, cleanDom)) {
    if (cleanDom) return formatBusinessName(cleanDom);
    return "";
  }

  if (!name && cleanDom) {
    return formatBusinessName(cleanDom);
  }
  if (!name) return "";
  let trimmed = stripLegalEntityAndNoiseSuffixes(name
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&ndash;/gi, "-")
    .replace(/&mdash;/gi, "-")
    .replace(/&rsquo;/gi, "'")
    .replace(/&ldquo;/gi, '"')
    .replace(/&rdquo;/gi, '"')
    .trim());

  // Guard against known agency/CMS/boilerplate titles leaking into business names
  const lowerTrimmedCheck = trimmed.toLowerCase();
  if (cleanDom && (
    lowerTrimmedCheck === "vaibe" ||
    lowerTrimmedCheck === "webflow" ||
    lowerTrimmedCheck === "wix" ||
    lowerTrimmedCheck === "squarespace" ||
    lowerTrimmedCheck === "wordpress" ||
    lowerTrimmedCheck === "elementor" ||
    lowerTrimmedCheck === "shopify" ||
    lowerTrimmedCheck === "vite" ||
    lowerTrimmedCheck === "react" ||
    lowerTrimmedCheck === "vue" ||
    lowerTrimmedCheck === "nextjs" ||
    lowerTrimmedCheck === "website" ||
    lowerTrimmedCheck === "untitled" ||
    lowerTrimmedCheck === "hostinger" ||
    lowerTrimmedCheck === "drupal"
  )) {
    return formatBusinessName(cleanDom);
  }

  // Guard against review IDs or raw ID strings leaking into business names (e.g., rev17895770756273488d)
  if (trimmed.startsWith("rev") && (/^rev\d+/i.test(trimmed) || /^rev[0-9a-f]{8,}/i.test(trimmed) || trimmed.includes("rev17895"))) {
    return "Yoouz";
  }

  // Quick lookup of trimmed normalized key
  const normalizedKey = trimmed.toLowerCase().replace(/^https?:\/\//, "").replace(/^www[\.\-]/, "").replace(/\/+$/, "");
  if (KNOWN_OFFICIAL_NAMES[normalizedKey]) {
    return KNOWN_OFFICIAL_NAMES[normalizedKey];
  }
  const cleanKey = normalizedKey.replace(/[^a-z0-9]/g, "");
  if (KNOWN_OFFICIAL_NAMES[cleanKey]) {
    return KNOWN_OFFICIAL_NAMES[cleanKey];
  }

  const isDomainLike = 
    trimmed.includes("://") || 
    trimmed.toLowerCase().startsWith("www.") || 
    trimmed.toLowerCase().startsWith("www-") ||
    trimmed.toLowerCase().startsWith("http:") ||
    trimmed.toLowerCase().startsWith("https:") ||
    /\.[a-z]{2,}(?:\/|$|\?|#)/i.test(trimmed) ||
    /^[a-z0-9-_]+(?:\.[a-z0-9-_]+)+$/i.test(trimmed) ||
    /-(?:com|net|org|io|co|ai|app|dev|tech|store|be|co-uk)$/i.test(trimmed);

  // 1. Remove concatenated navigation text & spam keywords like "MenuCloseMoreMoreMore..."
  trimmed = trimmed.replace(/(?:Menu|Close|More|Search|Login|Sign|Cart|Navigation|Toggle|Header|Footer|Cookies|Accept|Privacy|Skip to content){2,}.*$/i, '').trim();
  trimmed = trimmed.replace(/([a-z0-9])(?:Menu|Close|More|Search|Login|Sign|Cart|Toggle|Header|Footer).*/i, '$1').trim();
  
  // 2. Strip standard SEO abbreviations like "L500 | Legal 500" -> "Legal 500"
  if (/^L500\s*[|\-–—:]\s*/i.test(trimmed)) {
    trimmed = trimmed.replace(/^L500\s*[|\-–—:]\s*/i, "");
  }

  // 2.5 Strip any leading/trailing separator characters
  trimmed = stripLegalEntityAndNoiseSuffixes(trimmed.replace(/^[\s|\-–—•·:│｜]+|[\s|\-–—•·:│｜]+$/g, "").trim());

  // 3. Clean up scraped SEO titles FIRST by splitting on separators (e.g., "Amino Capital — We back builders from day one", "JetBlue | Flights & travel deals | Book here for low fares | JetBlue")
  const rawParts = trimmed.split(/\s*(?:\||│|｜|–|—|•|·|:\s+|\s+-\s+|\s+\/\s+)\s*/).map(p => stripLegalEntityAndNoiseSuffixes(p.replace(/^[\s|\-–—•·:│｜\/]+|[\s|\-–—•·:│｜\/]+$/g, "").trim())).filter(Boolean);
  if (rawParts.length > 1) {
    let bestCandidate: string | undefined = undefined;
    const domAlpha = domRoot ? domRoot.toLowerCase().replace(/[^a-z0-9]/g, "") : "";

    // First try finding a part that matches queryContext if provided (using space-insensitive word comparison so "jet blue" matches "JetBlue"!)
    if (queryContext) {
      const cleanQContext = queryContext.trim().toLowerCase();
      const qAlpha = cleanQContext.replace(/[^\p{L}\p{N}]/gu, "");
      const qWords = cleanQContext.split(/\s+/).filter(w => w.length >= 2 && !/^(the|and|or|in|at|of|for|law|firm|inc|llc)$/i.test(w));
      if (qAlpha) {
        bestCandidate = rawParts.find(p => {
          const pAlpha = p.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
          return pAlpha === qAlpha && p.length <= 45 && !isGenericPlaceName(p);
        });
      }
      if (!bestCandidate && qWords.length > 0) {
        bestCandidate = rawParts.find(p => {
          const pLower = p.toLowerCase();
          return qWords.every(w => pLower.includes(w)) && p.length <= 45 && !isGenericPlaceName(p);
        });
        if (!bestCandidate) {
          bestCandidate = rawParts.find(p => {
            const pLower = p.toLowerCase();
            return qWords.some(w => pLower.includes(w)) && p.length <= 45 && !isGenericPlaceName(p);
          });
        }
      }
    }

    // Second try finding a part that matches domRoot (direct match, prefix match, or first-word brand prefix match)
    if (!bestCandidate && domAlpha) {
      const isGenericSeoPart = (s: string) => isGenericSeoSlogan(s, cleanDom);
      const getFirstBrandToken = (s: string) => {
        const first = s.trim().split(/[\s\-&]+/)[0] || "";
        return first.toLowerCase().replace(/[^a-z0-9]/g, "");
      };
      bestCandidate = rawParts.find(p => {
        const pAlpha = p.toLowerCase().replace(/[^a-z0-9]/g, "");
        return pAlpha === domAlpha && !isGenericPlaceName(p) && !isGenericSeoPart(p);
      }) || rawParts.find(p => {
        const pAlpha = p.toLowerCase().replace(/[^a-z0-9]/g, "");
        const firstToken = getFirstBrandToken(p);
        return !isGenericSeoPart(p) && !isGenericPlaceName(p) && p.length <= 45 && (
          p.toLowerCase().includes(domRoot.toLowerCase()) ||
          pAlpha.includes(domAlpha) ||
          (pAlpha.length >= 3 && domAlpha.startsWith(pAlpha)) ||
          (firstToken.length >= 3 && domAlpha.startsWith(firstToken))
        );
      }) || rawParts.find(p => {
        const pAlpha = p.toLowerCase().replace(/[^a-z0-9]/g, "");
        return pAlpha.length >= 5 && domAlpha.includes(pAlpha) && !isGenericSeoPart(p) && p.length <= 45 && !isGenericPlaceName(p);
      }) || rawParts.find(p => {
        return !isGenericSeoPart(p) && !isGenericPlaceName(p) && p.length >= 2 && p.length <= 45;
      });
    }

    // Score each part in rawParts to pick the true concise brand name over marketing slogans/descriptions
    if (!bestCandidate) {
      const isSlogan = (s: string) => {
        const lower = s.toLowerCase().trim();
        const wordCount = lower.split(/\s+/).length;
        return (
          s.length > 26 ||
          wordCount > 4 ||
          isGenericSeoSlogan(s, cleanDom) ||
          /^(we|our|building|backing|empowering|helping|investing|discover|explore|welcome|find|get|your|top-rated|top\s+rated|#1)\b/i.test(lower) ||
          /\b(בגדים|נעליים|לנשים|גברים|ילדים|דתיות|השכרת|מכירת|שירות|איכותי|חנות|אונליין|מבחר|מגוון|אינטרנט|משלוח|חינם|official site|official website|welcome to|the best|top rated|from day one|we back|personal injury|attorneys at law|car rental|rent a car|designed around you)\b/i.test(lower)
        );
      };

      const ranked = rawParts
        .filter(p => !isGenericPlaceName(p) && (!cleanDom || !isGenericSeoSlogan(p, cleanDom)))
        .map((p, idx) => {
          let score = idx === 0 ? 60 : 50;
          const pAlpha = p.toLowerCase().replace(/[^a-z0-9]/g, "");
          if (domAlpha && (pAlpha === domAlpha || pAlpha.includes(domAlpha) || domAlpha.startsWith(pAlpha))) score += 120;
          else if (domAlpha && pAlpha.length >= 4 && domAlpha.includes(pAlpha)) score += 80;
          if (isSlogan(p)) score -= 80;
          if (p.length >= 2 && p.length <= 25) score += 30;
          return { part: p, score };
        });

      if (ranked.length > 0) {
        ranked.sort((a, b) => b.score - a.score);
        bestCandidate = ranked[0].part;
      }
    }

    if (bestCandidate) {
      trimmed = stripLegalEntityAndNoiseSuffixes(bestCandidate);
    }
  }

  // If the entire string is a generic SEO slogan (e.g. "#1 NYC Maid Service & House Cleaners") that omits the domain brand, fall back to cleanDom
  if (cleanDom && isGenericSeoSlogan(trimmed, cleanDom)) {
    return formatBusinessName(cleanDom);
  }

  // 3.05 Truncate at common verb/slogan marketing phrases
  const sloganVerbPattern = /\s+(?:is\s+a|is\s+an|is\s+the|is\s+een|is\s+het|we\s+back|we\s+invest|we\s+help|we\s+build|offering|provides|providing|specializing\s+in|specialised\s+in|voor\s+al\s+uw|voor\s+al\s+je|pour\s+tous\s+vos|welkom\s+bij|welcome\s+to|dedicated\s+to|your\s+trusted)\b.*/i;
  if (sloganVerbPattern.test(trimmed)) {
    const truncated = trimmed.replace(sloganVerbPattern, "").replace(/^[\s|\-–—•·:]+|[\s|\-–—•·:]+$/g, "").trim();
    if (truncated && truncated.length >= 2 && !isGenericPlaceName(truncated)) {
      trimmed = stripLegalEntityAndNoiseSuffixes(truncated);
    }
  }

  // 3.06 Strip trailing generic SEO industry descriptions
  const seoSuffixPattern = /\s+(?:Venture\s+Capital\s+Investment\s+Firm|Venture\s+Capital\s+Firm|Private\s+Equity\s+Firm|Investment\s+Management\s+Firm|Official\s+Website|Official\s+Site|Home\s+Page|All\s+Rights\s+Reserved)$/i;
  if (seoSuffixPattern.test(trimmed)) {
    const strippedSuffix = trimmed.replace(seoSuffixPattern, "").replace(/^[\s|\-–—•·:]+|[\s|\-–—•·:]+$/g, "").trim();
    if (strippedSuffix && strippedSuffix.length >= 2 && !isGenericPlaceName(strippedSuffix)) {
      trimmed = stripLegalEntityAndNoiseSuffixes(strippedSuffix);
    }
  }

  trimmed = stripLegalEntityAndNoiseSuffixes(trimmed.replace(/^[\s|\-–—•·:│｜]+|[\s|\-–—•·:│｜]+$/g, "").trim());

  // 3.1 Anchor preservation: never allow a user search query with different spacing (e.g. "jet blue") to overwrite an official website name (e.g. "JetBlue")
  if (queryContext && !options?.fromWebsite) {
    const qTrim = stripLegalEntityAndNoiseSuffixes(queryContext.trim());
    const qWords = qTrim.split(/\s+/).filter(w => w.length >= 2 && !/^(the|and|or|in|at|of|for|inc|llc|pc|corp)$/i.test(w));
    if (qWords.length >= 1 && /^[0-9\p{L}][0-9\p{L}\s&'’\.,\-]+$/u.test(qTrim) && !qTrim.includes('.') && !isDomainStemName(qTrim, cleanDom)) {
      const qLower = qTrim.toLowerCase();
      const trimmedLower = trimmed.toLowerCase();
      const qAlpha = qLower.replace(/[^\p{L}\p{N}]/gu, "");
      const trimmedAlpha = trimmedLower.replace(/[^\p{L}\p{N}]/gu, "");
      const matchesQueryWords = (qAlpha && trimmedAlpha && qAlpha === trimmedAlpha) || qWords.some(w => trimmedLower.includes(w.toLowerCase()));

      if (qAlpha !== trimmedAlpha && (!matchesQueryWords || (trimmedLower.length < qLower.length && !qLower.includes(trimmedLower)) || (trimmedLower.startsWith(qLower + " ") && trimmed.split(/\s+/).length > qTrim.split(/\s+/).length + 1))) {
        if (trimmedLower !== qLower) {
          trimmed = qTrim;
        }
      }
    }
  }

  // If queryContext has a city location (e.g. "Wanted Law Brugge") and trimmed is short ("Wanted Law"), attach city if query explicitly contained it
  if (queryContext && !options?.fromWebsite) {
    const qTrim = stripLegalEntityAndNoiseSuffixes(queryContext.trim());
    const qAlphaCheck = qTrim.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const tAlphaCheck = trimmed.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const words = qTrim.split(/\s+/);
    if (words.length >= 2 && qAlphaCheck !== tAlphaCheck) {
      const lastQWord = words[words.length - 1];
      if (/^[A-Z][a-z]+$/.test(lastQWord) && lastQWord.length >= 3) {
        if (trimmed.toLowerCase().includes(words[0].toLowerCase()) && !trimmed.toLowerCase().includes(lastQWord.toLowerCase())) {
          trimmed = `${trimmed} ${lastQWord}`;
        }
      }
    }
  }

  // If the resulting trimmed string is still generic (e.g. "Home"), clear it
  if (isGenericPlaceName(trimmed)) {
    trimmed = "";
  }

  // Align title prefix with domain suffix if applicable (e.g. <title>Red Swan</title> on redswanventures.com -> "Red Swan Ventures")
  if (trimmed && cleanDom) {
    trimmed = alignTitleWithDomain(trimmed, cleanDom);
  }

  // Cross-check exact official brand spelling in website text/description if provided (e.g. "JETBLUE" or "Jet Blue" -> "JetBlue")
  if (trimmed && cleanDom && options?.fallbackText) {
    const officialFromText = extractOfficialBrandSpellingFromText(options.fallbackText, cleanDom);
    if (officialFromText) {
      const trimmedAlpha = trimmed.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      const offAlpha = officialFromText.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      if (trimmedAlpha && trimmedAlpha === offAlpha) {
        trimmed = officialFromText;
      }
    }
  }

  // Strip long unpunctuated tagline after an exact leading domain-matched brand token (e.g. "4VENTURES privately-held investment fund for early-stage startups" -> "4VENTURES")
  if (trimmed && cleanDom && trimmed.length > 32 && trimmed.split(/\s+/).length >= 4) {
    const leadingBrand = extractOfficialBrandSpellingFromText(trimmed, cleanDom);
    if (leadingBrand && trimmed.toLowerCase().startsWith(leadingBrand.toLowerCase() + " ")) {
      const remainder = trimmed.slice(leadingBrand.length).trim();
      const remWords = remainder.split(/\s+/).filter(Boolean);
      if (remWords.length >= 4 && !/^(?:of|and|&|for|in|at)\b/i.test(remWords[0])) {
        trimmed = leadingBrand;
      }
    }
  }

  // Re-check normalized key after SEO title strip
  const strippedKey = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (strippedKey && KNOWN_OFFICIAL_NAMES[strippedKey]) {
    return KNOWN_OFFICIAL_NAMES[strippedKey];
  }

  // 3b. Detect if the string is an explicit marketing sentence/ad slogan
  const lowerTrimmed = trimmed.toLowerCase();
  const sentenceWords = lowerTrimmed.split(/[\s,–—\-_/:]+/).filter(Boolean);
  
  const isMarketingSentence = 
    sentenceWords.length >= 4 && (
      lowerTrimmed.includes("autoverhuur") ||
      lowerTrimmed.includes("auto huren") ||
      lowerTrimmed.includes("mietwagen") ||
      lowerTrimmed.includes("autovermietung") ||
      lowerTrimmed.includes("location de voiture") ||
      lowerTrimmed.includes("car rental") ||
      lowerTrimmed.includes("rent a car") ||
      lowerTrimmed.includes("best rates") ||
      lowerTrimmed.includes("save more on") ||
      lowerTrimmed.includes("goedkoopste prijs") ||
      lowerTrimmed.includes("prijs garantie") ||
      lowerTrimmed.includes("find deals on") ||
      lowerTrimmed.includes("cheap flights")
    );

  if (isMarketingSentence) {
    for (const w of sentenceWords) {
      if (w.length >= 3 && KNOWN_OFFICIAL_NAMES[w]) {
        return KNOWN_OFFICIAL_NAMES[w];
      }
    }
    if (domRoot && domRoot.length >= 2) {
      return formatBusinessName(domRoot);
    }
  }

  // 3c. If the string is a clean human or official website business name (any language), preserve its exact spacing, joining, and CamelCase!
  // Only bypass if it's an unspaced all-lowercase ASCII slug matching nothing from a website (not fromWebsite).
  const isRawLowerAsciiSlug = !options?.fromWebsite && !trimmed.includes(" ") && /^[a-z0-9\-_]+$/.test(trimmed) && /[a-z]{5,}/.test(trimmed);
  if (!isDomainLike && trimmed && trimmed.length <= 65 && !isRawLowerAsciiSlug) {
    if (cleanDom && isFalseSplitOfDomain(trimmed, cleanDom)) {
      if (options?.fallbackText) {
        const healedFromText = extractOfficialBrandSpellingFromText(options.fallbackText, cleanDom);
        if (healedFromText) return healedFromText;
      }
      return KNOWN_OFFICIAL_NAMES[cleanDom] || KNOWN_OFFICIAL_NAMES[domRoot.toLowerCase()] || splitCompoundWords(domRoot);
    }
    const cleanedDirect = stripLegalEntityAndNoiseSuffixes(trimmed);
    return toTitleCase(cleanedDirect);
  }

  let rawName = trimmed;
  if (isDomainLike) {
    const cleanDomain = extractCleanDomain(trimmed);
    const domTld = cleanDomain.split(".").pop()?.toLowerCase() || "";
    const stemPart = cleanDomain.replace(/\.(co\.[a-z]{2}|co\.[a-z]{3}|[a-z]{2,10})$/i, "").split(".")[0] || cleanDomain;
    if (SEMANTIC_ENTITY_TLDS.has(domTld) && !stemPart.toLowerCase().endsWith(domTld)) {
      const formattedStem = splitCompoundWords(stemPart);
      const formattedTld = domTld.charAt(0).toUpperCase() + domTld.slice(1).toLowerCase();
      return toTitleCase(`${formattedStem} ${formattedTld}`);
    }
    rawName = stemPart;
  }

  // 5. Final fallback cleanup - strip any remaining protocol, www, or TLD suffixes
  rawName = rawName
    .replace(/^https?:\/\//i, '')
    .replace(/^www[\.\-\/]/i, '')
    .replace(/\.(?:com|net|org|io|vc|co|ai|app|dev|tech|store|be|co\.uk|co\.il|ae|ca|de|fr|it|es|eu|nl|ch|at|pl|in|cn|jp|kr|xyz|info|biz|online|site|law|club|me|tv|us|uk)$/i, '');

  // If rawName is already a clean single capitalized word (e.g. "Proximus", "Multipharma") that is not a compound stem, preserve directly
  if (/^[A-Z][a-z0-9]+$/.test(rawName) && !splitCompoundWords(rawName.toLowerCase()).includes(" ")) {
    return toTitleCase(rawName);
  }

  // 6. Split compound words
  let spaced = splitCompoundWords(rawName);

  if (/^jb(?=[a-z])/i.test(spaced)) {
    spaced = spaced.replace(/^jb/i, "JB ");
  }
  if (/^brettlevy$/i.test(spaced)) {
    spaced = "Brett Levy";
  }

  const lowerCaseWords = new Set(["of", "and", "at", "de", "et", "du", "des"]);

  const words = spaced
    .split(/[-_ ]+/)
    .map((word, idx) => {
      if (!word) return "";
      const upper = word.toUpperCase();
      const lower = word.toLowerCase();
      if (BRAND_ACRONYMS.has(upper)) return upper;
      if (lowerCaseWords.has(lower) && idx > 0) return lower;
      if (word.length >= 2 && word === upper && /[\p{Lu}]/u.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .filter(Boolean);

  const result = stripLegalEntityAndNoiseSuffixes(words.join(' '));
  if (result.length > 0 && !result.includes(" ")) {
    return toTitleCase(result.charAt(0).toUpperCase() + result.slice(1));
  }
  return toTitleCase(result || stripLegalEntityAndNoiseSuffixes(trimmed));
}

export const KNOWN_DOMAIN_ALIASES: Record<string, string[]> = {
  "bk.com": ["burgerking.com", "www.bk.com", "www.burgerking.com", "burgerking"],
  "burgerking.com": ["bk.com", "www.bk.com", "www.burgerking.com", "burgerking"],
  "dominos.com": ["www.dominos.com", "dominos", "dominos.com.au"],
  "dominos.com.au": ["dominos.com", "www.dominos.com", "dominos"],
};

export function areDomainAliases(d1?: string | null, d2?: string | null): boolean {
  if (!d1 || !d2) return false;
  const c1 = d1.toLowerCase().replace(/^www\./, "").trim();
  const c2 = d2.toLowerCase().replace(/^www\./, "").trim();
  if (c1 === c2) return true;
  if (KNOWN_DOMAIN_ALIASES[c1]?.includes(c2) || KNOWN_DOMAIN_ALIASES[c2]?.includes(c1)) return true;
  return false;
}

/**
 * Checks if a VideoReview belongs to a given Place or Place identifier.
 * Extremely robust matching across IDs, URLs, domains, names, and slugs.
 */
export function isPlaceReviewMatch(
  video?: VideoReview | null,
  placeOrId?: Place | { id?: string; name?: string; website?: string; brandDomain?: string } | string | null
): boolean {
  if (!video || !placeOrId) return false;

  let placeId = "";
  let placeName = "";
  let placeWebsite = "";
  let placeBrandDomain = "";

  if (typeof placeOrId === "string") {
    placeId = placeOrId.trim();
    placeName = placeOrId.trim();
    placeWebsite = placeOrId.trim();
  } else {
    placeId = (placeOrId.id || "").trim();
    placeName = (placeOrId.name || "").trim();
    placeWebsite = (placeOrId.website || "").trim();
    placeBrandDomain = (placeOrId.brandDomain || "").trim();
  }

  const vPlaceId = (video.placeId || "").trim();
  const vPlaceName = (video.placeName || "").trim();
  const vPlaceWebsite = (video.placeWebsite || "").trim();

  // Extract cleaned domains
  const placeDomain = extractCleanDomain(placeWebsite || placeBrandDomain || (placeId.includes(".") ? placeId : "") || (placeName.includes(".") ? placeName : ""));
  const vDomain = extractCleanDomain(vPlaceWebsite || (vPlaceId.includes(".") ? vPlaceId : "") || (vPlaceName.includes(".") ? vPlaceName : ""));

  // 1. STRICT DOMAIN ANTI-COLLISION CHECK:
  // If BOTH entities have domains, they ONLY match if the domains are IDENTICAL or known brand aliases!
  if (placeDomain && vDomain) {
    if (placeDomain.toLowerCase() === vDomain.toLowerCase()) return true;
    if (areDomainAliases(placeDomain, vDomain)) return true;
    return false;
  }

  // If one has a domain and the other does not, but one ID is a domain (contains dot or tld), they DO NOT match unless domains match or are aliases!
  if (placeDomain || vDomain) {
    if (placeDomain && vPlaceId && vPlaceId.includes(".")) {
      const vClean = extractCleanDomain(vPlaceId);
      if (vClean.toLowerCase() === placeDomain.toLowerCase()) return true;
      if (areDomainAliases(vClean, placeDomain)) return true;
      return false;
    }
    if (vDomain && placeId && placeId.includes(".")) {
      const pClean = extractCleanDomain(placeId);
      if (pClean.toLowerCase() === vDomain.toLowerCase()) return true;
      if (areDomainAliases(pClean, vDomain)) return true;
      return false;
    }
  }

  // 2. Direct ID match
  if (placeId && vPlaceId && placeId.toLowerCase() === vPlaceId.toLowerCase()) {
    return true;
  }

  // 3. Domain match with ID or slug
  if (placeDomain && vPlaceId) {
    const normVId = vPlaceId.toLowerCase().replace(/[^a-z0-9]/g, "");
    const normPDomain = placeDomain.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (normVId && normPDomain && normVId === normPDomain) return true;
  }
  if (vDomain && placeId) {
    const normPId = placeId.toLowerCase().replace(/[^a-z0-9]/g, "");
    const normVDomain = vDomain.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (normPId && normVDomain && normPId === normVDomain) return true;
  }

  // 4. Direct exact Place Name match (normalized) - ONLY if neither entity has a conflicting domain
  if (!placeDomain && !vDomain) {
    const cleanPName = placeName.toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();
    const cleanVName = vPlaceName.toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();
    if (cleanPName && cleanVName && cleanPName === cleanVName && cleanPName.length > 2) {
      return true;
    }
  }

  // 5. Normalized slug match (e.g. "fiverr-com" vs "fiverr.com")
  const normPlaceId = placeId.toLowerCase().replace(/[^a-z0-9]/g, "");
  const normVPlaceId = vPlaceId.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normPlaceId && normVPlaceId && normPlaceId === normVPlaceId && normPlaceId.length > 2) {
    return true;
  }

  return false;
}

/**
 * Checks if a VideoReview belongs to a given author or user account.
 * Supports handle (with or without @), email, name, userId, or uid.
 */
export function isAuthorMatch(
  video?: VideoReview | null,
  authorOrUser?: VideoAuthor | UserProfile | { email?: string; handle?: string; name?: string; userId?: string; uid?: string; id?: string } | string | null
): boolean {
  if (!video || !authorOrUser) return false;

  let targetHandle = "";
  let targetEmail = "";
  let targetName = "";
  let targetUserId = "";
  let targetUid = "";

  if (typeof authorOrUser === "string") {
    const raw = authorOrUser.trim().toLowerCase();
    targetHandle = raw.replace(/^@/, "");
    targetEmail = raw;
    targetName = raw;
    targetUserId = raw;
    targetUid = raw;
  } else {
    targetHandle = ((authorOrUser as any).handle || authorOrUser.name || "").replace(/^@/, "").trim().toLowerCase();
    targetEmail = ("email" in authorOrUser && authorOrUser.email ? authorOrUser.email : "").trim().toLowerCase();
    targetName = (authorOrUser.name || "").trim().toLowerCase();
    targetUserId = ("userId" in authorOrUser && authorOrUser.userId ? authorOrUser.userId : "").trim().toLowerCase();
    targetUid = (
      "uid" in authorOrUser && (authorOrUser as any).uid
        ? (authorOrUser as any).uid
        : "id" in authorOrUser && (authorOrUser as any).id
        ? (authorOrUser as any).id
        : ""
    ).trim().toLowerCase();
  }

  // Guard against generic words matching all reviews
  const isGeneric = (val: string) => !val || val === "reviewer" || val === "verified reviewer" || val === "user" || val === "guest";
  if (isGeneric(targetName) && !targetEmail && !targetUserId && !targetUid && isGeneric(targetHandle)) {
    return false;
  }

  const vHandle = (video.author?.handle || video.author?.name || "").replace(/^@/, "").trim().toLowerCase();
  const vEmail = (video.userEmail || video.userId || "").trim().toLowerCase();
  const vName = (video.author?.name || "").trim().toLowerCase();
  const vUserId = (video.userId || "").trim().toLowerCase();

  // Strict Canonical User Cluster Anti-Collision Guard
  const targetCluster = getCanonicalUserKey({
    email: targetEmail,
    name: targetName,
    handle: targetHandle,
    id: targetUserId || targetUid
  });
  const videoCluster = getCanonicalUserKey({
    email: vEmail,
    name: vName,
    handle: vHandle,
    id: vUserId
  });

  if (targetCluster && videoCluster && targetCluster.startsWith("user_group_") && videoCluster.startsWith("user_group_")) {
    if (targetCluster !== videoCluster) {
      return false; // Hard barrier: completely forbids matching between distinct known accounts
    }
    return true; // Exact cluster match
  }

  // Prevent distinct valid emails from matching
  if (targetEmail.includes("@") && vEmail.includes("@") && targetEmail !== vEmail) {
    return false;
  }

  // 1. Direct handle match
  if (targetHandle && vHandle && targetHandle === vHandle) return true;

  // 2. Direct email match
  if (targetEmail && (vEmail === targetEmail || vUserId === targetEmail)) return true;

  // 3. Email prefix to handle/name match
  const emailPrefix = targetEmail.split("@")[0];
  if (emailPrefix) {
    if (vHandle && emailPrefix === vHandle) return true;
    if (vName && emailPrefix === vName) return true;
    
  }
  const vEmailPrefix = vEmail.split("@")[0];
  if (vEmailPrefix) {
    if (targetHandle && vEmailPrefix === targetHandle) return true;
    if (targetName && vEmailPrefix === targetName) return true;
  }

  // 4. UID / UserId match
  if (targetUid && (targetUid === vUserId || targetUid === vEmail || targetUid === vHandle)) return true;
  if (targetUserId && (targetUserId === vUserId || targetUserId === vEmail || targetUserId === vHandle)) return true;

  // 5. Direct exact Name match (min length 3 to prevent single-char collision)
  if (targetName && vName && targetName === vName && targetName.length >= 3) return true;
  if (targetHandle && vName && targetHandle === vName && targetHandle.length >= 3) return true;
  if (targetName && vHandle && targetName === vHandle && targetName.length >= 3) return true;

  // 6. Alphanumeric normalized key match (min length 3)
  const normTarget = (targetHandle || targetName || emailPrefix).replace(/[^a-z0-9]/g, "");
  const normV = (vHandle || vName || vEmailPrefix).replace(/[^a-z0-9]/g, "");
  if (normTarget && normV && normTarget.length >= 3 && normTarget === normV) return true;

  // 7. Author handle = "me"
  if ((targetHandle === "me" || targetUserId === "me" || targetName === "me") && (vHandle === "me" || vUserId === "me" || vName === "me")) return true;

  return false;
}

/**
 * Synthesizes or updates a Place entry from a newly recorded VideoReview
 */
export function synthesizePlaceFromReview(video: VideoReview, existingPlaces: Place[] = []): Place {
  const sanitizeBanner = (url?: string | null): string => {
    if (!url || typeof url !== "string") return "";
    const t = url.trim();
    if (t.includes("unsplash.com") || t.includes("placeholder") || t.includes("mock")) {
      return "";
    }
    return getProxiedImageUrl(t);
  };

  const existing = existingPlaces.find((p) => isPlaceReviewMatch(video, p));
  const domain = extractCleanDomain(video.placeWebsite || video.placeName || video.placeId);
  const cleanId = domain || (video.placeId ? extractCleanDomain(video.placeId) : `place-${Date.now()}`);
  const reviewBanner = sanitizeBanner(
    (video as any).placeBannerUrl ||
    (video as any).bannerUrl ||
    (video as any).ogImage ||
    (domain && KNOWN_BRAND_BANNERS[domain]) ||
    ""
  );
  const reviewLogo =
    (domain && KNOWN_BRAND_LOGOS[domain]) ? KNOWN_BRAND_LOGOS[domain] :
    (video.placeLogoUrl && !video.placeLogoUrl.startsWith("data:;") && !video.placeLogoUrl.includes("tap/0.png")) ? video.placeLogoUrl :
    (domain ? getCleanLogoUrl(null, domain) || "" : "");

  if (existing) {
    const rawBanner = existing.bannerUrl || existing.ogImage || reviewBanner || (domain && KNOWN_BRAND_BANNERS[domain]) || "";
    const banner = sanitizeBanner(rawBanner);
    const logo = (domain && KNOWN_BRAND_LOGOS[domain]) ? KNOWN_BRAND_LOGOS[domain] : ((existing.logoUrl && !existing.logoUrl.startsWith("data:;") && !existing.logoUrl.includes("tap/0.png")) ? existing.logoUrl : ((existing.avatarUrl && !existing.avatarUrl.startsWith("data:;") && !existing.avatarUrl.includes("tap/0.png")) ? existing.avatarUrl : (reviewLogo || "")));
    const website = (existing.website && !existing.website.includes("maps.google.com")) 
      ? existing.website 
      : (video.placeWebsite || (domain ? `https://${domain}` : ""));
    const description = video.placeDescription || (existing.description && !existing.description.includes("Verified video review destination") && !existing.description.includes("Verified Yoouz business listing") ? existing.description : "") || existing.description || "";
    
    // Automatically promote clean formatted business name if existing name was generic, a raw domain, or slug
    const isGenericOrDomainName = !existing.name ||
      isGenericPlaceName(existing.name) ||
      existing.name.toLowerCase() === (existing.id || "").toLowerCase() ||
      existing.name.toLowerCase() === (existing.brandDomain || "").toLowerCase() ||
      existing.name.includes(".") ||
      !existing.name.includes(" ") ||
      existing.name.toLowerCase() === "website" ||
      existing.name.toLowerCase().includes("bensonbingham");

    const candidateName = (video.placeName && !isGenericPlaceName(video.placeName)) ? video.placeName : (domain ? domain : existing.name);
    const updatedName = formatBusinessName(candidateName) || formatBusinessName(existing.name) || formatBusinessName(domain) || "Business";

    const isYoouz = existing.id === 'yoouz.com' || existing.brandDomain === 'yoouz.com' || existing.name?.toLowerCase() === 'yoouz' || domain === 'yoouz.com';

    const cleanReviewAddr = (video.placeAddress && !video.placeAddress.startsWith("http") && video.placeAddress !== "Verified Location") ? video.placeAddress : "";
    const cleanExistingAddr = (existing.address && !existing.address.startsWith("http") && existing.address !== "Verified Location") ? existing.address : "";
    const effectiveAddress = isYoouz ? "" : (cleanExistingAddr || cleanReviewAddr || "");
    const effectiveCity = isYoouz ? "" : (existing.city && existing.city !== "Online" && existing.city !== "Worldwide" ? existing.city : (video.placeCity || existing.city || ""));
    const effectiveCountry = isYoouz ? "" : (existing.country || video.placeCountry || "");
    const effectivePhone = existing.phone || video.placePhone || "";
    const effectiveEmail = existing.email || video.placeEmail || "";

    return {
      ...existing,
      name: updatedName,
      address: effectiveAddress,
      city: effectiveCity,
      country: effectiveCountry,
      phone: effectivePhone,
      email: effectiveEmail,
      lat: isYoouz ? 0 : (existing.lat || 0),
      lng: isYoouz ? 0 : (existing.lng || 0),
      totalReviews: Math.max(existing.totalReviews || 1, (existing.totalReviews || 0) + 1),
      rating: video.rating || existing.rating || 5.0,
      avatarUrl: logo,
      logoUrl: logo,
      website: website || "",
      brandDomain: existing.brandDomain || domain || undefined,
      bannerUrl: banner,
      ogImage: banner || existing.ogImage || "",
      description: description || existing.description,
      photos: Array.from(new Set([...(existing.photos || []), ...(banner ? [banner] : [])]))
    };
  }

  const isYoouz = cleanId === 'yoouz.com' || cleanId.includes('yoouz') || domain === 'yoouz.com' || (video.placeName && video.placeName.toLowerCase() === 'yoouz');
  const cleanReviewAddr = (video.placeAddress && !video.placeAddress.startsWith("http") && video.placeAddress !== "Verified Location") ? video.placeAddress : "";
  const formattedName = formatBusinessName(video.placeName || domain) || "Business";
  const initialCategory = video.placeCategory || "Establishment";
  const initialCity = isYoouz ? "" : (video.placeCity || "");
  const initialCountry = isYoouz ? "" : (video.placeCountry || "");
  
  const rawDescription = video.placeDescription || "";
  const computedDescription = getEffectivePlaceDescription({
    id: cleanId,
    name: formattedName,
    category: initialCategory,
    city: initialCity,
    country: initialCountry,
    website: video.placeWebsite || (domain ? `https://${domain}` : ""),
    brandDomain: domain || undefined,
    description: rawDescription
  });

  return {
    id: cleanId,
    name: formattedName,
    category: initialCategory,
    categoryType: "all",
    address: isYoouz ? "" : cleanReviewAddr,
    city: initialCity,
    country: initialCountry,
    lat: 0,
    lng: 0,
    rating: video.rating || 5.0,
    totalReviews: 1,
    ratingDistribution: { stars5: 1, stars4: 0, stars3: 0, stars2: 0, stars1: 0 },
    avatarUrl: reviewLogo,
    logoUrl: reviewLogo,
    brandDomain: domain || undefined,
    bannerUrl: reviewBanner,
    ogImage: reviewBanner,
    photos: reviewBanner ? [reviewBanner] : [],
    openingHours: "Available 24/7",
    isOpen: true,
    phone: isYoouz ? "" : (video.placePhone || ""),
    email: isYoouz ? "" : (video.placeEmail || ""),
    website: video.placeWebsite || (domain ? `https://${domain}` : ""),
    priceRange: "N/A",
    isSavedToProfile: true,
    plusCode: "",
    description: computedDescription,
    popularKeywords: [{ tag: "Verified", count: 1 }],
    amenities: [],
    topDishes: []
  };
}

/**
 * Generates an authentic, context-aware business description tailored to the specific business
 */
export function generateSmartPlaceDescription(params: {
  name?: string;
  category?: string;
  city?: string;
  country?: string;
  website?: string;
  domain?: string;
  address?: string;
}): string {
  const name = (params.name && params.name.trim() !== "" ? params.name : (params.domain && isValidDomainUrl(params.domain) ? formatBusinessName(params.domain) : "This business")).trim();
  const domain = (params.domain && isValidDomainUrl(params.domain) ? params.domain : "").toLowerCase();
  const cat = (params.category || "").toLowerCase();
  const nameLower = name.toLowerCase();

  const isYoouz = domain === "yoouz.com" || domain === "yoouz" || nameLower === "yoouz";
  if (isYoouz) {
    return "The #1 authentic live photo review network. Discover local businesses, services, and online brands with real-time camera photos and whole 1–5 star ratings. Zero gallery uploads.";
  }

  // Location string construction
  let locStr = "";
  if (params.city && params.city !== "Online" && params.city !== "Worldwide") {
    locStr = ` in ${params.city}${params.country ? ', ' + params.country : ''}`;
  } else if (params.country && params.country !== "Worldwide" && params.country !== "Global") {
    locStr = ` in ${params.country}`;
  } else if (params.address && !params.address.startsWith("http") && params.address !== "Verified Location") {
    locStr = ` located at ${params.address}`;
  } else if (domain && isValidDomainUrl(domain)) {
    locStr = ` online at ${domain}`;
  }

  // Domain/name specific known descriptions
  if (domain.includes("dentiste-namur") || (nameLower.includes("dentist e") && locStr.includes("Namur"))) {
    return "Dentist E is a premier dental clinic located in Namur, Belgium, providing comprehensive oral healthcare, routine checkups, cosmetic dentistry, and gentle patient treatments.";
  }
  if (domain.includes("brusselsdental") || nameLower.includes("brussels dental")) {
    return "Full-service high quality dental treatment center with English and French speaking dentists and specialists in Brussels, Belgium.";
  }
  if (domain.includes("aldhabidental") || nameLower.includes("al dhabi")) {
    return "Premier dental clinic in Abu Dhabi, UAE delivering comprehensive oral healthcare, cosmetic dentistry, orthodontic care, and dental implants.";
  }
  if (domain.includes("londontrustedtherapy") || nameLower.includes("london trusted therapy")) {
    return "Private psychology, therapy, and counseling services in Harley Street and central London.";
  }
  if (domain.includes("legal500") || nameLower.includes("legal 500")) {
    return "The Legal 500 analyzes the capabilities of law firms across the world with a comprehensive research programme.";
  }
  if (domain.includes("digitalpark") || nameLower.includes("digital park")) {
    return "Digital Park is Dubai Silicon Oasis's premier integrated smart community and technology business park.";
  }

  // Industry / Category specific templates
  if (cat.includes("dentist") || cat.includes("dental") || nameLower.includes("dentist") || nameLower.includes("dental")) {
    return `${name} is a trusted dental clinic${locStr}, providing comprehensive oral healthcare, preventive checkups, cosmetic dentistry, and patient-centered dental care.`;
  }
  if (cat.includes("law") || cat.includes("legal") || cat.includes("attorney") || cat.includes("lawyer") || nameLower.includes("law") || nameLower.includes("attorney")) {
    return `${name} is a dedicated law practice${locStr}, offering expert legal counsel, professional representation, and trusted advisory services for clients.`;
  }
  if (cat.includes("delivery") || nameLower.includes("doordash") || nameLower.includes("ubereats") || nameLower.includes("deliveroo") || nameLower.includes("grubhub")) {
    return `${name} is an on-demand delivery and ordering platform${domain && isValidDomainUrl(domain) ? ` at ${domain}` : ""}.`;
  }
  if (cat.includes("restaurant") || cat.includes("cafe") || cat.includes("food") || cat.includes("dining") || cat.includes("bakery") || cat.includes("bistro")) {
    return `${name} is a dining destination${locStr}, reviewed through verified live customer photos on Yoouz.`;
  }
  if (cat.includes("hotel") || cat.includes("resort") || cat.includes("hospitality") || cat.includes("accommodation") || cat.includes("lodge")) {
    return `${name} is a premier hospitality destination${locStr}, offering comfortable accommodations, top-tier amenities, and attentive guest service.`;
  }
  if (cat.includes("spa") || cat.includes("massage") || cat.includes("wellness") || cat.includes("therapy") || cat.includes("counseling")) {
    return `${name} is a dedicated wellness and therapy center${locStr}, providing restorative treatments, professional care, and personalized wellness services.`;
  }
  if (cat.includes("auto") || cat.includes("car") || cat.includes("vehicle") || cat.includes("rental")) {
    return `${name} is a dependable automotive and transportation service provider${locStr}, delivering reliable vehicle solutions and quality customer support.`;
  }
  if (cat.includes("tech") || cat.includes("digital") || cat.includes("software") || cat.includes("it ") || cat.includes("media")) {
    return `${name} provides innovative digital solutions, modern technology services, and trusted professional capabilities.`;
  }
  if (cat.includes("health") || cat.includes("medical") || cat.includes("clinic") || cat.includes("hospital") || cat.includes("doctor")) {
    return `${name} is a premier healthcare practice${locStr}, committed to delivering high-quality medical services and personalized patient care.`;
  }
  if (cat.includes("plumb") || cat.includes("electric") || cat.includes("contractor") || cat.includes("service") || cat.includes("repair")) {
    return `${name} provides professional, reliable emergency and maintenance services${locStr}, dedicated to quality workmanship and prompt client care.`;
  }

  // If specific category is detected with location
  if (cat && cat !== "website" && cat !== "establishment" && cat !== "all") {
    return `${name} · ${cat}${locStr ? ` · ${locStr.replace(/^\s*(in|online at|located at)\s*/i, "")}` : ""}`;
  }

  // Default clean business representation
  if (domain && isValidDomainUrl(domain)) {
    return `${name} · Official business profile for ${domain}`;
  }
  return `${name}${locStr ? ` · ${locStr.replace(/^\s*(in|online at|located at)\s*/i, "")}` : ""}`;
}

/**
 * Returns a guaranteed valid, business-specific description for any Place or VideoReview
 */
export function getEffectivePlaceDescription(place?: any, fallbackCategory?: string): string {
  if (!place) return "";

  const rawDesc = place.description || place.placeDescription;
  const isGeneric = !rawDesc ||
    typeof rawDesc !== "string" ||
    rawDesc.trim() === "" ||
    rawDesc === "undefined" ||
    rawDesc.toLowerCase() === "home" ||
    rawDesc.includes("Verified Yoouz business listing") ||
    rawDesc.includes("Verified Yoouz location review") ||
    rawDesc.includes("Verified video review destination") ||
    rawDesc.includes("is a verified business and service provider") ||
    rawDesc.includes("is a premier provider") ||
    rawDesc.includes("committed to delivering high quality") ||
    rawDesc.includes("committed to delivering high-quality") ||
    rawDesc.includes("exceptional client satisfaction") ||
    rawDesc.toLowerCase().includes("verified business") ||
    rawDesc.includes("No description available");

  const name = place.name || place.placeName || "";
  const domain = (place.brandDomain || place.domain || (place.id?.includes(".") ? place.id : "") || extractCleanDomain(place.website || place.id || name) || "").toLowerCase();
  const isActuallyYoouz = domain === "yoouz.com" || domain === "yoouz" || name.toLowerCase() === "yoouz";

  if (!isGeneric) {
    const trimmed = rawDesc.trim();
    // If the place is NOT Yoouz, but description mentions "Yoouz is the premier authentic video review platform"
    if (!isActuallyYoouz && (trimmed.toLowerCase().includes("yoouz is the premier") || trimmed.toLowerCase().includes("100% genuine 60-second video reviews"))) {
      // Discard and generate accurate business description below
    } else {
      return trimmed;
    }
  }

  if (isActuallyYoouz) {
    return "Official verified business profile for Yoouz. 100% authentic live camera photo reviews with whole 1–5 star ratings. Zero gallery uploads.";
  }

  return generateSmartPlaceDescription({
    name: name || domain,
    category: place.category || place.placeCategory || fallbackCategory,
    city: place.city || place.placeCity,
    country: place.country || place.placeCountry,
    website: place.website || place.placeWebsite,
    domain: domain,
    address: place.address || place.placeAddress
  });
}

export const KNOWN_COMMUNITY_USERS: Record<string, { name: string; handle: string; avatar: string; bio?: string; location?: string; followersCount?: number }> = {};

/**
 * Deleted Users Helpers: Synchronized across localStorage, SSE, and server index
 */
export function getDeletedUserIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("yoouz_deleted_users");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((s) => String(s).toLowerCase().trim()).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

export function unrecordDeletedUsersInLocalStorage(ids: string[]): void {
  if (typeof window === "undefined" || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const rawYoouz = localStorage.getItem("yoouz_deleted_users");
    const rawCopo = localStorage.getItem("copo_deleted_users");
    const set = new Set<string>();
    if (rawYoouz) {
      try {
        const arr = JSON.parse(rawYoouz);
        if (Array.isArray(arr)) arr.forEach(s => set.add(String(s).toLowerCase().trim()));
      } catch (e) {}
    }
    if (rawCopo) {
      try {
        const arr = JSON.parse(rawCopo);
        if (Array.isArray(arr)) arr.forEach(s => set.add(String(s).toLowerCase().trim()));
      } catch (e) {}
    }

    for (const rawId of ids) {
      if (!rawId) continue;
      const clean = String(rawId).toLowerCase().trim();
      const withoutAt = clean.replace(/^@+/, "");
      const slugHyphens = withoutAt.replace(/[\s_]+/g, "-").trim();
      const slugSpaces = withoutAt.replace(/[-_]+/g, " ").trim();
      const username = clean.includes("@") ? clean.split("@")[0] : withoutAt;
      const usrKey = clean.startsWith("usr_") ? clean : `usr_${clean.replace(/[^a-zA-Z0-9]/g, "_")}`;

      const variants = [clean, withoutAt, slugHyphens, slugSpaces, username, usrKey];
      for (const v of variants) {
        set.delete(v);
      }
    }
    const result = Array.from(set);
    localStorage.setItem("yoouz_deleted_users", JSON.stringify(result));
    localStorage.setItem("copo_deleted_users", JSON.stringify(result));

    // Clear feed caches to ensure they reload instantly without stale user profiles/videos!
    try {
      localStorage.removeItem("yoouz_cached_videos_v28");
      localStorage.removeItem("yoouz_cached_videos_v27");
      localStorage.removeItem("yoouz_cached_videos_v26");
      localStorage.removeItem("yoouz_cached_videos_v25");
      localStorage.removeItem("yoouz_local_created_reviews");
    } catch (err) {}
  } catch (e) {}
}

export function purgeUserFromRegistryCache(ids: string[]): void {
  if (!Array.isArray(ids) || ids.length === 0) return;
  for (const rawId of ids) {
    if (!rawId) continue;
    const clean = String(rawId).toLowerCase().trim();
    const withoutAt = clean.replace(/^@+/, "");
    const slugHyphens = withoutAt.replace(/[\s_]+/g, "-").trim();
    const slugSpaces = withoutAt.replace(/[-_]+/g, " ").trim();
    const username = clean.includes("@") ? clean.split("@")[0] : withoutAt;
    const usrKey = clean.startsWith("usr_") ? clean : `usr_${clean.replace(/[^a-zA-Z0-9]/g, "_")}`;

    const variants = [clean, withoutAt, slugHyphens, slugSpaces, username, usrKey];
    for (const v of variants) {
      delete memoryUserRegistry[v];
    }
  }

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("yoouz_users_registry_cache", JSON.stringify(memoryUserRegistry));
    } catch (e) {}
  }
}

export function recordDeletedUsersInLocalStorage(ids: string[]): void {
  if (typeof window === "undefined" || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const current = getDeletedUserIds();
    const set = new Set(current);
    let changed = false;
    for (const rawId of ids) {
      if (!rawId) continue;
      const clean = String(rawId).toLowerCase().trim();
      const withoutAt = clean.replace(/^@+/, "");
      const slugHyphens = withoutAt.replace(/[\s_]+/g, "-").trim();
      const slugSpaces = withoutAt.replace(/[-_]+/g, " ").trim();
      const username = clean.includes("@") ? clean.split("@")[0] : withoutAt;
      const usrKey = clean.startsWith("usr_") ? clean : `usr_${clean.replace(/[^a-zA-Z0-9]/g, "_")}`;

      const variants = [clean, withoutAt, slugHyphens, slugSpaces, username, usrKey];
      for (const v of variants) {
        if (v && !set.has(v)) {
          set.add(v);
          changed = true;
        }
      }
    }
    if (changed) {
      localStorage.setItem("yoouz_deleted_users", JSON.stringify(Array.from(set)));
      localStorage.setItem("copo_deleted_users", JSON.stringify(Array.from(set)));
    }
    purgeUserFromRegistryCache(ids);
  } catch (e) {}
}

const PROTECTED_CREATORS_SET = new Set([
  "info@yoouz.com",
  "yoouz"
]);

export function isUserDeleted(userOrIdOrEmail: any, deletedIds?: string[]): boolean {
  if (!userOrIdOrEmail) return false;

  const isFakeOrDeletedStr = (str?: any) => {
    if (!str) return false;
    const s = String(str).toLowerCase().trim().replace(/^@+/, '');
    return s === 'deleted_user' || s === 'deleted' || s === 'purged_user' || isLegacyDeletedIdentity(s);
  };

  if (typeof userOrIdOrEmail === 'string') {
    if (isFakeOrDeletedStr(userOrIdOrEmail)) return true;
  } else if (typeof userOrIdOrEmail === 'object') {
    const u = userOrIdOrEmail;
    if (isFakeOrDeletedStr(u.name) || isFakeOrDeletedStr(u.id) || isFakeOrDeletedStr(u.uid) || isFakeOrDeletedStr(u.userId) || isFakeOrDeletedStr(u.email) || isFakeOrDeletedStr(u.handle)) return true;
  }

  const list = deletedIds || getDeletedUserIds();
  if (!list || list.length === 0) return false;
  const set = new Set(list.map((s) => String(s).toLowerCase().trim()).filter(Boolean));

  const checkVal = (v: any): boolean => {
    if (!v) return false;
    const s = String(v).toLowerCase().trim();
    if (!s) return false;
    if (PROTECTED_CREATORS_SET.has(s)) return false;
    if (s.includes("yoouz")) return false;
    const withoutAt = s.replace(/^@+/, "");
    if (PROTECTED_CREATORS_SET.has(withoutAt)) return false;

    return set.has(s) || set.has(withoutAt);
  };

  if (typeof userOrIdOrEmail === "string") {
    return checkVal(userOrIdOrEmail);
  }

  if (typeof userOrIdOrEmail === "object") {
    const u = userOrIdOrEmail;
    const emailStr = u.email || u.userEmail;
    if (emailStr && (emailStr.includes("@gmail.com") || emailStr.includes("@yoouz.com"))) return false;

    if (u.id && checkVal(u.id)) return true;
    if (u.uid && checkVal(u.uid)) return true;
    if (u.userId && checkVal(u.userId)) return true;
    if (u.email && checkVal(u.email)) return true;
    if (u.userEmail && checkVal(u.userEmail)) return true;
    if (u.handle && checkVal(u.handle)) return true;
  }

  return false;
}

/**
 * Deactivated Users Helpers:
 * When an account is deactivated, their profile and reviews are hidden from public views.
 * When they log back in, they are immediately reactivated and restored without glitches.
 */
export function getDeactivatedUserIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("yoouz_deactivated_users");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((s) => String(s).toLowerCase().trim()).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

export function recordDeactivatedUsersInLocalStorage(ids: string[]): void {
  if (typeof window === "undefined" || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const current = getDeactivatedUserIds();
    const set = new Set(current);
    let changed = false;
    for (const rawId of ids) {
      if (!rawId) continue;
      const clean = String(rawId).toLowerCase().trim();
      const withoutAt = clean.replace(/^@+/, "");
      const username = clean.includes("@") ? clean.split("@")[0] : withoutAt;
      const variants = [clean, withoutAt, username];
      for (const v of variants) {
        if (v && !set.has(v)) {
          set.add(v);
          changed = true;
        }
      }
    }
    if (changed) {
      localStorage.setItem("yoouz_deactivated_users", JSON.stringify(Array.from(set)));
    }
  } catch (e) {}
}

export function unrecordDeactivatedUsersInLocalStorage(ids: string[]): void {
  if (typeof window === "undefined" || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const current = getDeactivatedUserIds();
    const set = new Set(current);
    let changed = false;
    for (const rawId of ids) {
      if (!rawId) continue;
      const clean = String(rawId).toLowerCase().trim();
      const withoutAt = clean.replace(/^@+/, "");
      const username = clean.includes("@") ? clean.split("@")[0] : withoutAt;
      const variants = [clean, withoutAt, username];
      for (const v of variants) {
        if (set.has(v)) {
          set.delete(v);
          changed = true;
        }
      }
    }
    if (changed) {
      localStorage.setItem("yoouz_deactivated_users", JSON.stringify(Array.from(set)));
    }
  } catch (e) {}
}

export function isUserDeactivated(userOrIdOrEmail: any, deactivatedIds?: string[]): boolean {
  if (!userOrIdOrEmail) return false;
  const list = deactivatedIds || getDeactivatedUserIds();
  if (!list || list.length === 0) return false;
  const set = new Set(list.map((s) => String(s).toLowerCase().trim()).filter(Boolean));

  const checkVal = (v: any): boolean => {
    if (!v) return false;
    const s = String(v).toLowerCase().trim();
    if (!s) return false;
    if (set.has(s)) return true;
    const withoutAt = s.replace(/^@+/, "");
    if (set.has(withoutAt)) return true;
    const username = s.includes("@") ? s.split("@")[0] : withoutAt;
    if (set.has(username)) return true;
    return false;
  };

  if (typeof userOrIdOrEmail === "string") {
    return checkVal(userOrIdOrEmail);
  }

  if (typeof userOrIdOrEmail === "object") {
    const u = userOrIdOrEmail;
    if (u.isDeactivated === true) return true;
    if (u.id && checkVal(u.id)) return true;
    if (u.uid && checkVal(u.uid)) return true;
    if (u.userId && checkVal(u.userId)) return true;
    if (u.email && checkVal(u.email)) return true;
    if (u.userEmail && checkVal(u.userEmail)) return true;
    if (u.handle && checkVal(u.handle)) return true;
    if (u.name && checkVal(u.name)) return true;
    if (u.username && checkVal(u.username)) return true;
    if (u.author && isUserDeactivated(u.author, list)) return true;
  }

  return false;
}

/**
 * Global User Registry and in-memory cache for instant synchronous resolution across all views
 */
let memoryUserRegistry: Record<string, any> = {};

export function updateUserRegistry(users: any[] | any): void {
  if (!users) return;
  const list = Array.isArray(users) ? users : [users];
  list.forEach((u) => {
    if (!u) return;
    const emailKey = (u.email || "").toLowerCase().trim();
    const emailPrefix = emailKey.includes("@") ? emailKey.split("@")[0] : "";
    const uidKey = (u.uid || u.userId || u.id || "").toLowerCase().trim();

    const candidateName = (
      u.username ||
      u.name ||
      ((u.firstName && u.lastName) ? `${String(u.firstName).trim()} ${String(u.lastName).trim()}`.trim() : "")
    ).trim();

    const prevEntry = (emailKey && memoryUserRegistry[emailKey]) || (uidKey && memoryUserRegistry[uidKey]) || null;
    const prevName = String(prevEntry?.name || "").trim();
    const lowerCand = candidateName.toLowerCase();
    const isGenericCand =
      !candidateName ||
      lowerCand === "user" ||
      lowerCand === "member" ||
      lowerCand === "reviewer" ||
      lowerCand === "verified reviewer" ||
      lowerCand === "registered user" ||
      lowerCand === "community member" ||
      lowerCand === "anonymous" ||
      (emailPrefix && lowerCand === emailPrefix);

    const resolvedName = !isGenericCand ? candidateName : (prevName || candidateName);
    const nameParts = resolvedName.split(/\s+/).filter(Boolean);
    const computedFirstName = nameParts[0] || resolvedName;
    const computedLastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

    const nameKey = (resolvedName || u.name || "").toLowerCase().replace(/^@+/, "").trim();
    const handleKey = (u.handle || "").toLowerCase().replace(/^@+/, "").trim();
    const computedHandle = /^U\/[A-Z0-9]{4,}$/i.test(resolvedName)
      ? `@${resolvedName.replace(/^U\//i, "u_").toLowerCase()}`
      : (u.handle || (resolvedName ? `@${resolvedName.toLowerCase().replace(/[^a-z0-9_.-]/g, "")}` : prevEntry?.handle || "@user"));

    const entry = {
      name: resolvedName,
      firstName: computedFirstName,
      lastName: computedLastName,
      handle: computedHandle.startsWith("@") ? computedHandle : `@${computedHandle}`,
      avatar: u.avatar || prevEntry?.avatar,
      bio: u.bio !== undefined ? u.bio : prevEntry?.bio,
      banner: u.banner !== undefined ? u.banner : prevEntry?.banner,
      location: u.location !== undefined ? u.location : prevEntry?.location,
      city: u.city !== undefined ? u.city : prevEntry?.city,
      country: u.country !== undefined ? u.country : prevEntry?.country,
      email: u.email || prevEntry?.email,
      passkeyProtected: Boolean(u.passkeyProtected ?? prevEntry?.passkeyProtected),
      isVerified: Boolean(u.passkeyProtected ?? prevEntry?.passkeyProtected)
    };

    if (emailKey) memoryUserRegistry[emailKey] = entry;
    if (emailPrefix) memoryUserRegistry[emailPrefix] = entry;
    if (nameKey) memoryUserRegistry[nameKey] = entry;
    if (handleKey) memoryUserRegistry[handleKey] = entry;
    if (uidKey) memoryUserRegistry[uidKey] = entry;

    // Remove from local storage deleted list since we received active data
    try {
      const idsToRestore = [emailKey, nameKey, handleKey, uidKey].filter(Boolean);
      if (idsToRestore.length > 0) {
        unrecordDeletedUsersInLocalStorage(idsToRestore);
      }
    } catch (err) {}
  });

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("yoouz_users_registry_cache", JSON.stringify(memoryUserRegistry));
    } catch (e) {}
  }
}

export function getUserFromRegistry(key: string): any {
  if (!key) return null;
  const cleanKey = key.toLowerCase().replace(/^@+/, "").trim();
  if (memoryUserRegistry[cleanKey]) return memoryUserRegistry[cleanKey];

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("yoouz_users_registry_cache");
      if (stored) {
        memoryUserRegistry = JSON.parse(stored);
        if (memoryUserRegistry[cleanKey]) return memoryUserRegistry[cleanKey];
      }
    } catch (e) {}
  }
  return null;
}

/**
 * Robustly resolves the real author name and authentic avatar photo for a video review.
 * Guarantees that authentic Google profile photos and uploaded user pictures are always preserved
 * and never replaced with generic fallback initial icons or placeholder names.
 */
export function getSafeAvatarUrl(avatarUrl?: string | null, name?: string | null, handle?: string | null): string {
  const cleanN = (name || "").toLowerCase().trim();
  const cleanH = (handle || "").toLowerCase().trim();

  const isTargetYoouz = 
    cleanN === "yoouz" || cleanN === "yoouz beta" || cleanN === "a yoouz member" || cleanN === "yoouz member" ||
    cleanH === "@yoouz" || cleanH === "yoouz" || cleanH === "yoouz.com";

  if (isTargetYoouz) {
    return YOOUZ_LOGO_DATA_URI;
  }

  let candidateAvatar = avatarUrl;

  // Filter out app logo or favicon if mistakenly passed for a real human user
  if (
    candidateAvatar &&
    (candidateAvatar === YOOUZ_LOGO_DATA_URI ||
      candidateAvatar.includes("favicon.svg") ||
      candidateAvatar.includes("favicon.ico") ||
      candidateAvatar.includes("yoouz_logo") ||
      candidateAvatar.includes("YOOUZ_LOGO") ||
      (candidateAvatar.includes("data:image/svg") && (candidateAvatar.includes("yoouz") || candidateAvatar.includes("YOOUZ"))))
  ) {
    candidateAvatar = undefined;
  }

  // Filter out corrupted strings with ellipsis
  if (candidateAvatar && candidateAvatar.includes("...")) {
    candidateAvatar = undefined;
  }

  if (!candidateAvatar || candidateAvatar === "data:;" || candidateAvatar.trim() === "" || candidateAvatar.includes("/api/avatar") || candidateAvatar.includes("ui-avatars") || candidateAvatar.includes("dicebear")) {
    const regUser = (handle ? getUserFromRegistry(handle) : null) || (name ? getUserFromRegistry(name) : null);
    if (regUser && regUser.avatar && !regUser.avatar.includes("/api/avatar") && !regUser.avatar.includes("data:;") && !regUser.avatar.includes("...") && regUser.avatar.trim() !== "") {
      candidateAvatar = regUser.avatar;
    }
  }

  if (!candidateAvatar || candidateAvatar === "data:;" || candidateAvatar.trim() === "" || candidateAvatar.includes("/api/avatar") || candidateAvatar.includes("ui-avatars") || candidateAvatar.includes("dicebear")) {
    return generateGoogleLetterAvatarSvg(name || "User", 128, handle || name || "User");
  }

  // Filter out video files or paths accidentally stored as avatars
  if (
    candidateAvatar.includes(".mp4") ||
    candidateAvatar.includes("/api/videos/") ||
    candidateAvatar.includes("rev-") ||
    candidateAvatar.startsWith("blob:")
  ) {
    return generateGoogleLetterAvatarSvg(name || "User", 128, handle || name || "User");
  }

  // Handle SVG data URIs (e.g. legacy letter avatars stored in database, localStorage or currentUser)
  if (candidateAvatar.includes("data:image/svg+xml")) {
    // If it's a letter avatar SVG or contains rx rounded corners / text / legacy red color, regenerate a clean full-square SVG
    if (
      candidateAvatar.includes("rx%3D") ||
      candidateAvatar.includes("rx=") ||
      candidateAvatar.includes("%3Ctext") ||
      candidateAvatar.includes("<text") ||
      candidateAvatar.includes("letter") ||
      candidateAvatar.includes("%20rx") ||
      candidateAvatar.includes("E53935") ||
      candidateAvatar.includes("%23E53935") ||
      candidateAvatar.includes("dominant-baseline") ||
      candidateAvatar.includes("text-anchor") ||
      candidateAvatar.includes("font-family")
    ) {
      return generateGoogleLetterAvatarSvg(name || "User", 128, handle || name || "User");
    }

    // Otherwise strip any rx attribute from raw SVG data URIs
    return candidateAvatar
      .replace(/rx%3D%22\d+%22/gi, "")
      .replace(/rx%3D%27\d+%27/gi, "")
      .replace(/rx%3D\d+/gi, "")
      .replace(/rx="\d+"/gi, "")
      .replace(/rx='\d+'/gi, "");
  }

  // If it's another base64 image or photo
  if (candidateAvatar.startsWith("data:image/")) {
    return candidateAvatar;
  }

  let targetUrl = candidateAvatar;
  if (targetUrl.startsWith("/api/proxy-image?url=")) {
    try {
      targetUrl = decodeURIComponent(targetUrl.replace("/api/proxy-image?url=", ""));
    } catch (e) {}
  }

  // Optimize Google User Content avatars by requesting a smaller size (128x128) if not already specified
  if (targetUrl.includes("googleusercontent.com") && !targetUrl.includes("=s")) {
    targetUrl = targetUrl + "=s128-c";
  }

  return getProxiedImageUrl(targetUrl);
}

export function resolveSafeAuthor(
  video: Partial<VideoReview> | null | undefined,
  currentUserOverride?: UserProfile | null,
  allUsersList?: any[]
): VideoAuthor {
  if (allUsersList && allUsersList.length > 0) {
    updateUserRegistry(allUsersList);
  }
  if (currentUserOverride) {
    updateUserRegistry(currentUserOverride);
  }

  const authorObj = (video?.author && typeof video.author === "object") ? video.author : ({} as any);
  const authorFirstLast = ((authorObj as any).firstName && (authorObj as any).lastName)
    ? `${String((authorObj as any).firstName).trim()} ${String((authorObj as any).lastName).trim()}`.trim()
    : "";

  // 1. Determine raw name candidate (prefer explicit name over legacy firstName+lastName)
  let rawName = (
    authorObj.name ||
    (video as any)?.authorName ||
    (video as any)?.author_name ||
    (video as any)?.userName ||
    authorFirstLast ||
    (video?.userId && video.userId.includes("@") ? video.userId.split("@")[0] : video?.userId) ||
    ""
  ).trim();

  // If rawName is a generic placeholder, try userEmail or userId
  if (rawName.toLowerCase() === "reviewer" || rawName.toLowerCase() === "verified reviewer" || !rawName) {
    if (video?.userEmail) {
      rawName = video.userEmail.split("@")[0];
    } else if (video?.userId && video.userId.includes("@")) {
      rawName = video.userId.split("@")[0];
    }
  }

  // 2. Check current logged-in user match from localStorage or argument
  let activeUser = currentUserOverride;
  if (!activeUser && typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("copo_user_profile") || localStorage.getItem("copo_user");
      if (stored) activeUser = JSON.parse(stored);
    } catch (e) {}
  }

  // 3. Match against known community users and user registry (if not deleted)
  const nameKey = rawName.toLowerCase().replace(/^@+/, "");
  const userKey = (video?.userId || video?.userEmail || (authorObj as any).userId || (authorObj as any).email || "").toLowerCase().trim();
  const emailPrefixKey = userKey.includes("@") ? userKey.split("@")[0] : (video?.userEmail?.includes("@") ? video.userEmail.split("@")[0].toLowerCase() : "");
  const handleKey = (authorObj.handle || "").toLowerCase().replace(/^@+/, "");

  let registryMatch = getUserFromRegistry(userKey) || (emailPrefixKey ? getUserFromRegistry(emailPrefixKey) : null) || getUserFromRegistry(nameKey) || getUserFromRegistry(handleKey);
  let knownMatch = KNOWN_COMMUNITY_USERS[nameKey] || KNOWN_COMMUNITY_USERS[userKey] || KNOWN_COMMUNITY_USERS[handleKey];

  if (isUserDeleted(registryMatch) || isUserDeleted(userKey) || isUserDeleted(nameKey) || isUserDeleted(handleKey)) {
    registryMatch = undefined;
  }
  if (isUserDeleted(knownMatch) || isUserDeleted(userKey) || isUserDeleted(nameKey) || isUserDeleted(handleKey)) {
    knownMatch = undefined as any;
  }

  // Check if active user matches this video
  let isActiveUserMatch = false;
  const activeUserEmail = (activeUser?.email || "").toLowerCase().trim();
  const activeUserEmailPrefix = activeUserEmail.includes("@") ? activeUserEmail.split("@")[0] : "";
  const activeUserFullName = (
    ((activeUser as any)?.firstName && (activeUser as any)?.lastName)
      ? `${String((activeUser as any).firstName).trim()} ${String((activeUser as any).lastName).trim()}`.trim()
      : (activeUser?.name || "")
  ).trim();

  if (activeUser && (
    (activeUserEmail && (activeUserEmail === userKey || activeUserEmail === (video?.userEmail || "").toLowerCase().trim())) ||
    (activeUserEmailPrefix && (activeUserEmailPrefix === nameKey || activeUserEmailPrefix === emailPrefixKey)) ||
    (activeUser.id && String(activeUser.id).toLowerCase() === userKey) ||
    (activeUserFullName && activeUserFullName.toLowerCase() === nameKey)
  )) {
    isActiveUserMatch = true;
  }

  const nameCandidates = [
    isActiveUserMatch ? (activeUser?.username || activeUser?.name) : "",
    registryMatch?.username || registryMatch?.name,
    knownMatch?.name,
    authorObj.name,
    (video as any)?.authorName,
    rawName && rawName.toLowerCase() !== "reviewer" ? rawName : ""
  ].filter(Boolean) as string[];

  const isGenericCandidate = (c: string) => {
    const low = c.trim().toLowerCase();
    return (
      !low ||
      (emailPrefixKey && low === emailPrefixKey) ||
      low === "verified reviewer" ||
      low === "yoouz reviewer" ||
      low === "registered user" ||
      low === "community member" ||
      low === "reviewer" ||
      low === "user" ||
      low === "member" ||
      low === "anonymous"
    );
  };

  const rawResolvedCandidate =
    nameCandidates.find((c) => !isGenericCandidate(c)) ||
    nameCandidates[0] ||
    "";

  let finalName = formatAnonymousUserDisplayName(
    rawResolvedCandidate,
    video?.userId || video?.userEmail || authorObj.handle || rawResolvedCandidate,
    false
  );

  const isAnonymousUidFormat = /^U\/[A-Z0-9]{4,}$/i.test(finalName);
  let finalHandle =
    (isAnonymousUidFormat ? `@${finalName.replace(/^U\//i, "u_").toLowerCase()}` : "") ||
    registryMatch?.handle ||
    knownMatch?.handle ||
    authorObj.handle ||
    `@${finalName.toLowerCase().replace(/[^a-z0-9]/g, "") || "user"}`;
  if (!finalHandle.startsWith("@")) finalHandle = `@${finalHandle}`;

  // 4. Resolve authentic candidate avatar
  let candidateAvatar = (isActiveUserMatch && activeUser?.avatar) || registryMatch?.avatar || authorObj.avatar || (video as any)?.authorAvatar || (video as any)?.avatar;

  // Filter out invalid video file paths mistakenly passed as avatars
  if (
    candidateAvatar &&
    (candidateAvatar.includes("/api/videos/") ||
      candidateAvatar.includes(".mp4") ||
      candidateAvatar.includes("rev-") ||
      candidateAvatar === "data:;")
  ) {
    candidateAvatar = "";
  }

  if (!candidateAvatar && knownMatch?.avatar) {
    candidateAvatar = knownMatch.avatar;
  }

  const finalAvatar = getSafeAvatarUrl(candidateAvatar, finalName, finalHandle);

  const finalBio = (isActiveUserMatch && activeUser?.bio)
    ? activeUser.bio
    : (registryMatch?.bio || knownMatch?.bio || authorObj.bio);

  const finalBanner = (isActiveUserMatch && (activeUser as any)?.banner)
    ? (activeUser as any).banner
    : (registryMatch?.banner || authorObj.banner);

  const rawLocation = (isActiveUserMatch && activeUser?.location)
    ? activeUser.location
    : (registryMatch?.location || authorObj.location);

  const rawCity = (isActiveUserMatch && activeUser?.city)
    ? activeUser.city
    : (registryMatch?.city || authorObj.city);

  const rawCountry = (isActiveUserMatch && activeUser?.country)
    ? activeUser.country
    : (registryMatch?.country || authorObj.country);

  const finalLocation = normalizeLocationString(rawLocation, rawCity, undefined, rawCountry);
  const finalCity = rawCity || (finalLocation.includes("Miami Beach") ? "Miami Beach" : "");
  const finalCountry = rawCountry || (finalLocation.includes("United States") ? "United States" : "");

  const reviewCount = authorObj.videoReviewCount !== undefined ? authorObj.videoReviewCount : (registryMatch?.videoReviewCount ?? 0);
  const isPasskeyVerifiedUser = Boolean(
    (isActiveUserMatch && (activeUser as any)?.passkeyProtected) ||
    (registryMatch as any)?.passkeyProtected ||
    (authorObj as any)?.passkeyProtected ||
    (video as any)?.authorPasskeyProtected
  );

  const resolvedFirstName = finalName;
  const resolvedLastName = "";

  return {
    name: finalName,
    firstName: resolvedFirstName,
    lastName: resolvedLastName,
    handle: finalHandle,
    avatar: finalAvatar,
    isVerified: isPasskeyVerifiedUser,
    passkeyProtected: isPasskeyVerifiedUser,
    isLocalGuide: false,
    videoReviewCount: reviewCount,
    photosCount: authorObj.photosCount ?? 0,
    isFollowed: authorObj.isFollowed ?? false,
    bio: finalBio,
    banner: finalBanner,
    location: finalLocation,
    city: finalCity,
    country: finalCountry
  };
}

/**
 * Canonical Location String Normalizer.
 * Guarantees full consistency (e.g. "Miami Beach, Florida, United States") across all views and platforms.
 */
export function normalizeLocationString(
  loc?: string,
  city?: string,
  state?: string,
  country?: string
): string {
  let l = (loc || "").trim();
  let c = (city || "").trim();
  let s = (state || "").trim();
  let co = (country || "").trim();

  if (c && co) {
    if (c.toLowerCase() === co.toLowerCase()) return c;
    return formatCityCountry({ city: c, country: co, location: l });
  }

  if (l) {
    return formatCityCountry(l);
  }

  if (c) return c;
  if (co) return co;

  return "";
}

/**
 * Formats a clean City, Country display string for a user/reviewer.
 * Never exposes @handles or usernames.
 * E.g., "Los Angeles, California, United States" -> "Los Angeles, United States"
 *       "Paris, France" -> "Paris, France"
 */
export function formatCityCountry(creator?: {
  city?: string;
  country?: string;
  location?: string;
} | string | any): string {
  if (!creator) return "";
  const inputObj = typeof creator === "string" ? { location: creator } : creator;

  const cleanCity = (inputObj.city || "").trim();
  const cleanCountry = (inputObj.country || "").trim();
  if (
    cleanCity &&
    cleanCountry &&
    cleanCity.toLowerCase() !== "online" &&
    cleanCity.toLowerCase() !== "verified location" &&
    cleanCountry.toLowerCase() !== "online"
  ) {
    if (cleanCity.toLowerCase() === cleanCountry.toLowerCase()) return cleanCity;
    return `${cleanCity}, ${cleanCountry}`;
  }

  if (inputObj.location) {
    const rawLoc = String(inputObj.location).trim();
    if (rawLoc) {
      const parts = rawLoc
        .split(",")
        .map((p: string) => p.trim())
        .filter((p: string) => Boolean(p) && p.toLowerCase() !== "online" && p.toLowerCase() !== "verified location");

      // Filter out redundant city/county/region duplicates e.g., "City of London" when "London" is present
      const uniqueParts: string[] = [];
      parts.forEach((p) => {
        const pLower = p.toLowerCase();
        const isRedundant = uniqueParts.some((existing) => {
          const eLower = existing.toLowerCase();
          return eLower === pLower || (eLower.length > 3 && pLower.includes(eLower)) || (pLower.length > 3 && eLower.includes(pLower));
        });
        if (!isRedundant) {
          uniqueParts.push(p);
        }
      });

      if (uniqueParts.length >= 3) {
        return `${uniqueParts[0]}, ${uniqueParts[uniqueParts.length - 1]}`;
      }
      if (uniqueParts.length === 2) {
        return `${uniqueParts[0]}, ${uniqueParts[1]}`;
      }
      if (uniqueParts.length === 1) {
        return uniqueParts[0];
      }
    }
  }

  if (cleanCity && cleanCity.toLowerCase() !== "online" && cleanCity.toLowerCase() !== "verified location") {
    return cleanCity;
  }
  if (cleanCountry && cleanCountry.toLowerCase() !== "online") {
    return cleanCountry;
  }

  return "";
}

/**
 * Reads blacklisted/deleted place IDs from localStorage
 */
export function getDeletedPlaceIds(): string[] {
  try {
    const raw = localStorage.getItem("copo_deleted_places") || "[]";
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

/**
 * Returns all variants of a place (slug, dot, domain, name, www, without www)
 */
export function getPlaceVariants(placeOrId: any): string[] {
  if (!placeOrId) return [];
  const variants = new Set<string>();

  const rawId = typeof placeOrId === "string" ? placeOrId.trim() : (placeOrId.id || "").trim();
  if (rawId) {
    variants.add(rawId);
    variants.add(rawId.toLowerCase());
    variants.add(rawId.replace(/-/g, "."));
    variants.add(rawId.replace(/\./g, "-"));
  }

  const domainSource = typeof placeOrId === "object"
    ? (placeOrId.brandDomain || placeOrId.website || placeOrId.address || placeOrId.placeWebsite || "")
    : rawId;

  const cleanDomain = extractCleanDomain(domainSource);
  if (cleanDomain) {
    variants.add(cleanDomain);
    variants.add(cleanDomain.toLowerCase());
    variants.add(`www.${cleanDomain}`);
    variants.add(cleanDomain.replace(/\./g, "-"));
  }

  if (typeof placeOrId === "object") {
    if (placeOrId.name) {
      const name = String(placeOrId.name).trim().toLowerCase();
      if (name.length > 2) variants.add(name);
    }
    if (placeOrId.brandDomain) {
      const bd = extractCleanDomain(placeOrId.brandDomain);
      if (bd) variants.add(bd);
    }
    if (placeOrId.website) {
      const ws = extractCleanDomain(placeOrId.website);
      if (ws) variants.add(ws);
    }
  }

  return Array.from(variants).filter(Boolean);
}

const PROTECTED_PLACES_SET = new Set([
  "yoouz.com",
  "yoouz",
  "www.yoouz.com",
  "nevadalegalservices.org",
  "lernerandrowe.com",
  "mcveaghfleming.co.nz",
  "vanlawfirm.com"
]);

/**
 * Checks if a place or ID matches the blacklist of deleted places
 */
export function isPlaceDeleted(placeOrId: any, deletedIds?: string[]): boolean {
  if (!placeOrId) return false;
  const variants = getPlaceVariants(placeOrId).map((v) => v.toLowerCase().trim());
  if (variants.some((v) => PROTECTED_PLACES_SET.has(v))) {
    return false;
  }
  const list = deletedIds || getDeletedPlaceIds();
  if (!list || list.length === 0) return false;

  const deletedSet = new Set(list.map((s) => String(s).toLowerCase().trim()));

  for (const v of variants) {
    if (deletedSet.has(v)) return true;
  }

  return false;
}

export function unrecordDeletedPlacesInLocalStorage(variants: string[]): string[] {
  try {
    const current = getDeletedPlaceIds();
    const set = new Set(current);
    variants.forEach((v) => {
      const clean = String(v).trim().toLowerCase();
      const dot = clean.replace(/-/g, '.');
      const hyphen = clean.replace(/\./g, '-');
      set.delete(clean);
      set.delete(dot);
      set.delete(hyphen);
    });
    const updated = Array.from(set);
    localStorage.setItem("copo_deleted_places", JSON.stringify(updated));
    return updated;
  } catch (e) {
    return [];
  }
}

/**
 * Stores newly deleted place variants into localStorage
 */
export function recordDeletedPlacesInLocalStorage(variants: string[]): string[] {
  try {
    const current = getDeletedPlaceIds();
    const set = new Set(current);
    variants.forEach((v) => {
      const clean = String(v).trim();
      if (clean) set.add(clean);
    });
    const updated = Array.from(set);
    localStorage.setItem("copo_deleted_places", JSON.stringify(updated));
    return updated;
  } catch (e) {
    return variants;
  }
}

/**
 * Verified headquarters and coordinates for known entities to guarantee 100% pin accuracy in Google Maps previews
 */
export const KNOWN_BUSINESS_HEADQUARTERS: Record<string, any> = {
  "lernerandrowe.com": { address: "2701 E Camelback Rd #140", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5092, lng: -112.0238 },
  "lernerandrowe": { address: "2701 E Camelback Rd #140", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5092, lng: -112.0238 },
  "lernerandrowelaw": { address: "2701 E Camelback Rd #140", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5092, lng: -112.0238 },
  "lernerrowe": { address: "2701 E Camelback Rd #140", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5092, lng: -112.0238 },
  "bensonbingham.com": { address: "626 S 10th St", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1624, lng: -115.1378 },
  "bensonbingham": { address: "626 S 10th St", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1624, lng: -115.1378 },
  "vanlawfirm.com": { address: "1290 S Jones Blvd", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1558, lng: -115.2246 },
  "vanlawfirm": { address: "1290 S Jones Blvd", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1558, lng: -115.2246 },
  "nevadalegalservices.org": { address: "701 E Bridger Ave #400", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1685, lng: -115.1408 },
  "nevadalegalservices": { address: "701 E Bridger Ave #400", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1685, lng: -115.1408 },
  "mcveaghfleming.co.nz": { address: "Level 14/188 Quay St, Auckland CBD", city: "Auckland", country: "New Zealand", lat: -36.8436, lng: 174.7663 },
  "mcveaghfleming": { address: "Level 14/188 Quay St, Auckland CBD", city: "Auckland", country: "New Zealand", lat: -36.8436, lng: 174.7663 },
  "digitalpark.ae": { address: "Dubai Silicon Oasis", city: "Dubai", country: "United Arab Emirates", lat: 25.1228, lng: 55.3783 },
  "aldhabidental.ae": { address: "Al Khalidiyah", city: "Abu Dhabi", country: "United Arab Emirates", lat: 24.4754, lng: 54.3475 },
  "tajhotels.com": { address: "Apollo Bunder, Colaba", city: "Mumbai", country: "India", lat: 18.9217, lng: 72.8332 },
  "zoom.com": { address: "55 Almaden Blvd 6th floor", city: "San Jose", state: "CA", country: "United States", lat: 37.3328, lng: -121.8946 },
  "zoom.us": { address: "55 Almaden Blvd 6th floor", city: "San Jose", state: "CA", country: "United States", lat: 37.3328, lng: -121.8946 },
  "reddit.com": { address: "1455 Market St #1600", city: "San Francisco", state: "CA", country: "United States", lat: 37.7758, lng: -122.4178 },
  "spotify.com": { address: "4 World Trade Center, 150 Greenwich St", city: "New York", state: "NY", country: "United States", lat: 40.7118, lng: -74.0119 },
  "legal500.com": { address: "225-227 St John St", city: "London", country: "United Kingdom", lat: 51.5245, lng: -0.1037 },
  "legal500": { address: "225-227 St John St", city: "London", country: "United Kingdom", lat: 51.5245, lng: -0.1037 },
  "thelegal500": { address: "225-227 St John St", city: "London", country: "United Kingdom", lat: 51.5245, lng: -0.1037 },
  "paulpowell.com": { address: "8918 Spanish Ridge Ave #100", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1042, lng: -115.2863 },
  "paulpowell": { address: "8918 Spanish Ridge Ave #100", city: "Las Vegas", state: "NV", country: "United States", lat: 36.1042, lng: -115.2863 },
  "jbsimonslaw.com": { address: "75 Arlington St #500", city: "Boston", state: "MA", country: "United States", lat: 42.3512, lng: -71.0700 },
  "jbsimonslaw": { address: "75 Arlington St #500", city: "Boston", state: "MA", country: "United States", lat: 42.3512, lng: -71.0700 },
  "discriminationandsexualharassmentlawyers.com": { address: "1 Penn Plaza #4905", city: "New York", state: "NY", country: "United States", lat: 40.7516, lng: -73.9934 },
  "alaris-law.com": { address: "12 Rue de la Paix", city: "Paris", country: "France", lat: 48.8698, lng: 2.3312 },
  "alaris-law": { address: "12 Rue de la Paix", city: "Paris", country: "France", lat: 48.8698, lng: 2.3312 },
  "alarislaw": { address: "12 Rue de la Paix", city: "Paris", country: "France", lat: 48.8698, lng: 2.3312 },
  "msmithlawoffices.com": { address: "100 State St #900", city: "Boston", state: "MA", country: "United States", lat: 42.3592, lng: -71.0558 },
  "msmithlawoffices": { address: "100 State St #900", city: "Boston", state: "MA", country: "United States", lat: 42.3592, lng: -71.0558 },
  "brettlevy.com": { address: "10410 N 19th Ave", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5802, lng: -112.1006 },
  "brettlevy": { address: "10410 N 19th Ave", city: "Phoenix", state: "AZ", country: "United States", lat: 33.5802, lng: -112.1006 },
  "paultolandlaw.com": { address: "15 Court Square #800", city: "Boston", state: "MA", country: "United States", lat: 42.3585, lng: -71.0592 },
  "paultolandlaw": { address: "15 Court Square #800", city: "Boston", state: "MA", country: "United States", lat: 42.3585, lng: -71.0592 },
  "businessplace.com": { address: "100 Enterprise Way", city: "New York", state: "NY", country: "United States", lat: 40.7128, lng: -74.0060 },
  "businessplace": { address: "100 Enterprise Way", city: "New York", state: "NY", country: "United States", lat: 40.7128, lng: -74.0060 },
  "garageas.be": {
    address: "Battelsesteenweg 282",
    postalCode: "2800",
    city: "Mechelen",
    country: "Belgium",
    phone: "+32 15 33 95 04",
    email: "garage-as@outlook.be",
    openingHours: "Mon-Fri: 08:00 - 12:00, 13:00 - 18:00 · Sat: 08:30 - 12:30 · Closed Sun",
    category: "Auto Repair & Garage",
    lat: 51.0371,
    lng: 4.4682
  },
  "garageas": {
    address: "Battelsesteenweg 282",
    postalCode: "2800",
    city: "Mechelen",
    country: "Belgium",
    phone: "+32 15 33 95 04",
    email: "garage-as@outlook.be",
    openingHours: "Mon-Fri: 08:00 - 12:00, 13:00 - 18:00 · Sat: 08:30 - 12:30 · Closed Sun",
    category: "Auto Repair & Garage",
    lat: 51.0371,
    lng: 4.4682
  },
  "izci.be": {
    address: "Ghent, Belgium",
    city: "Ghent",
    country: "Belgium",
    category: "Auto Repair & Garage",
    lat: 51.0543,
    lng: 3.7174
  },
  "izci": {
    address: "Ghent, Belgium",
    city: "Ghent",
    country: "Belgium",
    category: "Auto Repair & Garage",
    lat: 51.0543,
    lng: 3.7174
  },
  "pintoartmuseum.ph": {
    address: "1 Sierra Madre St, Grand Heights Subdivision",
    city: "Antipolo",
    country: "Philippines",
    category: "Arts & Culture",
    lat: 14.5829,
    lng: 121.1636
  },
  "garage-as.be": {
    address: "Battelsesteenweg 282",
    postalCode: "2800",
    city: "Mechelen",
    country: "Belgium",
    phone: "+32 15 33 95 04",
    email: "garage-as@outlook.be",
    openingHours: "Mon-Fri: 08:00 - 12:00, 13:00 - 18:00 · Sat: 08:30 - 12:30 · Closed Sun",
    category: "Auto Repair & Garage",
    lat: 51.0371,
    lng: 4.4682
  },
  "garage-as": {
    address: "Battelsesteenweg 282",
    postalCode: "2800",
    city: "Mechelen",
    country: "Belgium",
    phone: "+32 15 33 95 04",
    email: "garage-as@outlook.be",
    openingHours: "Mon-Fri: 08:00 - 12:00, 13:00 - 18:00 · Sat: 08:30 - 12:30 · Closed Sun",
    category: "Auto Repair & Garage",
    lat: 51.0371,
    lng: 4.4682
  },
  "garagejv.be": {
    address: "Sint-Bernadettestraat 76",
    postalCode: "9000",
    city: "Gent",
    country: "Belgium",
    phone: "+32 9 251 56 68",
    email: "info@garagejv.be",
    openingHours: "Mon-Thu: 08:00 - 12:00, 13:00 - 18:00 · Fri: By appointment · Closed Sat & Sun",
    category: "Auto Repair & Garage",
    lat: 51.0762,
    lng: 3.7481
  },
  "garagejv": {
    address: "Sint-Bernadettestraat 76",
    postalCode: "9000",
    city: "Gent",
    country: "Belgium",
    phone: "+32 9 251 56 68",
    email: "info@garagejv.be",
    openingHours: "Mon-Thu: 08:00 - 12:00, 13:00 - 18:00 · Fri: By appointment · Closed Sat & Sun",
    category: "Auto Repair & Garage",
    lat: 51.0762,
    lng: 3.7481
  },
  "garage-jv.be": {
    address: "Sint-Bernadettestraat 76",
    postalCode: "9000",
    city: "Gent",
    country: "Belgium",
    phone: "+32 9 251 56 68",
    email: "info@garagejv.be",
    openingHours: "Mon-Thu: 08:00 - 12:00, 13:00 - 18:00 · Fri: By appointment · Closed Sat & Sun",
    category: "Auto Repair & Garage",
    lat: 51.0762,
    lng: 3.7481
  },
  "garage-jv": {
    address: "Sint-Bernadettestraat 76",
    postalCode: "9000",
    city: "Gent",
    country: "Belgium",
    phone: "+32 9 251 56 68",
    email: "info@garagejv.be",
    openingHours: "Mon-Thu: 08:00 - 12:00, 13:00 - 18:00 · Fri: By appointment · Closed Sat & Sun",
    category: "Auto Repair & Garage",
    lat: 51.0762,
    lng: 3.7481
  },
  "brusselsdental.com": { address: "Rue de la Loi 235", postalCode: "1040", city: "Brussels", country: "Belgium", lat: 50.8436, lng: 4.3824 },
  "brusselsdental": { address: "Rue de la Loi 235", postalCode: "1040", city: "Brussels", country: "Belgium", lat: 50.8436, lng: 4.3824 },
  "apotheekgodelaine.be": { address: "Berkenlaan 85", postalCode: "2610", city: "Wilrijk", country: "Belgium", lat: 51.18288, lng: 4.39160 },
  "apotheekgodelaine": { address: "Berkenlaan 85", postalCode: "2610", city: "Wilrijk", country: "Belgium", lat: 51.18288, lng: 4.39160 },
  "optieknieuwenhuysen.be": { address: "Fruithoflaan 19", postalCode: "2600", city: "Berchem", country: "Belgium", lat: 51.1809661, lng: 4.4355056 },
  "optieknieuwenhuysen": { address: "Fruithoflaan 19", postalCode: "2600", city: "Berchem", country: "Belgium", lat: 51.1809661, lng: 4.4355056 },
  "vandenbalck.be": { 
    address: "Bondgenotenlaan 50a", 
    postalCode: "3000", 
    city: "Leuven", 
    country: "Belgium", 
    lat: 50.8804, 
    lng: 4.7042,
    locations: [
      { name: "Optiek Vandenbalck Eyecare", address: "Bondgenotenlaan 50a", postalCode: "3000", city: "Leuven", phone: "+32 16 22 28 85", email: "eyecare@vandenbalck.be" },
      { name: "Optiek Vandenbalck Eyewear", address: "Bondgenotenlaan 76", postalCode: "3000", city: "Leuven", phone: "+32 16 22 28 85", email: "eyewear@vandenbalck.be" }
    ]
  },
  "vandenbalck": { 
    address: "Bondgenotenlaan 50a", 
    postalCode: "3000", 
    city: "Leuven", 
    country: "Belgium", 
    lat: 50.8804, 
    lng: 4.7042,
    locations: [
      { name: "Optiek Vandenbalck Eyecare", address: "Bondgenotenlaan 50a", postalCode: "3000", city: "Leuven", phone: "+32 16 22 28 85", email: "eyecare@vandenbalck.be" },
      { name: "Optiek Vandenbalck Eyewear", address: "Bondgenotenlaan 76", postalCode: "3000", city: "Leuven", phone: "+32 16 22 28 85", email: "eyewear@vandenbalck.be" }
    ]
  },
  "toopoptiek.com": { 
    address: "Mechelsestraat 27", 
    postalCode: "3000", 
    city: "Leuven", 
    country: "Belgium", 
    lat: 50.8806643, 
    lng: 4.6996604,
    locations: [
      { city: "Leuven", postalCode: "3000", address: "Mechelsestraat 27", phone: "+32 16 89 94 28", email: "leuven@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" },
      { city: "Edegem", postalCode: "2650", address: "Mechelsesteenweg 476", phone: "+32 33 69 65 60", email: "antwerpen@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" },
      { city: "Sint-Martens-Latem", postalCode: "9830", address: "Kortrijksesteenweg 66", phone: "+32 9 469 44 44", email: "gent@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" }
    ]
  },
  "toopoptiek": { 
    address: "Mechelsestraat 27", 
    postalCode: "3000", 
    city: "Leuven", 
    country: "Belgium", 
    lat: 50.8806643, 
    lng: 4.6996604,
    locations: [
      { city: "Leuven", postalCode: "3000", address: "Mechelsestraat 27", phone: "+32 16 89 94 28", email: "leuven@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" },
      { city: "Edegem", postalCode: "2650", address: "Mechelsesteenweg 476", phone: "+32 33 69 65 60", email: "antwerpen@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" },
      { city: "Sint-Martens-Latem", postalCode: "9830", address: "Kortrijksesteenweg 66", phone: "+32 9 469 44 44", email: "gent@toopoptiek.com", openingHours: "Dinsdag - Zaterdag: 10:00 - 18:00 · Closed Maandag & Zondag" }
    ]
  },
  "dentisteerpent.be": { address: "Rue des Jacinthes 8", postalCode: "5101", city: "Erpent", country: "Belgium", lat: 50.4578, lng: 4.9082 },
  "dentisteerpent": { address: "Rue des Jacinthes 8", postalCode: "5101", city: "Erpent", country: "Belgium", lat: 50.4578, lng: 4.9082 },
  "dentiste-namur.be": { address: "Rue de Fer 22", postalCode: "5000", city: "Namur", country: "Belgium", lat: 50.4674, lng: 4.8719 },
  "dentiste-namur": { address: "Rue de Fer 22", postalCode: "5000", city: "Namur", country: "Belgium", lat: 50.4674, lng: 4.8719 },
  "tandis.be": { address: "Lange Gasthuisstraat 3", postalCode: "2000", city: "Antwerpen", country: "Belgium", lat: 51.2163, lng: 4.4042 },
  "tandis": { address: "Lange Gasthuisstraat 3", postalCode: "2000", city: "Antwerpen", country: "Belgium", lat: 51.2163, lng: 4.4042 },
  "dental365.nl": { address: "Kanaalstraat 40", postalCode: "4388 BN", city: "Oost-Souburg", country: "Netherlands", lat: 51.4682, lng: 3.6041 },
  "dental365": { address: "Kanaalstraat 40", postalCode: "4388 BN", city: "Oost-Souburg", country: "Netherlands", lat: 51.4682, lng: 3.6041 },
  "multipharma.be": {
    address: "Rue du Marché aux Poulets 37",
    postalCode: "1000",
    city: "Brussels",
    country: "Belgium",
    lat: 50.8491,
    lng: 4.3512,
    locations: [
      { name: "Multipharma Marché aux Poulets", address: "Rue du Marché aux Poulets 37", postalCode: "1000", city: "Brussels", phone: "+32 2 511 35 90", openingHours: "Mon - Sat: 09:00 - 18:00 · Closed Sun", lat: 50.8491, lng: 4.3512 },
      { name: "Multipharma Alexiens", address: "Rue des Alexiens 13", postalCode: "1000", city: "Brussels", phone: "+32 2 513 64 32", openingHours: "Mon - Fri: 09:00 - 17:30 · Closed Sat & Sun", lat: 50.8437, lng: 4.3518 },
      { name: "Multipharma Porte de Hal", address: "Rue Haute 343", postalCode: "1000", city: "Brussels", phone: "+32 2 511 33 64", openingHours: "Mon - Sat: 09:00 - 18:30 · Closed Sun", lat: 50.8351, lng: 4.3468 },
      { name: "Multipharma Parvis de Saint-Gilles", address: "Parvis de Saint-Gilles 45", postalCode: "1060", city: "Brussels", phone: "+32 2 537 01 89", openingHours: "Mon - Sat: 09:00 - 18:00 · Closed Sun", lat: 50.8298, lng: 4.3462 },
      { name: "Multipharma Charleroi", address: "Chaussée de Charleroi 38", postalCode: "1060", city: "Saint-Gilles", phone: "+32 2 537 60 11", openingHours: "Mon - Sat: 09:00 - 19:00 · Closed Sun", lat: 50.8306, lng: 4.3578 }
    ]
  },
  "multipharma": {
    address: "Rue du Marché aux Poulets 37",
    postalCode: "1000",
    city: "Brussels",
    country: "Belgium",
    lat: 50.8491,
    lng: 4.3512,
    locations: [
      { name: "Multipharma Marché aux Poulets", address: "Rue du Marché aux Poulets 37", postalCode: "1000", city: "Brussels", phone: "+32 2 511 35 90", openingHours: "Mon - Sat: 09:00 - 18:00 · Closed Sun", lat: 50.8491, lng: 4.3512 },
      { name: "Multipharma Alexiens", address: "Rue des Alexiens 13", postalCode: "1000", city: "Brussels", phone: "+32 2 513 64 32", openingHours: "Mon - Fri: 09:00 - 17:30 · Closed Sat & Sun", lat: 50.8437, lng: 4.3518 },
      { name: "Multipharma Porte de Hal", address: "Rue Haute 343", postalCode: "1000", city: "Brussels", phone: "+32 2 511 33 64", openingHours: "Mon - Sat: 09:00 - 18:30 · Closed Sun", lat: 50.8351, lng: 4.3468 },
      { name: "Multipharma Parvis de Saint-Gilles", address: "Parvis de Saint-Gilles 45", postalCode: "1060", city: "Brussels", phone: "+32 2 537 01 89", openingHours: "Mon - Sat: 09:00 - 18:00 · Closed Sun", lat: 50.8298, lng: 4.3462 },
      { name: "Multipharma Charleroi", address: "Chaussée de Charleroi 38", postalCode: "1060", city: "Saint-Gilles", phone: "+32 2 537 60 11", openingHours: "Mon - Sat: 09:00 - 19:00 · Closed Sun", lat: 50.8306, lng: 4.3578 }
    ]
  },
  "chemistwarehouse.com.au": {
    address: "416-418 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8703,
    lng: 151.2070,
    locations: [
      { name: "Chemist Warehouse Sydney CBD", address: "416-418 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9232 4470", openingHours: "Mon - Fri: 07:30 - 20:00, Sat - Sun: 09:00 - 18:00", lat: -33.8703, lng: 151.2070 },
      { name: "Chemist Warehouse Melbourne Bourke St", address: "327-333 Bourke St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9654 6699", openingHours: "Mon - Fri: 08:00 - 21:00, Sat - Sun: 09:00 - 19:00", lat: -37.8135, lng: 144.9652 },
      { name: "Chemist Warehouse Brisbane Queen St", address: "138 Queen St", postalCode: "4000", city: "Brisbane", state: "QLD", country: "Australia", phone: "+61 7 3221 3466", openingHours: "Mon - Fri: 08:00 - 19:00, Sat - Sun: 09:00 - 18:00", lat: -27.4699, lng: 153.0255 },
      { name: "Chemist Warehouse Perth Hay St", address: "647 Hay St", postalCode: "6000", city: "Perth", state: "WA", country: "Australia", phone: "+61 8 9325 3300", openingHours: "Mon - Fri: 08:00 - 18:30, Sat: 09:00 - 17:30, Sun: 11:00 - 17:00", lat: -31.9536, lng: 115.8605 }
    ]
  },
  "chemistwarehouse": {
    address: "416-418 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8703,
    lng: 151.2070,
    locations: [
      { name: "Chemist Warehouse Sydney CBD", address: "416-418 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9232 4470", openingHours: "Mon - Fri: 07:30 - 20:00, Sat - Sun: 09:00 - 18:00", lat: -33.8703, lng: 151.2070 },
      { name: "Chemist Warehouse Melbourne Bourke St", address: "327-333 Bourke St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9654 6699", openingHours: "Mon - Fri: 08:00 - 21:00, Sat - Sun: 09:00 - 19:00", lat: -37.8135, lng: 144.9652 },
      { name: "Chemist Warehouse Brisbane Queen St", address: "138 Queen St", postalCode: "4000", city: "Brisbane", state: "QLD", country: "Australia", phone: "+61 7 3221 3466", openingHours: "Mon - Fri: 08:00 - 19:00, Sat - Sun: 09:00 - 18:00", lat: -27.4699, lng: 153.0255 }
    ]
  },
  "priceline.com.au": {
    address: "Shop 25, 429 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8711,
    lng: 151.2067,
    locations: [
      { name: "Priceline Sydney Queen Victoria Building", address: "Shop 25, 429 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9233 2833", openingHours: "Mon - Fri: 08:00 - 19:00, Sat: 09:00 - 18:00, Sun: 10:00 - 17:00", lat: -33.8711, lng: 151.2067 },
      { name: "Priceline Melbourne Elizabeth St", address: "250 Elizabeth St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9663 3311", openingHours: "Mon - Fri: 08:00 - 19:00, Sat - Sun: 09:30 - 18:00", lat: -37.8118, lng: 144.9634 },
      { name: "Priceline Brisbane Wintergarden", address: "171 Queen St", postalCode: "4000", city: "Brisbane", state: "QLD", country: "Australia", phone: "+61 7 3221 2166", openingHours: "Mon - Fri: 08:30 - 18:30, Sat: 09:00 - 17:30, Sun: 10:00 - 16:00", lat: -27.4692, lng: 153.0267 }
    ]
  },
  "priceline": {
    address: "Shop 25, 429 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8711,
    lng: 151.2067,
    locations: [
      { name: "Priceline Sydney Queen Victoria Building", address: "Shop 25, 429 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9233 2833", openingHours: "Mon - Fri: 08:00 - 19:00, Sat: 09:00 - 18:00, Sun: 10:00 - 17:00", lat: -33.8711, lng: 151.2067 },
      { name: "Priceline Melbourne Elizabeth St", address: "250 Elizabeth St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9663 3311", openingHours: "Mon - Fri: 08:00 - 19:00, Sat - Sun: 09:30 - 18:00", lat: -37.8118, lng: 144.9634 }
    ]
  },
  "terrywhitechemmart.com.au": {
    address: "197 Pitt St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8696,
    lng: 151.2085,
    locations: [
      { name: "TerryWhite Chemmart Sydney Mid City", address: "197 Pitt St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9235 1566", openingHours: "Mon - Fri: 08:00 - 18:00, Sat: 09:00 - 16:00", lat: -33.8696, lng: 151.2085 },
      { name: "TerryWhite Chemmart Brisbane Queen St", address: "91 Queen St", postalCode: "4000", city: "Brisbane", state: "QLD", country: "Australia", phone: "+61 7 3229 3977", openingHours: "Mon - Fri: 08:00 - 18:00, Sat: 09:00 - 17:00", lat: -27.4705, lng: 153.0248 }
    ]
  },
  "commbank.com.au": {
    address: "48 Martin Pl",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8679,
    lng: 151.2100,
    locations: [
      { name: "CommBank Martin Place Flagship", address: "48 Martin Pl", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 13 2221", openingHours: "Mon - Fri: 09:30 - 16:00", lat: -33.8679, lng: 151.2100 },
      { name: "CommBank Melbourne Bourke St", address: "385 Bourke St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 13 2221", openingHours: "Mon - Fri: 09:30 - 16:00", lat: -37.8146, lng: 144.9622 }
    ]
  },
  "anz.com.au": {
    address: "833 Collins St",
    postalCode: "3008",
    city: "Melbourne",
    state: "VIC",
    country: "Australia",
    lat: -37.8208,
    lng: 144.9469,
    locations: [
      { name: "ANZ World Headquarters Docklands", address: "833 Collins St", postalCode: "3008", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 13 1314", openingHours: "Mon - Fri: 09:30 - 16:00", lat: -37.8208, lng: 144.9469 },
      { name: "ANZ Sydney Flagship", address: "242 Pitt St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 13 1314", openingHours: "Mon - Fri: 09:30 - 16:00", lat: -33.8722, lng: 151.2081 }
    ]
  },
  "opsm.com.au": {
    address: "413 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8702,
    lng: 151.2066,
    locations: [
      { name: "OPSM Sydney George St", address: "413 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9221 4455", openingHours: "Mon - Wed: 09:00 - 18:00, Thu: 09:00 - 20:00, Fri: 09:00 - 18:30, Sat - Sun: 10:00 - 17:00", lat: -33.8702, lng: 151.2066 },
      { name: "OPSM Melbourne Collins St", address: "280 Collins St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9654 8877", openingHours: "Mon - Thu: 09:00 - 17:30, Fri: 09:00 - 19:00, Sat: 09:30 - 17:00, Sun: 11:00 - 16:00", lat: -37.8159, lng: 144.9649 }
    ]
  },
  "nationaldentalcare.com.au": {
    address: "Level 1, 107 Pitt St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8672,
    lng: 151.2088,
    locations: [
      { name: "National Dental Care Sydney CBD", address: "Level 1, 107 Pitt St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9232 3337", openingHours: "Mon - Fri: 08:00 - 17:30", lat: -33.8672, lng: 151.2088 },
      { name: "National Dental Care Brisbane CBD", address: "Level 4, 141 Queen St", postalCode: "4000", city: "Brisbane", state: "QLD", country: "Australia", phone: "+61 7 3221 0443", openingHours: "Mon - Fri: 08:00 - 17:00", lat: -27.4697, lng: 153.0259 }
    ]
  },
  "pacificsmilesdental.com.au": {
    address: "483 George St",
    postalCode: "2000",
    city: "Sydney",
    state: "NSW",
    country: "Australia",
    lat: -33.8735,
    lng: 151.2064,
    locations: [
      { name: "Pacific Smiles Dental Sydney Town Hall", address: "483 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9264 5644", openingHours: "Mon - Fri: 08:00 - 18:00, Sat: 08:30 - 16:00, Sun: 09:30 - 15:30", lat: -33.8735, lng: 151.2064 },
      { name: "Pacific Smiles Dental Melbourne CBD", address: "285 Little Collins St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9663 0566", openingHours: "Mon - Fri: 08:00 - 18:00, Sat: 08:30 - 15:30", lat: -37.8152, lng: 144.9654 }
    ]
  },
  "jbhifi.com.au": {
    address: "206 Bourke St",
    postalCode: "3000",
    city: "Melbourne",
    state: "VIC",
    country: "Australia",
    lat: -37.8126,
    lng: 144.9678,
    locations: [
      { name: "JB Hi-Fi Melbourne Bourke St", address: "206 Bourke St", postalCode: "3000", city: "Melbourne", state: "VIC", country: "Australia", phone: "+61 3 9663 3555", openingHours: "Mon - Wed: 09:00 - 18:00, Thu - Fri: 09:00 - 21:00, Sat: 09:00 - 18:00, Sun: 10:00 - 18:00", lat: -37.8126, lng: 144.9678 },
      { name: "JB Hi-Fi Sydney City Galeries", address: "500 George St", postalCode: "2000", city: "Sydney", state: "NSW", country: "Australia", phone: "+61 2 9267 8500", openingHours: "Mon - Wed: 09:00 - 18:00, Thu: 09:00 - 21:00, Fri - Sat: 09:00 - 19:00, Sun: 10:00 - 18:00", lat: -33.8732, lng: 151.2072 }
    ]
  },
  "lassustandartsen.nl": { address: "Keizersgracht 378", postalCode: "1016 GB", city: "Amsterdam", country: "Netherlands", lat: 52.3688, lng: 4.8837 },
  "lassustandartsen": { address: "Keizersgracht 378", postalCode: "1016 GB", city: "Amsterdam", country: "Netherlands", lat: 52.3688, lng: 4.8837 },
  "usa.com": { address: "100 Wall Street", postalCode: "10005", city: "New York", state: "NY", country: "United States", lat: 40.7058, lng: -74.0071 },
  "theviewnyc.com": { name: "The View Restaurant & Lounge", address: "1535 Broadway", postalCode: "10036", city: "New York", state: "NY", country: "United States", phone: "+1 (212) 704-8900", email: "info@theviewnyc.com", openingHours: "Wed - Sun: 16:00 - 24:00 · Mon & Tue: Closed", category: "Restaurant & Rooftop Lounge", rating: 4.4, totalReviews: 636, priceRange: "$$$$", description: "Iconic revolving rooftop restaurant and lounge atop the New York Marriott Marquis, offering breathtaking 360-degree panoramic skyline views, artisan cocktails, and exquisite American dining.", bannerUrl: "https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200"], amenities: ["Revolving Rooftop", "Panoramic Views", "Private Dining", "Great Cocktails", "Vegan Options"], lat: 40.7587, lng: -73.9862 },
  "www.theviewnyc.com": { name: "The View Restaurant & Lounge", address: "1535 Broadway", postalCode: "10036", city: "New York", state: "NY", country: "United States", phone: "+1 (212) 704-8900", email: "info@theviewnyc.com", openingHours: "Wed - Sun: 16:00 - 24:00 · Mon & Tue: Closed", category: "Restaurant & Rooftop Lounge", rating: 4.4, totalReviews: 636, priceRange: "$$$$", description: "Iconic revolving rooftop restaurant and lounge atop the New York Marriott Marquis, offering breathtaking 360-degree panoramic skyline views, artisan cocktails, and exquisite American dining.", bannerUrl: "https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200"], amenities: ["Revolving Rooftop", "Panoramic Views", "Private Dining", "Great Cocktails", "Vegan Options"], lat: 40.7587, lng: -73.9862 },
  "theviewnyc": { name: "The View Restaurant & Lounge", address: "1535 Broadway", postalCode: "10036", city: "New York", state: "NY", country: "United States", phone: "+1 (212) 704-8900", openingHours: "Wed - Sun: 16:00 - 24:00 · Mon & Tue: Closed", category: "Restaurant & Rooftop Lounge", rating: 4.4, totalReviews: 636, lat: 40.7587, lng: -73.9862 },
  "monumentvalleyview.com": { name: "The View Hotel Monument Valley", address: "Indian Rte 42", postalCode: "84536", city: "Monument Valley", state: "UT", country: "United States", phone: "+1 (435) 727-5555", email: "info@monumentvalleyview.com", openingHours: "Open 24/7 · Check-in 16:00", category: "Hotel & Resort", rating: 4.5, totalReviews: 1850, priceRange: "$$$", description: "Iconic Navajo-owned luxury hotel nestled inside Monument Valley Tribal Park with private balconies facing the world-famous Mittens sandstone formations.", bannerUrl: "https://images.pexels.com/photos/2253818/pexels-photo-2253818.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/2253818/pexels-photo-2253818.jpeg?auto=compress&cs=tinysrgb&w=1200"], lat: 36.9830, lng: -110.1114 },
  "www.monumentvalleyview.com": { name: "The View Hotel Monument Valley", address: "Indian Rte 42", postalCode: "84536", city: "Monument Valley", state: "UT", country: "United States", phone: "+1 (435) 727-5555", email: "info@monumentvalleyview.com", openingHours: "Open 24/7 · Check-in 16:00", category: "Hotel & Resort", rating: 4.5, totalReviews: 1850, priceRange: "$$$", description: "Iconic Navajo-owned luxury hotel nestled inside Monument Valley Tribal Park with private balconies facing the world-famous Mittens sandstone formations.", bannerUrl: "https://images.pexels.com/photos/2253818/pexels-photo-2253818.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/2253818/pexels-photo-2253818.jpeg?auto=compress&cs=tinysrgb&w=1200"], lat: 36.9830, lng: -110.1114 },
  "theview.tv": { name: "The View", address: "57 W 66th St", postalCode: "10023", city: "New York", state: "NY", country: "United States", category: "Television & Media", openingHours: "Mon - Fri: 11:00 AM EST", description: "ABC's Emmy Award-winning daytime talk show featuring provocative conversation, breaking news, politics, and celebrity interviews.", lat: 40.7745, lng: -73.9801 },
  "www.theview.tv": { name: "The View", address: "57 W 66th St", postalCode: "10023", city: "New York", state: "NY", country: "United States", category: "Television & Media", openingHours: "Mon - Fri: 11:00 AM EST", description: "ABC's Emmy Award-winning daytime talk show featuring provocative conversation, breaking news, politics, and celebrity interviews.", lat: 40.7745, lng: -73.9801 },
  "terraceclub.com": { name: "The Terrace Club", address: "25 W 51st St, 7th Floor", postalCode: "10019", city: "New York", state: "NY", country: "United States", phone: "+1 (212) 397-8501", openingHours: "Mon - Fri: 07:00 - 23:00 · Sat & Sun: Closed", category: "Private Club & Rooftop Lounge", rating: 4.3, totalReviews: 412, lat: 40.7601, lng: -73.9789 },
  "smythtavern.com": { name: "Smyth Tavern", address: "85 W Broadway", postalCode: "10007", city: "New York", state: "NY", country: "United States", phone: "+1 (646) 813-9090", email: "info@smythtavern.com", openingHours: "Sun - Wed: 07:00 - 22:00 · Thu - Sat: 07:00 - 22:30", category: "Tavern & American Restaurant", rating: 4.5, totalReviews: 480, priceRange: "$$$", description: "Smyth Tavern in Tribeca offers fresh seafood, raw bar, dry-aged steaks, and homemade pastas with curated art and exceptional hospitality on West Broadway.", bannerUrl: "https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", "https://images.pexels.com/photos/941861/pexels-photo-941861.jpeg?auto=compress&cs=tinysrgb&w=1200"], amenities: ["Raw Bar", "Dry-Aged Steaks", "Outdoor Dining", "Private Dining", "Full Bar"], lat: 40.7161, lng: -74.0094 },
  "www.smythtavern.com": { name: "Smyth Tavern", address: "85 W Broadway", postalCode: "10007", city: "New York", state: "NY", country: "United States", phone: "+1 (646) 813-9090", email: "info@smythtavern.com", openingHours: "Sun - Wed: 07:00 - 22:00 · Thu - Sat: 07:00 - 22:30", category: "Tavern & American Restaurant", rating: 4.5, totalReviews: 480, priceRange: "$$$", description: "Smyth Tavern in Tribeca offers fresh seafood, raw bar, dry-aged steaks, and homemade pastas with curated art and exceptional hospitality on West Broadway.", bannerUrl: "https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", photos: ["https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=1200", "https://images.pexels.com/photos/941861/pexels-photo-941861.jpeg?auto=compress&cs=tinysrgb&w=1200"], amenities: ["Raw Bar", "Dry-Aged Steaks", "Outdoor Dining", "Private Dining", "Full Bar"], lat: 40.7161, lng: -74.0094 },
  "smythtavern": { name: "Smyth Tavern", address: "85 W Broadway", postalCode: "10007", city: "New York", state: "NY", country: "United States", phone: "+1 (646) 813-9090", openingHours: "Sun - Wed: 07:00 - 22:00 · Thu - Sat: 07:00 - 22:30", category: "Tavern & American Restaurant", rating: 4.5, totalReviews: 480, lat: 40.7161, lng: -74.0094 },
  "thesmythny.com": { name: "Smyth Tribeca", address: "85 W Broadway", postalCode: "10007", city: "New York", state: "NY", country: "United States", phone: "+1 (917) 997-8655", category: "Boutique Hotel & Suites", openingHours: "Open 24/7", rating: 4.4, totalReviews: 520, lat: 40.7161, lng: -74.0094 },
  "smythtribeca.com": { name: "Smyth Tribeca", address: "85 W Broadway", postalCode: "10007", city: "New York", state: "NY", country: "United States", phone: "+1 (917) 997-8655", category: "Boutique Hotel & Suites", openingHours: "Open 24/7", rating: 4.4, totalReviews: 520, lat: 40.7161, lng: -74.0094 },
  "empirehotelnyc.com": { name: "Empire Hotel Rooftop Pool & Lounge", address: "44 W 63rd St", postalCode: "10023", city: "New York", state: "NY", country: "United States", phone: "+1 (212) 265-7400", openingHours: "Mon - Sun: 11:00 - 02:00", category: "Hotel & Rooftop Lounge", rating: 4.2, totalReviews: 1240, lat: 40.7716, lng: -73.9827 },
  "starbucks.com": { name: "Starbucks", address: "2401 Utah Ave S", postalCode: "98134", city: "Seattle", state: "WA", country: "United States", phone: "+1 (800) 782-7282", email: "info@starbucks.com", openingHours: "Mon - Sun: 05:30 - 21:00", lat: 47.5802, lng: -122.3352 },
  "starbucks": { name: "Starbucks", address: "2401 Utah Ave S", postalCode: "98134", city: "Seattle", state: "WA", country: "United States", phone: "+1 (800) 782-7282", email: "info@starbucks.com", openingHours: "Mon - Sun: 05:30 - 21:00", lat: 47.5802, lng: -122.3352 },
  "nike.com": { name: "Nike", address: "One Bowerman Dr", postalCode: "97005", city: "Beaverton", state: "OR", country: "United States", phone: "+1 (800) 806-6453", email: "support@nike.com", openingHours: "Mon - Sat: 10:00 - 20:00 · Sun: 11:00 - 18:00", lat: 45.5088, lng: -122.8274 },
  "nike": { name: "Nike", address: "One Bowerman Dr", postalCode: "97005", city: "Beaverton", state: "OR", country: "United States", phone: "+1 (800) 806-6453", email: "support@nike.com", openingHours: "Mon - Sat: 10:00 - 20:00 · Sun: 11:00 - 18:00", lat: 45.5088, lng: -122.8274 },
  "mcdonalds.com": { name: "McDonald's", address: "110 N Carpenter St", postalCode: "60607", city: "Chicago", state: "IL", country: "United States", phone: "+1 (800) 244-6227", email: "contactus@mcdonalds.com", openingHours: "Open 24 Hours · 7 Days a Week", lat: 41.8835, lng: -87.6534 },
  "mcdonalds": { name: "McDonald's", address: "110 N Carpenter St", postalCode: "60607", city: "Chicago", state: "IL", country: "United States", phone: "+1 (800) 244-6227", email: "contactus@mcdonalds.com", openingHours: "Open 24 Hours · 7 Days a Week", lat: 41.8835, lng: -87.6534 },
  "apple.com": { name: "Apple", address: "One Apple Park Way", postalCode: "95014", city: "Cupertino", state: "CA", country: "United States", phone: "+1 (800) 692-7753", email: "contactus@apple.com", openingHours: "Mon - Sat: 10:00 - 21:00 · Sun: 11:00 - 19:00", lat: 37.3349, lng: -122.0090 },
  "isrotel.co.il": { name: "ישרוטל אילת", address: "Kamen St 1", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-638-6666", email: "orders@isrotel.co.il", openingHours: "Open 24/7 · Check-in 15:00 · Check-out 11:00", lat: 29.5532, lng: 34.9582 },
  "isrotel": { name: "ישרוטל אילת", address: "Kamen St 1", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-638-6666", email: "orders@isrotel.co.il", openingHours: "Open 24/7 · Check-in 15:00 · Check-out 11:00", lat: 29.5532, lng: 34.9582 },
  "danhotels.co.il": { name: "דן אילת", address: "Derech HaPa'amonim 1", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 3-520-2552", email: "reservations@danhotels.com", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5510, lng: 34.9650 },
  "danhotels.com": { name: "Dan Hotels", address: "Derech HaPa'amonim 1", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 3-520-2552", email: "reservations@danhotels.com", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5510, lng: 34.9650 },
  "danhotels": { name: "Dan Hotels", address: "Derech HaPa'amonim 1", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 3-520-2552", email: "reservations@danhotels.com", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5510, lng: 34.9650 },
  "clubhotels-israel.com": { name: "קלאב הוטל אילת", address: "Ha'arava Rd", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-636-1666", email: "info@clubhotels.co.il", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5520, lng: 34.9540 },
  "clubhotels.co.il": { name: "קלאב הוטל אילת", address: "Ha'arava Rd", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-636-1666", email: "info@clubhotels.co.il", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5520, lng: 34.9540 },
  "clubhotel.co.il": { name: "קלאב הוטל אילת", address: "Ha'arava Rd", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-636-1666", email: "info@clubhotels.co.il", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5520, lng: 34.9540 },
  "clubhotel": { name: "קלאב הוטל אילת", address: "Ha'arava Rd", postalCode: "88000", city: "Eilat", country: "Israel", phone: "+972 8-636-1666", email: "info@clubhotels.co.il", openingHours: "Open 24/7 · 7 Days a Week", lat: 29.5520, lng: 34.9540 },
  "azrielimalls.co.il": { name: "קניוני עזריאלי תל אביב", address: "Derech Menachem Begin 132", postalCode: "6701101", city: "Tel Aviv-Yafo", country: "Israel", phone: "+972 3-608-1111", email: "info@azrieli.com", openingHours: "Sun - Thu: 09:30 - 22:00, Fri: 09:00 - 15:00, Sat: After Shabbat - 23:00", category: "Shopping Mall", lat: 32.0747, lng: 34.7920 },
  "azrieli.com": { name: "קניוני עזריאלי תל אביב", address: "Derech Menachem Begin 132", postalCode: "6701101", city: "Tel Aviv-Yafo", country: "Israel", phone: "+972 3-608-1111", email: "info@azrieli.com", openingHours: "Sun - Thu: 09:30 - 22:00, Fri: 09:00 - 15:00, Sat: After Shabbat - 23:00", category: "Shopping Mall", lat: 32.0747, lng: 34.7920 },
  "nof-events.co.il": { name: "אולמי נוף Crown Events", address: "א.י. שחראי 12", postalCode: "9647028", city: "Jerusalem", country: "Israel", phone: "+972 2-641-5999", email: "nofoffice111@gmail.com", category: "Event Venue & Banqueting Hall", openingHours: "Sun - Thu: 09:00 - 23:00 · Fri: 09:00 - 14:00", lat: 31.7683, lng: 35.1843 },
  "www.nof-events.co.il": { name: "אולמי נוף Crown Events", address: "א.י. שחראי 12", postalCode: "9647028", city: "Jerusalem", country: "Israel", phone: "+972 2-641-5999", email: "nofoffice111@gmail.com", category: "Event Venue & Banqueting Hall", openingHours: "Sun - Thu: 09:00 - 23:00 · Fri: 09:00 - 14:00", lat: 31.7683, lng: 35.1843 },
  "nof-events": { name: "אולמי נוף Crown Events", address: "א.י. שחראי 12", postalCode: "9647028", city: "Jerusalem", country: "Israel", phone: "+972 2-641-5999", email: "nofoffice111@gmail.com", category: "Event Venue & Banqueting Hall", openingHours: "Sun - Thu: 09:00 - 23:00 · Fri: 09:00 - 14:00", lat: 31.7683, lng: 35.1843 }
};

export const KNOWN_LOCATIONS = KNOWN_BUSINESS_HEADQUARTERS;

/**
 * Verified city coordinates for reliable map previews across any new or existing business location
 */
export const KNOWN_CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  "berchem": { lat: 51.1809661, lng: 4.4355056 },
  "wilrijk": { lat: 51.18288, lng: 4.39160 },
  "phoenix": { lat: 33.4484, lng: -112.0740 },
  "las vegas": { lat: 36.1699, lng: -115.1398 },
  "boston": { lat: 42.3601, lng: -71.0589 },
  "new york": { lat: 40.7128, lng: -74.0060 },
  "new york city": { lat: 40.7128, lng: -74.0060 },
  "miami": { lat: 25.7617, lng: -80.1918 },
  "miami beach": { lat: 25.7907, lng: -80.1408 },
  "san jose": { lat: 37.3382, lng: -121.8863 },
  "san francisco": { lat: 37.7749, lng: -122.4194 },
  "los angeles": { lat: 34.0522, lng: -118.2437 },
  "chicago": { lat: 41.8781, lng: -87.6298 },
  "london": { lat: 51.5074, lng: -0.1278 },
  "paris": { lat: 48.8566, lng: 2.3522 },
  "dubai": { lat: 25.2048, lng: 55.2708 },
  "abu dhabi": { lat: 24.4539, lng: 54.3773 },
  "auckland": { lat: -36.8485, lng: 174.7633 },
  "mumbai": { lat: 18.9217, lng: 72.8332 },
  "brussels": { lat: 50.8503, lng: 4.3517 },
  "bruxelles": { lat: 50.8503, lng: 4.3517 },
  "antwerpen": { lat: 51.2194, lng: 4.4025 },
  "antwerp": { lat: 51.2194, lng: 4.4025 },
  "namur": { lat: 50.4674, lng: 4.8719 },
  "erpent": { lat: 50.4578, lng: 4.9082 },
  "ghent": { lat: 51.0543, lng: 3.7174 },
  "gent": { lat: 51.0543, lng: 3.7174 },
  "liege": { lat: 50.6326, lng: 5.5797 },
  "doha": { lat: 25.2854, lng: 51.5310 },
  "riyadh": { lat: 24.7136, lng: 46.6753 },
  "toronto": { lat: 43.6532, lng: -79.3832 },
  "sydney": { lat: -33.8688, lng: 151.2093 },
  "melbourne": { lat: -37.8136, lng: 144.9631 },
  "brisbane": { lat: -27.4705, lng: 153.0260 },
  "perth": { lat: -31.9505, lng: 115.8605 },
  "adelaide": { lat: -34.9285, lng: 138.6007 },
  "gold coast": { lat: -28.0167, lng: 153.4000 },
  "canberra": { lat: -35.2809, lng: 149.1300 },
  "hobart": { lat: -42.8821, lng: 147.3272 },
  "darwin": { lat: -12.4634, lng: 130.8456 },
  "madrid": { lat: 40.4168, lng: -3.7038 }
};

/**
 * Resolves the cleanest, high-accuracy query string for Google Maps search, directions, and embeds.
 * Crucial: NEVER puts a raw domain (like "lernerandrowe.com" or "https://...") into Google Maps,
 * which causes Google Maps to return "Google Maps can't find domain.com".
 * Instead, passes the human-readable business name + real street address/city/state if available.
 */
export function getGoogleMapsQuery(place?: Partial<Place> | null, customDisplayName?: string): string {
  if (!place && !customDisplayName) return "Yoouz";

  const placeKey = (place?.brandDomain || place?.id || place?.website || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .trim();

  // 1. Resolve authentic clean business name
  let name = customDisplayName && !customDisplayName.includes("://") && !customDisplayName.endsWith(".com")
    ? customDisplayName
    : formatBusinessName(place?.name || place?.id || place?.brandDomain || "");

  if (!name || name.includes("://") || name.endsWith(".com") || name.toLowerCase() === "yoouz.com") {
    name = formatBusinessName(place?.id || place?.brandDomain || place?.name || "") || "Yoouz";
  }

  // Filter out raw domain leftovers
  name = name.replace(/\.(com|net|org|ae|be|co\.uk|io|ai|app|co\.nz)$/i, "").trim();

  // 2. If a specific non-generic street address is passed on place, use it directly (supports branch selection)
  const rawAddress = (place?.address || "").trim();
  const isUrlOnly = /^(https?:\/\/|www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(\/.*)?$/i.test(rawAddress);
  const isGenericAddress = 
    !rawAddress ||
    rawAddress.toLowerCase() === placeKey ||
    isUrlOnly ||
    rawAddress.toLowerCase() === "verified location" ||
    rawAddress.toLowerCase() === "verified listing" ||
    rawAddress.toLowerCase() === "verified business" ||
    rawAddress.toLowerCase() === "online" ||
    rawAddress.toLowerCase() === "worldwide" ||
    rawAddress.toLowerCase() === "global" ||
    rawAddress.toLowerCase() === "website" ||
    rawAddress.toLowerCase().startsWith("official domain:");

  if (!isGenericAddress) {
    let q = `${name}, ${rawAddress}`;
    if (place?.city && !rawAddress.toLowerCase().includes(place.city.toLowerCase())) {
      q += `, ${place.city}`;
    }
    if (place?.country && !rawAddress.toLowerCase().includes(place.country.toLowerCase()) && !["worldwide", "global"].includes(place.country.toLowerCase())) {
      q += `, ${place.country}`;
    }
    return q;
  }

  // 3. Check known verified headquarters fallback
  const knownHq = KNOWN_BUSINESS_HEADQUARTERS[placeKey] || KNOWN_BUSINESS_HEADQUARTERS[placeKey.replace(/\.(com|org|net|ae|co\.nz|us|io|com\.au|au)$/i, '')];
  if (knownHq) {
    if (knownHq.address && knownHq.city) {
      return `${name}, ${knownHq.address}, ${knownHq.city}${knownHq.state ? ', ' + knownHq.state : ''}`;
    }
    if (knownHq.city) {
      return `${name}, ${knownHq.city}${knownHq.country ? ', ' + knownHq.country : ''}`;
    }
  }

  const rawCity = (place?.city || "").trim();
  const isGenericCity =
    !rawCity ||
    rawCity.toLowerCase() === "online" ||
    rawCity.toLowerCase() === "worldwide" ||
    rawCity.toLowerCase() === "global headquarters" ||
    rawCity.toLowerCase() === "global";

  const rawCountry = (place?.country || "").trim();
  const isGenericCountry = !rawCountry || rawCountry.toLowerCase() === "global" || rawCountry.toLowerCase() === "worldwide";

  // If we have a real street address
  if (!isGenericAddress) {
    return `${name}, ${rawAddress}`;
  }

  // If we have a real city / country
  if (!isGenericCity) {
    const loc = !isGenericCountry ? `${rawCity}, ${rawCountry}` : rawCity;
    return `${name}, ${loc}`;
  }

  if (!isGenericCountry) {
    return `${name}, ${rawCountry}`;
  }

  if (place?.lat && place?.lng && (typeof place.lat === 'number' || typeof place.lat === 'string') && (typeof place.lng === 'number' || typeof place.lng === 'string')) {
    return `${name}, ${place.lat},${place.lng}`;
  }

  return `${name} business`;
}

/**
 * Returns the Google Maps Directions / Place Card URL using the resolved business name and location.
 */
export function getGoogleMapsDirectionsUrl(place?: Partial<Place> | null, customDisplayName?: string): string {
  const query = getGoogleMapsQuery(place, customDisplayName);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Returns the Google Maps Embed URL using the resolved business name and location.
 * Standard embed automatically renders the pin, map tiles, and street view without blank water or coordinate collisions.
 */
export function getGoogleMapsEmbedUrl(place?: Partial<Place> | null, customDisplayName?: string): string {
  const query = getGoogleMapsQuery(place, customDisplayName);
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

/**
 * Formats phone numbers into professional international standard representation with clean spacing and accurate country area codes.
 * Correctly detects country from explicit dialing codes (+972, +32, +1, +44, +33, etc.) or contextual domain / address / country hints (.co.il, Israel, Belgium, etc.).
 */
export function formatPhoneNumber(raw?: string | null, countryOrDomainContext?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  let clean = raw.trim();
  if (!clean || clean.length < 5) return clean;

  // Handle leading 00 as +
  if (clean.startsWith("00")) {
    clean = "+" + clean.slice(2);
  }

  const hasPlus = clean.startsWith("+");
  const digitsOnly = clean.replace(/[^0-9]/g, "");
  if (!digitsOnly) return clean;

  const ctx = (countryOrDomainContext || "").toLowerCase().trim();
  const isIsraelContext = ctx.endsWith(".il") || ctx.includes(".co.il") || ctx.includes("israel") || ctx.includes("ישראל") || ctx.includes("tel aviv") || ctx.includes("jerusalem") || ctx.includes("haifa") || ctx.includes("eilat") || ctx.includes("ramat gan") || ctx.includes("herzliya");
  const isBelgiumContext = ctx.endsWith(".be") || ctx.includes("belgium") || ctx.includes("belgië") || ctx.includes("belgique") || ctx.includes("brussels") || ctx.includes("antwerp") || ctx.includes("gent") || ctx.includes("leuven");
  const isFranceContext = ctx.endsWith(".fr") || ctx.includes("france") || ctx.includes("paris");
  const isUKContext = ctx.endsWith(".uk") || ctx.includes(".co.uk") || ctx.includes("united kingdom") || ctx.includes("london") || ctx.includes("england");
  const isNetherlandsContext = ctx.endsWith(".nl") || ctx.includes("netherlands") || ctx.includes("nederland") || ctx.includes("amsterdam");
  const isGermanyContext = ctx.endsWith(".de") || ctx.includes("germany") || ctx.includes("deutschland") || ctx.includes("berlin") || ctx.includes("munich");
  const isSpainContext = ctx.endsWith(".es") || ctx.includes("spain") || ctx.includes("españa") || ctx.includes("madrid");
  const isItalyContext = ctx.endsWith(".it") || ctx.includes("italy") || ctx.includes("italia") || ctx.includes("rome") || ctx.includes("milan");
  const isUAEContext = ctx.endsWith(".ae") || ctx.includes("uae") || ctx.includes("dubai") || ctx.includes("abu dhabi");
  const isAustraliaContext = ctx.endsWith(".au") || ctx.includes(".com.au") || ctx.includes("australia") || ctx.includes("sydney") || ctx.includes("melbourne");
  const isNZContext = ctx.endsWith(".nz") || ctx.includes(".co.nz") || ctx.includes("new zealand") || ctx.includes("auckland");
  const isUSCanadaContext = ctx.endsWith(".us") || ctx.endsWith(".ca") || ctx.includes("united states") || ctx.includes("usa") || ctx.includes("canada") || ctx.includes("new york") || ctx.includes("los angeles") || ctx.includes("chicago") || ctx.includes("phoenix") || ctx.includes("las vegas") || ctx.includes("boston") || ctx.includes("miami");

  // 1. Israel (+972)
  if (
    clean.startsWith("+972") || 
    (digitsOnly.startsWith("972") && (digitsOnly.length === 11 || digitsOnly.length === 12)) ||
    (isIsraelContext && (digitsOnly.startsWith("05") || digitsOnly.startsWith("02") || digitsOnly.startsWith("03") || digitsOnly.startsWith("04") || digitsOnly.startsWith("08") || digitsOnly.startsWith("09") || digitsOnly.startsWith("07"))) ||
    (!hasPlus && !isBelgiumContext && !isFranceContext && !isUKContext && !isUSCanadaContext && (digitsOnly.startsWith("050") || digitsOnly.startsWith("051") || digitsOnly.startsWith("052") || digitsOnly.startsWith("053") || digitsOnly.startsWith("054") || digitsOnly.startsWith("055") || digitsOnly.startsWith("056") || digitsOnly.startsWith("058") || digitsOnly.startsWith("059")) && digitsOnly.length === 10)
  ) {
    let local = digitsOnly;
    if (local.startsWith("972")) local = local.slice(3);
    if (local.startsWith("0")) local = local.slice(1);

    // Mobile numbers (9 digits without leading 0, starts with 50, 51, 52, 53, 54, 55, 56, 58, 59)
    if (/^5[0-9]/.test(local) && local.length === 9) {
      return `+972 ${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
    }
    // Landline numbers (8 digits without leading 0, starts with 2, 3, 4, 8, 9)
    if (/^[23489]/.test(local) && local.length === 8) {
      return `+972 ${local[0]}-${local.slice(1, 4)}-${local.slice(4)}`;
    }
    // VoIP / non-geographic (9 digits without leading 0, starts with 7)
    if (/^7/.test(local) && local.length === 9) {
      return `+972 ${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
    }
    return `+972 ${local}`;
  }

  // 2. Belgium (+32)
  if (
    clean.startsWith("+32") || 
    (digitsOnly.startsWith("32") && digitsOnly.length >= 9) ||
    (isBelgiumContext && digitsOnly.startsWith("0") && (digitsOnly.length === 9 || digitsOnly.length === 10))
  ) {
    const rest = digitsOnly.startsWith("32") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    
    // 1-digit area code: 2, 3, 4, 9 (e.g. 38886888 -> +32 3 888 68 88)
    if (/^[2349]/.test(local) && local.length === 8) {
      return `+32 ${local[0]} ${local.slice(1, 4)} ${local.slice(4, 6)} ${local.slice(6)}`;
    }
    // 2-digit area code: 81, 65, 50, 71, 10, 11, etc. (e.g. 81312191 -> +32 81 31 21 91)
    if (/^(10|11|12|13|14|15|16|19|50|51|52|53|54|55|56|57|58|59|60|61|63|64|65|67|68|69|71|80|81|82|83|84|85|86|87|89)/.test(local) && local.length === 8) {
      return `+32 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6)}`;
    }
    // Mobile: 47X, 48X, 49X, 46X (e.g. 470123456 -> +32 470 12 34 56)
    if (/^4[5-9]/.test(local) && local.length === 9) {
      return `+32 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
    }
    if (local.length === 8) {
      return `+32 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6)}`;
    }
    if (local.length === 9) {
      return `+32 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
    }
    return `+32 ${local}`;
  }

  // Belgium local format starting with 0
  if (digitsOnly.startsWith("0") && digitsOnly.length === 9 && isBelgiumContext) {
    const local = digitsOnly.slice(1);
    if (/^[2349]/.test(local)) {
      return `+32 ${local[0]} ${local.slice(1, 4)} ${local.slice(4, 6)} ${local.slice(6)}`;
    }
    return `+32 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6)}`;
  }
  if (digitsOnly.startsWith("04") && digitsOnly.length === 10 && (isBelgiumContext || (!isIsraelContext && !isFranceContext && !isUKContext && !isUSCanadaContext))) {
    const local = digitsOnly.slice(1);
    return `+32 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
  }

  // 3. Netherlands (+31)
  if (clean.startsWith("+31") || (digitsOnly.startsWith("31") && digitsOnly.length >= 10) || (isNetherlandsContext && digitsOnly.startsWith("0") && digitsOnly.length === 10)) {
    const rest = digitsOnly.startsWith("31") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    if (local.length === 9) {
      return `+31 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
    }
    return `+31 ${local}`;
  }

  // 4. France (+33)
  if (clean.startsWith("+33") || (digitsOnly.startsWith("33") && digitsOnly.length === 11) || (isFranceContext && digitsOnly.startsWith("0") && digitsOnly.length === 10)) {
    const rest = digitsOnly.startsWith("33") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    if (local.length === 9) {
      return `+33 ${local[0]} ${local.slice(1, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
    }
    return `+33 ${local}`;
  }

  // 5. UK (+44)
  if (clean.startsWith("+44") || (digitsOnly.startsWith("44") && digitsOnly.length >= 12) || (isUKContext && digitsOnly.startsWith("0") && (digitsOnly.length === 10 || digitsOnly.length === 11))) {
    const rest = digitsOnly.startsWith("44") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    if (local.startsWith("20") && local.length === 10) {
      return `+44 20 ${local.slice(2, 6)} ${local.slice(6)}`;
    }
    if (local.length === 10) {
      return `+44 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
    }
    return `+44 ${local}`;
  }

  // 6. Germany (+49)
  if (clean.startsWith("+49") || (digitsOnly.startsWith("49") && digitsOnly.length >= 11) || (isGermanyContext && digitsOnly.startsWith("0") && digitsOnly.length >= 10)) {
    const rest = digitsOnly.startsWith("49") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    return `+49 ${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}`;
  }

  // 7. Spain (+34)
  if (clean.startsWith("+34") || (digitsOnly.startsWith("34") && digitsOnly.length === 11) || (isSpainContext && digitsOnly.length === 9)) {
    const rest = digitsOnly.startsWith("34") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    if (local.length === 9) {
      return `+34 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
    }
    return `+34 ${local}`;
  }

  // 8. Italy (+39)
  if (clean.startsWith("+39") || (digitsOnly.startsWith("39") && digitsOnly.length >= 11) || (isItalyContext && digitsOnly.length >= 9)) {
    const rest = digitsOnly.startsWith("39") ? digitsOnly.slice(2) : digitsOnly;
    return `+39 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`;
  }

  // 9. UAE (+971)
  if (clean.startsWith("+971") || (digitsOnly.startsWith("971") && digitsOnly.length >= 11) || (isUAEContext && digitsOnly.startsWith("0") && (digitsOnly.length === 9 || digitsOnly.length === 10))) {
    const rest = digitsOnly.startsWith("971") ? digitsOnly.slice(3) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    if (local.length === 8) {
      return `+971 ${local[0]} ${local.slice(1, 4)} ${local.slice(4)}`;
    }
    if (local.length === 9) {
      return `+971 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
    }
    return `+971 ${local}`;
  }

  // 10. Australia (+61) & New Zealand (+64)
  if (clean.startsWith("+61") || (digitsOnly.startsWith("61") && digitsOnly.length >= 11) || (isAustraliaContext && digitsOnly.startsWith("0") && digitsOnly.length === 10)) {
    const rest = digitsOnly.startsWith("61") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    return `+61 ${local.slice(0, 1)} ${local.slice(1, 5)} ${local.slice(5)}`;
  }
  if (clean.startsWith("+64") || (digitsOnly.startsWith("64") && digitsOnly.length >= 10) || (isNZContext && digitsOnly.startsWith("0"))) {
    const rest = digitsOnly.startsWith("64") ? digitsOnly.slice(2) : digitsOnly;
    const local = rest.startsWith("0") ? rest.slice(1) : rest;
    return `+64 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
  }

  // 11. US/Canada (+1)
  // Crucial: In North America (NANP), valid area codes always start with 2-9 (never 0 or 1).
  // Numbers starting with 0 are domestic European/Middle-Eastern/Asian numbers and NOT +1.
  const isStrictUS = (
    clean.startsWith("+1") || 
    (digitsOnly.startsWith("1") && digitsOnly.length === 11 && /^[2-9]/.test(digitsOnly.slice(1))) ||
    (isUSCanadaContext && digitsOnly.length === 10 && /^[2-9]/.test(digitsOnly)) ||
    (!isIsraelContext && !isBelgiumContext && !isFranceContext && !isUKContext && !isNetherlandsContext && !isGermanyContext && !isSpainContext && !isItalyContext && !isUAEContext && !isAustraliaContext && digitsOnly.length === 10 && /^[2-9]/.test(digitsOnly))
  );

  if (isStrictUS) {
    const rest = (digitsOnly.length === 11 && digitsOnly.startsWith("1")) ? digitsOnly.slice(1) : digitsOnly;
    if (rest.length === 10 && /^[2-9]/.test(rest)) {
      return `+1 (${rest.slice(0, 3)}) ${rest.slice(3, 6)}-${rest.slice(6)}`;
    }
  }

  // If already cleanly formatted with spaces/hyphens, preserve
  if (/^(\+[0-9]{1,4})\s+([0-9\s-()]+)$/.test(clean)) {
    return clean;
  }

  // Generic international fallback: group nicely
  if (hasPlus && digitsOnly.length >= 8) {
    const cc = digitsOnly.slice(0, 2);
    const rest = digitsOnly.slice(2);
    const chunks: string[] = [];
    let i = 0;
    while (i < rest.length) {
      const size = (rest.length - i) % 2 === 1 ? 3 : 2;
      chunks.push(rest.slice(i, i + size));
      i += size;
    }
    return `+${cc} ${chunks.join(" ")}`;
  }

  return clean;
}

export const AUTHENTIC_CANONICAL_REVIEW_IDS = new Set([
  "rev-1792404298362-hrk2f",
  "rev-1792405036441-zqqwp"
]);

/**
 * Case-insensitive check if a video ID is marked as deleted on the client.
 */
/**
 * Case-insensitive check if a video ID or review object is marked as deleted on the client.
 */
export function isClientDeletedVideo(item: any): boolean {
  if (!item) return false;
  try {
    const HARD_DELETED = new Set([
      "rev-1792588172597-vb7nk",
      "7ca2740c-cfc8-4afe-ab43-8350298cda87",
      "renevolt-by-solar-x.co.il",
      "rev-1789841701519-2l6x8",
      "rev-1789577075627-3488d"
    ]);

    let deletedSet = new Set<string>();
    if (typeof window !== "undefined" && window.localStorage) {
      const deletedStr = localStorage.getItem("copo_deleted_videos") || "[]";
      try {
        const deletedVideos: string[] = JSON.parse(deletedStr);
        if (Array.isArray(deletedVideos)) {
          deletedVideos.forEach(id => {
            if (id) deletedSet.add(String(id).trim().toLowerCase());
          });
        }
      } catch (e) {}
    }

    if (typeof item === "object") {
      const id = item.id ? String(item.id).trim().toLowerCase() : "";
      const bunnyId = item.bunnyVideoId ? String(item.bunnyVideoId).trim().toLowerCase() : "";
      const guid = item.bunnyGuid ? String(item.bunnyGuid).trim().toLowerCase() : "";
      const placeId = item.placeId ? String(item.placeId).trim().toLowerCase() : "";

      if (id && (deletedSet.has(id) || HARD_DELETED.has(id))) return true;
      if (bunnyId && (deletedSet.has(bunnyId) || HARD_DELETED.has(bunnyId))) return true;
      if (guid && (deletedSet.has(guid) || HARD_DELETED.has(guid))) return true;
      if (placeId && HARD_DELETED.has(placeId)) return true;
      return false;
    }

    const strId = String(item).trim().toLowerCase();
    return Boolean(strId && (deletedSet.has(strId) || HARD_DELETED.has(strId)));
  } catch (e) {}
  return false;
}

/**
 * Comprehensive client-side storage scrubber for deleted video reviews.
 * Eradicates all traces from localStorage, likes, bookmarks, saves, comments, and caches.
 */
export function purgeVideoIdFromClientStorage(videoId?: string, bunnyVideoId?: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  const idsToPurge = [videoId, bunnyVideoId]
    .filter(Boolean)
    .flatMap(id => [String(id).trim(), String(id).trim().toLowerCase()])
    .filter(Boolean);

  if (idsToPurge.length === 0) return;

  // 1. Add to permanent client blacklist copo_deleted_videos
  try {
    const deletedStr = localStorage.getItem("copo_deleted_videos") || "[]";
    let deletedVideos: string[] = [];
    try { deletedVideos = JSON.parse(deletedStr); } catch (e) {}
    let dirty = false;
    idsToPurge.forEach((id) => {
      if (!deletedVideos.includes(id)) {
        deletedVideos.push(id);
        dirty = true;
      }
    });
    if (dirty) {
      localStorage.setItem("copo_deleted_videos", JSON.stringify(deletedVideos));
    }
  } catch (e) {}

  // 2. Remove from liked & saved video IDs
  ["copo_liked_video_ids", "copo_saved_video_ids", "yoouz_bookmarked_reviews"].forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((id: any) => !idsToPurge.includes(String(id).trim()) && !idsToPurge.includes(String(id).trim().toLowerCase()));
          localStorage.setItem(key, JSON.stringify(filtered));
        }
      }
    } catch (e) {}
  });

  // 3. Clean out of local published & cached feeds
  const targetKeys = [
    YOOUZ_VIDEOS_CACHE_KEY,
    "copo_videos",
    "yoouz_local_created_reviews",
    "yoouz_cached_places"
  ];
  targetKeys.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((item: any) => {
            if (!item) return false;
            const itemId = String(item.id || "").trim();
            const itemBunnyId = String(item.bunnyVideoId || item.bunnyGuid || item.videoId || "").trim();
            if (idsToPurge.includes(itemId) || idsToPurge.includes(itemId.toLowerCase())) return false;
            if (itemBunnyId && (idsToPurge.includes(itemBunnyId) || idsToPurge.includes(itemBunnyId.toLowerCase()))) return false;
            return true;
          });
          localStorage.setItem(key, JSON.stringify(cleaned));
        }
      }
    } catch (e) {}
  });

  // 4. Scan all keys in localStorage for legacy caches or video-specific comments / interactions
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (idsToPurge.some(id => k.includes(id))) {
        try { localStorage.removeItem(k); } catch (e) {}
      } else if (k.startsWith("yoouz_cached_videos_") && k !== YOOUZ_VIDEOS_CACHE_KEY) {
        try { localStorage.removeItem(k); } catch (e) {}
      }
    }
  } catch (e) {}
}

/**
 * Intelligent Smart Review Title Synthesizer.
 * Generates engaging, authentic editorial titles from spoken video transcripts, place names, and ratings.
 * Strictly avoids filler conversational intros ("Hey, so...") and never truncates with trailing ellipses.
 */
export function generateSmartReviewTitle(
  placeName?: string,
  transcriptText?: string,
  rating?: number,
  category?: string
): string {
  const cleanPlace = (placeName || "").trim().replace(/\.(com|org|net|io|ph|co|uk)$/i, "").trim();
  const rawText = (transcriptText || "").trim();
  const numRating = Number(rating) || 5;

  if (!rawText || rawText.length < 5) {
    return cleanPlace ? `${cleanPlace} (${numRating}★ Review)` : "Verified Photo Review";
  }

  // 1. Remove spoken introductory filler phrases:
  let cleaned = rawText
    .replace(/^(hey|hello|hi|good\s+(morning|afternoon|evening)|so|well|okay|alright|yo)\b[,\s]*/i, "")
    .replace(/^(guys|everyone|y'all|there|folks)\b[,\s]*/i, "")
    .replace(/^(so\s+)?(if you('ve| have) been looking for|if you're looking for|are you looking for)\b[,\s]*/i, "")
    .replace(/^(today i('m| am) (going to|gonna|reviewing|sharing)|check out (my|this)|i just wanted to (say|share))\b[,\s]*/i, "")
    .replace(/^(so for this one is|this is my review of|my review for|here('s| is) my review of)\b[,\s]*/i, "")
    .trim();

  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  const lower = rawText.toLowerCase();
  const catLower = (category || "").toLowerCase();

  // Skincare & Beauty
  if (lower.includes("moisturiz") || lower.includes("skin") || lower.includes("cleanser") || lower.includes("lotion") || lower.includes("cream") || catLower.includes("skin") || catLower.includes("beauty")) {
    const isSoft = lower.includes("babe touch") || lower.includes("baby touch") || lower.includes("soft") || lower.includes("smooth");
    const isHydrating = lower.includes("moisturiz") || lower.includes("hydrat");
    const keyAttr = (isSoft && isHydrating) ? "Perfect Hydration for Soft & Smooth Skin ✨" :
      isSoft ? "Leaves Skin Incredibly Soft & Smooth ✨" :
      isHydrating ? "Deeply Hydrating Everyday Moisturizer" :
      "Simple & Effective Skincare Favorite";

    return cleanPlace ? `${cleanPlace}: ${keyAttr}` : `Top Skincare Pick: ${keyAttr}`;
  }

  // Food & Dining
  if (lower.includes("chicken") || lower.includes("burger") || lower.includes("fries") || lower.includes("spaghetti") || lower.includes("pizza") || lower.includes("tacos") || lower.includes("coffee") || lower.includes("pastr") || lower.includes("drink") || catLower.includes("food") || catLower.includes("restaurant") || catLower.includes("cafe")) {
    const items: string[] = [];
    if (lower.includes("crispy chicken") || lower.includes("chicken")) items.push("Crispy Chicken");
    if (lower.includes("spaghetti")) items.push("Sweet Spaghetti");
    if (lower.includes("burger")) items.push("Juicy Burgers");
    if (lower.includes("fries")) items.push("Crispy Fries");
    if (lower.includes("coffee") || lower.includes("latte")) items.push("Artisan Coffee");
    if (lower.includes("pastr")) items.push("Fresh Pastries");

    const itemStr = items.slice(0, 2).join(" & ");
    const isConvenient = lower.includes("24 hour") || lower.includes("24-hr") || lower.includes("convenient");
    const suffix = isConvenient ? "with 24/7 Convenience" : "Must-Try Favorites";
    
    if (itemStr) {
      return cleanPlace ? `${cleanPlace}: Iconic ${itemStr} (${numRating}★ Review)` : `Delicious ${itemStr} - ${suffix}`;
    }
  }

  // Fragrance & Fashion
  if (lower.includes("perfume") || lower.includes("scent") || lower.includes("cologne") || lower.includes("fragrance")) {
    const isLongLasting = lower.includes("long-lasting") || lower.includes("all day") || lower.includes("lasts");
    const descriptor = isLongLasting ? "Long-Lasting Scent for Any Season" : "Signature Vibe & Fragrance";
    return cleanPlace ? `${cleanPlace} Fragrance: ${descriptor}` : `Must-Try Scent: ${descriptor}`;
  }

  // Tech & Gadgets
  if (lower.includes("unboxing") || lower.includes("device") || lower.includes("tech") || lower.includes("feature")) {
    return cleanPlace ? `${cleanPlace} Hands-On Review: Unboxing & Key Features` : "Hands-On Tech Review & Highlights";
  }

  // General clean synthesis
  const sentenceEnd = cleaned.search(/[.!?]/);
  let firstSentence = sentenceEnd > 15 ? cleaned.substring(0, sentenceEnd).trim() : cleaned;
  if (firstSentence.length > 70) {
    const lastSpace = firstSentence.substring(0, 65).lastIndexOf(" ");
    firstSentence = (lastSpace > 20 ? firstSentence.substring(0, lastSpace) : firstSentence.substring(0, 65)).trim();
  }

  firstSentence = firstSentence.replace(/\s+(and|or|with|where|that|because|in|at|on|for|to)$/i, "").trim();

  if (firstSentence.length > 15 && !firstSentence.toLowerCase().includes(cleanPlace.toLowerCase())) {
    return cleanPlace ? `${cleanPlace}: ${firstSentence}` : firstSentence;
  }

  return cleanPlace ? `${cleanPlace} (${numRating}★ Review)` : (firstSentence || "Verified Photo Review");
}

const TWO_PART_PUBLIC_SUFFIXES = TWO_PART_TLDS;

const NON_DISTINCTIVE_DOMAIN_STEMS = new Set([
  "gov", "gob", "govt", "org", "com", "net", "edu", "ac", "co", "mil",
  "shop", "store", "hotel", "hotels", "bank", "cafe", "coffee", "news", "media",
  "info", "web", "site", "app", "mail", "blog", "cloud", "online", "digital",
  "group", "auto", "car", "cars", "dental", "clinic", "travel", "home", "house",
  "my", "the", "new", "city", "club", "park", "royal", "grand", "first", "best",
  "top", "pro", "vip", "max", "plus", "live", "free", "open", "global", "world",
  "service", "services", "studio", "center", "centre", "market", "food", "tech"
]);

// Generic single-word business categories across major world languages so searching a generic category
// (e.g. "bank", "בנק", "بنك", "hotel", "מלון") never collapses distinct businesses into one result.
const MULTILINGUAL_GENERIC_CATEGORY_WORDS = new Set([
  // English
  "the", "a", "an", "my", "new", "hotel", "hotels", "resort", "resorts", "bank", "banks",
  "cafe", "cafes", "coffee", "restaurant", "restaurants", "shop", "store", "market", "supermarket",
  "clinic", "dental", "dentist", "hospital", "pharmacy", "salon", "barber", "spa", "gym",
  "auto", "garage", "car", "cars", "studio", "club", "bar", "pub", "bakery", "pizza", "sushi",
  "royal", "grand", "park", "city", "house", "group", "global", "first", "national", "central",
  "ministry", "office", "department", "center", "centre", "agency", "company", "airlines", "air",
  // Hebrew
  "בנק", "מלון", "מלונות", "מסעדה", "מסעדות", "קפה", "חנות", "משרד", "מרכז", "חברת", "חברה",
  "קליניקה", "מרפאה", "מרפאת", "מוסך", "סופר", "בית", "רשת", "קבוצת", "מכון", "אוניברסיטת",
  // Arabic
  "بنك", "مصرف", "فندق", "فنادق", "مطعم", "مطاعم", "مقهى", "متجر", "وزارة", "مركز", "شركة",
  "عيادة", "مستشفى", "صيدلية", "سوق", "مكتب", "مجموعة", "دار", "بيت",
  // French / Spanish / Italian / Portuguese
  "le", "la", "les", "el", "los", "las", "il", "lo", "gli", "o", "os", "as", "de", "du", "del",
  "hôtel", "banque", "banco", "banca", "restaurante", "ristorante", "café", "boutique", "tienda",
  "negozio", "clinique", "clínica", "clinica", "pharmacie", "farmacia", "ministère", "ministerio",
  "groupe", "grupo", "gruppo", "maison", "casa", "agence", "agencia",
  // German / Dutch
  "der", "die", "das", "het", "een", "sparkasse", "volksbank", "apotheek", "apotheke", "tandarts",
  "zahnarzt", "autohaus", "bäckerei", "bakkerij", "kaffee", "winkel", "laden", "geschäft",
  // Russian / Ukrainian / Turkish / Greek
  "банк", "отель", "гостиница", "ресторан", "кафе", "магазин", "аптека", "клиника", "центр", "министерство",
  "banka", "bankası", "otel", "restoran", "kafe", "klinik", "eczane", "bakanlığı",
  // CJK
  "ホテル", "銀行", "レストラン", "カフェ", "クリニック", "病院", "大学", "会社",
  "酒店", "银行", "餐厅", "咖啡", "医院", "大学", "公司",
  "호텔", "은행", "식당", "카페", "병원", "클리닉", "대학교"
]);

const TLD_TOKEN_SUFFIX_REGEX = /\.(?:com|net|org|io|ai|co|app|dev|tv|me|info|biz|gg|vc|so|uk|nl|de|fr|es|it|be|ch|at|se|no|dk|fi|pl|pt|gr|cz|hu|ro|ie|il|ae|sa|eg|tr|ru|ua|jp|kr|cn|tw|hk|sg|in|au|nz|ca|br|mx|ar|cl|za|id|th|vn|my|ph|gov|edu|ac)(?:\.(?:uk|il|au|br|mx|jp|kr|cn|tw|hk|sg|nz|za|tr|ar|co|pe|cl|ua|pl|sa|ae|eg|in|my|ph|id|th|vn|ng|ke|pk|ma))?$/i;

const CJK_CHAR_REGEX = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

export function getRegistrableRootDomain(rawDomain?: string | null): string {
  if (!rawDomain) return "";
  const cleaned = rawDomain
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\d*\./i, "")
    .split("/")[0]
    .split("?")[0]
    .split("#")[0]
    .replace(/:\d+$/, "")
    .trim();
  if (!cleaned || !cleaned.includes(".")) return "";
  const parts = cleaned.split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const lastTwo = parts.slice(-2).join(".");
  if (TWO_PART_PUBLIC_SUFFIXES.has(lastTwo)) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

export function getBrandDomainStem(rawDomain?: string | null): string {
  const root = getRegistrableRootDomain(rawDomain);
  if (!root) return "";
  const parts = root.split(".");
  if (parts.length === 2 && TWO_PART_PUBLIC_SUFFIXES.has(root)) {
    return "";
  }
  const stem = (parts[0] || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (stem.length < 3 || NON_DISTINCTIVE_DOMAIN_STEMS.has(stem)) return "";
  return stem;
}

export function normalizeSearchEntityPhrase(rawText?: string | null): string {
  if (!rawText) return "";
  const normalized = rawText
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u0591-\u05C7\u064B-\u065F\u0670]/g, "")
    .trim();
  if (!normalized) return "";
  return normalized
    .split(/\s+/)
    .map((tok) => tok.replace(/^https?:\/\//i, "").replace(/^www\d*\./i, "").replace(TLD_TOKEN_SUFFIX_REGEX, ""))
    .join(" ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SearchSuggestionLike {
  id?: string;
  title: string;
  domain?: string;
  websiteUrl?: string;
  logoUrl?: string;
  category?: string;
  address?: string;
  source?: string;
  isCreator?: boolean;
}

/**
 * Universal, language-agnostic canonical deduplicator for search dropdown suggestions.
 * Guarantees that NO business or website ever appears twice in the dropdown — across:
 *  - exact domains & subdomains (e.g. news.bbc.co.uk + bbc.co.uk, store.apple.com + apple.com)
 *  - country-TLD mirrors of the same brand (e.g. bbc.com + bbc.co.uk, amazon.com + amazon.nl, lidl.com + lidl.be)
 *  - duplicate titles in any script/language (ignoring diacritics, spacing, punctuation, and attached TLDs)
 *  - website sub-section / language / support / regional extensions in ANY language
 *    (e.g. "BBC" + "BBC News" / "BBC Farsi", "Aljazeera" + "Aljazeera.Net البث الحي",
 *     "בנק הפועלים" + "בנק הפועלים כניסה לחשבון", "الجزيرة" + "الجزيرة مباشر", "任天堂" + "任天堂スイッチ")
 */
export function dedupeSearchSuggestions<T extends SearchSuggestionLike>(items: T[]): T[] {
  if (!Array.isArray(items) || items.length <= 1) {
    return Array.isArray(items) ? items.slice() : [];
  }

  const normalizeDom = (item: T): string => {
    const raw = item.domain || (item.id && item.id.includes(".") ? item.id : "");
    if (!raw) return "";
    const cleaned = raw
      .toLowerCase()
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/^www\d*\./i, "")
      .split("/")[0]
      .split("?")[0]
      .trim();
    return cleaned.includes(".") && cleaned.length > 3 && !cleaned.endsWith(".") ? cleaned : "";
  };

  const domainPreferenceScore = (dom: string, item: T): number => {
    if (!dom) return 0;
    const root = getRegistrableRootDomain(dom);
    let score = 10;
    if (dom === root) score += 20;
    if (dom.endsWith(".com")) score += 8;
    if (item.source === "database") score += 6;
    if (item.logoUrl && !item.logoUrl.includes("/api/favicon")) score += 4;
    if (item.category) score += 2;
    return score;
  };

  const mergeMetadata = (winner: T, incoming: T): T => {
    const out = { ...winner };
    const winDom = normalizeDom(winner);
    const incDom = normalizeDom(incoming);
    if (!winDom && incDom) {
      out.domain = incDom;
      out.id = incDom;
    } else if (winDom && incDom && domainPreferenceScore(incDom, incoming) > domainPreferenceScore(winDom, winner)) {
      out.domain = incDom;
      out.id = incDom;
      if (incoming.websiteUrl) out.websiteUrl = incoming.websiteUrl;
      if (incoming.title && incoming.title.length <= (winner.title || "").length + 4) {
        out.title = incoming.title;
      }
    }
    if (!out.logoUrl && incoming.logoUrl) {
      out.logoUrl = incoming.logoUrl;
    } else if (
      out.logoUrl &&
      out.logoUrl.includes("/api/favicon") &&
      incoming.logoUrl &&
      !incoming.logoUrl.includes("/api/favicon")
    ) {
      out.logoUrl = incoming.logoUrl;
    }
    if (!out.websiteUrl && incoming.websiteUrl) out.websiteUrl = incoming.websiteUrl;
    if (!out.category && incoming.category) out.category = incoming.category;
    if (!out.address && incoming.address) out.address = incoming.address;
    return out;
  };

  const creators: T[] = [];
  const seenCreators = new Set<string>();
  const businessItems: Array<{ item: T; origIdx: number; dom: string; rootDom: string; stem: string; normPhrase: string; compactPhrase: string }> = [];

  items.forEach((raw, origIdx) => {
    if (!raw || !raw.title || !raw.title.trim()) return;
    if (raw.isCreator) {
      const cKey = (raw.id || raw.title).toLowerCase().trim();
      if (!seenCreators.has(cKey)) {
        seenCreators.add(cKey);
        creators.push(raw);
      }
      return;
    }
    const dom = normalizeDom(raw);
    const rootDom = dom ? getRegistrableRootDomain(dom) : "";
    const stem = dom ? getBrandDomainStem(dom) : "";
    const normPhrase = normalizeSearchEntityPhrase(raw.title);
    const compactPhrase = normPhrase.replace(/\s+/g, "");
    if (!normPhrase && !dom) return;
    businessItems.push({ item: raw, origIdx, dom, rootDom, stem, normPhrase, compactPhrase });
  });

  const sorted = [...businessItems].sort((a, b) => {
    const aHasDom = a.dom ? 1 : 0;
    const bHasDom = b.dom ? 1 : 0;
    if (aHasDom !== bHasDom) return bHasDom - aHasDom;
    if (!aHasDom && !bHasDom) {
      const aWords = a.normPhrase.split(" ").filter(Boolean).length;
      const bWords = b.normPhrase.split(" ").filter(Boolean).length;
      if (aWords !== bWords) return aWords - bWords;
      if (a.normPhrase.length !== b.normPhrase.length) return a.normPhrase.length - b.normPhrase.length;
    }
    return a.origIdx - b.origIdx;
  });

  const byRootDom = new Map<string, number>();
  const byStem = new Map<string, number>();
  const byCompactTitle = new Map<string, number>();
  const accepted: Array<{ item: T; origIdx: number; dom: string; rootDom: string; stem: string; normPhrase: string; compactPhrase: string }> = [];

  for (const entry of sorted) {
    if (entry.rootDom && byRootDom.has(entry.rootDom)) {
      const idx = byRootDom.get(entry.rootDom)!;
      accepted[idx].item = mergeMetadata(accepted[idx].item, entry.item);
      accepted[idx].dom = normalizeDom(accepted[idx].item);
      continue;
    }
    if (entry.stem && byStem.has(entry.stem)) {
      const idx = byStem.get(entry.stem)!;
      accepted[idx].item = mergeMetadata(accepted[idx].item, entry.item);
      accepted[idx].dom = normalizeDom(accepted[idx].item);
      continue;
    }
    if (entry.compactPhrase && byCompactTitle.has(entry.compactPhrase)) {
      const idx = byCompactTitle.get(entry.compactPhrase)!;
      accepted[idx].item = mergeMetadata(accepted[idx].item, entry.item);
      accepted[idx].dom = normalizeDom(accepted[idx].item);
      if (entry.rootDom && !byRootDom.has(entry.rootDom)) byRootDom.set(entry.rootDom, idx);
      if (entry.stem && !byStem.has(entry.stem)) byStem.set(entry.stem, idx);
      continue;
    }

    if (!entry.dom && entry.normPhrase) {
      const entryTokens = entry.normPhrase.split(" ").filter(Boolean);
      const entryFirstToken = entryTokens[0] || "";

      const isSubVariantOfAccepted = accepted.some((acc) => {
        if (acc.stem && entryFirstToken === acc.stem) {
          return true;
        }
        if (acc.stem && entry.compactPhrase.startsWith(acc.stem) && entry.compactPhrase.length <= acc.stem.length + 3 && entryTokens.length === 1) {
          return true;
        }

        const accPhrase = acc.normPhrase;
        if (!accPhrase || accPhrase.length < 2) return false;
        const accTokens = accPhrase.split(" ").filter(Boolean);
        const isSingleGenericWord = accTokens.length === 1 && MULTILINGUAL_GENERIC_CATEGORY_WORDS.has(accTokens[0]);

        if (!isSingleGenericWord) {
          if (entry.normPhrase === accPhrase || entry.normPhrase.startsWith(`${accPhrase} `)) {
            return true;
          }
          if (CJK_CHAR_REGEX.test(accPhrase) && accPhrase.length >= 2 && entry.normPhrase.startsWith(accPhrase)) {
            return true;
          }
        }

        if (acc.dom && accTokens.length >= 1) {
          const accFirst = accTokens[0];
          if (accFirst.length >= 2 && !MULTILINGUAL_GENERIC_CATEGORY_WORDS.has(accFirst)) {
            if (entry.normPhrase === accFirst || entry.normPhrase.startsWith(`${accFirst} `)) {
              return true;
            }
          }
        }

        if (!acc.dom && accTokens.length === 1) {
          const accRoot = accTokens[0];
          if (accRoot.length >= 2 && !MULTILINGUAL_GENERIC_CATEGORY_WORDS.has(accRoot)) {
            if (entryFirstToken === accRoot && entryTokens.length >= 2) {
              return true;
            }
          }
        }

        return false;
      });

      if (isSubVariantOfAccepted) {
        continue;
      }
    }

    const newIdx = accepted.length;
    accepted.push({ ...entry });
    if (entry.rootDom) byRootDom.set(entry.rootDom, newIdx);
    if (entry.stem) byStem.set(entry.stem, newIdx);
    if (entry.compactPhrase) byCompactTitle.set(entry.compactPhrase, newIdx);
  }

  const finalBusinesses = accepted
    .sort((a, b) => {
      const aHasDom = a.dom ? 1 : 0;
      const bHasDom = b.dom ? 1 : 0;
      if (aHasDom !== bHasDom) return bHasDom - aHasDom;
      return a.origIdx - b.origIdx;
    })
    .map((e) => e.item);

  return [...finalBusinesses, ...creators];
}



