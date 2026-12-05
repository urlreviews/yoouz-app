/**
 * Speculative JS chunk prefetcher for all lazy-loaded routes, drawers, and modals.
 * Ensures every desktop topbar button, mobile dock icon, profile sheet, auth modal,
 * language picker, and review drawer opens in 0ms without Suspense spinner stalls.
 */
export type PrefetchChunkKey =
  | "place"
  | "creator"
  | "comments"
  | "share"
  | "create"
  | "record_review"
  | "search"
  | "discover"
  | "following"
  | "bookmarks"
  | "messages"
  | "notifications"
  | "more"
  | "business"
  | "profile"
  | "passkey"
  | "guest"
  | "legal"
  | "report"
  | "auth"
  | "notif_settings"
  | "compare"
  | "handoff"
  | "language"
  | "map";

const LOADED_CHUNKS = new Set<string>();

const CHUNK_LOADERS: Record<PrefetchChunkKey, () => Promise<unknown>> = {
  place: () => import("../components/CopoPlaceDrawer"),
  creator: () => import("../components/CopoCreatorDrawer"),
  comments: () => import("../components/CopoCommentsDrawer"),
  share: () => import("../components/CopoShareModal"),
  create: () => import("../components/CopoCreateModal"),
  record_review: () => import("../components/CopoCreateModal"),
  search: () => import("../components/CopoMobileSearchView"),
  discover: () =>
    Promise.all([
      import("../components/CopoMobileDiscoverView"),
      import("../components/CopoDiscoverView"),
    ]),
  following: () => import("../components/CopoFollowingView"),
  bookmarks: () => import("../components/CopoBookmarksView"),
  messages: () => import("../components/CopoMessagesView"),
  notifications: () => import("../components/CopoNotificationsView"),
  more: () => import("../components/CopoMoreView"),
  business: () => import("../components/CopoBusinessDashboardView"),
  profile: () =>
    Promise.all([
      import("../components/CopoCreatorDrawer"),
      import("../components/GuestProfileSheet"),
    ]),
  passkey: () => import("../components/PasskeyQrModal"),
  guest: () => import("../components/GuestProfileSheet"),
  legal: () => import("../components/CopoLegalModal"),
  report: () => import("../components/CopoReportModal"),
  auth: () => import("../components/CopoGoogleAuthModal"),
  notif_settings: () => import("../components/CopoNotificationSettingsModal"),
  compare: () => import("../components/CopoComparisonModal"),
  handoff: () => import("../components/MobilePasskeyHandoffModal"),
  language: () => import("../components/LanguageSelectorModal"),
  map: () => import("../components/CopoMapView"),
};

/**
 * Prefetches a specific chunk once (deduplicated & error-safe).
 * Safe to call on hover (onPointerEnter), touch (onTouchStart), or focus.
 */
export function prefetchChunk(key: PrefetchChunkKey): void {
  if (typeof window === "undefined") return;
  if (LOADED_CHUNKS.has(key)) return;
  const loader = CHUNK_LOADERS[key];
  if (!loader) return;
  LOADED_CHUNKS.add(key);
  loader().catch(() => {
    LOADED_CHUNKS.delete(key);
  });
}

let coreWarmupScheduled = false;

/**
 * Warms every user-facing interactive chunk in gentle staggered tiers right after first paint
 * so clicking ANY button on desktop or mobile opens instantaneously with zero Suspense delay.
 */
export function scheduleCoreChunkWarmup(): () => void {
  if (typeof window === "undefined" || coreWarmupScheduled) {
    return () => {};
  }
  coreWarmupScheduled = true;

  const isMobileViewport = window.innerWidth < 768;

  // Tier 1 (40ms): Drawers, sheets, search & add-review triggered immediately by user clicks
  const tier1: PrefetchChunkKey[] = isMobileViewport
    ? ["place", "creator", "search", "create", "guest", "comments", "share", "passkey", "auth"]
    : ["place", "creator", "comments", "share", "create", "guest", "passkey", "auth", "search"];

  // Tier 2 (160ms): Every top-bar, mobile-dock, and footer destination
  const tier2: PrefetchChunkKey[] = [
    "following",
    "bookmarks",
    "business",
    "messages",
    "notifications",
    "more",
    "discover",
    "legal",
    "report",
  ];

  // Tier 3 (320ms): Secondary modals & views (language picker, notification settings, compare, handoff, map)
  const tier3: PrefetchChunkKey[] = [
    "language",
    "notif_settings",
    "compare",
    "handoff",
    "map",
  ];

  const runTier = (keys: PrefetchChunkKey[]) => {
    for (const k of keys) prefetchChunk(k);
  };

  const t1 = window.setTimeout(() => runTier(tier1), 40);
  const t2 = window.setTimeout(() => runTier(tier2), 160);
  const t3 = window.setTimeout(() => runTier(tier3), 320);

  return () => {
    window.clearTimeout(t1);
    window.clearTimeout(t2);
    window.clearTimeout(t3);
  };
}
