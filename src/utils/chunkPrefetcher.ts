/**
 * Cooperative, typing-aware JS chunk prefetcher for all lazy-loaded routes, drawers, and modals.
 * - Hovering or touching any button prefetches its chunk immediately (0ms lead-in).
 * - Background warmup loads chunks ONE AT A TIME during browser idle frames AFTER first paint
 *   and automatically pauses while the user is typing in the search bar so V8 compilation
 *   NEVER freezes the cursor or delays keystrokes.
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
let typingPauseUntil = 0;

/**
 * Call on search input keystrokes/focus to pause background chunk compilation
 * so the main thread stays 100% dedicated to 0ms Google-grade typing responsiveness.
 */
export function markUserTypingActive(durationMs = 900): void {
  typingPauseUntil = Math.max(typingPauseUntil, Date.now() + durationMs);
}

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
 * Gently warms interactive chunks ONE AT A TIME during idle slices after initial settle,
 * automatically yielding whenever the user is actively typing so search input stays 0ms smooth.
 */
export function scheduleCoreChunkWarmup(): () => void {
  if (typeof window === "undefined" || coreWarmupScheduled) {
    return () => {};
  }
  coreWarmupScheduled = true;

  const isMobileViewport = window.innerWidth < 768;

  const queue: PrefetchChunkKey[] = isMobileViewport
    ? [
        "place", "search", "create", "creator", "guest", "comments", "share", "passkey",
        "following", "bookmarks", "messages", "notifications", "more", "discover",
        "business", "auth", "legal", "report", "language", "notif_settings", "compare", "handoff"
      ]
    : [
        "place", "creator", "create", "comments", "share", "guest", "passkey", "search",
        "following", "bookmarks", "messages", "notifications", "more", "discover",
        "business", "auth", "legal", "report", "language", "notif_settings", "compare", "handoff"
      ];

  let idx = 0;
  let cancelled = false;
  let timerId: number | null = null;
  let idleId: number | null = null;

  const scheduleNext = (delayMs: number) => {
    if (cancelled || idx >= queue.length) return;
    timerId = window.setTimeout(() => {
      if (cancelled || idx >= queue.length) return;
      // Never compile a background JS bundle while the user is actively typing
      const now = Date.now();
      if (now < typingPauseUntil) {
        scheduleNext(Math.max(300, typingPauseUntil - now + 150));
        return;
      }
      const runOne = () => {
        if (cancelled || idx >= queue.length) return;
        if (Date.now() < typingPauseUntil) {
          scheduleNext(350);
          return;
        }
        // Skip chunks already prefetched via hover/touch
        while (idx < queue.length && LOADED_CHUNKS.has(queue[idx])) {
          idx++;
        }
        if (idx < queue.length) {
          prefetchChunk(queue[idx]);
          idx++;
        }
        scheduleNext(220);
      };
      const ric = (window as any).requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
      if (typeof ric === "function") {
        idleId = ric(runOne, { timeout: 600 });
      } else {
        runOne();
      }
    }, delayMs);
  };

  // Let initial homepage render, search bar focus, and first interaction run with 100% uncontested CPU
  scheduleNext(900);

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
    const cic = (window as any).cancelIdleCallback as ((id: number) => void) | undefined;
    if (idleId !== null && typeof cic === "function") cic(idleId);
  };
}
