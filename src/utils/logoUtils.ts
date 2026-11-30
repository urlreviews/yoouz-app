import { Place } from "../types";

export function isGenericOrPlaceholderLogo(url?: string | null): boolean {
  if (!url || typeof url !== "string") return true;
  let clean = url.trim().toLowerCase();
  try { clean = decodeURIComponent(clean); } catch(e) {}

  if (clean.includes("logo.clearbit.com") || clean.includes("assets.brandfetch")) {
    return false;
  }

  if (clean.startsWith("data:image/svg")) {
    if (!/<(?:path|text|circle|rect|polygon|polyline|image|ellipse|line)\b/i.test(clean)) {
      return true;
    }
    if (/(?:xlink:)?href=["']\/[^/]/i.test(clean)) {
      return true;
    }
  }
  if (clean.includes("commons.wikimedia.org/wiki/special:filepath/") && /\.(?:jpg|jpeg)(?:$|\?|#)/i.test(clean)) {
    return true;
  }

  return (
    clean === "" ||
    clean === "data:;" ||
    clean.startsWith("data:;") ||
    clean.includes("logo-default") ||
    clean.includes("default-logo") ||
    clean.includes("default_logo") ||
    clean.includes("pwa-app") ||
    clean.includes("wsimg.com") ||
    clean.includes("wixstatic.com/media/cb6ad0") ||
    clean.includes("cb6ad0") ||
    clean.includes("s.w.org") ||
    clean.includes("wordpress.org") ||
    clean.includes("w-logo-blue") ||
    clean.includes("wordpress-logo") ||
    clean.includes("wp-logo") ||
    clean.includes("wp-icon") ||
    clean.includes("parastorage.com/client/pfavico") ||
    clean.includes("pfavico.ico") ||
    clean.includes("wix.com/favicon") ||
    clean.includes("assets.website-files.com/img/favicon") ||
    clean.includes("squarespace.com/favicon") ||
    clean.includes("weebly.com/favicon") ||
    clean.includes("jimdo.com/favicon") ||
    clean.includes("site123.com/favicon") ||
    clean.includes("godaddy.com/favicon") ||
    clean.includes("secureserver.net/favicon") ||
    clean.includes("0fdef751204647a3bbd7eaa2827ed4f9") ||
    clean.includes("01c3aff52f2a4dffa526d7a9843d46ea") ||
    clean.includes("c7d035ba85f6486680c2facedecdcf4d") ||
    clean.includes("78aa2057f0cb42fbbaffcbc36280a64a") ||
    clean.includes("6ea5b4a88f0b4f91945b40499aa0af00") ||
    clean.includes("23fd2a2be53141ed810f4d3dcdcd01fa") ||
    clean.includes("e0678ef25486466ba65ef6ad47b559e1") ||
    clean.includes("da7ef6dd1302486c9a67baebe4b364bc") ||
    clean.includes("c4392d634a0148fda8b7b2b0ad98293b") ||
    clean.includes("203dcdc2ac8b48de89313f90d2a4cda1") ||
    clean.includes("default-favicon") ||
    clean.includes("placeholder-logo") ||
    clean.includes("logo-placeholder") ||
    clean.includes("default-logo") ||
    clean.includes("default_logo") ||
    clean.includes("dummy-logo") ||
    clean.includes("dummy_logo") ||
    clean.includes("fake-logo") ||
    clean.includes("test-logo") ||
    clean.includes("sample-logo") ||
    clean.includes("mockup-logo") ||
    clean.includes("generic-logo") ||
    clean.includes("no-logo") ||
    clean.includes("blank-logo") ||
    clean.includes("/placeholder") ||
    clean.includes("placeholder.") ||
    clean.includes("og-banner.png") ||
    clean.includes("tap/0.png") ||
    clean.includes("icons/tap") ||
    clean.includes("dcassetcdn.com") ||
    clean.includes("designcrowd") ||
    clean.includes("99designs") ||
    clean.includes("99static.com") ||
    clean.includes("ebayimg.com") ||
    clean.includes("pinimg.com") ||
    clean.includes("adv-map.com") ||
    clean.includes("6762f8faf95e79cd75610013_earl") ||
    clean.includes("brandcrowd") ||
    clean.includes("logopond") ||
    clean.includes("seeklogo.com") ||
    clean.includes("freepik.com") ||
    clean.includes("pngtree.com") ||
    clean.includes("vecteezy.com") ||
    clean.includes("580c414092d3df51d343") ||
    clean.includes("e843fe934c18f30e4eb8") ||
    clean.includes("07293044abd359a61471") ||
    clean.includes("ec135e1bfc741e0a4799") ||
    clean.includes("575f1cabfedea5beed55") ||
    clean.includes("e38a618dc3d7f77ef4d2") ||
    clean.includes("32d4ea2b0431a78ba799") ||
    clean.includes("8340a3798fa52257a148") ||
    clean.includes("s0.wp.com/i/blank") ||
    clean.includes("/i/blank.jpg") ||
    clean.includes("blank.jpg") ||
    clean.includes("shutterstock.com") ||
    clean.includes("logoheader") ||
    clean.includes("1024x170") ||
    clean.includes("navigation-tile") ||
    clean.includes("/catalog/product/") ||
    clean.includes("/lookbook/") ||
    clean.includes("/pdp/") ||
    /\/flags?\//i.test(clean) ||
    /[-_/](?:flag|flags|flagicon|flag[-_]?icon|locale[-_]?icon|lang[-_]?icon|country[-_]?flag|language[-_]?flag)[-_/.]/i.test(clean) ||
    /\/(?:wpml-ls|gtranslate|polylang|weglot|trp-language)\//i.test(clean) ||
    clean.endsWith(".gif") ||
    clean.includes(".gif?") ||
    clean.includes(".gif#")
  );
}

export function isValidImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  let clean = url.trim();
  if (!clean || clean === "data:;" || clean.startsWith("data:;")) return false;
  if (isGenericOrPlaceholderLogo(clean)) return false;
  if (clean.startsWith("blob:") || clean.startsWith("data:image")) return true;
  if (clean.startsWith("//")) clean = "https:" + clean;
  if (!clean.startsWith("http://") && !clean.startsWith("https://") && !clean.startsWith("/")) return false;
  if (clean.includes("h:180/") || clean.includes("qt=q:") || clean.includes("ll:1") || clean.includes("undefined") || clean.includes("null")) return false;
  return true;
}

export function isBadBanner(url?: string | null): boolean {
  if (!url || typeof url !== "string") return true;
  if (!isValidImageUrl(url)) return true;
  let u = url.toLowerCase();
  try {
    u = decodeURIComponent(u).toLowerCase();
  } catch (e) {}
  return (
    u.includes('nihilist') ||
    u.includes('nihilistdominos') ||
    u.includes('parody') ||
    u.includes('fanpop') ||
    u.includes('deviantart') ||
    u.includes('knowyourmeme') ||
    (u.includes('wallpaper') && (u.includes('dominos') || u.includes('cartoon') || u.includes('anime') || u.includes('comic') || u.includes('goodies') || u.includes('1024-768'))) ||
    u.includes('yoouz.com/og-banner.png') ||
    u.includes('unsplash.com') ||
    u.includes('pexels.com') ||
    u.includes('pixabay.com') ||
    u.includes('wallpapersafari.com') ||
    u.includes('pinimg.com') ||
    u.includes('/clients/') ||
    u.includes('/portfolio/') ||
    u.includes('h2okinnovations') ||
    u.includes('kimba+website') ||
    u.includes('kimba%2bwebsite') ||
    u.includes('scholarsedge.in') ||
    u.includes('blur_2') ||
    u.includes('w_147,') ||
    /\/w_(?:[1-9]|[1-9]\d|1[0-4]\d),h_(?:[1-9]|[1-9]\d|1[0-4]\d)\b/i.test(u) ||
    u.includes('0fdef751204647a3bbd7eaa2827ed4f9') ||
    u.includes('01c3aff52f2a4dffa526d7a9843d46ea') ||
    u.includes('c7d035ba85f6486680c2facedecdcf4d') ||
    u.includes('78aa2057f0cb42fbbaffcbc36280a64a') ||
    u.includes('6ea5b4a88f0b4f91945b40499aa0af00') ||
    u.includes('23fd2a2be53141ed810f4d3dcdcd01fa') ||
    u.includes('e0678ef25486466ba65ef6ad47b559e1') ||
    u.includes('da7ef6dd1302486c9a67baebe4b364bc') ||
    u.includes('c4392d634a0148fda8b7b2b0ad98293b') ||
    u.includes('203dcdc2ac8b48de89313f90d2a4cda1') ||
    u.includes('placeholder') ||
    u.includes('lovable.app') ||
    u.includes('lovable.dev') ||
    u.includes('pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev') ||
    u.includes('mock') ||
    u.includes('/api/brand-banner') ||
    u.includes('1789810172562') ||
    u.includes('demdex.net') ||
    u.includes('demconf') ||
    u.includes('adobedtm') ||
    u.includes('omtrdc.net') ||
    u.includes('doubleclick.net') ||
    u.includes('googletagmanager') ||
    u.includes('google-analytics') ||
    u.includes('facebook.com/tr') ||
    u.includes('bat.bing.com') ||
    u.includes('beacon') ||
    u.includes('1x1') ||
    u.includes('spacer') ||
    u.includes('favicon') ||
    u.includes('avatar') ||
    u.includes('badge') ||
    u.includes('button') ||
    u.includes('app-store') ||
    u.includes('play-store') ||
    u.includes('payment') ||
    u.includes('tap/0.png') ||
    u.includes('transparent') ||
    u.includes('blank.gif') ||
    u.includes('pixel.gif') ||
    u.includes('pixel.') ||
    u.includes('glass1.png') ||
    u.includes('dummy.png') ||
    u.includes('blocked') ||
    u.includes('unable_to_access') ||
    u.includes('sorry_you_have_been_blocked') ||
    u.includes('challenge') ||
    u.includes('access_denied') ||
    u.includes('thum.io') ||
    u.includes('mshots') ||
    u.includes('microlink.io') ||
    u.includes('cloudflare') ||
    u.includes('dcassetcdn.com') ||
    u.includes('${') ||
    u.includes('h:180') ||
    u.includes('qt=q:') ||
    u.includes('justice-gavel') ||
    u.includes('gavel-hammer') ||
    u.includes('scale-of-justice') ||
    u.includes('blindfold-statue') ||
    u.includes('default-featured-image') ||
    u.includes('no-featured-image') ||
    u.includes('thrive-visual-editor') ||
    u.includes('editor/css/images') ||
    u.endsWith('.ico') ||
    u.endsWith('.gif') ||
    u.includes('.gif?') ||
    u.includes('.gif#') ||
    u.endsWith('.svg') ||
    u.includes('.svg?') ||
    u.includes('.svg#') ||
    u.endsWith('.json') ||
    u.includes('.json?') ||
    u.endsWith('.xml') ||
    u.endsWith('.mp4') ||
    u.endsWith('.webm') ||
    u.endsWith('.js') ||
    u.endsWith('.css') ||
    u.includes('arrow-left') ||
    u.includes('arrow-right') ||
    u.includes('form-arrow') ||
    u.includes('play-pause') ||
    u.includes('pause-play') ||
    u.includes('play-btn') ||
    u.includes('play_btn') ||
    u.includes('pause-btn') ||
    u.includes('/chrome/rebrand/') ||
    u.includes('/ui-icons/') ||
    u.includes('sprite') ||
    u.includes('hamburger') ||
    u.includes('frame-2147207294656') ||
    u.includes('s0.wp.com/i/blank') ||
    u.includes('/i/blank.jpg') ||
    u.includes('blank.jpg') ||
    u.includes('shutterstock.com') ||
    u.includes('logoheader') ||
    u.includes('1024x170') ||
    u.includes('navigation-tile') ||
    u.includes('/catalog/product/') ||
    u.includes('data:image/svg')
  );
}

export function getProxiedImageUrl(url: string | null | undefined): string {
  if (!url || typeof url !== "string") return "";
  let clean = url.trim();
  if (!clean || clean === "data:;" || clean.startsWith("data:;")) return "";
  if (isGenericOrPlaceholderLogo(clean)) return "";

  if (clean.includes("og-banner.png") || clean.includes("1789810172562") || clean.includes("clearbit.com") || clean.includes("placeholder") || clean.includes("mock")) {
    return "";
  }

  if (clean.startsWith("//")) {
    clean = "https:" + clean;
  }

  // Reject malformed protocols
  if (!clean.startsWith("http://") && !clean.startsWith("https://") && !clean.startsWith("/") && !clean.startsWith("data:") && !clean.startsWith("blob:")) {
    return "";
  }

  if (clean.includes("h:180/") || clean.includes("qt=q:") || clean.includes("ll:1")) {
    return "";
  }

  // Unwrap Wayback Machine proxy wrappers to load original direct site asset
  if (clean.includes("archive.org/web/")) {
    const match = clean.match(/https?:\/\/web\.archive\.org\/web\/\d+(?:im_)?\/(https?:\/\/.+)/i);
    if (match && match[1]) {
      clean = match[1];
    }
  }

  while (clean.includes("/api/proxy-image?url=")) {
    const parts = clean.split("/api/proxy-image?url=");
    clean = decodeURIComponent(parts[parts.length - 1]);
  }
  clean = clean.trim();

  if (
    clean.startsWith("/") ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:")
  ) {
    return clean;
  }

  // Upgrade http:// to https:// to prevent mixed content warnings
  if (clean.startsWith("http://")) {
    clean = "https://" + clean.slice(7);
  }

  if (clean.startsWith("https://")) {
    if (
      clean.includes("b-cdn.net") ||
      clean.includes("bunnycdn.com") ||
      clean.includes("wikimedia.org") ||
      clean.includes("pinimg.com") ||
      clean.includes("unsplash.com") ||
      clean.includes("pexels.com") ||
      clean.includes("imgur.com") ||
      clean.includes("fbcdn.net") ||
      clean.includes("googleusercontent.com") ||
      clean.includes("jollibee.com.ph") ||
      clean.includes("jollibee.com") ||
      clean.includes("jollibee.uk") ||
      clean.includes("jollibee.ca") ||
      clean.includes("jollibee.com.au") ||
      clean.includes("jollibeefoods.com")
    ) {
      return clean;
    }
    if (clean.toLowerCase().includes(".svg")) {
      return `/api/proxy-image?v=3&url=${encodeURIComponent(clean)}`;
    }
    return `/api/proxy-image?url=${encodeURIComponent(clean)}`;
  }

  return "";
}

const DARK_CONTRAST_CACHE = new Map<string, boolean>();

/**
 * Inspects a loaded HTMLImageElement on a tiny offscreen canvas to detect if it is a
 * white/off-white logo on a transparent background (designed for dark website headers).
 * Returns true if the image needs a dark contrast filter to be visible on a white background.
 */
export function checkImageNeedsDarkContrast(img: HTMLImageElement, srcKey?: string): boolean {
  const key = srcKey || img.currentSrc || img.src || "";
  if (key && DARK_CONTRAST_CACHE.has(key)) {
    return DARK_CONTRAST_CACHE.get(key)!;
  }
  try {
    const w = 48;
    const h = 48;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let transparentCount = 0;
    let visibleCount = 0;
    let lumSum = 0;
    let darkCount = 0;
    let colorfulCount = 0;
    const totalPixels = w * h;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 45) {
        transparentCount++;
      } else {
        visibleCount++;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        lumSum += lum;
        if (lum < 145) {
          darkCount++;
        }
        if (chroma > 35) {
          colorfulCount++;
        }
      }
    }

    if (visibleCount === 0) return false;
    const hasTransparency = transparentCount > totalPixels * 0.1;
    const avgLum = lumSum / visibleCount;
    const darkRatio = darkCount / visibleCount;
    const colorfulRatio = colorfulCount / visibleCount;
    const needsDark = hasTransparency && avgLum >= 220 && darkRatio < 0.08 && colorfulRatio < 0.15;
    if (key) DARK_CONTRAST_CACHE.set(key, needsDark);
    return needsDark;
  } catch (e) {
    return false;
  }
}

const VISUALLY_BLANK_CACHE = new Map<string, boolean>();

/**
 * Inspects a loaded HTMLImageElement on a tiny offscreen canvas to detect if it is
 * visually empty (100% transparent or >99.4% pure solid white with no visible brand mark).
 * Prevents business profile logo tiles from ever rendering as an empty white square.
 */
export function checkImageIsVisuallyBlank(img: HTMLImageElement, srcKey?: string): boolean {
  const key = srcKey || img.currentSrc || img.src || "";
  if (key && VISUALLY_BLANK_CACHE.has(key)) {
    return VISUALLY_BLANK_CACHE.get(key)!;
  }
  try {
    const w = 48;
    const h = 48;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const totalPixels = w * h;
    let opaqueCount = 0;
    let nonWhiteOpaqueCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a >= 35) {
        opaqueCount++;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r < 245 || g < 245 || b < 245) {
          nonWhiteOpaqueCount++;
        }
      }
    }

    // Blank if essentially 0 opaque pixels OR solid opaque pure white (>99.4% white, no transparency)
    const isAllTransparent = opaqueCount < Math.max(4, totalPixels * 0.002);
    const isSolidBlankWhite = opaqueCount > totalPixels * 0.92 && nonWhiteOpaqueCount < totalPixels * 0.006;
    const isBlank = isAllTransparent || isSolidBlankWhite;
    if (key) VISUALLY_BLANK_CACHE.set(key, isBlank);
    return isBlank;
  } catch {
    return false;
  }
}

export const YOOUZ_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 24 24" fill="none">
  <rect width="24" height="24" rx="6" fill="#09090b"/>
  <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" stroke="rgba(255, 255, 255, 0.18)" stroke-width="0.8"/>
  <path d="M12 3.8l2.32 4.7 5.18 0.75-3.75 3.65 0.88 5.16L12 15.62l-4.63 2.44 0.88-5.16-3.75-3.65 5.18-0.75L12 3.8z" fill="#ffffff"/>
</svg>`;

export const YOOUZ_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(YOOUZ_LOGO_SVG)}`;

export const GETT_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="20" fill="#000000"/>
  <text x="50" y="63" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="32" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">Gett</text>
</svg>`;

export const GETT_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(GETT_LOGO_SVG)}`;

const CLEANTON_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#0f172a"/>
  <circle cx="50" cy="50" r="38" fill="none" stroke="#eab308" stroke-width="2"/>
  <g fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M35 75 V45 L50 32 L65 45 V75 Z" />
    <path d="M45 75 V55 L50 50 L55 55 V75 Z" stroke="#fbbf24" stroke-width="2" />
    <line x1="28" y1="75" x2="72" y2="75" stroke-width="2" />
    <line x1="50" y1="32" x2="50" y2="75" stroke="#fbbf24" stroke-width="1" stroke-dasharray="2 2" />
  </g>
</svg>`;

export const CLEANTON_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(CLEANTON_LOGO_SVG)}`;

const BCLAW_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#09090b"/>
  <rect x="4" y="4" width="92" height="92" rx="18" fill="none" stroke="#fbbf24" stroke-width="1.5" opacity="0.8"/>
  <text x="50" y="55" font-family="Georgia, serif" font-weight="bold" font-size="28" fill="#fbbf24" text-anchor="middle">BC</text>
  <text x="50" y="75" font-family="-apple-system, sans-serif" font-weight="600" font-size="8" fill="#ffffff" text-anchor="middle" letter-spacing="1">LAWYERS</text>
</svg>`;
export const BCLAW_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BCLAW_LOGO_SVG)}`;

const DONLAN_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#0c0a09"/>
  <rect x="4" y="4" width="92" height="92" rx="18" fill="none" stroke="#e7e5e4" stroke-width="1" opacity="0.6"/>
  <text x="50" y="55" font-family="Georgia, serif" font-weight="bold" font-size="28" fill="#ffffff" text-anchor="middle">DL</text>
  <text x="50" y="75" font-family="-apple-system, sans-serif" font-weight="600" font-size="8" fill="#a8a29e" text-anchor="middle" letter-spacing="1">ADELAIDE</text>
</svg>`;
export const DONLAN_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DONLAN_LOGO_SVG)}`;

export const WHATSAPP_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#25D366"/>
  <path d="M50 18 C32.33 18 18 32.33 18 50 C18 55.97 19.64 61.56 22.49 66.38 L19.2 80.8 L34.02 76.91 C38.64 79.45 44.15 80.9 50 80.9 C67.67 80.9 82 66.57 82 50 C82 32.33 67.67 18 50 18 Z" fill="#ffffff"/>
  <path d="M63.4 58.2 C62.7 60.3 59.1 62.1 57.2 62.4 C55.7 62.6 53.9 62.7 47.5 60 C39.4 56.6 34.2 48.4 33.8 47.9 C33.4 47.4 30.6 43.7 30.6 39.8 C30.6 36 32.5 34.2 33.4 33.3 C34 32.6 35 32.4 35.8 32.4 C36.6 32.4 37.4 32.4 38 34 C38.6 35.6 40.2 39.6 40.4 40 C40.6 40.4 40.7 41.1 40.4 41.7 C40.1 42.3 39.9 42.7 39.4 43.3 C38.9 43.9 38.4 44.4 37.9 45 C37.4 45.6 36.9 46.2 37.5 47.3 C38.1 48.4 40.4 52 43.7 55 C47.9 58.7 51.3 59.9 52.4 60.3 C53.5 60.7 54.1 60.6 54.7 59.9 C55.3 59.2 57.4 56.7 58.2 55.6 C59 54.5 59.7 54.7 60.7 55.1 C61.7 55.5 66.8 58.1 67.8 58.6 C68.8 59.1 69.5 59.5 69.8 60 C70 60.5 70 63.1 67.8 65.1 C65.6 67.1 63.4 58.2 63.4 58.2 Z" fill="#25D366"/>
</svg>`;
export const WHATSAPP_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(WHATSAPP_LOGO_SVG)}`;

export const JOLLIBEE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#e21b23"/>
  <circle cx="50" cy="56" r="22" fill="#ffffff"/>
  <circle cx="50" cy="57" r="20" fill="#f8a51d"/>
  <path d="M 40 38 C 36 34 36 24 44 22 C 48 18 58 18 60 23 C 66 22 70 30 66 38 Z" fill="#ffffff"/>
  <rect x="42" y="34" width="22" height="6" rx="2" fill="#ffffff"/>
  <rect x="43" y="38" width="20" height="2" fill="#e21b23"/>
  <path d="M 36 44 C 40 40 60 40 64 44 C 64 48 36 48 36 44 Z" fill="#ffffff"/>
  <ellipse cx="43" cy="54" rx="3.5" ry="5" fill="#18181b"/>
  <ellipse cx="57" cy="54" rx="3.5" ry="5" fill="#18181b"/>
  <circle cx="44.5" cy="52.5" r="1.5" fill="#ffffff"/>
  <circle cx="58.5" cy="52.5" r="1.5" fill="#ffffff"/>
  <circle cx="37" cy="58" r="3" fill="#e21b23"/>
  <circle cx="63" cy="58" r="3" fill="#e21b23"/>
  <path d="M 42 62 Q 50 70 58 62" stroke="#18181b" stroke-width="3" stroke-linecap="round" fill="none"/>
  <ellipse cx="50" cy="58" rx="3" ry="2" fill="#ffffff"/>
</svg>`;
export const JOLLIBEE_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(JOLLIBEE_LOGO_SVG)}`;

export const ANTHROPIC_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#FAF9F5"/>
  <path d="M58.4 26H68.8L86 74H75.2L63.6 40.2L52 74H41.2L58.4 26ZM33.2 26H44L61.2 74H50.4L46.8 63.4H29.6L26 74H15.2L33.2 26ZM32.8 54H43.6L38.2 37.8L32.8 54Z" fill="#141413"/>
</svg>`;
export const ANTHROPIC_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ANTHROPIC_LOGO_SVG)}`;

export const ZARA_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="22" fill="#ffffff"/>
  <path d="M9.8 62L9.8 60.3L21 43.3L17.4 43.3Q15.4 43.3 14.3 43.4Q13.1 43.5 12.6 43.6L12.1 46.8L10.8 46.8L10.8 41.7L26.4 41.7L26.4 43.3L15.1 60.4L19.4 60.4Q20.3 60.4 21.3 60.4Q22.2 60.3 23 60.2Q23.8 60.2 24.3 60.1Q24.9 60 25.2 59.9L26.1 56.1L27.4 56.1L27 62 M31.4 60.5L34 60.9L34 62L27.8 62L27.8 60.9L29.3 60.5L36.5 41.5L40.9 41.5L48.1 60.5L49.7 60.9L49.7 62L40.6 62L40.6 60.9L43 60.5L41 55.2L33.2 55.2L31.4 60.5M40.5 53.6L37.2 44.6L33.9 53.6 M58.8 53.4L56.3 53.4L56.3 60.5L58.9 60.9L58.9 62L49.1 62L49.1 60.9L51.5 60.5L51.5 43.2L48.9 42.8L48.9 41.7L58.6 41.7Q61.2 41.7 62.9 42.1Q64.6 42.5 65.6 43.3Q66.6 44 67.1 45.1Q67.5 46.1 67.5 47.4Q67.5 48.3 67.3 49.2Q67.1 50.1 66.6 50.8Q66.2 51.5 65.4 52.1Q64.6 52.6 63.4 53L68.9 60.5L71.1 60.9L71.1 62L64.5 62L58.8 53.4M62.8 47.4Q62.8 46.2 62.6 45.4Q62.3 44.6 61.8 44.2Q61.3 43.7 60.4 43.5Q59.6 43.4 58.4 43.4L56.3 43.4L56.3 51.7L58.5 51.7Q59.7 51.7 60.5 51.5Q61.4 51.3 61.9 50.7Q62.4 50.2 62.6 49.4Q62.8 48.6 62.8 47.4 M73.2 60.5L75.8 60.9L75.8 62L69.6 62L69.6 60.9L71.1 60.5L78.3 41.5L82.7 41.5L89.9 60.5L91.4 60.9L91.4 62L82.4 62L82.4 60.9L84.8 60.5L82.8 55.2L75 55.2L73.2 60.5M82.2 53.6L79 44.6L75.6 53.6" fill="#000000"/>
</svg>`;
export const ZARA_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ZARA_LOGO_SVG)}`;

export const BURGER_KING_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="26" fill="#FAF2E7"/>
  <path d="M 14 40 C 19 13, 101 13, 106 40 Z" fill="#F47F24"/>
  <path d="M31.7 54.2Q31.7 55.2 31.3 55.9Q30.9 56.6 30.2 57.1Q29.5 57.6 28.5 57.8Q27.6 58 26.5 58L19.8 58L19.8 44.6L25.9 44.6Q27.1 44.6 28.1 44.8Q29 45 29.6 45.4Q30.3 45.8 30.6 46.5Q30.9 47.1 30.9 48Q30.9 49.1 30.3 49.9Q29.7 50.7 28.4 50.9Q30 51.1 30.8 52Q31.7 52.8 31.7 54.2M28.1 48.3Q28.1 47.4 27.5 47.1Q26.9 46.7 25.8 46.7L22.6 46.7L22.6 50L25.8 50Q27 50 27.6 49.6Q28.1 49.2 28.1 48.3M28.9 54Q28.9 53.4 28.7 53.1Q28.5 52.7 28.1 52.5Q27.7 52.3 27.2 52.2Q26.7 52.1 26.2 52.1L22.6 52.1L22.6 55.9L26.3 55.9Q26.8 55.9 27.3 55.8Q27.8 55.7 28.1 55.5Q28.5 55.3 28.7 54.9Q28.9 54.5 28.9 54 M39.2 58.2Q37.9 58.2 36.9 57.9Q35.8 57.6 35.1 57Q34.3 56.3 33.9 55.3Q33.5 54.3 33.5 53L33.5 44.6L36.3 44.6L36.3 52.8Q36.3 53.6 36.5 54.2Q36.7 54.8 37.1 55.2Q37.5 55.6 38 55.8Q38.6 56 39.2 56Q39.9 56 40.5 55.8Q41.1 55.6 41.5 55.2Q41.9 54.8 42.1 54.2Q42.4 53.5 42.4 52.7L42.4 44.6L45.2 44.6L45.2 52.8Q45.2 54.2 44.7 55.2Q44.3 56.2 43.5 56.9Q42.7 57.6 41.6 57.9Q40.5 58.2 39.2 58.2 M59.7 58L56.6 58L53.5 52.9L50.2 52.9L50.2 58L47.4 58L47.4 44.6L54.1 44.6Q55.3 44.6 56.3 44.9Q57.2 45.1 57.8 45.7Q58.5 46.2 58.8 46.9Q59.1 47.7 59.1 48.6Q59.1 49.3 58.9 50Q58.6 50.6 58.2 51.1Q57.8 51.6 57.3 51.9Q56.8 52.2 56.1 52.4L59.7 58M56.3 48.7Q56.3 47.7 55.6 47.2Q55 46.8 53.8 46.8L50.2 46.8L50.2 50.7L53.9 50.7Q54.5 50.7 54.9 50.6Q55.4 50.4 55.7 50.2Q56 49.9 56.1 49.5Q56.3 49.1 56.3 48.7 M67.5 56Q68.1 56 68.7 55.9Q69.3 55.8 69.7 55.6Q70.2 55.5 70.6 55.3Q71 55.1 71.2 54.9L71.2 53L68 53L68 50.9L73.8 50.9L73.8 55.9Q73.3 56.3 72.7 56.7Q72.1 57.2 71.2 57.5Q70.4 57.8 69.5 58Q68.5 58.2 67.4 58.2Q65.7 58.2 64.4 57.7Q63.1 57.2 62.3 56.2Q61.4 55.3 61 54Q60.6 52.7 60.6 51.2Q60.6 49.7 61.1 48.4Q61.5 47.1 62.3 46.2Q63.2 45.3 64.5 44.9Q65.8 44.4 67.5 44.4Q68.8 44.4 69.8 44.6Q70.7 44.9 71.5 45.3Q72.2 45.8 72.7 46.4Q73.2 47.1 73.5 47.9L70.9 48.7Q70.8 48.2 70.5 47.9Q70.2 47.5 69.8 47.2Q69.3 46.9 68.8 46.8Q68.2 46.6 67.5 46.6Q66.5 46.6 65.7 46.9Q64.9 47.3 64.4 47.9Q63.9 48.5 63.7 49.3Q63.5 50.2 63.5 51.2Q63.5 52.3 63.7 53.2Q64 54 64.5 54.7Q65 55.3 65.7 55.6Q66.5 56 67.5 56 M87 58L76 58L76 44.6L86.6 44.6L86.6 46.8L78.8 46.8L78.8 50.1L86 50.1L86 52.3L78.8 52.3L78.8 55.8L87 55.8 M101.1 58L97.9 58L94.8 52.9L91.5 52.9L91.5 58L88.7 58L88.7 44.6L95.4 44.6Q96.7 44.6 97.6 44.9Q98.6 45.1 99.2 45.7Q99.8 46.2 100.1 46.9Q100.4 47.7 100.4 48.6Q100.4 49.3 100.2 50Q100 50.6 99.6 51.1Q99.2 51.6 98.7 51.9Q98.1 52.2 97.5 52.4L101.1 58M97.6 48.7Q97.6 47.7 97 47.2Q96.3 46.8 95.1 46.8L91.5 46.8L91.5 50.7L95.2 50.7Q95.8 50.7 96.3 50.6Q96.7 50.4 97 50.2Q97.3 49.9 97.5 49.5Q97.6 49.1 97.6 48.7" fill="#D62300" stroke="#D62300" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M49.2 77L45.9 77L41.1 70.8L39.4 72.1L39.4 77L36.6 77L36.6 63.6L39.4 63.6L39.4 69.7L45.5 63.6L48.8 63.6L43 69.3 M53.7 77L50.9 77L50.9 63.6L53.7 63.6 M68 77L64.7 77L58.9 66.7Q58.9 67.1 58.9 67.5Q59 67.9 59 68.3Q59 68.7 59 69.1L59 77L56.5 77L56.5 63.6L59.7 63.6L65.7 74Q65.6 73.6 65.6 73.2Q65.5 72.8 65.5 72.3Q65.5 71.9 65.5 71.4L65.5 63.6L68 63.6 M77.2 75Q77.8 75 78.4 74.9Q78.9 74.8 79.4 74.6Q79.9 74.5 80.3 74.3Q80.6 74.1 80.9 73.9L80.9 72L77.6 72L77.6 69.9L83.5 69.9L83.5 74.9Q83 75.3 82.4 75.7Q81.7 76.2 80.9 76.5Q80.1 76.8 79.1 77Q78.2 77.2 77.1 77.2Q75.3 77.2 74 76.7Q72.8 76.2 71.9 75.2Q71.1 74.3 70.7 73Q70.3 71.7 70.3 70.2Q70.3 68.7 70.7 67.4Q71.1 66.1 72 65.2Q72.8 64.3 74.1 63.9Q75.4 63.4 77.2 63.4Q78.4 63.4 79.4 63.6Q80.4 63.9 81.1 64.3Q81.9 64.8 82.4 65.4Q82.9 66.1 83.2 66.9L80.6 67.7Q80.4 67.2 80.1 66.9Q79.8 66.5 79.4 66.2Q79 65.9 78.4 65.8Q77.9 65.6 77.2 65.6Q76.1 65.6 75.4 65.9Q74.6 66.3 74.1 66.9Q73.6 67.5 73.4 68.3Q73.1 69.2 73.1 70.2Q73.1 71.3 73.4 72.2Q73.6 73 74.1 73.7Q74.6 74.3 75.4 74.6Q76.1 75 77.2 75" fill="#D62300" stroke="#D62300" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M 18 83 C 28 104, 92 104, 102 83 Z" fill="#F47F24"/>
</svg>`;
export const BURGER_KING_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BURGER_KING_LOGO_SVG)}`;

export const INTUITION_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="26" fill="#0d1117"/>
  <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="25.25" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  <text x="60" y="66" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="20" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">intuition</text>
  <text x="60" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600" font-size="11" fill="#ec4899" text-anchor="middle" letter-spacing="1">.VC</text>
</svg>`;
export const INTUITION_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(INTUITION_LOGO_SVG)}`;

export const ALEPH_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="26" fill="#0d1117"/>
  <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="25.25" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  <text x="60" y="66" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="26" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">Aleph</text>
  <text x="60" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600" font-size="11" fill="#3b82f6" text-anchor="middle" letter-spacing="1">.VC</text>
</svg>`;
export const ALEPH_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ALEPH_LOGO_SVG)}`;

export const ALL_IN_CAPITAL_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="26" fill="#0d1117"/>
  <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="25.25" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  <path d="M 24 38 C 42 30, 78 46, 96 38 L 96 68 C 78 76, 42 60, 24 68 Z" fill="#ef4444"/>
  <text x="60" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="16" fill="#ffffff" text-anchor="middle" letter-spacing="0.5" transform="rotate(-3 60 56)">ALL IN</text>
  <text x="60" y="92" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" font-size="12" fill="#ffffff" text-anchor="middle" letter-spacing="0.5">CAPITAL</text>
</svg>`;
export const ALL_IN_CAPITAL_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ALL_IN_CAPITAL_LOGO_SVG)}`;

export const PICO_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="26" fill="#0d1117"/>
  <rect x="0.75" y="0.75" width="118.5" height="118.5" rx="25.25" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  <g transform="translate(13, 38)">
    <text x="0" y="24" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="24" fill="#ffffff" letter-spacing="-0.5">PICO</text>
    <text x="64" y="24" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="300" font-size="24" fill="#EAA45D">/</text>
    <text x="2" y="44" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600" font-size="13" fill="#EAA45D" letter-spacing="0.5">partners</text>
  </g>
</svg>`;
export const PICO_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PICO_LOGO_SVG)}`;

// High-fidelity vector logos for verified businesses
export const KNOWN_BRAND_LOGOS: Record<string, string> = {
  "anthoscapital.com": "/api/favicon?domain=anthoscapital.com",
  "www.anthoscapital.com": "/api/favicon?domain=anthoscapital.com",
  "anthos capital": "/api/favicon?domain=anthoscapital.com",
  "anthos": "/api/favicon?domain=anthoscapital.com",
  "allincapital.vc": ALL_IN_CAPITAL_LOGO_DATA_URI,
  "www.allincapital.vc": ALL_IN_CAPITAL_LOGO_DATA_URI,
  "allincapital": ALL_IN_CAPITAL_LOGO_DATA_URI,
  "all in capital": ALL_IN_CAPITAL_LOGO_DATA_URI,
  "allin capital": ALL_IN_CAPITAL_LOGO_DATA_URI,
  "whatsapp.com": WHATSAPP_LOGO_DATA_URI,
  "www.whatsapp.com": WHATSAPP_LOGO_DATA_URI,
  "web.whatsapp.com": WHATSAPP_LOGO_DATA_URI,
  "whatsapp": WHATSAPP_LOGO_DATA_URI,
  "bclaw.au": BCLAW_LOGO_DATA_URI,
  "www.bclaw.au": BCLAW_LOGO_DATA_URI,
  "donlanlawyers.com.au": DONLAN_LOGO_DATA_URI,
  "www.donlanlawyers.com.au": DONLAN_LOGO_DATA_URI,
  "gett.com": GETT_LOGO_DATA_URI,
  "www.gett.com": GETT_LOGO_DATA_URI,
  "gett": GETT_LOGO_DATA_URI,
  "yoouz.com": YOOUZ_LOGO_DATA_URI,
  "www.yoouz.com": YOOUZ_LOGO_DATA_URI,
  "jollibee.com.ph": JOLLIBEE_LOGO_DATA_URI,
  "www.jollibee.com.ph": JOLLIBEE_LOGO_DATA_URI,
  "jollibee.com": JOLLIBEE_LOGO_DATA_URI,
  "www.jollibee.com": JOLLIBEE_LOGO_DATA_URI,
  "jollibee.uk": JOLLIBEE_LOGO_DATA_URI,
  "jollibee.ca": JOLLIBEE_LOGO_DATA_URI,
  "jollibee.com.au": JOLLIBEE_LOGO_DATA_URI,
  "jollibee": JOLLIBEE_LOGO_DATA_URI,
  "zara.com": ZARA_LOGO_DATA_URI,
  "www.zara.com": ZARA_LOGO_DATA_URI,
  "zara": ZARA_LOGO_DATA_URI,
  "bk.com": BURGER_KING_LOGO_DATA_URI,
  "www.bk.com": BURGER_KING_LOGO_DATA_URI,
  "burgerking.com": BURGER_KING_LOGO_DATA_URI,
  "www.burgerking.com": BURGER_KING_LOGO_DATA_URI,
  "burgerking": BURGER_KING_LOGO_DATA_URI,
  "burger king": BURGER_KING_LOGO_DATA_URI,
  "dominos.com": "https://cache.dominos.com/intl/assets/img-logo-home.png",
  "www.dominos.com": "https://cache.dominos.com/intl/assets/img-logo-home.png",
  "dominos": "https://cache.dominos.com/intl/assets/img-logo-home.png",
  "domino's pizza": "https://cache.dominos.com/intl/assets/img-logo-home.png",
  "domino's": "https://cache.dominos.com/intl/assets/img-logo-home.png",
  "anthropic.com": ANTHROPIC_LOGO_DATA_URI,
  "www.anthropic.com": ANTHROPIC_LOGO_DATA_URI,
  "anthropic": ANTHROPIC_LOGO_DATA_URI,
  "cetaphil.com": "https://www.cetaphil.com/on/demandware.static/Sites-Galderma-US-Site/-/default/dw93baec63/images/logo_small.png",
  "www.cetaphil.com": "https://www.cetaphil.com/on/demandware.static/Sites-Galderma-US-Site/-/default/dw93baec63/images/logo_small.png",
  "cetaphil": "https://www.cetaphil.com/on/demandware.static/Sites-Galderma-US-Site/-/default/dw93baec63/images/logo_small.png",
  "flipper.net": "https://flipper.net/cdn/shop/files/common_logo_favicon.png?v=1765368570&width=500",
  "www.flipper.net": "https://flipper.net/cdn/shop/files/common_logo_favicon.png?v=1765368570&width=500",
  "flipper": "https://flipper.net/cdn/shop/files/common_logo_favicon.png?v=1765368570&width=500",
  "offline.vc": "https://offline.vc/lovable-uploads/2650cf8e-16d0-4051-bf71-0c3e420ea478.png",
  "www.offline.vc": "https://offline.vc/lovable-uploads/2650cf8e-16d0-4051-bf71-0c3e420ea478.png",
  "offline ventures": "https://offline.vc/lovable-uploads/2650cf8e-16d0-4051-bf71-0c3e420ea478.png",
  "amazon.com": "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
  "www.amazon.com": "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
  "amazon": "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
  "marketplace-capital.com": "https://marketplace-capital.com/assets/mc-logo.png",
  "www.marketplace-capital.com": "https://marketplace-capital.com/assets/mc-logo.png",
  "marketplace capital": "https://marketplace-capital.com/assets/mc-logo.png",
  "refalo.legal": "https://refalo.legal/wp-content/uploads/2023/11/logo.svg",
  "www.refalo.legal": "https://refalo.legal/wp-content/uploads/2023/11/logo.svg",
  "refalo": "https://refalo.legal/wp-content/uploads/2023/11/logo.svg",
  "refalo advocates malta": "https://refalo.legal/wp-content/uploads/2023/11/logo.svg",
  "refalo advocates": "https://refalo.legal/wp-content/uploads/2023/11/logo.svg",
  "mamotcv.com": "https://www.mamotcv.com/app/uploads/2024/02/LinkedIn_231009.jpg",
  "www.mamotcv.com": "https://www.mamotcv.com/app/uploads/2024/02/LinkedIn_231009.jpg",
  "mamotcv": "https://www.mamotcv.com/app/uploads/2024/02/LinkedIn_231009.jpg",
  "mamo tcv advocates": "https://www.mamotcv.com/app/uploads/2024/02/LinkedIn_231009.jpg",
  "mamo tcv": "https://www.mamotcv.com/app/uploads/2024/02/LinkedIn_231009.jpg",
  "aleph.vc": ALEPH_LOGO_DATA_URI,
  "www.aleph.vc": ALEPH_LOGO_DATA_URI,
  "aleph": ALEPH_LOGO_DATA_URI,
  "intuition.vc": INTUITION_LOGO_DATA_URI,
  "www.intuition.vc": INTUITION_LOGO_DATA_URI,
  "intuition": INTUITION_LOGO_DATA_URI,
  "pico.partners": PICO_LOGO_DATA_URI,
  "www.pico.partners": PICO_LOGO_DATA_URI,
  "pico venture partners": PICO_LOGO_DATA_URI,
  "pico": PICO_LOGO_DATA_URI,
  "gefencapital.com": "https://gefencapital.com/wp-content/uploads/2019/06/cropped-Untitled-design-45-2.png",
  "www.gefencapital.com": "https://gefencapital.com/wp-content/uploads/2019/06/cropped-Untitled-design-45-2.png",
  "gefencapital": "https://gefencapital.com/wp-content/uploads/2019/06/cropped-Untitled-design-45-2.png",
  "gefen capital": "https://gefencapital.com/wp-content/uploads/2019/06/cropped-Untitled-design-45-2.png",
  "nfx.com": "https://www.nfx.com/apple-touch-icon.png",
  "www.nfx.com": "https://www.nfx.com/apple-touch-icon.png",
  "nfx": "https://www.nfx.com/apple-touch-icon.png",
  "nfx vc": "https://www.nfx.com/apple-touch-icon.png",
  "2b.vc": "https://www.2b.vc/wp-content/uploads/2022/06/logo-copy.jpg",
  "www.2b.vc": "https://www.2b.vc/wp-content/uploads/2022/06/logo-copy.jpg",
  "2b": "https://www.2b.vc/wp-content/uploads/2022/06/logo-copy.jpg",
  "ssmgroup.org": "https://ssmgroup.org/wp-content/uploads/2021/01/ssm-logo.png",
  "www.ssmgroup.org": "https://ssmgroup.org/wp-content/uploads/2021/01/ssm-logo.png",
  "ssm group malta": "https://ssmgroup.org/wp-content/uploads/2021/01/ssm-logo.png",
  "ssm group": "https://ssmgroup.org/wp-content/uploads/2021/01/ssm-logo.png",
  "cleanton-management.co.il": CLEANTON_LOGO_DATA_URI,
  "www.cleanton-management.co.il": CLEANTON_LOGO_DATA_URI,
  "cleanton-management": CLEANTON_LOGO_DATA_URI,
  "cleanton.co.il": CLEANTON_LOGO_DATA_URI,
  "www.cleanton.co.il": CLEANTON_LOGO_DATA_URI,
  "cleanton": CLEANTON_LOGO_DATA_URI,
  "damagedsociety.co.uk": "https://damagedsociety.co.uk/cdn/shop/files/DMG_SCY-spacing_bb3310a1-65fa-4111-b4c5-15d6b30706a5.png?v=1630062009&width=1200",
  "www.damagedsociety.co.uk": "https://damagedsociety.co.uk/cdn/shop/files/DMG_SCY-spacing_bb3310a1-65fa-4111-b4c5-15d6b30706a5.png?v=1630062009&width=1200",
  "damagedsociety": "https://damagedsociety.co.uk/cdn/shop/files/DMG_SCY-spacing_bb3310a1-65fa-4111-b4c5-15d6b30706a5.png?v=1630062009&width=1200",
  "pop-boutique.com": "https://pop-boutique.com/cdn/shop/files/pop-boutique_271x136.png?v=1614310573",
  "www.pop-boutique.com": "https://pop-boutique.com/cdn/shop/files/pop-boutique_271x136.png?v=1614310573",
  "pop-boutique": "https://pop-boutique.com/cdn/shop/files/pop-boutique_271x136.png?v=1614310573",
  "chaimkevip.com": "https://chaimkevip.com/wp-content/uploads/2023/05/logo-vip.png",
  "www.chaimkevip.com": "https://chaimkevip.com/wp-content/uploads/2023/05/logo-vip.png",
  "chaimkevip": "https://chaimkevip.com/wp-content/uploads/2023/05/logo-vip.png",
  "proximus.be": "https://www.proximus.be/dam/jcr:5411f90f-ae6e-4d87-a4c9-583a7f2e4e47/cdn/brand/logos/proximus~2017-08-29-13-57-34~cache.png",
  "www.proximus.be": "https://www.proximus.be/dam/jcr:5411f90f-ae6e-4d87-a4c9-583a7f2e4e47/cdn/brand/logos/proximus~2017-08-29-13-57-34~cache.png",
  "proximus": "https://www.proximus.be/dam/jcr:5411f90f-ae6e-4d87-a4c9-583a7f2e4e47/cdn/brand/logos/proximus~2017-08-29-13-57-34~cache.png",
  "azrielimalls.co.il": "https://www.azrielimalls.co.il/assets/logos/small_logo.jpg",
  "www.azrielimalls.co.il": "https://www.azrielimalls.co.il/assets/logos/small_logo.jpg",
  "azrieli.com": "https://www.azrielimalls.co.il/assets/logos/small_logo.jpg",
  "www.azrieli.com": "https://www.azrielimalls.co.il/assets/logos/small_logo.jpg",
  "azrieli": "https://www.azrielimalls.co.il/assets/logos/small_logo.jpg",
  "multipharma.be": "https://www.multipharma.be/on/demandware.static/Sites-Multipharma-Webshop-BE-Site/-/default/dw4b5246f9/images/Logo_Multipharma_Fond_Blanc_RVB_no_whiteroom.png",
  "www.multipharma.be": "https://www.multipharma.be/on/demandware.static/Sites-Multipharma-Webshop-BE-Site/-/default/dw4b5246f9/images/Logo_Multipharma_Fond_Blanc_RVB_no_whiteroom.png",
  "multipharma": "https://www.multipharma.be/on/demandware.static/Sites-Multipharma-Webshop-BE-Site/-/default/dw4b5246f9/images/Logo_Multipharma_Fond_Blanc_RVB_no_whiteroom.png",
  "toopoptiek.com": "https://www.toopoptiek.com/quality_auto/Logo%20toop%20officiele%20groene_edited.png",
  "www.toopoptiek.com": "https://www.toopoptiek.com/quality_auto/Logo%20toop%20officiele%20groene_edited.png",
  "toopoptiek": "https://www.toopoptiek.com/quality_auto/Logo%20toop%20officiele%20groene_edited.png",
  "izci.be": "https://www.izci.be/themes/custom/bosch/logo.svg",
  "www.izci.be": "https://www.izci.be/themes/custom/bosch/logo.svg",
  "izci": "https://www.izci.be/themes/custom/bosch/logo.svg",
  "vandenbalck.be": "https://vandenbalck.be/wp-content/uploads/2024/02/Logo-slagzin_-rood.png",
  "www.vandenbalck.be": "https://vandenbalck.be/wp-content/uploads/2024/02/Logo-slagzin_-rood.png",
  "vandenbalck": "https://vandenbalck.be/wp-content/uploads/2024/02/Logo-slagzin_-rood.png",
  "zoom.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2D8CFF"/>
      <path d="M24 38 C24 33.58 27.58 30 32 30 H52 C56.42 30 60 33.58 60 38 V62 C60 66.42 56.42 70 52 70 H32 C27.58 70 24 66.42 24 62 Z" fill="#ffffff"/>
      <path d="M64 43.5 L74 36 C75.5 35 77 36 77 38 V62 C77 64 75.5 65 74 64 L64 56.5 Z" fill="#ffffff"/>
    </svg>`),
  "www.zoom.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2D8CFF"/>
      <path d="M24 38 C24 33.58 27.58 30 32 30 H52 C56.42 30 60 33.58 60 38 V62 C60 66.42 56.42 70 52 70 H32 C27.58 70 24 66.42 24 62 Z" fill="#ffffff"/>
      <path d="M64 43.5 L74 36 C75.5 35 77 36 77 38 V62 C77 64 75.5 65 74 64 L64 56.5 Z" fill="#ffffff"/>
    </svg>`),
  "zoom.us": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2D8CFF"/>
      <path d="M24 38 C24 33.58 27.58 30 32 30 H52 C56.42 30 60 33.58 60 38 V62 C60 66.42 56.42 70 52 70 H32 C27.58 70 24 66.42 24 62 Z" fill="#ffffff"/>
      <path d="M64 43.5 L74 36 C75.5 35 77 36 77 38 V62 C77 64 75.5 65 74 64 L64 56.5 Z" fill="#ffffff"/>
    </svg>`),
  "www.zoom.us": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2D8CFF"/>
      <path d="M24 38 C24 33.58 27.58 30 32 30 H52 C56.42 30 60 33.58 60 38 V62 C60 66.42 56.42 70 52 70 H32 C27.58 70 24 66.42 24 62 Z" fill="#ffffff"/>
      <path d="M64 43.5 L74 36 C75.5 35 77 36 77 38 V62 C77 64 75.5 65 74 64 L64 56.5 Z" fill="#ffffff"/>
    </svg>`),
  "facebook.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1877f2"/>
      <path d="M62 50 H52 V42 C52 38 54 36 58 36 H63 V24 H52 C41 24 37 31 37 41 V50 H28 V62 H37 V96 H52 V62 H61 L62 50 Z" fill="#ffffff"/>
    </svg>`),
  "www.facebook.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1877f2"/>
      <path d="M62 50 H52 V42 C52 38 54 36 58 36 H63 V24 H52 C41 24 37 31 37 41 V50 H28 V62 H37 V96 H52 V62 H61 L62 50 Z" fill="#ffffff"/>
    </svg>`),
  "reddit.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <circle cx="50" cy="50" r="50" fill="#FF4500"/>
      <circle cx="50" cy="56" r="23" fill="#FFFFFF"/>
      <circle cx="41" cy="54" r="4.5" fill="#FF4500"/>
      <circle cx="59" cy="54" r="4.5" fill="#FF4500"/>
      <path d="M 42 65 Q 50 71 58 65" stroke="#FF4500" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="25" cy="54" r="5.5" fill="#FFFFFF"/>
      <circle cx="75" cy="54" r="5.5" fill="#FFFFFF"/>
      <circle cx="67" cy="24" r="4.5" fill="#FFFFFF"/>
      <path d="M 50 33 L 56 22 L 65 24" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </svg>`),
  "www.reddit.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <circle cx="50" cy="50" r="50" fill="#FF4500"/>
      <circle cx="50" cy="56" r="23" fill="#FFFFFF"/>
      <circle cx="41" cy="54" r="4.5" fill="#FF4500"/>
      <circle cx="59" cy="54" r="4.5" fill="#FF4500"/>
      <path d="M 42 65 Q 50 71 58 65" stroke="#FF4500" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="25" cy="54" r="5.5" fill="#FFFFFF"/>
      <circle cx="75" cy="54" r="5.5" fill="#FFFFFF"/>
      <circle cx="67" cy="24" r="4.5" fill="#FFFFFF"/>
      <path d="M 50 33 L 56 22 L 65 24" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </svg>`),
  "uber.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#000000"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="22" fill="#ffffff" text-anchor="middle" letter-spacing="1">UBER</text>
    </svg>`),
  "www.uber.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#000000"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="22" fill="#ffffff" text-anchor="middle" letter-spacing="1">UBER</text>
    </svg>`),
  "hertz.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
      <circle cx="72" cy="72" r="72" fill="#f3c300"/>
      <g>
        <polygon fill="#ffffff" points="89.41 115.25 36.89 115.25 39.5 102.94 92.04 102.93 89.41 115.25"/>
        <polygon fill="#18181b" points="93.35 28.75 86.78 59.59 62.61 59.59 69.17 28.75 55.27 28.75 41.22 94.94 55.11 94.94 59.96 72.01 84.14 72.01 79.27 94.94 93.05 94.94 107.11 28.75 93.35 28.75"/>
      </g>
    </svg>`),
  "www.hertz.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
      <circle cx="72" cy="72" r="72" fill="#f3c300"/>
      <g>
        <polygon fill="#ffffff" points="89.41 115.25 36.89 115.25 39.5 102.94 92.04 102.93 89.41 115.25"/>
        <polygon fill="#18181b" points="93.35 28.75 86.78 59.59 62.61 59.59 69.17 28.75 55.27 28.75 41.22 94.94 55.11 94.94 59.96 72.01 84.14 72.01 79.27 94.94 93.05 94.94 107.11 28.75 93.35 28.75"/>
      </g>
    </svg>`),
  "hertz": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
      <circle cx="72" cy="72" r="72" fill="#f3c300"/>
      <g>
        <polygon fill="#ffffff" points="89.41 115.25 36.89 115.25 39.5 102.94 92.04 102.93 89.41 115.25"/>
        <polygon fill="#18181b" points="93.35 28.75 86.78 59.59 62.61 59.59 69.17 28.75 55.27 28.75 41.22 94.94 55.11 94.94 59.96 72.01 84.14 72.01 79.27 94.94 93.05 94.94 107.11 28.75 93.35 28.75"/>
      </g>
    </svg>`),
  "spotify.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <circle cx="50" cy="50" r="50" fill="#1DB954"/>
      <path d="M28 40 C44 35 62 38 74 44 M30 52 C44 47 58 50 69 55 M33 64 C43 60 54 62 64 66" fill="none" stroke="#000000" stroke-width="6" stroke-linecap="round"/>
    </svg>`),
  "www.spotify.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <circle cx="50" cy="50" r="50" fill="#1DB954"/>
      <path d="M28 40 C44 35 62 38 74 44 M30 52 C44 47 58 50 69 55 M33 64 C43 60 54 62 64 66" fill="none" stroke="#000000" stroke-width="6" stroke-linecap="round"/>
    </svg>`),
  "usa.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0A2540"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke="#E63946" stroke-width="3"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="24" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">USA</text>
    </svg>`),
  "www.usa.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0A2540"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke="#E63946" stroke-width="3"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="24" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">USA</text>
    </svg>`),
  "midtownwellness.co.uk": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#18181b"/>
      <g fill="#f4f4f5">
        <rect x="22" y="24" width="6" height="52" rx="3"/>
        <rect x="34" y="32" width="6" height="44" rx="3"/>
        <rect x="46" y="20" width="6" height="60" rx="3"/>
        <rect x="58" y="32" width="6" height="44" rx="3"/>
        <rect x="70" y="24" width="6" height="52" rx="3"/>
      </g>
    </svg>`),
  "coventgardenmassage.co.uk": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#18181b"/>
      <g fill="#f4f4f5">
        <rect x="22" y="24" width="6" height="52" rx="3"/>
        <rect x="34" y="32" width="6" height="44" rx="3"/>
        <rect x="46" y="20" width="6" height="60" rx="3"/>
        <rect x="58" y="32" width="6" height="44" rx="3"/>
        <rect x="70" y="24" width="6" height="52" rx="3"/>
      </g>
    </svg>`),
  "spaandmassage.co.uk": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#292524"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke="#d97706" stroke-width="3"/>
      <path d="M50 24 C45 32 36 40 36 50 C36 60 42 66 50 72 C58 66 64 60 64 50 C64 40 55 32 50 24 Z" fill="#f59e0b"/>
      <circle cx="50" cy="46" r="6" fill="#fef3c7"/>
    </svg>`),
  "latakiano.be": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0f172a"/>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#eab308" stroke-width="2.5"/>
      <text x="50" y="58" font-family="'Playfair Display', serif" font-weight="bold" font-size="34" fill="#facc15" text-anchor="middle">LB</text>
      <path d="M38 70 Q50 64 62 70" stroke="#facc15" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`),
  "latakianobarbero.be": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0f172a"/>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#eab308" stroke-width="2.5"/>
      <text x="50" y="58" font-family="'Playfair Display', serif" font-weight="bold" font-size="34" fill="#facc15" text-anchor="middle">LB</text>
      <path d="M38 70 Q50 64 62 70" stroke="#facc15" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`),
  "bpost.be": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#dc2626"/>
      <circle cx="50" cy="50" r="32" fill="#ffffff"/>
      <path d="M38 38 H52 C58 38 62 42 62 48 C62 54 58 58 52 58 H44 V68 H38 V38 Z" fill="#dc2626"/>
      <circle cx="50" cy="48" r="4" fill="#ffffff"/>
    </svg>`),
  "bol.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0000a4"/>
      <text x="46" y="58" font-family="Arial, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle">bol.</text>
      <circle cx="76" cy="53" r="5" fill="#00b4f0"/>
    </svg>`),
  "immoweb.be": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0284c7"/>
      <path d="M50 20 L24 44 H34 V74 H66 V44 H76 Z" fill="#ffffff"/>
      <rect x="58" y="26" width="6" height="12" fill="#ffffff"/>
      <rect x="44" y="52" width="12" height="22" rx="2" fill="#0284c7"/>
    </svg>`),
  "graftonpharmacy.co.uk": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#15803d"/>
      <rect x="42" y="24" width="16" height="52" rx="4" fill="#ffffff"/>
      <rect x="24" y="42" width="52" height="16" rx="4" fill="#ffffff"/>
    </svg>`),
  "cnn.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#cc0000"/>
      <text x="50" y="60" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-1">CNN</text>
    </svg>`),
  "edition.cnn.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#cc0000"/>
      <text x="50" y="60" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-1">CNN</text>
    </svg>`),
  "dunkindonuts.com": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "www.dunkindonuts.com": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "dunkin.com": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "www.dunkin.com": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "dunkin": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "dunkin donuts": "https://upload.wikimedia.org/wikipedia/commons/c/cc/Dunkin-donuts-1-logo-png-transparent.png",
  "target.com": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Target_logo.svg",
  "www.target.com": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Target_logo.svg",
  "target": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Target_logo.svg",
  "starbucks.com": "https://upload.wikimedia.org/wikipedia/en/d/d3/Starbucks_Corporation_Logo_2011.svg",
  "www.starbucks.com": "https://upload.wikimedia.org/wikipedia/en/d/d3/Starbucks_Corporation_Logo_2011.svg",
  "starbucks": "https://upload.wikimedia.org/wikipedia/en/d/d3/Starbucks_Corporation_Logo_2011.svg",
  "afore.vc": "https://cdn.prod.website-files.com/62715edd66fdd76d96199f00/62715edd66fdd7362c199f69_Frame%20278.png",
  "www.afore.vc": "https://cdn.prod.website-files.com/62715edd66fdd76d96199f00/62715edd66fdd7362c199f69_Frame%20278.png",
  "aforecapital.com": "https://cdn.prod.website-files.com/62715edd66fdd76d96199f00/62715edd66fdd7362c199f69_Frame%20278.png",
  "www.aforecapital.com": "https://cdn.prod.website-files.com/62715edd66fdd76d96199f00/62715edd66fdd7362c199f69_Frame%20278.png",
  "afore-capital-san-francisco.co.il": "https://cdn.prod.website-files.com/62715edd66fdd76d96199f00/62715edd66fdd7362c199f69_Frame%20278.png",
  "cavalry.vc": "https://assets.super.so/b18aaac5-183d-485f-a14f-08f7666a1c94/images/9208b970-9e34-46fb-9dac-d0bc4a3eb170/cv_notion_logo_1.png?width=1600",
  "www.cavalry.vc": "https://assets.super.so/b18aaac5-183d-485f-a14f-08f7666a1c94/images/9208b970-9e34-46fb-9dac-d0bc4a3eb170/cv_notion_logo_1.png?width=1600",
  "foundersfuture.com": "https://cdn.prod.website-files.com/675b0f49e8a9aae0e5259468/688720478caca7dbcfd5af4b_webclip.png",
  "www.foundersfuture.com": "https://cdn.prod.website-files.com/675b0f49e8a9aae0e5259468/688720478caca7dbcfd5af4b_webclip.png",
  "legal500.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1e1b4b"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#f59e0b" stroke-width="2"/>
      <text x="50" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#facc15" text-anchor="middle" letter-spacing="-1">L500</text>
      <rect x="25" y="68" width="50" height="3" rx="1.5" fill="#facc15"/>
    </svg>`),
  "www.legal500.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1e1b4b"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#f59e0b" stroke-width="2"/>
      <text x="50" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#facc15" text-anchor="middle" letter-spacing="-1">L500</text>
      <rect x="25" y="68" width="50" height="3" rx="1.5" fill="#facc15"/>
    </svg>`),
  "l500.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1e1b4b"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#f59e0b" stroke-width="2"/>
      <text x="50" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#facc15" text-anchor="middle" letter-spacing="-1">L500</text>
      <rect x="25" y="68" width="50" height="3" rx="1.5" fill="#facc15"/>
    </svg>`),
  "l500": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1e1b4b"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#f59e0b" stroke-width="2"/>
      <text x="50" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#facc15" text-anchor="middle" letter-spacing="-1">L500</text>
      <rect x="25" y="68" width="50" height="3" rx="1.5" fill="#facc15"/>
    </svg>`),
  "legal-500": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#1e1b4b"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#f59e0b" stroke-width="2"/>
      <text x="50" y="56" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#facc15" text-anchor="middle" letter-spacing="-1">L500</text>
      <rect x="25" y="68" width="50" height="3" rx="1.5" fill="#facc15"/>
    </svg>`),
  "nevadalegalservices.org": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" rx="20" fill="#1e3a8a"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#3b82f6" stroke-width="2"/>
      <text x="50" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="32" fill="#ffffff" text-anchor="middle" letter-spacing="-1">NLS</text>
    </svg>`),
  "www.nevadalegalservices.org": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" rx="20" fill="#1e3a8a"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#3b82f6" stroke-width="2"/>
      <text x="50" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="32" fill="#ffffff" text-anchor="middle" letter-spacing="-1">NLS</text>
    </svg>`),
  "nevadalegalservices": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" rx="20" fill="#1e3a8a"/>
      <rect x="5" y="5" width="90" height="90" rx="16" fill="none" stroke="#3b82f6" stroke-width="2"/>
      <text x="50" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="32" fill="#ffffff" text-anchor="middle" letter-spacing="-1">NLS</text>
    </svg>`),
  "lernerandrowe.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#f59e0b"/>
      <text x="50" y="62" font-family="'Arial Black', Impact, sans-serif" font-weight="900" font-size="34" fill="#000000" text-anchor="middle" letter-spacing="-1">LR</text>
    </svg>`),
  "www.lernerandrowe.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#f59e0b"/>
      <text x="50" y="62" font-family="'Arial Black', Impact, sans-serif" font-weight="900" font-size="34" fill="#000000" text-anchor="middle" letter-spacing="-1">LR</text>
    </svg>`),
  "mcveaghfleming.co.nz": "https://cdn.prod.website-files.com/64efab8a0be0daa6d5f3a0bb/699e1239b47daf53a6847818_MF%20Webclip%20brand%20256.png",
  "www.mcveaghfleming.co.nz": "https://cdn.prod.website-files.com/64efab8a0be0daa6d5f3a0bb/699e1239b47daf53a6847818_MF%20Webclip%20brand%20256.png",
  "vanlawfirm.com": "https://vanlawfirm.com/wp-content/themes/vanlawfirm-rebuild/assets/favicon/apple-touch-icon.png",
  "www.vanlawfirm.com": "https://vanlawfirm.com/wp-content/themes/vanlawfirm-rebuild/assets/favicon/apple-touch-icon.png",
  "macquariecentre.com.au": "https://www.macquariecentre.com.au/retailidentity/macquariecentre/apple-touch-icon-152x152-precomposed.png",
  "www.macquariecentre.com.au": "https://www.macquariecentre.com.au/retailidentity/macquariecentre/apple-touch-icon-152x152-precomposed.png",
  "worldsquare.com.au": "https://worldsquare.com.au/wp-content/uploads/2021/07/WSQ_Ideogram_Positive_RedRGB-Copy-copy-300x300.png",
  "www.worldsquare.com.au": "https://worldsquare.com.au/wp-content/uploads/2021/07/WSQ_Ideogram_Positive_RedRGB-Copy-copy-300x300.png",
  "crownace.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "www.crownace.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "crownacehardware.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "www.crownacehardware.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "acehardware.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "www.acehardware.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Ace_Hardware_Logo.svg/500px-Ace_Hardware_Logo.svg.png",
  "districtuae.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0284c7"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="26" fill="#ffffff" text-anchor="middle">DRE</text>
    </svg>`),
  "www.districtuae.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0284c7"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="26" fill="#ffffff" text-anchor="middle">DRE</text>
    </svg>`),
  "thecapitalavenue.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#d97706"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="26" fill="#ffffff" text-anchor="middle">TCA</text>
    </svg>`),
  "www.thecapitalavenue.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#d97706"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="26" fill="#ffffff" text-anchor="middle">TCA</text>
    </svg>`),
  "freecancellations.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#4f46e5"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle">FC</text>
    </svg>`),
  "www.freecancellations.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#4f46e5"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle">FC</text>
    </svg>`),
  "timehotels.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2563eb"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="24" fill="#ffffff" text-anchor="middle">TIME</text>
    </svg>`),
  "www.timehotels.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#2563eb"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <text x="50" y="58" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="900" font-size="24" fill="#ffffff" text-anchor="middle">TIME</text>
    </svg>`),
  "mastercard.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#ffffff"/>
      <circle cx="40" cy="50" r="24" fill="#eb001b"/>
      <circle cx="60" cy="50" r="24" fill="#f79e1b" fill-opacity="0.85"/>
    </svg>`),
  "tinder.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <defs>
        <linearGradient id="tinderGrad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#fd297b"/>
          <stop offset="50%" stop-color="#ff5864"/>
          <stop offset="100%" stop-color="#ff655b"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#tinderGrad)"/>
      <path d="M52 20 C52 20 40 33 40 48 C40 56 46 63 54 63 C58 63 62 61 65 58 C65 67 58 76 48 76 C37 76 28 67 28 55 C28 41 38 30 46 22 C44 26 44 31 46 34 C48 37 52 38 54 36 C56 34 56 28 52 20 Z" fill="#ffffff"/>
    </svg>`),
  "www.tinder.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <defs>
        <linearGradient id="tinderGrad2" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#fd297b"/>
          <stop offset="50%" stop-color="#ff5864"/>
          <stop offset="100%" stop-color="#ff655b"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#tinderGrad2)"/>
      <path d="M52 20 C52 20 40 33 40 48 C40 56 46 63 54 63 C58 63 62 61 65 58 C65 67 58 76 48 76 C37 76 28 67 28 55 C28 41 38 30 46 22 C44 26 44 31 46 34 C48 37 52 38 54 36 C56 34 56 28 52 20 Z" fill="#ffffff"/>
    </svg>`),
  "leopoldhotelantwerp.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#7c2d12"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke="#fcd34d" stroke-width="2"/>
      <text x="50" y="58" font-family="'Playfair Display', Georgia, serif" font-weight="bold" font-size="30" fill="#fef08a" text-anchor="middle">HL</text>
    </svg>`),
  "londontrustedtherapy.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0f766e"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#5eead4" stroke-width="3"/>
      <path d="M50 28 C42 36 34 46 34 56 C34 66 42 72 50 72 C58 72 66 66 66 56 C66 46 58 36 50 28 Z" fill="#2dd4bf"/>
      <path d="M50 42 C46 48 42 54 42 60 C42 64 46 68 50 68 C54 68 58 64 58 60 C58 54 54 48 50 42 Z" fill="#ccfbf1"/>
    </svg>`),
  "kempinski.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#831843"/>
      <polygon points="50,22 58,38 76,38 62,50 67,68 50,56 33,68 38,50 24,38 42,38" fill="#facc15"/>
      <text x="50" y="86" font-family="'Cinzel', serif, Georgia" font-weight="bold" font-size="12" fill="#facc15" text-anchor="middle" letter-spacing="1">KEMPINSKI</text>
    </svg>`),
  "ibm.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#001d6c"/>
      <text x="50" y="60" font-family="'Arial Black', Impact, sans-serif" font-weight="900" font-size="30" fill="#4589ff" text-anchor="middle" letter-spacing="1">IBM</text>
    </svg>`),
  "ups.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#351c15"/>
      <path d="M50 20 L76 30 V56 C76 72 50 82 50 82 C50 82 24 72 24 56 V30 Z" fill="#ffb500"/>
      <text x="50" y="60" font-family="Arial Black, sans-serif" font-weight="bold" font-size="20" fill="#351c15" text-anchor="middle">ups</text>
    </svg>`),
  "aa.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#00447c"/>
      <path d="M32 30 L46 70 H54 L68 30 H58 L50 56 L42 30 Z" fill="#ffffff"/>
      <path d="M50 36 L62 70 H70 L82 36 H73 L66 60 L59 36 Z" fill="#c3102f"/>
    </svg>`),
  "tajhotels.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#292524"/>
      <path d="M50 22 C38 34 30 48 30 62 C30 72 38 78 50 78 C62 78 70 72 70 62 C70 48 62 34 50 22 Z" fill="#d97706"/>
      <circle cx="50" cy="54" r="10" fill="#fef3c7"/>
    </svg>`),
  "digitalparkae.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0d9488"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4 2"/>
      <circle cx="50" cy="50" r="26" fill="none" stroke="#ffffff" stroke-width="2"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">DP</text>
      <path d="M36 50 H42 M58 50 H64 M50 36 V42 M50 58 V64" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`),
  "switch.com.mt": "https://switch.com.mt/wp-content/uploads/2020/09/Switch25-196x46-1.png",
  "www.switch.com.mt": "https://switch.com.mt/wp-content/uploads/2020/09/Switch25-196x46-1.png",
  "switch": "https://switch.com.mt/wp-content/uploads/2020/09/Switch25-196x46-1.png",
  "switchmalta": "https://switch.com.mt/wp-content/uploads/2020/09/Switch25-196x46-1.png",
  "www.digitalparkae.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0d9488"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4 2"/>
      <circle cx="50" cy="50" r="26" fill="none" stroke="#ffffff" stroke-width="2"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">DP</text>
      <path d="M36 50 H42 M58 50 H64 M50 36 V42 M50 58 V64" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`),
  "digitalpark.ae": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0d9488"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4 2"/>
      <circle cx="50" cy="50" r="26" fill="none" stroke="#ffffff" stroke-width="2"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">DP</text>
      <path d="M36 50 H42 M58 50 H64 M50 36 V42 M50 58 V64" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`),
  "www.digitalpark.ae": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
      <rect width="100" height="100" fill="#0d9488"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4 2"/>
      <circle cx="50" cy="50" r="26" fill="none" stroke="#ffffff" stroke-width="2"/>
      <text x="50" y="59" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="28" fill="#ffffff" text-anchor="middle" letter-spacing="-0.5">DP</text>
      <path d="M36 50 H42 M58 50 H64 M50 36 V42 M50 58 V64" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`),
  "brusselsdental.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#0c4a6e"/>
      <path d="M42 32 C34 32 28 38 28 48 C28 62 36 78 44 88 C46 90 50 90 52 86 C55 80 58 72 60 66 C62 72 65 80 68 86 C70 90 74 90 76 88 C84 78 92 62 92 48 C92 38 86 32 78 32 C72 32 66 36 60 42 C54 36 48 32 42 32 Z" fill="#38bdf8"/>
      <path d="M44 42 C38 42 34 46 34 52 C34 62 40 74 46 82 C47 83 49 83 50 80 C52 74 54 66 56 60 C52 52 48 44 44 42 Z" fill="#e0f2fe" opacity="0.9"/>
      <text x="60" y="106" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="13" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">DTC DENTAL</text>
    </svg>`),
  "www.brusselsdental.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#0c4a6e"/>
      <path d="M42 32 C34 32 28 38 28 48 C28 62 36 78 44 88 C46 90 50 90 52 86 C55 80 58 72 60 66 C62 72 65 80 68 86 C70 90 74 90 76 88 C84 78 92 62 92 48 C92 38 86 32 78 32 C72 32 66 36 60 42 C54 36 48 32 42 32 Z" fill="#38bdf8"/>
      <path d="M44 42 C38 42 34 46 34 52 C34 62 40 74 46 82 C47 83 49 83 50 80 C52 74 54 66 56 60 C52 52 48 44 44 42 Z" fill="#e0f2fe" opacity="0.9"/>
      <text x="60" y="106" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="13" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">DTC DENTAL</text>
    </svg>`),
  "brusselsdental": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#0c4a6e"/>
      <path d="M42 32 C34 32 28 38 28 48 C28 62 36 78 44 88 C46 90 50 90 52 86 C55 80 58 72 60 66 C62 72 65 80 68 86 C70 90 74 90 76 88 C84 78 92 62 92 48 C92 38 86 32 78 32 C72 32 66 36 60 42 C54 36 48 32 42 32 Z" fill="#38bdf8"/>
      <path d="M44 42 C38 42 34 46 34 52 C34 62 40 74 46 82 C47 83 49 83 50 80 C52 74 54 66 56 60 C52 52 48 44 44 42 Z" fill="#e0f2fe" opacity="0.9"/>
      <text x="60" y="106" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="13" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">DTC DENTAL</text>
    </svg>`),
  "doverstreetmarket.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#09090b"/>
      <path d="M60 22 L26 48 L32 48 L32 94 L88 94 L88 48 L94 48 Z" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M60 30 L38 48 L44 48 L44 88 L76 88 L76 48 L82 48 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="60" y="60" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="10" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">DOVER</text>
      <text x="60" y="71" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">STREET</text>
      <text x="60" y="82" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">MARKET</text>
    </svg>`),
  "www.doverstreetmarket.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#09090b"/>
      <path d="M60 22 L26 48 L32 48 L32 94 L88 94 L88 48 L94 48 Z" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M60 30 L38 48 L44 48 L44 88 L76 88 L76 48 L82 48 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="60" y="60" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="10" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">DOVER</text>
      <text x="60" y="71" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">STREET</text>
      <text x="60" y="82" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">MARKET</text>
    </svg>`),
  "london.doverstreetmarket.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#09090b"/>
      <path d="M60 22 L26 48 L32 48 L32 94 L88 94 L88 48 L94 48 Z" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M60 30 L38 48 L44 48 L44 88 L76 88 L76 48 L82 48 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="60" y="60" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="10" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">DOVER</text>
      <text x="60" y="71" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">STREET</text>
      <text x="60" y="82" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">MARKET</text>
    </svg>`),
  "doverstreetmarket": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#09090b"/>
      <path d="M60 22 L26 48 L32 48 L32 94 L88 94 L88 48 L94 48 Z" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M60 30 L38 48 L44 48 L44 88 L76 88 L76 48 L82 48 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="60" y="60" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="10" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">DOVER</text>
      <text x="60" y="71" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">STREET</text>
      <text x="60" y="82" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="900" font-size="9" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">MARKET</text>
    </svg>`),
  "sutas.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#059669"/>
      <circle cx="60" cy="60" r="46" fill="#ffffff"/>
      <path d="M26 65 C40 55, 80 55, 94 65 L94 82 C80 94, 40 94, 26 82 Z" fill="#10b981"/>
      <circle cx="60" cy="42" r="14" fill="#f59e0b"/>
      <text x="60" y="78" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" fill="#065f46" text-anchor="middle" letter-spacing="0.5">SÜTAŞ</text>
    </svg>`),
  "www.sutas.com": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#059669"/>
      <circle cx="60" cy="60" r="46" fill="#ffffff"/>
      <path d="M26 65 C40 55, 80 55, 94 65 L94 82 C80 94, 40 94, 26 82 Z" fill="#10b981"/>
      <circle cx="60" cy="42" r="14" fill="#f59e0b"/>
      <text x="60" y="78" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" fill="#065f46" text-anchor="middle" letter-spacing="0.5">SÜTAŞ</text>
    </svg>`),
  "sutas.com.tr": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#059669"/>
      <circle cx="60" cy="60" r="46" fill="#ffffff"/>
      <path d="M26 65 C40 55, 80 55, 94 65 L94 82 C80 94, 40 94, 26 82 Z" fill="#10b981"/>
      <circle cx="60" cy="42" r="14" fill="#f59e0b"/>
      <text x="60" y="78" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" fill="#065f46" text-anchor="middle" letter-spacing="0.5">SÜTAŞ</text>
    </svg>`),
  "www.sutas.com.tr": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#059669"/>
      <circle cx="60" cy="60" r="46" fill="#ffffff"/>
      <path d="M26 65 C40 55, 80 55, 94 65 L94 82 C80 94, 40 94, 26 82 Z" fill="#10b981"/>
      <circle cx="60" cy="42" r="14" fill="#f59e0b"/>
      <text x="60" y="78" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" fill="#065f46" text-anchor="middle" letter-spacing="0.5">SÜTAŞ</text>
    </svg>`),
  "sutas": "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <rect width="120" height="120" rx="24" fill="#059669"/>
      <circle cx="60" cy="60" r="46" fill="#ffffff"/>
      <path d="M26 65 C40 55, 80 55, 94 65 L94 82 C80 94, 40 94, 26 82 Z" fill="#10b981"/>
      <circle cx="60" cy="42" r="14" fill="#f59e0b"/>
      <text x="60" y="78" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="18" fill="#065f46" text-anchor="middle" letter-spacing="0.5">SÜTAŞ</text>
    </svg>`),
  "stripe.com": "https://images.stripeassets.com/fzn2n1nzq965/4vVgZi0ZMoEzOhkcv7EVwK/8cce6fdcf2733b2ec8e99548908847ed/favicon.png?w=180&h=180",
  "www.stripe.com": "https://images.stripeassets.com/fzn2n1nzq965/4vVgZi0ZMoEzOhkcv7EVwK/8cce6fdcf2733b2ec8e99548908847ed/favicon.png?w=180&h=180",
  "stripe": "https://images.stripeassets.com/fzn2n1nzq965/4vVgZi0ZMoEzOhkcv7EVwK/8cce6fdcf2733b2ec8e99548908847ed/favicon.png?w=180&h=180",
  "backbone.ventures": "https://static.wixstatic.com/media/9b90d6_a578da1f0c284c1c9a7ca94ea3a1470d%7Emv2.png",
  "www.backbone.ventures": "https://static.wixstatic.com/media/9b90d6_a578da1f0c284c1c9a7ca94ea3a1470d%7Emv2.png",
  "lumolabs.io": "https://lumofunds.vc/lumo-logo.png",
  "www.lumolabs.io": "https://lumofunds.vc/lumo-logo.png",
  "lumofunds.vc": "https://lumofunds.vc/lumo-logo.png",
  "www.lumofunds.vc": "https://lumofunds.vc/lumo-logo.png",
  "phoenixcourt.co": "https://www.phoenixcourt.vc/apple-icon.png?apple-icon.249ftcom0dxfh.png",
  "www.phoenixcourt.co": "https://www.phoenixcourt.vc/apple-icon.png?apple-icon.249ftcom0dxfh.png",
  "phoenixcourt.vc": "https://www.phoenixcourt.vc/apple-icon.png?apple-icon.249ftcom0dxfh.png",
  "www.phoenixcourt.vc": "https://www.phoenixcourt.vc/apple-icon.png?apple-icon.249ftcom0dxfh.png",
  "smok.vc": "https://www.smok.vc/wp-content/uploads/2025/03/Smok-Ventures-logo_SMOK-RED.png",
  "www.smok.vc": "https://www.smok.vc/wp-content/uploads/2025/03/Smok-Ventures-logo_SMOK-RED.png",
  "outlander.vc": "https://outlander.vc/wp-content/themes/outlander/assets/imgs/logo.png",
  "www.outlander.vc": "https://outlander.vc/wp-content/themes/outlander/assets/imgs/logo.png",
  "threshold.vc": "/api/favicon?domain=threshold.vc",
  "www.threshold.vc": "/api/favicon?domain=threshold.vc",
  "mcdonalds.com": "https://upload.wikimedia.org/wikipedia/commons/3/36/McDonald%27s_Golden_Arches.svg",
  "www.mcdonalds.com": "https://upload.wikimedia.org/wikipedia/commons/3/36/McDonald%27s_Golden_Arches.svg",
  "mcdonalds": "https://upload.wikimedia.org/wikipedia/commons/3/36/McDonald%27s_Golden_Arches.svg",
  "uniqlo.com": "https://upload.wikimedia.org/wikipedia/commons/9/92/UNIQLO_logo.svg",
  "www.uniqlo.com": "https://upload.wikimedia.org/wikipedia/commons/9/92/UNIQLO_logo.svg",
  "uniqlo": "https://upload.wikimedia.org/wikipedia/commons/9/92/UNIQLO_logo.svg",
  "wolt.com": "https://images.ctfassets.net/23u853certza/2djO9HWVlB8lG3mzwmNMiX/ca7dcf7d95dcffb1868d5594cd01c447/Wolt__pill_logo.png?q=90&fm=webp",
  "www.wolt.com": "https://images.ctfassets.net/23u853certza/2djO9HWVlB8lG3mzwmNMiX/ca7dcf7d95dcffb1868d5594cd01c447/Wolt__pill_logo.png?q=90&fm=webp",
  "wolt": "https://images.ctfassets.net/23u853certza/2djO9HWVlB8lG3mzwmNMiX/ca7dcf7d95dcffb1868d5594cd01c447/Wolt__pill_logo.png?q=90&fm=webp",
  "calvinklein.com": "https://www.google.com/s2/favicons?domain=calvinklein.com&sz=256",
  "www.calvinklein.com": "https://www.google.com/s2/favicons?domain=calvinklein.com&sz=256",
  "calvinklein": "https://www.google.com/s2/favicons?domain=calvinklein.com&sz=256",
  "webflow.com": "https://www.google.com/s2/favicons?domain=webflow.com&sz=256",
  "www.webflow.com": "https://www.google.com/s2/favicons?domain=webflow.com&sz=256",
  "researchgate.net": "https://www.google.com/s2/favicons?domain=researchgate.net&sz=256",
  "www.researchgate.net": "https://www.google.com/s2/favicons?domain=researchgate.net&sz=256"
};

// Instant RAM-cached local brand logos (<1ms, zero external network latency)
Object.assign(KNOWN_BRAND_LOGOS, {
  "dunkindonuts.com": "/uploads/brand-assets/logos/dunkindonuts.com.webp",
  "www.dunkindonuts.com": "/uploads/brand-assets/logos/dunkindonuts.com.webp",
  "apple.com": "/uploads/brand-assets/logos/apple.com.svg",
  "www.apple.com": "/uploads/brand-assets/logos/apple.com.svg",
  "propercoffee.app": "/uploads/brand-assets/logos/propercoffee.app.webp",
  "www.propercoffee.app": "/uploads/brand-assets/logos/propercoffee.app.webp",
  "uniqlo.com": "/uploads/brand-assets/logos/uniqlo.com.svg",
  "www.uniqlo.com": "/uploads/brand-assets/logos/uniqlo.com.svg",
  "uniqlo": "/uploads/brand-assets/logos/uniqlo.com.svg",
  "wolt.com": "/uploads/brand-assets/logos/wolt.com.webp",
  "www.wolt.com": "/uploads/brand-assets/logos/wolt.com.webp",
  "wolt": "/uploads/brand-assets/logos/wolt.com.webp",
  "hilton.com": "/uploads/brand-assets/logos/hilton.com.webp",
  "www.hilton.com": "/uploads/brand-assets/logos/hilton.com.webp",
  "calvinklein.com": "/uploads/brand-assets/logos/calvinklein.com.webp",
  "www.calvinklein.com": "/uploads/brand-assets/logos/calvinklein.com.webp",
  "calvinklein": "/uploads/brand-assets/logos/calvinklein.com.webp",
  "dominos.com": "/uploads/brand-assets/logos/dominos.com.webp",
  "www.dominos.com": "/uploads/brand-assets/logos/dominos.com.webp",
  "dominos": "/uploads/brand-assets/logos/dominos.com.webp",
  "domino's": "/uploads/brand-assets/logos/dominos.com.webp",
  "domino's pizza": "/uploads/brand-assets/logos/dominos.com.webp",
  "mcdonalds.com": "/uploads/brand-assets/logos/mcdonalds.com.svg",
  "www.mcdonalds.com": "/uploads/brand-assets/logos/mcdonalds.com.svg",
  "mcdonalds": "/uploads/brand-assets/logos/mcdonalds.com.svg",
  "fourseasons.com": "/uploads/brand-assets/logos/fourseasons.com.webp",
  "www.fourseasons.com": "/uploads/brand-assets/logos/fourseasons.com.webp",
  "multipharma.be": "/uploads/brand-assets/logos/multipharma.be.webp",
  "www.multipharma.be": "/uploads/brand-assets/logos/multipharma.be.webp",
  "multipharma": "/uploads/brand-assets/logos/multipharma.be.webp",
  "7-eleven.com": "/uploads/brand-assets/logos/7-eleven.com.svg",
  "www.7-eleven.com": "/uploads/brand-assets/logos/7-eleven.com.svg",
  "autowerkplaatsbrugge.be": "/uploads/brand-assets/logos/autowerkplaatsbrugge.be.webp",
  "www.autowerkplaatsbrugge.be": "/uploads/brand-assets/logos/autowerkplaatsbrugge.be.webp",
  "booksandbeans.co.uk": "/uploads/brand-assets/logos/booksandbeans.co.uk.webp",
  "www.booksandbeans.co.uk": "/uploads/brand-assets/logos/booksandbeans.co.uk.webp",
  "sephora.com": "/uploads/brand-assets/logos/sephora.com.webp",
  "www.sephora.com": "/uploads/brand-assets/logos/sephora.com.webp",
  "pintoartmuseum.ph": "/uploads/brand-assets/logos/pintoartmuseum.ph.webp",
  "www.pintoartmuseum.ph": "/uploads/brand-assets/logos/pintoartmuseum.ph.webp",
  "healis.be": "/uploads/brand-assets/logos/healis.be.svg",
  "www.healis.be": "/uploads/brand-assets/logos/healis.be.svg",
  "praktijk-nexus.nl": "/uploads/brand-assets/logos/praktijk-nexus.nl.webp",
  "www.praktijk-nexus.nl": "/uploads/brand-assets/logos/praktijk-nexus.nl.webp",
  "havanna.com": "/uploads/brand-assets/logos/havanna.com.webp",
  "www.havanna.com": "/uploads/brand-assets/logos/havanna.com.webp",
  "makicafe.com": "/uploads/brand-assets/logos/makicafe.com.webp",
  "www.makicafe.com": "/uploads/brand-assets/logos/makicafe.com.webp",
  "hotel-julien.com": "/uploads/brand-assets/logos/hotel-julien.com.svg",
  "www.hotel-julien.com": "/uploads/brand-assets/logos/hotel-julien.com.svg",
  "hoteldesgaleries.be": "/uploads/brand-assets/logos/hoteldesgaleries.be.webp",
  "www.hoteldesgaleries.be": "/uploads/brand-assets/logos/hoteldesgaleries.be.webp",
  "upperview-regalia.com": "/uploads/brand-assets/logos/upperview-regalia.com.webp",
  "www.upperview-regalia.com": "/uploads/brand-assets/logos/upperview-regalia.com.webp",
  "easyhotel.com": "/uploads/brand-assets/logos/easyhotel.com.webp",
  "www.easyhotel.com": "/uploads/brand-assets/logos/easyhotel.com.webp",
  "noma.dk": "/uploads/brand-assets/logos/noma.dk.webp",
  "www.noma.dk": "/uploads/brand-assets/logos/noma.dk.webp",
  "batterymart.com": "/uploads/brand-assets/logos/batterymart.com.webp",
  "www.batterymart.com": "/uploads/brand-assets/logos/batterymart.com.webp",
  "soluxecleaning.co.uk": "/uploads/brand-assets/logos/soluxecleaning.co.uk.webp",
  "www.soluxecleaning.co.uk": "/uploads/brand-assets/logos/soluxecleaning.co.uk.webp",
  "cellercanroca.com": "/uploads/brand-assets/logos/cellercanroca.com.svg",
  "www.cellercanroca.com": "/uploads/brand-assets/logos/cellercanroca.com.svg",
  "villaggiohotels.ae": "/uploads/brand-assets/logos/villaggiohotels.ae.webp",
  "www.villaggiohotels.ae": "/uploads/brand-assets/logos/villaggiohotels.ae.webp",
  "flipper.net": "/uploads/brand-assets/logos/flipper.net.webp",
  "www.flipper.net": "/uploads/brand-assets/logos/flipper.net.webp",
  "flipper": "/uploads/brand-assets/logos/flipper.net.webp",
  "cetaphil.com": "/uploads/brand-assets/logos/cetaphil.com.webp",
  "www.cetaphil.com": "/uploads/brand-assets/logos/cetaphil.com.webp",
  "cetaphil": "/uploads/brand-assets/logos/cetaphil.com.webp",
  "refalo.legal": "/uploads/brand-assets/logos/refalo.legal.svg",
  "www.refalo.legal": "/uploads/brand-assets/logos/refalo.legal.svg",
  "refalo": "/uploads/brand-assets/logos/refalo.legal.svg",
  "refalo advocates": "/uploads/brand-assets/logos/refalo.legal.svg",
  "refalo advocates malta": "/uploads/brand-assets/logos/refalo.legal.svg",
  "doordash.com": "/uploads/brand-assets/logos/doordash.com.svg",
  "www.doordash.com": "/uploads/brand-assets/logos/doordash.com.svg",
  "brightandbeautifulhome.com": "/uploads/brand-assets/logos/brightandbeautifulhome.com.webp",
  "www.brightandbeautifulhome.com": "/uploads/brand-assets/logos/brightandbeautifulhome.com.webp",
  "benchdepot.com": "/uploads/brand-assets/logos/benchdepot.com.webp",
  "www.benchdepot.com": "/uploads/brand-assets/logos/benchdepot.com.webp",
  "nike.com": "/uploads/brand-assets/logos/nike.com.svg",
  "www.nike.com": "/uploads/brand-assets/logos/nike.com.svg",
  "nike": "/uploads/brand-assets/logos/nike.com.svg",
  "izci.be": "/uploads/brand-assets/logos/izci.be.svg",
  "www.izci.be": "/uploads/brand-assets/logos/izci.be.svg",
  "izci": "/uploads/brand-assets/logos/izci.be.svg",
  "ikea.com": "/uploads/brand-assets/logos/ikea.com.svg",
  "www.ikea.com": "/uploads/brand-assets/logos/ikea.com.svg",
  "ikea": "/uploads/brand-assets/logos/ikea.com.svg",
  "guesswatches.com": "/uploads/brand-assets/logos/guesswatches.com.webp",
  "www.guesswatches.com": "/uploads/brand-assets/logos/guesswatches.com.webp",
  "guess watches": "/uploads/brand-assets/logos/guesswatches.com.webp",
  "nivea.com": "/uploads/brand-assets/logos/nivea.com.svg",
  "www.nivea.com": "/uploads/brand-assets/logos/nivea.com.svg",
  "nivea": "/uploads/brand-assets/logos/nivea.com.svg",
  "nivea global": "/uploads/brand-assets/logos/nivea.com.svg",
  "sony.com": "/uploads/brand-assets/logos/sony.com.svg",
  "www.sony.com": "/uploads/brand-assets/logos/sony.com.svg",
  "sony": "/uploads/brand-assets/logos/sony.com.svg",
  "philips.nl": "/uploads/brand-assets/logos/philips.nl.webp",
  "www.philips.nl": "/uploads/brand-assets/logos/philips.nl.webp",
  "philips.com": "/uploads/brand-assets/logos/philips.com.webp",
  "www.philips.com": "/uploads/brand-assets/logos/philips.com.webp",
  "philips": "/uploads/brand-assets/logos/philips.com.webp",
  "hocoofficial.com": "/uploads/brand-assets/logos/hocoofficial.com.webp",
  "www.hocoofficial.com": "/uploads/brand-assets/logos/hocoofficial.com.webp",
  "hoco": "/uploads/brand-assets/logos/hocoofficial.com.webp",
  "mamotcv.com": "/uploads/brand-assets/logos/mamotcv.com.webp",
  "www.mamotcv.com": "/uploads/brand-assets/logos/mamotcv.com.webp",
  "mamotcv": "/uploads/brand-assets/logos/mamotcv.com.webp",
  "mamo tcv": "/uploads/brand-assets/logos/mamotcv.com.webp",
  "mamo tcv advocates": "/uploads/brand-assets/logos/mamotcv.com.webp",
  "delta.com": "/uploads/brand-assets/logos/delta.com.svg",
  "www.delta.com": "/uploads/brand-assets/logos/delta.com.svg",
  "amazon.com": "/uploads/brand-assets/logos/amazon.com.svg",
  "www.amazon.com": "/uploads/brand-assets/logos/amazon.com.svg",
  "amazon": "/uploads/brand-assets/logos/amazon.com.svg"
});

// High-fidelity fallback hero banner images for verified businesses (Only authentic domain assets, NO mock or stock photos)
const RAW_KNOWN_BRAND_BANNERS: Record<string, string> = {
  "outlander.vc": "https://outlander.vc/wp-content/uploads/2022/10/Black-and-Blue-Simple-Technology-Investor-Update-Presentation-1.png",
  "www.outlander.vc": "https://outlander.vc/wp-content/uploads/2022/10/Black-and-Blue-Simple-Technology-Investor-Update-Presentation-1.png",
  "threshold.vc": "https://cdn.prod.website-files.com/67220557145c06d73bb18490/679b3a7f89357e0da0d9ccac_OG.png",
  "www.threshold.vc": "https://cdn.prod.website-files.com/67220557145c06d73bb18490/679b3a7f89357e0da0d9ccac_OG.png",
  "aleph.vc": "https://cdn.prod.website-files.com/670ca83cf63fc368062b2d3a/6757fd66b08c7c2009504b8e_Meta%20image%20Aleph.jpg",
  "www.aleph.vc": "https://cdn.prod.website-files.com/670ca83cf63fc368062b2d3a/6757fd66b08c7c2009504b8e_Meta%20image%20Aleph.jpg",
  "aleph": "https://cdn.prod.website-files.com/670ca83cf63fc368062b2d3a/6757fd66b08c7c2009504b8e_Meta%20image%20Aleph.jpg",
  "intuition.vc": "https://storage.googleapis.com/gpt-engineer-file-uploads/8BI6ImMSmxbtwLRLKuwp9FUxnBb2/social-images/social-1778338619259-Screenshot_2026-05-09_at_10.56.38.webp",
  "www.intuition.vc": "https://storage.googleapis.com/gpt-engineer-file-uploads/8BI6ImMSmxbtwLRLKuwp9FUxnBb2/social-images/social-1778338619259-Screenshot_2026-05-09_at_10.56.38.webp",
  "intuition": "https://storage.googleapis.com/gpt-engineer-file-uploads/8BI6ImMSmxbtwLRLKuwp9FUxnBb2/social-images/social-1778338619259-Screenshot_2026-05-09_at_10.56.38.webp",
  "pico.partners": "https://images.squarespace-cdn.com/content/v1/5c50ba20f93fd4fd6af8a558/1636758165182-WWIUZMEQ29VPMZ99D3S7/ALK_8054.jpg?format=1500w",
  "www.pico.partners": "https://images.squarespace-cdn.com/content/v1/5c50ba20f93fd4fd6af8a558/1636758165182-WWIUZMEQ29VPMZ99D3S7/ALK_8054.jpg?format=1500w",
  "pico venture partners": "https://images.squarespace-cdn.com/content/v1/5c50ba20f93fd4fd6af8a558/1636758165182-WWIUZMEQ29VPMZ99D3S7/ALK_8054.jpg?format=1500w",
  "pico": "https://images.squarespace-cdn.com/content/v1/5c50ba20f93fd4fd6af8a558/1636758165182-WWIUZMEQ29VPMZ99D3S7/ALK_8054.jpg?format=1500w",
  "gefencapital.com": "https://gefencapital.com/wp-content/uploads/2019/06/architecture-1914309_1920.jpg",
  "www.gefencapital.com": "https://gefencapital.com/wp-content/uploads/2019/06/architecture-1914309_1920.jpg",
  "gefencapital": "https://gefencapital.com/wp-content/uploads/2019/06/architecture-1914309_1920.jpg",
  "gefen capital": "https://gefencapital.com/wp-content/uploads/2019/06/architecture-1914309_1920.jpg",
  "nfx.com": "https://www.nfx.com/images/ogimages/_nfx-graphic-generic._001.jpg",
  "www.nfx.com": "https://www.nfx.com/images/ogimages/_nfx-graphic-generic._001.jpg",
  "nfx": "https://www.nfx.com/images/ogimages/_nfx-graphic-generic._001.jpg",
  "lumolabs.io": "https://lumofunds.vc/impact/whispp-bg.webp",
  "www.lumolabs.io": "https://lumofunds.vc/impact/whispp-bg.webp",
  "lumofunds.vc": "https://lumofunds.vc/impact/whispp-bg.webp",
  "www.lumofunds.vc": "https://lumofunds.vc/impact/whispp-bg.webp",
  "bk.com": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Whopper.jpg",
  "www.bk.com": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Whopper.jpg",
  "burgerking.com": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Whopper.jpg",
  "www.burgerking.com": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Whopper.jpg",
  "burgerking": "https://upload.wikimedia.org/wikipedia/commons/c/c8/Whopper.jpg",
  "cetaphil.com": "https://www.cetaphil.com/dw/image/v2/bggn_prd/on/demandware.static/-/Library-Sites-RefArchSharedLibrary/default/dw1fe4b889/Homepage/Nourishing-Allure-Banner.jpg?sw=1200",
  "www.cetaphil.com": "https://www.cetaphil.com/dw/image/v2/bggn_prd/on/demandware.static/-/Library-Sites-RefArchSharedLibrary/default/dw1fe4b889/Homepage/Nourishing-Allure-Banner.jpg?sw=1200",
  "cetaphil": "https://www.cetaphil.com/dw/image/v2/bggn_prd/on/demandware.static/-/Library-Sites-RefArchSharedLibrary/default/dw1fe4b889/Homepage/Nourishing-Allure-Banner.jpg?sw=1200",
  "yoouz.com": "https://rev1.b-cdn.net/banners/yoouz_brand_banner.jpg",
  "www.yoouz.com": "https://rev1.b-cdn.net/banners/yoouz_brand_banner.jpg",
  "yoouz": "https://rev1.b-cdn.net/banners/yoouz_brand_banner.jpg",
  "zara.com": "https://mir-s3-cdn-cf.behance.net/project_modules/max_3840/f33c0d154328061.633ff20e30c20.jpg",
  "www.zara.com": "https://mir-s3-cdn-cf.behance.net/project_modules/max_3840/f33c0d154328061.633ff20e30c20.jpg",
  "zara": "https://mir-s3-cdn-cf.behance.net/project_modules/max_3840/f33c0d154328061.633ff20e30c20.jpg",
  "anthropic.com": "https://assets.claude.com/6d4a0d28992ade92d6fa63646fd9c9d318245c6c.jpg",
  "www.anthropic.com": "https://assets.claude.com/6d4a0d28992ade92d6fa63646fd9c9d318245c6c.jpg",
  "anthropic": "https://assets.claude.com/6d4a0d28992ade92d6fa63646fd9c9d318245c6c.jpg",
  "refalo.legal": "https://refalo.legal/wp-content/uploads/2023/11/Commercial-Law-scaled.jpg",
  "www.refalo.legal": "https://refalo.legal/wp-content/uploads/2023/11/Commercial-Law-scaled.jpg",
  "refalo": "https://refalo.legal/wp-content/uploads/2023/11/Commercial-Law-scaled.jpg",
  "mamotcv.com": "https://www.mamotcv.com/app/uploads/2022/01/fbshare.jpg",
  "www.mamotcv.com": "https://www.mamotcv.com/app/uploads/2022/01/fbshare.jpg",
  "mamotcv": "https://www.mamotcv.com/app/uploads/2022/01/fbshare.jpg",
  "jollibee.com.ph": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "www.jollibee.com.ph": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "jollibee.com": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "www.jollibee.com": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "jollibee.uk": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "jollibee.ca": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "jollibee.com.au": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "jollibee": "https://cdn.manilastandard.net/wp-content/uploads/2023/10/jollibee.jpg",
  "healis.be": "https://www.healis.be/sites/default/files/styles/article_teaser/public/media/image/2026-06/healis-apotheeksintjacob-apotheek1.jpg",
  "proximus.be": "https://www.proximus.be/dam/jcr:2107f91a-116b-445d-bb92-1e8d36819341/cdn/sites/iportal/images/social_network/proximus-social-default~2018-02-20-10-48-53~cache.jpg",
  "www.proximus.be": "https://www.proximus.be/dam/jcr:2107f91a-116b-445d-bb92-1e8d36819341/cdn/sites/iportal/images/social_network/proximus-social-default~2018-02-20-10-48-53~cache.jpg",
  "proximus": "https://www.proximus.be/dam/jcr:2107f91a-116b-445d-bb92-1e8d36819341/cdn/sites/iportal/images/social_network/proximus-social-default~2018-02-20-10-48-53~cache.jpg",
  "multipharma.be": "https://www.multipharma.be/dw/image/v2/BDGN_PRD/on/demandware.static/-/Library-Sites-MultipharmaSharedLibrary/default/dw8cdbc244/Home/Category%20Landing%20Pages/Private%20label/pl-umbrella-hp-big-desktop-v2-nl.jpg?sw=1440&sfrm=png",
  "www.multipharma.be": "https://www.multipharma.be/dw/image/v2/BDGN_PRD/on/demandware.static/-/Library-Sites-MultipharmaSharedLibrary/default/dw8cdbc244/Home/Category%20Landing%20Pages/Private%20label/pl-umbrella-hp-big-desktop-v2-nl.jpg?sw=1440&sfrm=png",
  "multipharma": "https://www.multipharma.be/dw/image/v2/BDGN_PRD/on/demandware.static/-/Library-Sites-MultipharmaSharedLibrary/default/dw8cdbc244/Home/Category%20Landing%20Pages/Private%20label/pl-umbrella-hp-big-desktop-v2-nl.jpg?sw=1440&sfrm=png",
  "zoom.com": "https://st1.zoom.us/homepage/20260908-1234/primary/dist/assets/images/social-card.jpg",
  "www.zoom.com": "https://st1.zoom.us/homepage/20260908-1234/primary/dist/assets/images/social-card.jpg",
  "zoom.us": "https://st1.zoom.us/homepage/20260908-1234/primary/dist/assets/images/social-card.jpg",
  "www.zoom.us": "https://st1.zoom.us/homepage/20260908-1234/primary/dist/assets/images/social-card.jpg",
  "thecapitalavenue.com": "https://thecapitalavenue.com/wp-content/uploads/2026/06/Fay-Valley-33-1.webp",
  "www.thecapitalavenue.com": "https://thecapitalavenue.com/wp-content/uploads/2026/06/Fay-Valley-33-1.webp",
  "districtuae.com": "https://www.districtuae.com/og-default.jpeg",
  "www.districtuae.com": "https://www.districtuae.com/og-default.jpeg",
  "londontrustedtherapy.com": "https://londontrustedtherapy.com/wp-content/uploads/2026/07/private-therapy-and-psychology-london-harley-street-holborn-2.webp",
  "kempinski.com": "https://storage.kempinski.com/cdn-cgi/image/w=1920,f=auto,fit=scale-down,g=auto/ki-cms-prod/images/5/8/4/2/19522485-1-eng-GB/6a0ae1b79ed9-KISEZ1_Kayaking.jpg",
  "timehotels.com": "https://image-tc.galaxy.tf/wipng-9v50hzcs0a5z2nwwpsh62mgel/home_og-image.png",
  "freecancellations.com": "https://metasearch-cdn.azureedge.net/azure/seo-images/us/new-york-state/CDD5D4910706645C4CAD830CC6C07D52.jpg?quality=80&mode=crop&w=1200&h=800&scale=both&anchor=middlecenter",
  "ibm.com": "https://www.ibm.com/content/adobe-cms/us/en/homepage/jcr:content/root/table_of_contents/tile_group_container/container/tile_card_copy_copy_/image.coreimg.png/1787908674336/ibm-bob-homepage-uso-r4u1.png",
  "hertz.com": "https://images.hertz.com/content/dam/irac/Overlay/enUS/Heroes/Homepage_Valley_Hero_Desktop.jpg",
  "www.hertz.com": "https://images.hertz.com/content/dam/irac/Overlay/enUS/Heroes/Homepage_Valley_Hero_Desktop.jpg",
  "hertz": "https://images.hertz.com/content/dam/irac/Overlay/enUS/Heroes/Homepage_Valley_Hero_Desktop.jpg",
  "nevadalegalservices.org": "https://nevadalegalservices.org/wp-content/uploads/2021/01/weathered-hands-of-african-woman-1024x819-1.jpg",
  "www.nevadalegalservices.org": "https://nevadalegalservices.org/wp-content/uploads/2021/01/weathered-hands-of-african-woman-1024x819-1.jpg",
  "lernerandrowe.com": "https://lernerandrowe.com/wp-content/uploads/2022/06/LERNER_ROWE_2560x1440-1.jpg",
  "www.lernerandrowe.com": "https://lernerandrowe.com/wp-content/uploads/2022/06/LERNER_ROWE_2560x1440-1.jpg",
  "mcveaghfleming.co.nz": "https://cdn.prod.website-files.com/64efab8a0be0daa6d5f3a0bb%2F6a0e5821afe1e53006b02834_Homepage%20video_poster.0000000.jpg",
  "www.mcveaghfleming.co.nz": "https://cdn.prod.website-files.com/64efab8a0be0daa6d5f3a0bb%2F6a0e5821afe1e53006b02834_Homepage%20video_poster.0000000.jpg",
  "vanlawfirm.com": "https://vanlawfirm.com/wp-content/uploads/2021/02/Sandy-Van.png",
  "www.vanlawfirm.com": "https://vanlawfirm.com/wp-content/uploads/2021/02/Sandy-Van.png",
  "mylawyersadvice.com": "https://mylawyersadvice.com/wp-content/uploads/2024/10/justice-lady-e1729752845566.avif",
  "www.mylawyersadvice.com": "https://mylawyersadvice.com/wp-content/uploads/2024/10/justice-lady-e1729752845566.avif",
  "starbucks.com": "https://content-prod-live.cert.starbucks.com/binary/v2/asset/137-112587.jpg",
  "www.starbucks.com": "https://content-prod-live.cert.starbucks.com/binary/v2/asset/137-112587.jpg",
  "starbucks": "https://content-prod-live.cert.starbucks.com/binary/v2/asset/137-112587.jpg",
  "nike.com": "https://c.static-nike.com/a/images/w_1920,c_limit/mdbgldn6yg1gg88jomci/image.jpg",
  "www.nike.com": "https://c.static-nike.com/a/images/w_1920,c_limit/mdbgldn6yg1gg88jomci/image.jpg",
  "nike": "https://c.static-nike.com/a/images/w_1920,c_limit/mdbgldn6yg1gg88jomci/image.jpg",
  "mcdonalds.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg/1280px-McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg",
  "www.mcdonalds.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg/1280px-McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg",
  "mcdonalds": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg/1280px-McDonald%27s_restaurant_in_Blairsville%2C_Georgia.jpg",
  "apple.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Aerial_view_of_Apple_Park_dllu.jpg/1280px-Aerial_view_of_Apple_Park_dllu.jpg",
  "www.apple.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Aerial_view_of_Apple_Park_dllu.jpg/1280px-Aerial_view_of_Apple_Park_dllu.jpg",
  "uniqlo.com": "https://upload.wikimedia.org/wikipedia/commons/0/09/Uniqlo_Ginza_2018.jpg",
  "www.uniqlo.com": "https://upload.wikimedia.org/wikipedia/commons/0/09/Uniqlo_Ginza_2018.jpg",
  "uniqlo": "https://upload.wikimedia.org/wikipedia/commons/0/09/Uniqlo_Ginza_2018.jpg",
  "wolt.com": "https://images.ctfassets.net/23u853certza/6tLKZH6rIYc2iGygoTmbvQ/6db1aeb9a7386c127560281931764b0d/og_image_mall_web__1_.jpeg",
  "www.wolt.com": "https://images.ctfassets.net/23u853certza/6tLKZH6rIYc2iGygoTmbvQ/6db1aeb9a7386c127560281931764b0d/og_image_mall_web__1_.jpeg",
  "wolt": "https://images.ctfassets.net/23u853certza/6tLKZH6rIYc2iGygoTmbvQ/6db1aeb9a7386c127560281931764b0d/og_image_mall_web__1_.jpeg",
  "calvinklein.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg/1280px-Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg",
  "www.calvinklein.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg/1280px-Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg",
  "calvinklein": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg/1280px-Calvin_Klein_Collection_flagship_store_654_Madison_Avenue_New_York_City_USA.jpg",
  "amazon.com": "https://upload.wikimedia.org/wikipedia/commons/b/bc/Amazon_Tower_I_topped_out%2C_June_2015.jpg",
  "www.amazon.com": "https://upload.wikimedia.org/wikipedia/commons/b/bc/Amazon_Tower_I_topped_out%2C_June_2015.jpg",
  "whatsapp.com": "https://static.whatsapp.net/rsrc.php/v4/yO/r/rukeqTVNJDY.png",
  "www.whatsapp.com": "https://static.whatsapp.net/rsrc.php/v4/yO/r/rukeqTVNJDY.png",
  "webflow.com": "https://cdn.prod.website-files.com/6009ec8cda7f305645c9d91b/651f2091caa28de325c11530_BlogHeader_Introducing-webflow-2-2400x1260.webp",
  "www.webflow.com": "https://cdn.prod.website-files.com/6009ec8cda7f305645c9d91b/651f2091caa28de325c11530_BlogHeader_Introducing-webflow-2-2400x1260.webp",
  "researchgate.net": "https://help.researchgate.net/~gitbook/ogimage/3q12zViWfUdoji7mB0vm",
  "www.researchgate.net": "https://help.researchgate.net/~gitbook/ogimage/3q12zViWfUdoji7mB0vm",
  "isrotel.co.il": "https://cdn.speedsize.com/61a206a8-07c4-46c9-b2ac-07edd20dd59d/https://media.isrotel.co.il/umb/29735/desktop.jpg/f_auto",
  "www.isrotel.co.il": "https://cdn.speedsize.com/61a206a8-07c4-46c9-b2ac-07edd20dd59d/https://media.isrotel.co.il/umb/29735/desktop.jpg/f_auto",
  "isrotel": "https://cdn.speedsize.com/61a206a8-07c4-46c9-b2ac-07edd20dd59d/https://media.isrotel.co.il/umb/29735/desktop.jpg/f_auto",
  "azrielimalls.co.il": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Azrieli_Center_From_ToHa_2019-12.jpg/3840px-Azrieli_Center_From_ToHa_2019-12.jpg",
  "www.azrielimalls.co.il": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Azrieli_Center_From_ToHa_2019-12.jpg/3840px-Azrieli_Center_From_ToHa_2019-12.jpg",
  "azrieli.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Azrieli_Center_From_ToHa_2019-12.jpg/3840px-Azrieli_Center_From_ToHa_2019-12.jpg",
  "www.azrieli.com": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Azrieli_Center_From_ToHa_2019-12.jpg/3840px-Azrieli_Center_From_ToHa_2019-12.jpg",
  "azrieli": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Azrieli_Center_From_ToHa_2019-12.jpg/3840px-Azrieli_Center_From_ToHa_2019-12.jpg",
  "danhotels.co.il": "https://www.danhotels.com/sites/default/files/2024-11/SLIDER%20DESKTOP%20B%201920X600-1.png",
  "www.danhotels.co.il": "https://www.danhotels.com/sites/default/files/2024-11/SLIDER%20DESKTOP%20B%201920X600-1.png",
  "danhotels.com": "https://www.danhotels.com/sites/default/files/2024-11/SLIDER%20DESKTOP%20B%201920X600-1.png",
  "danhotels": "https://www.danhotels.com/sites/default/files/2024-11/SLIDER%20DESKTOP%20B%201920X600-1.png",
  "switch.com.mt": "https://switch.com.mt/wp-content/uploads/2025/10/FurnitubesHeroSlides-Switch25-1.webp",
  "www.switch.com.mt": "https://switch.com.mt/wp-content/uploads/2025/10/FurnitubesHeroSlides-Switch25-1.webp",
  "switch": "https://switch.com.mt/wp-content/uploads/2025/10/FurnitubesHeroSlides-Switch25-1.webp",
  "switchmalta": "https://switch.com.mt/wp-content/uploads/2025/10/FurnitubesHeroSlides-Switch25-1.webp",
  "2b.vc": "https://www.2b.vc/wp-content/uploads/2022/05/TBS_2951-1-1-1.png",
  "www.2b.vc": "https://www.2b.vc/wp-content/uploads/2022/05/TBS_2951-1-1-1.png",
  "2b": "https://www.2b.vc/wp-content/uploads/2022/05/TBS_2951-1-1-1.png",
  "havenhomecleaning.com": "https://havenhomecleaning.com/wp-content/uploads/2025/11/banner_bg.png",
  "www.havenhomecleaning.com": "https://havenhomecleaning.com/wp-content/uploads/2025/11/banner_bg.png",
  "havenhomecleaning": "https://havenhomecleaning.com/wp-content/uploads/2025/11/banner_bg.png",
  "dominos.com": "https://www.dominos.com.au/ManagedAssets/AU/product/M006D/AU_M006D_en_hero_12070.jpg?v-157310378",
  "www.dominos.com": "https://www.dominos.com.au/ManagedAssets/AU/product/M006D/AU_M006D_en_hero_12070.jpg?v-157310378",
  "dominos": "https://www.dominos.com.au/ManagedAssets/AU/product/M006D/AU_M006D_en_hero_12070.jpg?v-157310378",
  "toureiffel.paris": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg/960px-Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg",
  "www.toureiffel.paris": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg/960px-Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg",
  "villaggiohotels.ae": "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/1a/59/2b/40/villaggio-hotel-abu-dhabi.jpg?w=1200&h=-1&s=1",
  "www.villaggiohotels.ae": "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/1a/59/2b/40/villaggio-hotel-abu-dhabi.jpg?w=1200&h=-1&s=1",
  "ritzcarlton.com": "https://cdn.travelpeacockmagazine.com/wp-content/uploads/2023/03/Ritz-Carlton_4.jpg",
  "www.ritzcarlton.com": "https://cdn.travelpeacockmagazine.com/wp-content/uploads/2023/03/Ritz-Carlton_4.jpg"
};

export const KNOWN_LOADED_BANNERS = new Set<string>();

export const KNOWN_BRAND_BANNERS: Record<string, string> = Object.fromEntries(
  Object.entries(RAW_KNOWN_BRAND_BANNERS).map(([k, v]) => [k, getProxiedImageUrl(v)])
);

// Instant RAM-cached local brand banners (<1ms, zero external network latency)
Object.assign(KNOWN_BRAND_BANNERS, {
  "dunkindonuts.com": "/uploads/brand-assets/banners/dunkindonuts.com.webp",
  "www.dunkindonuts.com": "/uploads/brand-assets/banners/dunkindonuts.com.webp",
  "apple.com": "/uploads/brand-assets/banners/apple.com.webp",
  "www.apple.com": "/uploads/brand-assets/banners/apple.com.webp",
  "jollibee.com.ph": "/uploads/brand-assets/banners/jollibee.com.ph.webp",
  "www.jollibee.com.ph": "/uploads/brand-assets/banners/jollibee.com.ph.webp",
  "jollibee.com": "/uploads/brand-assets/banners/jollibee.com.ph.webp",
  "www.jollibee.com": "/uploads/brand-assets/banners/jollibee.com.ph.webp",
  "jollibee": "/uploads/brand-assets/banners/jollibee.com.ph.webp",
  "propercoffee.app": "/uploads/brand-assets/banners/propercoffee.app.webp",
  "www.propercoffee.app": "/uploads/brand-assets/banners/propercoffee.app.webp",
  "zara.com": "/uploads/brand-assets/banners/zara.com.webp",
  "www.zara.com": "/uploads/brand-assets/banners/zara.com.webp",
  "zara": "/uploads/brand-assets/banners/zara.com.webp",
  "uniqlo.com": "/uploads/brand-assets/banners/uniqlo.com.webp",
  "www.uniqlo.com": "/uploads/brand-assets/banners/uniqlo.com.webp",
  "uniqlo": "/uploads/brand-assets/banners/uniqlo.com.webp",
  "wolt.com": "/uploads/brand-assets/banners/wolt.com.webp",
  "www.wolt.com": "/uploads/brand-assets/banners/wolt.com.webp",
  "wolt": "/uploads/brand-assets/banners/wolt.com.webp",
  "hilton.com": "/uploads/brand-assets/banners/hilton.com.webp",
  "www.hilton.com": "/uploads/brand-assets/banners/hilton.com.webp",
  "calvinklein.com": "/uploads/brand-assets/banners/calvinklein.com.webp",
  "www.calvinklein.com": "/uploads/brand-assets/banners/calvinklein.com.webp",
  "calvinklein": "/uploads/brand-assets/banners/calvinklein.com.webp",
  "dominos.com": "/uploads/brand-assets/banners/dominos.com.webp",
  "www.dominos.com": "/uploads/brand-assets/banners/dominos.com.webp",
  "dominos": "/uploads/brand-assets/banners/dominos.com.webp",
  "mcdonalds.com": "/uploads/brand-assets/banners/mcdonalds.com.webp",
  "www.mcdonalds.com": "/uploads/brand-assets/banners/mcdonalds.com.webp",
  "mcdonalds": "/uploads/brand-assets/banners/mcdonalds.com.webp",
  "fourseasons.com": "/uploads/brand-assets/banners/fourseasons.com.webp",
  "www.fourseasons.com": "/uploads/brand-assets/banners/fourseasons.com.webp",
  "multipharma.be": "/uploads/brand-assets/banners/multipharma.be.webp",
  "www.multipharma.be": "/uploads/brand-assets/banners/multipharma.be.webp",
  "multipharma": "/uploads/brand-assets/banners/multipharma.be.webp",
  "7-eleven.com": "/uploads/brand-assets/banners/7-eleven.com.webp",
  "www.7-eleven.com": "/uploads/brand-assets/banners/7-eleven.com.webp",
  "autowerkplaatsbrugge.be": "/uploads/brand-assets/banners/autowerkplaatsbrugge.be.webp",
  "www.autowerkplaatsbrugge.be": "/uploads/brand-assets/banners/autowerkplaatsbrugge.be.webp",
  "booksandbeans.co.uk": "/uploads/brand-assets/banners/booksandbeans.co.uk.webp",
  "www.booksandbeans.co.uk": "/uploads/brand-assets/banners/booksandbeans.co.uk.webp",
  "sephora.com": "/uploads/brand-assets/banners/sephora.com.webp",
  "www.sephora.com": "/uploads/brand-assets/banners/sephora.com.webp",
  "pintoartmuseum.ph": "/uploads/brand-assets/banners/pintoartmuseum.ph.webp",
  "www.pintoartmuseum.ph": "/uploads/brand-assets/banners/pintoartmuseum.ph.webp",
  "healis.be": "/uploads/brand-assets/banners/healis.be.webp",
  "www.healis.be": "/uploads/brand-assets/banners/healis.be.webp",
  "praktijk-nexus.nl": "/uploads/brand-assets/banners/praktijk-nexus.nl.webp",
  "www.praktijk-nexus.nl": "/uploads/brand-assets/banners/praktijk-nexus.nl.webp",
  "lernerandrowe.com": "/uploads/brand-assets/banners/lernerandrowe.com.webp",
  "www.lernerandrowe.com": "/uploads/brand-assets/banners/lernerandrowe.com.webp",
  "bk.com": "/uploads/brand-assets/banners/bk.com.webp",
  "www.bk.com": "/uploads/brand-assets/banners/bk.com.webp",
  "burgerking.com": "/uploads/brand-assets/banners/bk.com.webp",
  "www.burgerking.com": "/uploads/brand-assets/banners/bk.com.webp",
  "burgerking": "/uploads/brand-assets/banners/bk.com.webp",
  "bclaw.au": "/uploads/brand-assets/banners/bclaw.au.webp",
  "www.bclaw.au": "/uploads/brand-assets/banners/bclaw.au.webp",
  "havanna.com": "/uploads/brand-assets/banners/havanna.com.webp",
  "www.havanna.com": "/uploads/brand-assets/banners/havanna.com.webp",
  "makicafe.com": "/uploads/brand-assets/banners/makicafe.com.webp",
  "www.makicafe.com": "/uploads/brand-assets/banners/makicafe.com.webp",
  "hotel-julien.com": "/uploads/brand-assets/banners/hotel-julien.com.webp",
  "www.hotel-julien.com": "/uploads/brand-assets/banners/hotel-julien.com.webp",
  "nevadalegalservices.org": "/uploads/brand-assets/banners/nevadalegalservices.org.webp",
  "www.nevadalegalservices.org": "/uploads/brand-assets/banners/nevadalegalservices.org.webp",
  "hoteldesgaleries.be": "/uploads/brand-assets/banners/hoteldesgaleries.be.webp",
  "www.hoteldesgaleries.be": "/uploads/brand-assets/banners/hoteldesgaleries.be.webp",
  "upperview-regalia.com": "/uploads/brand-assets/banners/upperview-regalia.com.webp",
  "www.upperview-regalia.com": "/uploads/brand-assets/banners/upperview-regalia.com.webp",
  "easyhotel.com": "/uploads/brand-assets/banners/easyhotel.com.webp",
  "www.easyhotel.com": "/uploads/brand-assets/banners/easyhotel.com.webp",
  "guard-slip-cafe-by-lgip.bayombong": "/uploads/brand-assets/banners/guard-slip-cafe-by-lgip.bayombong.webp",
  "www.guard-slip-cafe-by-lgip.bayombong": "/uploads/brand-assets/banners/guard-slip-cafe-by-lgip.bayombong.webp",
  "noma.dk": "/uploads/brand-assets/banners/noma.dk.webp",
  "www.noma.dk": "/uploads/brand-assets/banners/noma.dk.webp",
  "batterymart.com": "/uploads/brand-assets/banners/batterymart.com.webp",
  "www.batterymart.com": "/uploads/brand-assets/banners/batterymart.com.webp",
  "soluxecleaning.co.uk": "/uploads/brand-assets/banners/soluxecleaning.co.uk.webp",
  "www.soluxecleaning.co.uk": "/uploads/brand-assets/banners/soluxecleaning.co.uk.webp",
  "cellercanroca.com": "/uploads/brand-assets/banners/cellercanroca.com.webp",
  "www.cellercanroca.com": "/uploads/brand-assets/banners/cellercanroca.com.webp",
  "villaggiohotels.ae": "/uploads/brand-assets/banners/villaggiohotels.ae.webp",
  "www.villaggiohotels.ae": "/uploads/brand-assets/banners/villaggiohotels.ae.webp",
  "flipper.net": "/uploads/brand-assets/banners/flipper.net.webp",
  "www.flipper.net": "/uploads/brand-assets/banners/flipper.net.webp",
  "cetaphil.com": "/uploads/brand-assets/banners/cetaphil.com.webp",
  "www.cetaphil.com": "/uploads/brand-assets/banners/cetaphil.com.webp",
  "cetaphil": "/uploads/brand-assets/banners/cetaphil.com.webp",
  "refalo.legal": "/uploads/brand-assets/banners/refalo.legal.webp",
  "www.refalo.legal": "/uploads/brand-assets/banners/refalo.legal.webp",
  "refalo": "/uploads/brand-assets/banners/refalo.legal.webp",
  "doordash.com": "/uploads/brand-assets/banners/doordash.com.webp",
  "www.doordash.com": "/uploads/brand-assets/banners/doordash.com.webp",
  "brightandbeautifulhome.com": "/uploads/brand-assets/banners/brightandbeautifulhome.com.webp",
  "www.brightandbeautifulhome.com": "/uploads/brand-assets/banners/brightandbeautifulhome.com.webp",
  "benchdepot.com": "/uploads/brand-assets/banners/benchdepot.com.webp",
  "www.benchdepot.com": "/uploads/brand-assets/banners/benchdepot.com.webp",
  "nike.com": "/uploads/brand-assets/banners/nike.com.webp",
  "www.nike.com": "/uploads/brand-assets/banners/nike.com.webp",
  "nike": "/uploads/brand-assets/banners/nike.com.webp",
  "izci.be": "/uploads/brand-assets/banners/izci.be.webp",
  "www.izci.be": "/uploads/brand-assets/banners/izci.be.webp",
  "mamotcv.com": "/uploads/brand-assets/banners/mamotcv.com.webp",
  "www.mamotcv.com": "/uploads/brand-assets/banners/mamotcv.com.webp",
  "mamotcv": "/uploads/brand-assets/banners/mamotcv.com.webp",
  "delta.com": "/uploads/brand-assets/banners/delta.com.webp",
  "www.delta.com": "/uploads/brand-assets/banners/delta.com.webp",
  "amazon.com": "/uploads/brand-assets/banners/amazon.com.webp",
  "www.amazon.com": "/uploads/brand-assets/banners/amazon.com.webp"
});

/**
 * Pre-warms image memory cache so banners load instantly without visual delay.
 */
export function prewarmBannerImage(url?: string | null): void {
  if (!url || typeof url !== "string" || typeof window === "undefined") return;
  const proxied = getProxiedImageUrl(url);
  if (!proxied) return;

  const w = window as any;
  if (!(w.__YOOUZ_IMAGE_CACHE__ instanceof Map)) {
    w.__YOOUZ_IMAGE_CACHE__ = new Map<string, HTMLImageElement>();
  }
  const cache: Map<string, HTMLImageElement> = w.__YOOUZ_IMAGE_CACHE__;
  if (cache.has(proxied) && KNOWN_LOADED_BANNERS.has(proxied)) return;

  KNOWN_LOADED_BANNERS.add(proxied);
  const img = new Image();
  if (/^https?:\/\//i.test(proxied) && !proxied.startsWith(window.location.origin)) {
    img.referrerPolicy = "no-referrer";
  }
  if ("fetchPriority" in img) {
    (img as any).fetchPriority = "high";
  }
  img.decoding = "sync";
  if (cache.size >= 180 && !cache.has(proxied)) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(proxied, img);
  img.onload = () => {
    KNOWN_LOADED_BANNERS.add(proxied);
    if ("decode" in img && typeof img.decode === "function") {
      img.decode().catch(() => {});
    }
  };
  img.onerror = () => {
    cache.delete(proxied);
    KNOWN_LOADED_BANNERS.delete(proxied);
  };
  img.src = proxied;
}

// Auto-prewarm active banners as needed

/**
 * Checks if a logo URL is broken or invalid.
 */
export function isWhiteOrInvertedLogo(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  let l = url.trim().toLowerCase();
  try { l = decodeURIComponent(l).toLowerCase(); } catch {}
  if (l.includes("vitejs.dev/logo.svg") || l.includes("/vite.svg") || l.includes("travelperk-logo.svg")) return true;
  if (l.startsWith("data:image/svg")) {
    if (
      l.includes("lg:hidden") ||
      l.includes('aria-label="openai"') ||
      l.includes('preserveaspectratio="none"') ||
      (l.includes("<use") && l.includes("#") && !l.includes("<symbol")) ||
      !/<svg[^>]*\bwidth=/i.test(l)
    ) {
      return true;
    }
    const visibleSvg = l
      .replace(/<defs[\s\S]*?<\/defs>/gi, "")
      .replace(/<clippath[\s\S]*?<\/clippath>/gi, "")
      .replace(/<mask[\s\S]*?<\/mask>/gi, "");
    // Reject inline SVGs scraped from dark website headers that have white primary fills on a transparent background (no background <rect>)
    if (!visibleSvg.includes("<rect")) {
      const nonNoneFills = [
        ...Array.from(l.matchAll(/fill=["']([^"']+)["']/g)).map(m => m[1].trim()),
        ...Array.from(l.matchAll(/fill\s*:\s*([^;}"'\s]+)/g)).map(m => m[1].trim())
      ].filter(f => f !== "none" && f !== "transparent");
      if (nonNoneFills.length > 0) {
        const primaryFill = nonNoneFills[0];
        if (primaryFill === "#fff" || primaryFill === "#ffffff" || primaryFill === "white" || primaryFill.startsWith("rgb(255")) {
          return true;
        }
      }
      const nonNoneStrokes = [
        ...Array.from(l.matchAll(/stroke=["']([^"']+)["']/g)).map(m => m[1].trim()),
        ...Array.from(l.matchAll(/stroke\s*:\s*([^;}"'\s]+)/g)).map(m => m[1].trim())
      ].filter(s => s !== "none" && s !== "transparent");
      if (nonNoneFills.length === 0 && nonNoneStrokes.length > 0) {
        const primaryStroke = nonNoneStrokes[0];
        if (primaryStroke === "#fff" || primaryStroke === "#ffffff" || primaryStroke === "white" || primaryStroke.startsWith("rgb(255")) {
          return true;
        }
      }
    }
  }
  return false;
}

export function isCrossBrandPortfolioLogo(url?: string | null, domain?: string | null): boolean {
  if (!url || typeof url !== "string" || !domain) return false;
  let raw = url.trim();
  if (!raw || raw.startsWith("data:") || raw.includes("/api/favicon")) return false;
  while (raw.includes("/api/proxy-image")) {
    const idx = raw.indexOf("url=");
    if (idx >= 0) {
      try {
        raw = decodeURIComponent(raw.slice(idx + 4).split("&")[0]);
      } catch {
        break;
      }
    } else {
      break;
    }
  }
  const lowerUrl = raw.toLowerCase();
  if (
    lowerUrl.includes("/portfolio/") ||
    lowerUrl.includes("/clients/") ||
    lowerUrl.includes("/partners/") ||
    lowerUrl.includes("/customers/") ||
    lowerUrl.includes("/testimonials/") ||
    lowerUrl.includes("/companies/") ||
    lowerUrl.includes("/backed/") ||
    lowerUrl.includes("/investments/")
  ) {
    return true;
  }
  const cleanDom = domain.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\d*\./, "").split("/")[0];
  const ccParts = cleanDom.split(".").filter(Boolean);
  const ccTld = ccParts.length >= 2 && /^[a-z]{2}$/.test(ccParts[ccParts.length - 1]) && !["io", "ai", "co", "tv", "me", "gg", "so", "vc", "sh", "to", "cc", "fm", "ly", "im", "is"].includes(ccParts[ccParts.length - 1])
    ? ccParts[ccParts.length - 1]
    : "";
  if (ccTld) {
    let decUrl = raw;
    try { decUrl = decodeURIComponent(decUrl); } catch {}
    const decLow = decUrl.toLowerCase();
    const nationalGovRules: Array<{ pattern: RegExp; allowed: string[] }> = [
      { pattern: /\b(?:uk[\s_-]+government|hm[\s_-]+government|gov\.uk|united[\s_-]+kingdom[\s_-]+government|british[\s_-]+government)\b/i, allowed: ["uk", "gb"] },
      { pattern: /\b(?:usa\.gov|u\.?s\.?[\s_-]+government|united[\s_-]+states[\s_-]+government)\b/i, allowed: ["us"] },
      { pattern: /\b(?:government[\s_-]+of[\s_-]+canada|canada\.ca|gouvernement[\s_-]+du[\s_-]+canada)\b/i, allowed: ["ca"] },
      { pattern: /\b(?:australian[\s_-]+government|gov\.au|mygov[\s_-]+australia)\b/i, allowed: ["au"] },
      { pattern: /\b(?:government[\s_-]+of[\s_-]+india|gov\.in|mygov[\s_-]+india)\b/i, allowed: ["in"] },
      { pattern: /\b(?:r[eé]publique[\s_-]+fran[cç]aise|gouvernement[\s_-]+fran[cç]ais|gouv\.fr)\b/i, allowed: ["fr"] },
      { pattern: /\b(?:bundesregierung|bundesministerium|degov|bund\.de)\b/i, allowed: ["de"] },
      { pattern: /\b(?:rijksoverheid|overheid\.nl)\b/i, allowed: ["nl"] },
      { pattern: /\b(?:gobierno[\s_-]+de[\s_-]+espa[nñ]a|gob\.es)\b/i, allowed: ["es"] },
      { pattern: /\b(?:governo[\s_-]+italiano|gov\.it)\b/i, allowed: ["it"] },
      { pattern: /\b(?:ministry[\s_-]+of[\s_-]+finance[\s_-]+\(japan\)|mof\.go\.jp|government[\s_-]+of[\s_-]+japan)\b/i, allowed: ["jp"] },
      { pattern: /\b(?:gov\.il|government[\s_-]+of[\s_-]+israel|state[\s_-]+of[\s_-]+israel)\b/i, allowed: ["il"] },
      { pattern: /\b(?:gov\.sg|singapore[\s_-]+government)\b/i, allowed: ["sg"] },
      { pattern: /\b(?:gov\.nz|new[\s_-]+zealand[\s_-]+government)\b/i, allowed: ["nz"] },
      { pattern: /\b(?:gov\.za|south[\s_-]+african[\s_-]+government)\b/i, allowed: ["za"] },
      { pattern: /\b(?:gov\.br|governo[\s_-]+federal[\s_-]+do[\s_-]+brasil)\b/i, allowed: ["br"] }
    ];
    if (nationalGovRules.some((r) => r.pattern.test(decLow) && !r.allowed.includes(ccTld))) {
      return true;
    }
  }
  const domStem = cleanDom.split(".")[0].replace(/[^a-z0-9]/g, "");
  if (!domStem) return false;
  const domPrefix = domStem.length >= 4 ? domStem.slice(0, 4) : domStem;

  const cleanPath = lowerUrl.split("?")[0].split("#")[0];
  const fileName = cleanPath.split("/").pop() || "";
  const fileBase = fileName
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-](svg|png|webp|jpg|jpeg)$/i, "")
    .trim();

  if (!fileBase || fileBase.length < 3) return false;

  const genericLogoWords = [
    "logo", "brand", "home", "header", "navbar", "nav", "site", "main", "primary", "default",
    "icon", "mark", "symbol", "emblem", "wordmark", "logotype", "logomark", "light", "dark",
    "white", "black", "blue", "color", "colored", "inverse", "inverted", "negative", "positive",
    "desktop", "mobile", "retina", "image", "img", "asset", "vector", "group", "frame", "layer",
    "path", "untitled", "cropped", "custom", "company", "official", "new", "banner", "top",
    "left", "favicon", "apple", "touch", "webclip", "opengraph", "og", "avatar", "badge", "footer"
  ];

  const fileAlpha = fileBase.replace(/[^a-z0-9]/g, "");
  const fileTokens = fileBase.split(/[\-_.\s]+/).filter((t: string) => t.length >= 3);
  const matchesOwn =
    fileBase.includes(domStem) ||
    domStem.includes(fileBase) ||
    (fileAlpha.length >= 4 && (domStem.includes(fileAlpha) || fileAlpha.includes(domStem))) ||
    (domPrefix.length >= 3 && fileBase.includes(domPrefix)) ||
    fileTokens.some((t: string) => domStem.includes(t));
  const hasGeneric = genericLogoWords.some(w => fileBase.includes(w));

  if (/^[a-z][a-z_\-]{2,26}$/.test(fileBase) && !matchesOwn && !hasGeneric) {
    return true;
  }
  return false;
}

export function extractDomain(str: string | null | undefined): string | null {
  if (!str) return null;
  let trimmed = str.trim();
  if (!trimmed) return null;
  
  // Clean up if it's a full URL
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.includes("://")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.hostname.replace(/^www\./i, "").toLowerCase();
    } catch {
      let withoutProto = trimmed.split("://")[1] || trimmed;
      let host = withoutProto.split("/")[0] || withoutProto;
      return host.replace(/^www\./i, "").toLowerCase();
    }
  }
  
  let clean = trimmed.replace(/^www[\.\-\/]/i, "").toLowerCase();
  clean = clean.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
  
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

  if (!clean.includes(".") && /-([a-z]{2,10})$/i.test(clean)) {
    clean = clean.replace(/-([a-z]{2,10})$/i, ".$1");
  }

  if (!clean.includes(".")) {
    return null;
  }

  // Reject bare registry public suffixes (e.g. "ac.il", "co.il", "co.uk", "ac.uk", "edu.au")
  if (/^(?:ac|co|com|org|net|edu|muni|k12|or|ne|re|sch|res|nic|asn|id|me|ltd|plc|nom|bel|gen|av|pol|web|law|art|ind|jus|leg|tur|sci|asso|in)\.[a-z]{2}$/i.test(clean)) {
    return null;
  }

  return clean;
}

// Unified Deterministic Brand Theme Engine
export interface DeterministicBrandTheme {
  letters: string;
  bgColor: string;
  textColor: string;
  isGold: boolean;
}

export const BRAND_COLOR_PALETTES = [
  "#18181b", // zinc-900
  "#0f172a", // slate-900
  "#1e1b4b", // indigo-950
  "#312e81", // indigo-900
  "#4c1d95", // violet-950
  "#581c87", // purple-950
  "#701a75", // fuchsia-950
  "#831843", // pink-950
  "#7c2d12", // orange-950
  "#14532d", // green-950
];

export function getDeterministicBrandTheme(nameOrDomain?: string | null, domainStr?: string | null): DeterministicBrandTheme {
  const cleanDomain = extractDomain(domainStr || nameOrDomain || "business") || "business";
  const rawName = (nameOrDomain || domainStr || cleanDomain || "Business").trim();

  if (cleanDomain === "yoouz.com" || cleanDomain === "yoouz" || rawName.toLowerCase().includes("yoouz")) {
    return {
      letters: "Y",
      bgColor: "#09090b",
      textColor: "#ffffff",
      isGold: false
    };
  }

  // Check special cases
  if (cleanDomain.includes("legal500") || cleanDomain.includes("l500") || rawName.toLowerCase().includes("legal 500")) {
    return {
      letters: "L500",
      bgColor: "#09090b",
      textColor: "#eab308",
      isGold: true
    };
  }

  // Extract Letters
  let letters = "";
  // Strip common protocols / extensions from name if it looks like a URL
  const nameCleaned = rawName.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\.(com|org|net|io|co|ai|be|ae|uk|co\.uk)$/i, "").trim();
  const words = nameCleaned.split(/[\s\-_\.]+/).filter(w => w.length > 0 && !["inc", "llc", "ltd", "corp", "co"].includes(w.toLowerCase()));

  if (words.length >= 2) {
    letters = words.slice(0, 3).map(w => w[0].toUpperCase()).join("");
  } else if (words.length === 1 && words[0].length <= 3) {
    letters = words[0].toUpperCase();
  } else if (cleanDomain && cleanDomain.includes(".")) {
    const domainBase = cleanDomain.split(".")[0];
    if (domainBase.length <= 3) {
      letters = domainBase.toUpperCase();
    } else {
      // Check camelCase or hyphen separation in domain
      const subWords = domainBase.split(/[\-_]+/).filter(Boolean);
      if (subWords.length >= 2) {
        letters = subWords.slice(0, 3).map(w => w[0].toUpperCase()).join("");
      } else {
        letters = domainBase.substring(0, Math.min(2, domainBase.length)).toUpperCase();
      }
    }
  } else if (nameCleaned.length > 0) {
    letters = nameCleaned.substring(0, Math.min(2, nameCleaned.length)).toUpperCase();
  } else {
    letters = "B";
  }

  // Hash key is STRICTLY canonical domain base for 100% deterministic background across every screen & device
  const hashKey = cleanDomain.replace(/\.(com|org|net|io|co|ai|be|ae|uk|co\.uk)$/i, "").toLowerCase();
  let hash = 0;
  for (let i = 0; i < hashKey.length; i++) {
    hash = (hash << 5) - hash + hashKey.charCodeAt(i);
    hash |= 0;
  }
  const accentColor = BRAND_COLOR_PALETTES[Math.abs(hash) % BRAND_COLOR_PALETTES.length];

  return {
    letters,
    bgColor: "#ffffff",
    textColor: accentColor,
    isGold: false
  };
}

export function generateBrandMonogramSvg(nameOrDomain?: string | null, size = 128): string {
  if ((nameOrDomain || "").toLowerCase().includes("yoouz")) {
    return YOOUZ_LOGO_DATA_URI;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" fill="none"></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates rich, deterministic brand gradient themes for web listings that don't have custom cover images.
 * This guarantees no web listing has an empty pitch-black void.
 */
export function getDomainBrandGradient(domainOrName?: string | null): {
  from: string;
  via: string;
  to: string;
  accent: string;
  glow: string;
} {
  const raw = (domainOrName || "business").toLowerCase().replace(/[^a-z0-9]/g, "");
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }

  const GRADIENTS = [
    { from: "#18181b", via: "#121215", to: "#09090b", accent: "#a1a1aa", glow: "rgba(161, 161, 170, 0.15)" },
    { from: "#141416", via: "#0f0f11", to: "#09090b", accent: "#d4d4d8", glow: "rgba(212, 212, 216, 0.15)" },
    { from: "#18181b", via: "#0d0d0f", to: "#000000", accent: "#71717a", glow: "rgba(113, 113, 122, 0.15)" },
  ];

  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}

export function isFaviconUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  let l = url.toLowerCase().trim();
  try { l = decodeURIComponent(l); } catch {}
  // High-resolution (128px-256px) Google brand icons are high quality authentic logos
  if ((l.includes("gstatic.com/favicon") || l.includes("google.com/s2/favicons")) && (l.includes("size=256") || l.includes("sz=256") || l.includes("size=128") || l.includes("sz=128"))) {
    return false;
  }
  // Allow internal /api/favicon endpoint
  if (l.startsWith("/api/favicon") || l.includes("/api/favicon")) {
    return false;
  }
  // Reject tiny explicit sizes or .ico files
  if (
    l.includes("16x16") ||
    l.includes("32x32") ||
    l.includes("48x48") ||
    l.includes("64x64") ||
    l.endsWith(".ico") ||
    l.includes(".ico?") ||
    l.includes(".ico#") ||
    l.includes("duckduckgo.com/ip3") ||
    l.includes("icons.duckduckgo.com") ||
    l.includes("google.com/s2/favicons") ||
    l.includes("gstatic.com/favicon") ||
    l.includes("icon.horse")
  ) {
    return true;
  }
  if (
    l.includes("favicon") &&
    !l.includes(".svg") &&
    !l.includes("w=180") &&
    !l.includes("180x180") &&
    !l.includes("192x192") &&
    !l.includes("256x256") &&
    !l.includes("512x512") &&
    !l.includes("apple-touch-icon") &&
    !l.includes("felicis.com/favicon.png")
  ) {
    return true;
  }
  if (l.includes(".png") || l.includes(".svg") || l.includes(".webp") || l.startsWith("data:image/")) {
    return false;
  }
  return l.includes("favicon");
}

export function getCleanLogoUrl(url: string | null | undefined, domain?: string | null, bannerUrl?: string | null): string | null {
  const cleanDomain = extractDomain(domain || url);
  if (cleanDomain && (cleanDomain === "yoouz.com" || cleanDomain === "www.yoouz.com" || cleanDomain === "yoouz" || cleanDomain.includes("yoouz"))) {
    return YOOUZ_LOGO_DATA_URI;
  }

  const effectiveBannerFallback = bannerUrl || (cleanDomain ? (KNOWN_BRAND_BANNERS[cleanDomain] || KNOWN_BRAND_BANNERS[`www.${cleanDomain}`]) : null);
  const proxiedBannerFallback = effectiveBannerFallback ? getProxiedImageUrl(effectiveBannerFallback) : null;
  const isSameAsBanner = Boolean(
    url &&
    effectiveBannerFallback &&
    (url === effectiveBannerFallback || url === proxiedBannerFallback || getProxiedImageUrl(url) === proxiedBannerFallback)
  );

  const isUploadedCustomLogo = Boolean(
    url &&
    (url.includes("b-cdn.net") || url.startsWith("/uploads/")) &&
    !isSameAsBanner &&
    !isGenericOrPlaceholderLogo(url)
  );
  if (isUploadedCustomLogo && url) {
    return getProxiedImageUrl(url);
  }

  if (cleanDomain && KNOWN_BRAND_LOGOS[cleanDomain] && !KNOWN_BRAND_LOGOS[cleanDomain].includes("/api/favicon")) {
    return getProxiedImageUrl(KNOWN_BRAND_LOGOS[cleanDomain]);
  }

  // 1. Explicit authentic custom high-res standalone logo URL takes top priority (must not merely be a duplicate of the banner)
  if (
    url &&
    !isSameAsBanner &&
    !isCrossBrandPortfolioLogo(url, cleanDomain) &&
    !isWhiteOrInvertedLogo(url) &&
    !url.includes("/api/brand-banner") &&
    !url.includes("/api/favicon") &&
    !isFaviconUrl(url) &&
    (url.startsWith("/") || url.startsWith("data:image/") || url.startsWith("/api/") || url.startsWith("https://") || url.startsWith("http://"))
  ) {
    if (!url.includes("brandfetch.io") && !url.includes("clearbit.com") && url !== "data:;" && !url.startsWith("data:;")) {
      return getProxiedImageUrl(url);
    }
  }

  // 2. Live domain logo & favicon resolver (/api/favicon scrapes the official website logo first, and falls back to the website's favicon)
  if (cleanDomain && cleanDomain.includes(".")) {
    return `/api/favicon?domain=${encodeURIComponent(cleanDomain)}`;
  }

  // 3. Explicit favicon/logo URL if no domain is available (never use the banner photo as a logo)
  if (url && !isSameAsBanner && !isWhiteOrInvertedLogo(url) && !url.includes("/api/brand-banner")) {
    return getProxiedImageUrl(url);
  }

  return null;
}

export function getPlaceLogoUrl(place: Partial<Place> | null | undefined): string | null {
  if (!place) return null;

  let domain: string | null | undefined = place.brandDomain;
  if (!domain && place.website) {
    domain = extractDomain(place.website);
  }
  if (!domain && place.address && (place.address.startsWith("http://") || place.address.startsWith("https://"))) {
    domain = extractDomain(place.address);
  }
  if (!domain && place.id) {
    domain = extractDomain(place.id);
  }
  if (!domain && place.name) {
    domain = extractDomain(place.name);
  }

  const cleanDomain = domain?.trim().replace(/^www\./, "").toLowerCase();

  if (cleanDomain === "yoouz.com" || cleanDomain === "yoouz" || (place.name && place.name.toLowerCase() === "yoouz") || cleanDomain?.includes("yoouz")) {
    return YOOUZ_LOGO_DATA_URI;
  }

  const fallbackBanner = place.bannerUrl || place.ogImage || (cleanDomain ? (KNOWN_BRAND_BANNERS[cleanDomain] || KNOWN_BRAND_BANNERS[`www.${cleanDomain}`]) : "");
  const proxiedFallbackBanner = fallbackBanner ? getProxiedImageUrl(fallbackBanner) : "";
  const isDuplicateOfBanner = (u?: string | null): boolean => {
    if (!u || !fallbackBanner) return false;
    return u === fallbackBanner || u === place.bannerUrl || u === place.ogImage || u === proxiedFallbackBanner || getProxiedImageUrl(u) === proxiedFallbackBanner;
  };

  // 0. Owner-customized / uploaded logo takes highest precedence when explicitly set on the place
  const isOwnerCustomLogo = Boolean(
    place.logoUrl &&
    ((place as any).customized || place.logoUrl.includes("b-cdn.net") || place.logoUrl.startsWith("/uploads/")) &&
    !isDuplicateOfBanner(place.logoUrl) &&
    !isGenericOrPlaceholderLogo(place.logoUrl) &&
    !isFaviconUrl(place.logoUrl) &&
    !place.logoUrl.includes("/api/favicon") &&
    !place.logoUrl.includes("/api/brand-banner")
  );
  if (isOwnerCustomLogo && place.logoUrl) {
    return getProxiedImageUrl(place.logoUrl);
  }

  // 1. Direct match for known high-quality brand vector logos takes absolute precedence
  if (cleanDomain && KNOWN_BRAND_LOGOS[cleanDomain] && !KNOWN_BRAND_LOGOS[cleanDomain].includes("/api/brand-banner") && !KNOWN_BRAND_LOGOS[cleanDomain].includes("/api/favicon")) {
    return getProxiedImageUrl(KNOWN_BRAND_LOGOS[cleanDomain]);
  }
  if (cleanDomain && KNOWN_BRAND_LOGOS[`www.${cleanDomain}`] && !KNOWN_BRAND_LOGOS[`www.${cleanDomain}`].includes("/api/brand-banner") && !KNOWN_BRAND_LOGOS[`www.${cleanDomain}`].includes("/api/favicon")) {
    return getProxiedImageUrl(KNOWN_BRAND_LOGOS[`www.${cleanDomain}`]);
  }

  // 2. Explicit custom standalone logoUrl provided (must not be a duplicate of bannerUrl)
  if (
    place.logoUrl &&
    place.logoUrl.trim() !== "" &&
    !isDuplicateOfBanner(place.logoUrl) &&
    !isCrossBrandPortfolioLogo(place.logoUrl, cleanDomain) &&
    !isGenericOrPlaceholderLogo(place.logoUrl) &&
    !isFaviconUrl(place.logoUrl) &&
    !place.logoUrl.includes("/api/favicon") &&
    !place.logoUrl.includes("/api/brand-banner") &&
    !isWhiteOrInvertedLogo(place.logoUrl) &&
    !place.logoUrl.includes("brandfetch.io") &&
    !(place.logoUrl.includes("wikimedia.org") && (place.logoUrl.includes(".jpg") || place.logoUrl.includes(".jpeg") || (!place.logoUrl.toLowerCase().includes("logo") && !place.logoUrl.toLowerCase().includes(".svg")))) &&
    place.logoUrl !== "data:;" &&
    !place.logoUrl.startsWith("data:;") &&
    !place.logoUrl.includes("tap/0.png") &&
    !place.logoUrl.includes("icons/tap") &&
    !place.logoUrl.includes("LogoHeader") &&
    !place.logoUrl.includes("1024x170")
  ) {
    return getProxiedImageUrl(place.logoUrl);
  }

  // 3. Explicit standalone avatarUrl fallback (must not be a duplicate of bannerUrl)
  if (
    place.avatarUrl &&
    place.avatarUrl.trim() !== "" &&
    !isDuplicateOfBanner(place.avatarUrl) &&
    !isCrossBrandPortfolioLogo(place.avatarUrl, cleanDomain) &&
    !isGenericOrPlaceholderLogo(place.avatarUrl) &&
    !isFaviconUrl(place.avatarUrl) &&
    !place.avatarUrl.includes("/api/favicon") &&
    !place.avatarUrl.includes("/api/brand-banner") &&
    !isWhiteOrInvertedLogo(place.avatarUrl) &&
    !place.avatarUrl.includes("brandfetch.io") &&
    place.avatarUrl !== "data:;" &&
    !place.avatarUrl.startsWith("data:;") &&
    !place.avatarUrl.includes("tap/0.png") &&
    !place.avatarUrl.includes("icons/tap") &&
    !place.avatarUrl.includes("LogoHeader") &&
    !place.avatarUrl.includes("1024x170")
  ) {
    return getProxiedImageUrl(place.avatarUrl);
  }

  // 4. Live domain logo & favicon resolver (/api/favicon extracts the website's official logo first, and falls back to the website's favicon — NEVER the banner)
  if (cleanDomain && cleanDomain.includes(".")) {
    return `/api/favicon?domain=${encodeURIComponent(cleanDomain)}`;
  }

  return null;
}

export function getLiveWebsiteBannerUrl(domain?: string | null): string {
  const cleanDomain = extractDomain(domain || "");
  if (cleanDomain && cleanDomain.includes(".")) {
    return `/api/brand-banner/${encodeURIComponent(cleanDomain)}?v=2`;
  }
  return "";
}

export function getCategoryThematicBanner(_category?: string | null, _name?: string | null): string {
  return "";
}

/**
 * Returns a high-res proxied place banner synchronously.
 */
export function getPlaceBannerUrl(place?: Partial<Place> | null): string {
  if (!place) return "";

  let domain: string | null | undefined = place.brandDomain;
  if (!domain && place.website) {
    domain = extractDomain(place.website);
  }
  if (!domain && place.id) {
    domain = extractDomain(place.id);
  }
  if (!domain && place.name) {
    domain = extractDomain(place.name);
  }

  const cleanDomain = domain?.trim().replace(/^www\./, "").toLowerCase();
  if (cleanDomain) {
    if (KNOWN_BRAND_BANNERS[cleanDomain] && !KNOWN_BRAND_BANNERS[cleanDomain].includes("/api/brand-banner")) {
      return KNOWN_BRAND_BANNERS[cleanDomain];
    }
    if (KNOWN_BRAND_BANNERS[`www.${cleanDomain}`] && !KNOWN_BRAND_BANNERS[`www.${cleanDomain}`].includes("/api/brand-banner")) {
      return KNOWN_BRAND_BANNERS[`www.${cleanDomain}`];
    }
  }

  if (place.bannerUrl && place.bannerUrl.trim() !== "" && !isBadBanner(place.bannerUrl) && !place.bannerUrl.includes("/api/brand-banner") && !place.bannerUrl.startsWith("blob:")) {
    return getProxiedImageUrl(place.bannerUrl);
  }
  if (place.ogImage && place.ogImage.trim() !== "" && !isBadBanner(place.ogImage) && !place.ogImage.includes("/api/brand-banner")) {
    return getProxiedImageUrl(place.ogImage);
  }

  return "";
}


