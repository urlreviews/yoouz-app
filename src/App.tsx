// Deployment Trigger: 2026-10-19 19:44 (Fix net::ERR_INSUFFICIENT_RESOURCES)
import { forceMute } from "./hooks/useGlobalMute";
import { useFeedPagination, normalizeReview } from "./hooks/useFeedPagination";
import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense, lazy } from "react";
import { flushSync } from "react-dom";
import { Place, VideoReview, ReviewComment, NavSection, FeedSubTab, CopoNotification, CopoMessage, VideoAuthor, UserProfile, NotificationPreferences, DEFAULT_NOTIFICATION_PREFERENCES } from "./types";
import { isValidLatLng, sanitizeLatLng } from "./utils/geo";
import { adminFetch, hasAdminToken } from "./lib/adminAuth";
import { CopoSidebar } from "./components/CopoSidebar";
import { SEOTags } from "./components/SEOTags";
import { AEOBlock } from "./components/AEOBlock";
import { CopoHomePage } from "./components/CopoHomePage";
import { GlobalUploadToast } from "./components/GlobalUploadToast";
import { CopoMobileBottomNav } from "./components/CopoMobileBottomNav";
import { CopoMobileNavDrawer } from "./components/CopoMobileNavDrawer";
import { ObsidianRouteSkeleton } from "./components/ObsidianRouteSkeleton";
import { CopoVideoPlayer } from "./components/CopoVideoPlayer";
import { getThreadPartnerDetails } from "./utils/threadPartner";
import type { PasskeyModalMode } from "./components/PasskeyQrModal";
import type { AuthIntent } from "./components/CopoGoogleAuthModal";
import type { InAppToastPayload } from "./components/InAppNotificationToast";
import type { ReportTarget } from "./components/CopoReportModal";

const lazyWithRetry = <T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2
) =>
  lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => window.setTimeout(resolve, 350 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });

const CopoMobileSearchView = lazyWithRetry(() => import("./components/CopoMobileSearchView").then(m => ({ default: m.CopoMobileSearchView })));
const CopoMobileDiscoverView = lazyWithRetry(() => import("./components/CopoMobileDiscoverView").then(m => ({ default: m.CopoMobileDiscoverView })));
const CopoMapView = lazyWithRetry(() => import("./components/CopoMapView").then(m => ({ default: m.CopoMapView })));
const CopoPlaceDrawer = lazyWithRetry(() => import("./components/CopoPlaceDrawer").then(m => ({ default: m.CopoPlaceDrawer })));
const CopoCreatorDrawer = lazyWithRetry(() => import("./components/CopoCreatorDrawer").then(m => ({ default: m.CopoCreatorDrawer })));
const CopoCommentsDrawer = lazyWithRetry(() => import("./components/CopoCommentsDrawer").then(m => ({ default: m.CopoCommentsDrawer })));
const CopoShareModal = lazyWithRetry(() => import("./components/CopoShareModal").then(m => ({ default: m.CopoShareModal })));
const CopoCreateModal = lazyWithRetry(() => import("./components/CopoCreateModal").then(m => ({ default: m.CopoCreateModal })));
const PasskeyQrModal = lazyWithRetry(() => import("./components/PasskeyQrModal").then(m => ({ default: m.PasskeyQrModal })));
const GuestProfileSheet = lazyWithRetry(() => import("./components/GuestProfileSheet").then(m => ({ default: m.GuestProfileSheet })));
const MobilePasskeyHandoffModal = lazyWithRetry(() => import("./components/MobilePasskeyHandoffModal").then(m => ({ default: m.MobilePasskeyHandoffModal })));
const CopoBusinessDashboardView = lazyWithRetry(() => import("./components/CopoBusinessDashboardView").then(m => ({ default: m.CopoBusinessDashboardView })));
const CopoMoreView = lazyWithRetry(() => import("./components/CopoMoreView").then(m => ({ default: m.CopoMoreView })));
const CopoBookmarksView = lazyWithRetry(() => import("./components/CopoBookmarksView").then(m => ({ default: m.CopoBookmarksView })));
const CopoNotificationsView = lazyWithRetry(() => import("./components/CopoNotificationsView").then(m => ({ default: m.CopoNotificationsView })));
const CopoMessagesView = lazyWithRetry(() => import("./components/CopoMessagesView").then(m => ({ default: m.CopoMessagesView })));
const CopoFollowingView = lazyWithRetry(() => import("./components/CopoFollowingView").then(m => ({ default: m.CopoFollowingView })));
const CopoDiscoverView = lazyWithRetry(() => import("./components/CopoDiscoverView").then(m => ({ default: m.CopoDiscoverView })));
const CopoAdminPanel = lazyWithRetry(() => import("./components/CopoAdminPanel").then(m => ({ default: m.CopoAdminPanel })));
const CopoGoogleAuthModal = lazyWithRetry(() => import("./components/CopoGoogleAuthModal").then(m => ({ default: m.CopoGoogleAuthModal })));
const CopoLegalModal = lazyWithRetry(() => import("./components/CopoLegalModal").then(m => ({ default: m.CopoLegalModal })));
const CopoComparisonModal = lazyWithRetry(() => import("./components/CopoComparisonModal").then(m => ({ default: m.CopoComparisonModal })));
const CopoReportModal = lazyWithRetry(() => import("./components/CopoReportModal").then(m => ({ default: m.CopoReportModal })));
const ActivityProofDrawer = lazyWithRetry(() => import("./components/integrity/ActivityProofDrawer").then(m => ({ default: m.ActivityProofDrawer })));
import { OPEN_INTEGRITY_PROOF_EVENT } from "./utils/integrityEvents";
const CopoNotificationSettingsModal = lazyWithRetry(() => import("./components/CopoNotificationSettingsModal").then(m => ({ default: m.CopoNotificationSettingsModal })));
const CopoEmbedView = lazyWithRetry(() => import("./components/CopoEmbedView").then(m => ({ default: m.CopoEmbedView })));
const CopoTestEmbedView = lazyWithRetry(() => import("./components/CopoTestEmbedView").then(m => ({ default: m.CopoTestEmbedView })));
const CopoSearchTestView = lazyWithRetry(() => import("./components/CopoSearchTestView").then(m => ({ default: m.CopoSearchTestView })));
const YoouzInvestorPitchView = lazyWithRetry(() => import("./components/YoouzInvestorPitchView").then(m => ({ default: m.YoouzInvestorPitchView })));
import { prefetchVideo } from "./utils/videoPrefetcher";
import { resolvePlayableVideoSource, resolveVideoPosterUrl } from "./utils/videoUtils";
import { auth, db, logOutUser, onAuthStateChanged, handleRedirectResult, handleBunnyDBError, OperationType } from "./lib/bunnydb";
import { collection, getDocs, getDoc, onSnapshot, query, orderBy, deleteDoc, doc, where, setDoc, updateDoc, increment, serverTimestamp } from "./lib/bunnydb";
import { cleanUndefinedFields, cleanData } from "./utils/cleanData";
import { getRawVideoBlobFromIndexedDB, deleteVideoBlobFromIndexedDB, clearAllVideoBlobsFromIndexedDB } from "./lib/videoStorage";
import { isPlaceReviewMatch, isAuthorMatch, synthesizePlaceFromReview, extractCleanDomain, getDisplayViews, formatViewCount, updateUserRegistry, resolveSafeAuthor, getSafeAvatarUrl, KNOWN_COMMUNITY_USERS, getPlaceSlug, formatBusinessName, toTitleCase, getDeletedPlaceIds, isPlaceDeleted, getPlaceVariants, recordDeletedPlacesInLocalStorage, unrecordDeletedPlacesInLocalStorage, isUserDeleted, recordDeletedUsersInLocalStorage, unrecordDeletedUsersInLocalStorage, getDeletedUserIds, isUserDeactivated, recordDeactivatedUsersInLocalStorage, unrecordDeactivatedUsersInLocalStorage, getDeactivatedUserIds, YOOUZ_VIDEOS_CACHE_KEY, getEffectivePlaceDescription, KNOWN_OFFICIAL_NAMES, isValidDomainUrl, isGenericPlaceName, getReviewTime, purgeVideoIdFromClientStorage, isDomainStemName, isDomainDerivedGuess, isFalseSplitOfDomain, isFalseSplitAgainstText, extractBrandFromDescription, extractCamelCaseBrandFromText, extractOfficialBrandSpellingFromText, isWafOrBlockTitle, isWafOrBlockDescription, isLoginOrPortalUrl } from "./utils/placeUtils";
import { sortReviewsCanonicalLatestFirst } from "./utils/categoryUtils";
import { getCleanLogoUrl, getPlaceLogoUrl, KNOWN_BRAND_BANNERS, KNOWN_BRAND_LOGOS, YOOUZ_LOGO_DATA_URI, isFaviconUrl, isBadBanner, isWhiteOrInvertedLogo, prewarmBannerImage } from "./utils/logoUtils";
import { preloadImage, preloadAllReviewPhotos } from "./utils/preloadUtils";
import { scheduleCoreChunkWarmup } from "./utils/chunkPrefetcher";
import { generateGoogleLetterAvatarSvg } from "./lib/avatar";
import { formatAnonymousUserDisplayName } from "./lib/userCanonicalization";
import { derivePlaceFromEmailOrDomain } from "./utils/businessDomainUtils";
import {
  sendSocialNotification,
  subscribeToNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearAllNotifications,
  subscribeToChats,
  sendChatMessageToBunnyDB,
  markChatThreadAsRead,
  saveReadThreadTimestamp,
  getReadThreadTimestamp,
  deleteChatThreadFromBunnyDB,
  deduplicateChatHistory,
  getThreadPartnerKey,
  getThreadPartnerIdentifiers,
  deduplicateChatThreads
} from "./lib/socialSync";
import { buildCommentTree } from "./utils/commentUtils";
import { resolveMessageTimestampMs } from "./utils/dateUtils";
import { useLanguage } from "./i18n/LanguageContext";
import { parseLocaleFromPath, buildLocalizedPath } from "./i18n/urlLocalization";

export function App() {
  const { language } = useLanguage();
  const [activeIntegrityProofReviewId, setActiveIntegrityProofReviewId] = useState<string | null>(null);

  useEffect(() => {
    const onOpenProof = (e: Event) => {
      const custom = e as CustomEvent<{ reviewId?: string }>;
      if (custom?.detail?.reviewId) {
        setActiveIntegrityProofReviewId(custom.detail.reviewId);
      }
    };
    window.addEventListener(OPEN_INTEGRITY_PROOF_EVENT, onOpenProof as EventListener);
    return () => window.removeEventListener(OPEN_INTEGRITY_PROOF_EVENT, onOpenProof as EventListener);
  }, []);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      if (localStorage.getItem("yoouz_scratch_users_v6") !== "done") {
        localStorage.removeItem("copo_user_profile");
        localStorage.removeItem("yoouz_current_user");
        localStorage.removeItem("copo_user");
        localStorage.removeItem("copo_user_uid");
        localStorage.removeItem("yoouz_all_users");
        localStorage.removeItem("yoouz_saved_creators");
        localStorage.setItem("yoouz_scratch_users_v6", "done");
        return null;
      }
      const saved = localStorage.getItem("copo_user_profile");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (isUserDeleted(parsed) || Number(parsed?.scratchVersion || 0) < 6) {
          localStorage.removeItem("copo_user_profile");
          localStorage.removeItem("yoouz_current_user");
          localStorage.removeItem("copo_user");
          localStorage.removeItem("copo_business_verified_session");
          return null;
        }
        const storedNotifs = localStorage.getItem("copo_notification_settings");
        if (storedNotifs) {
          try {
            parsed.notificationSettings = {
              ...DEFAULT_NOTIFICATION_PREFERENCES,
              ...JSON.parse(storedNotifs)
            };
          } catch (e) {}
        }
        return parsed;
      }
    } catch (e) {}
    return null;
  });

  const sessionRestoredOnceRef = useRef(false);

  // Restore existing session on page load WITHOUT creating a new account for passive visitors
  const restoreExistingSessionOnly = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const stored = localStorage.getItem("copo_user_profile");
      let parsedStored: any = null;
      if (stored) {
        try {
          const p = JSON.parse(stored);
          if (p && (p.id || p.uid) && Number(p.scratchVersion || 0) >= 6 && !isUserDeleted(p)) {
            parsedStored = p;
          } else {
            localStorage.removeItem("copo_user_profile");
            localStorage.removeItem("yoouz_current_user");
          }
        } catch {}
      }
      const checkId = parsedStored?.id || parsedStored?.uid || "";
      const sessRes = await fetch(checkId ? `/api/auth/session?userId=${encodeURIComponent(checkId)}` : "/api/auth/session").catch(() => null);
      if (sessRes && sessRes.ok) {
        const sessData = await sessRes.json().catch(() => null);
        if (sessData?.user && Number(sessData.user.scratchVersion || 0) >= 6 && !isUserDeleted(sessData.user)) {
          setCurrentUser(sessData.user);
          try {
            localStorage.setItem("copo_user_profile", JSON.stringify(sessData.user));
            localStorage.setItem("yoouz_current_user", JSON.stringify(sessData.user));
          } catch {}
          sessionRestoredOnceRef.current = true;
          return sessData.user;
        } else {
          setCurrentUser(null);
          localStorage.removeItem("copo_user_profile");
          localStorage.removeItem("yoouz_current_user");
        }
      }
    } catch {}
    sessionRestoredOnceRef.current = true;
    return null;
  }, []);

  // On-demand account creation (called ONLY when user posts a review, likes, bookmarks, comments, messages, or creates profile)
  const ensureAnonymousUser = useCallback(async (forceNew = false): Promise<UserProfile | null> => {
    try {
      if (!forceNew) {
        const existing = await restoreExistingSessionOnly();
        if (existing) return existing;
      }

      const existingId = !forceNew ? (currentUserRef.current?.id || currentUserRef.current?.uid || "") : "";
      const res = await fetch("/api/auth/anonymous", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ existingId, forceNew })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setCurrentUser(data.user);
          try {
            localStorage.setItem("copo_user_profile", JSON.stringify(data.user));
            localStorage.setItem("yoouz_current_user", JSON.stringify(data.user));
            if (data.user.id || data.user.uid) localStorage.setItem("copo_user_uid", data.user.id || data.user.uid);
          } catch {}
          return data.user;
        }
      }
    } catch (err) {
      console.warn("Silent anonymous provisioning warning:", err);
    }
    return null;
  }, [restoreExistingSessionOnly]);

  useEffect(() => {
    restoreExistingSessionOnly();
    const onProfileUpdated = (e: any) => {
      const updated = e?.detail;
      if (updated && (updated.id || updated.uid || updated.email)) {
        const uId = String(updated.id || updated.uid || "").trim().toLowerCase();
        const uEmail = String(updated.email || "").trim().toLowerCase();
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const matchesCur =
            (uId && (String(prev.id || "").toLowerCase() === uId || String(prev.uid || "").toLowerCase() === uId)) ||
            (uEmail && String(prev.email || "").toLowerCase() === uEmail);
          if (!matchesCur) return prev;
          const merged = { ...prev, ...updated };
          try {
            localStorage.setItem("copo_user_profile", JSON.stringify(merged));
            localStorage.setItem("yoouz_current_user", JSON.stringify(merged));
          } catch {}
          return merged;
        });
        updateUserRegistry(updated);
        setAllRegisteredUsers((prev) =>
          prev.map((u) => {
            const m =
              (uId && (String(u.id || "").toLowerCase() === uId || String(u.uid || "").toLowerCase() === uId)) ||
              (uEmail && String(u.email || "").toLowerCase() === uEmail);
            return m ? { ...u, ...updated } : u;
          })
        );
        const matchesVideo = (v: any) => {
          if (!v) return false;
          const vId = String(v.userId || v.author?.id || v.author?.userId || "").trim().toLowerCase();
          const vEm = String(v.userEmail || v.author?.email || "").trim().toLowerCase();
          return (uId && vId === uId) || (uEmail && vEm === uEmail);
        };
        setVideos((prev) =>
          prev.map((v) =>
            matchesVideo(v)
              ? {
                  ...v,
                  authorName: updated.name ?? v.authorName,
                  author: {
                    ...(v.author || {}),
                    name: updated.name ?? v.author?.name,
                    firstName: updated.firstName ?? v.author?.firstName,
                    lastName: updated.lastName ?? v.author?.lastName,
                    handle: updated.handle ?? v.author?.handle,
                    avatar: updated.avatar ?? v.author?.avatar,
                    bio: updated.bio ?? v.author?.bio
                  }
                }
              : v
          )
        );
        setPlaces((prev) =>
          prev.map((p) => {
            if (!p.reviews || !p.reviews.some(matchesVideo)) return p;
            return {
              ...p,
              reviews: p.reviews.map((r: any) =>
                matchesVideo(r)
                  ? {
                      ...r,
                      authorName: updated.name ?? r.authorName,
                      author: {
                        ...(r.author || {}),
                        name: updated.name ?? r.author?.name,
                        firstName: updated.firstName ?? r.author?.firstName,
                        lastName: updated.lastName ?? r.author?.lastName,
                        handle: updated.handle ?? r.author?.handle,
                        avatar: updated.avatar ?? r.author?.avatar,
                        bio: updated.bio ?? r.author?.bio
                      }
                    }
                  : r
              )
            };
          })
        );
      }
    };
    window.addEventListener("copo-profile-updated", onProfileUpdated);
    return () => window.removeEventListener("copo-profile-updated", onProfileUpdated);
  }, [restoreExistingSessionOnly]);

  // 0. Cache-Busting & Smart Sync Logic
  useEffect(() => {
    // Current App Version Timestamp
    const APP_VERSION = "2026-09-16-V34-CANONICAL-SEO-AND-SEARCH-INDEXING"; 
    try {
      localStorage.setItem("yoouz_app_version", APP_VERSION);
      
      // Safety: Purge old service workers to prevent aggressive caching
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(registrations => {
          for(let reg of registrations) reg.unregister();
        });
      }
    } catch (e) {}
  }, []);

  // Fast local storage state setup without page reload
  useEffect(() => {
    // Purge legacy media caches from prior versions to prevent stale banner flashes
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("yoouz_place_media_v1_") || k.startsWith("yoouz_place_media_v2_") || k.startsWith("yoouz_place_media_v3_") || k.startsWith("yoouz_place_media_v4_") || k.startsWith("yoouz_place_media_v5_"))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }, []);

  // 1. Core State with LocalStorage Persistence (Instant Logo & Banner Caching)
  const [places, setPlaces] = useState<Place[]>([]);
  const [isPlacesLoaded, setIsPlacesLoaded] = useState(false);

  // Load places from server on mount
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const fetchPlaces = async () => {
      try {
        const res = await fetch("/api/places", { signal: controller.signal });
        const data = await res.json();
        if (active && data && Array.isArray(data.places)) {
          setPlaces(data.places);
          setIsPlacesLoaded(true);
          try {
            localStorage.setItem("yoouz_cached_places", JSON.stringify(data.places));
          } catch (e) {}
        }
      } catch (err: any) {
        if (!active || err?.name === "AbortError") return;
        console.warn("Error fetching places:", err);
      }
    };
    fetchPlaces();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Real-time place updates listener
  useEffect(() => {
    let sse: EventSource | null = null;
    let reconnectTimeout: any = null;
    let active = true;

    const setupSse = () => {
      if (!active) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const uEmail = currentUser?.email || "";
    const uId = currentUser?.userId || (currentUser as any)?.id || "";
    const uHandle = currentUser?.handle || currentUser?.name || "";
    const sseParams = new URLSearchParams({
      ...(uEmail ? { userEmail: uEmail } : {}),
      ...(uId ? { userId: uId } : {}),
      ...(uHandle ? { userHandle: uHandle } : {})
    }).toString();

    sse = new EventSource(sseParams ? `/api/sse?${sseParams}` : "/api/sse");
      sse.onmessage = (event) => {
        setTimeout(() => {
          try {
            const payload = JSON.parse(event.data);
          if (payload.type === "place_updated") {
            const rawPlace = payload.place || payload.updates || payload;
            const targetId = payload.placeId || rawPlace?.id;
            if (targetId && rawPlace) {
              setPlaces((prev) => {
                const idx = prev.findIndex((p) => p.id === targetId);
                if (idx >= 0) {
                  const updated = [...prev];
                  updated[idx] = { ...updated[idx], ...rawPlace, id: targetId };
                  return updated;
                }
                return [{ ...rawPlace, id: targetId }, ...prev];
              });
            }
          } else if (payload.type === "delete_video" || payload.type === "delete" || payload.type === "purge_video") {
            const delId = String(payload.videoId || payload.id || "").trim();
            const delBunnyId = String(payload.bunnyVideoId || payload.guid || "").trim();
            if (delId || delBunnyId) {
              setVideos((prev) => prev.filter((v) => {
                if (!v) return false;
                if (delId && (String(v.id) === delId || String(v.id).toLowerCase() === delId.toLowerCase())) return false;
                if (delBunnyId && (String(v.bunnyVideoId) === delBunnyId || String(v.bunnyGuid) === delBunnyId)) return false;
                return true;
              }));
              setPlaces((prev) => prev.map((p) => {
                if (!p.reviews) return p;
                return {
                  ...p,
                  reviews: p.reviews.filter((r: any) => {
                    if (!r) return false;
                    if (delId && (String(r.id) === delId || String(r.id).toLowerCase() === delId.toLowerCase())) return false;
                    if (delBunnyId && (String(r.bunnyVideoId) === delBunnyId || String(r.bunnyGuid) === delBunnyId)) return false;
                    return true;
                  })
                };
              }));
              setActiveCommentVideo((cur) => {
                if (!cur) return null;
                if (delId && String(cur.id) === delId) return null;
                if (delBunnyId && (String(cur.bunnyVideoId) === delBunnyId || String(cur.bunnyGuid) === delBunnyId)) return null;
                return cur;
              });
              try {
                const cachedRaw = localStorage.getItem("yoouz_videos_cache");
                if (cachedRaw) {
                  const parsed = JSON.parse(cachedRaw);
                  const filtered = parsed.filter((v: any) => v && String(v.id) !== delId && String(v.bunnyVideoId) !== delBunnyId);
                  localStorage.setItem("yoouz_videos_cache", JSON.stringify(filtered));
                }
              } catch (e) {}
            }
          } else if (payload.type === "video_liked" && payload.videoId) {
            const vidId = String(payload.videoId);
            const nLikes = typeof payload.likesCount === 'number' ? payload.likesCount : 0;
            setVideos((prev) => prev.map((v) => v.id === vidId ? { ...v, likes: nLikes, likesCount: nLikes } : v));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && r.id === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => v && v.id === vidId ? { ...v, likes: nLikes, likesCount: nLikes } : v)
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (!currentActive || currentActive.id !== vidId) return currentActive;
              return { ...currentActive, likes: nLikes, likesCount: nLikes };
            });
          } else if (payload.type === "video_bookmarked" && payload.videoId && payload.videoId !== "place_bookmark") {
            const vidId = String(payload.videoId);
            const nBm = typeof payload.bookmarksCount === 'number' ? payload.bookmarksCount : 0;
            setVideos((prev) => prev.map((v) => v.id === vidId ? { ...v, bookmarks: nBm, bookmarksCount: nBm } : v));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && r.id === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => v && v.id === vidId ? { ...v, bookmarks: nBm, bookmarksCount: nBm } : v)
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (!currentActive || currentActive.id !== vidId) return currentActive;
              return { ...currentActive, bookmarks: nBm, bookmarksCount: nBm };
            });
          } else if (payload.type === "video_shared" && payload.videoId) {
            const vidId = String(payload.videoId);
            const nShares = typeof payload.sharesCount === 'number' ? payload.sharesCount : (typeof payload.shares === 'number' ? payload.shares : 0);
            setVideos((prev) => prev.map((v) => v.id === vidId ? { ...v, shares: nShares, sharesCount: nShares } : v));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && r.id === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => v && v.id === vidId ? { ...v, shares: nShares, sharesCount: nShares } : v)
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (!currentActive || currentActive.id !== vidId) return currentActive;
              return { ...currentActive, shares: nShares, sharesCount: nShares };
            });
          } else if (payload.type === "new_comment" && payload.videoId) {
            const vidId = String(payload.videoId);
            const nComments = typeof payload.commentsCount === 'number' ? payload.commentsCount : 0;
            const newCommentObj = payload.comment;
            setVideos((prev) => prev.map((v) => {
              if (v.id !== vidId) return v;
              const existingComments = Array.isArray(v.comments) ? v.comments : [];
              const commentExists = newCommentObj && newCommentObj.id && existingComments.some((c: any) => c && c.id === newCommentObj.id);
              const updatedComments = commentExists ? existingComments : (newCommentObj ? [newCommentObj, ...existingComments] : existingComments);
              return {
                ...v,
                commentsCount: typeof payload.commentsCount === 'number' ? nComments : Math.max(v.commentsCount || 0, updatedComments.length),
                comments: updatedComments
              };
            }));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && r.id === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => {
                  if (!v || v.id !== vidId) return v;
                  const existingComments = Array.isArray(v.comments) ? v.comments : [];
                  const commentExists = newCommentObj && newCommentObj.id && existingComments.some((c: any) => c && c.id === newCommentObj.id);
                  const updatedComments = commentExists ? existingComments : (newCommentObj ? [newCommentObj, ...existingComments] : existingComments);
                  return {
                    ...v,
                    commentsCount: typeof payload.commentsCount === 'number' ? nComments : Math.max(v.commentsCount || 0, updatedComments.length),
                    comments: updatedComments
                  };
                })
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (!currentActive || currentActive.id !== vidId) return currentActive;
              const existingComments = Array.isArray(currentActive.comments) ? currentActive.comments : [];
              const commentExists = newCommentObj && newCommentObj.id && existingComments.some((c: any) => c && c.id === newCommentObj.id);
              const updatedComments = commentExists ? existingComments : (newCommentObj ? [newCommentObj, ...existingComments] : existingComments);
              return {
                ...currentActive,
                commentsCount: typeof payload.commentsCount === 'number' ? nComments : Math.max(currentActive.commentsCount || 0, updatedComments.length),
                comments: updatedComments
              };
            });
          } else if (payload.type === "video_bookmarked" && payload.videoId === "place_bookmark" && payload.placeId) {
            // Real-time sync for saved places
            const currentEmail = currentUser?.email || auth.currentUser?.email;
            if (payload.userId === currentEmail) {
              const rawTarget = String(payload.placeId).toLowerCase().trim();
              const cleanTarget = extractCleanDomain(rawTarget);
              setSavedPlaceIds((prev) => {
                if (payload.isBookmarked) {
                  return Array.from(new Set([payload.placeId, ...prev]));
                } else {
                  return prev.filter((id) => {
                    if (!id) return false;
                    const norm = id.toLowerCase().trim();
                    const cleanNorm = extractCleanDomain(norm);
                    return norm !== rawTarget && cleanNorm !== rawTarget && norm !== cleanTarget && cleanNorm !== cleanTarget;
                  });
                }
              });
            }
          } else if (payload.type === "video_updated" && payload.videoId) {
            const vidId = String(payload.videoId);
            const updates = payload.updates || {};
            const updatedRating = updates.rating !== undefined ? Number(updates.rating) : undefined;

            setVideos((prev) => prev.map((v) => {
              if (String(v.id) !== vidId) return v;
              return {
                ...v,
                ...updates,
                ...(updatedRating !== undefined && { rating: updatedRating, placeRating: updatedRating }),
                ...(updates.caption !== undefined && { caption: updates.caption }),
                ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
                ...(updates.tags !== undefined && { tags: updates.tags }),
                updatedAt: Date.now()
              };
            }));

            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && String(r.id) === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => {
                  if (!v || String(v.id) !== vidId) return v;
                  return {
                    ...v,
                    ...updates,
                    ...(updatedRating !== undefined && { rating: updatedRating, placeRating: updatedRating }),
                    ...(updates.caption !== undefined && { caption: updates.caption }),
                    ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
                    ...(updates.tags !== undefined && { tags: updates.tags }),
                    updatedAt: Date.now()
                  };
                })
              };
            }));

            setActiveCommentVideo((currentActive) => {
              if (!currentActive || String(currentActive.id) !== vidId) return currentActive;
              return {
                ...currentActive,
                ...updates,
                ...(updatedRating !== undefined && { rating: updatedRating, placeRating: updatedRating }),
                ...(updates.caption !== undefined && { caption: updates.caption }),
                ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
                ...(updates.tags !== undefined && { tags: updates.tags }),
                updatedAt: Date.now()
              };
            });
          } else if (payload.type === "video_transcribed" && payload.videoId) {
            const vidId = String(payload.videoId);
            const transcriptText = payload.transcriptText || "";
            const segments = payload.segments || [];
            const aiTitle = payload.video?.aiTitle || payload.aiTitle;
            const caption = payload.video?.caption || aiTitle;

            const updateItem = (item: any) => ({
              ...item,
              transcriptText,
              segments,
              hasBunnySmartCaptions: segments.length > 0,
              hasHardwareSilenceSync: segments.length > 0,
              ...(aiTitle ? { aiTitle, title: aiTitle } : {}),
              ...(caption ? { caption } : {})
            });

            setVideos((prev) => prev.map((v) => (String(v.id) === vidId ? updateItem(v) : v)));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && String(r.id) === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => (v && String(v.id) === vidId ? updateItem(v) : v))
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (!currentActive || String(currentActive.id) !== vidId) return currentActive;
              return updateItem(currentActive);
            });
          } else if (payload.type === "new_video" && payload.video) {
            const incomingVideo = payload.video;
            setVideos((prev) => {
              if (prev.some((v) => v.id === incomingVideo.id)) {
                return prev.map((v) => v.id === incomingVideo.id ? { ...v, ...incomingVideo } : v);
              }
              return [incomingVideo, ...prev];
            });
            if (incomingVideo.placeId) {
              setPlaces((prev) => prev.map((p) => {
                if (p.id !== incomingVideo.placeId && p.name !== incomingVideo.placeName) return p;
                const existingReviews = Array.isArray(p.reviews) ? p.reviews : [];
                if (existingReviews.some((r: any) => r && r.id === incomingVideo.id)) {
                  return {
                    ...p,
                    reviews: existingReviews.map((r: any) => r && r.id === incomingVideo.id ? { ...r, ...incomingVideo } : r)
                  };
                }
                return {
                  ...p,
                  totalReviews: (p.totalReviews || 0) + 1,
                  reviews: [incomingVideo, ...existingReviews]
                };
              }));
            }
          } else if (payload.type === "place_updated" && (payload.placeId || payload.place?.id || payload.updates?.id)) {
            const targetId = String(payload.placeId || payload.place?.id || payload.updates?.id || '');
            const targetName = String(payload.placeName || payload.place?.name || payload.updates?.name || '');
            const updates = payload.updates || payload.place || {};

            setPlaces((prev) => prev.map((p) => {
              const isMatch =
                (targetId && (p.id === targetId || p.id.includes(targetId) || targetId.includes(p.id))) ||
                (targetName && (p.name || "").toLowerCase().trim() === targetName.toLowerCase().trim());

              if (!isMatch) return p;

              return {
                ...p,
                ...updates,
                ...(updates.rating !== undefined && { rating: Number(updates.rating) }),
                ...(updates.totalReviews !== undefined && { totalReviews: Number(updates.totalReviews) }),
                ...(updates.ratingCount !== undefined && { ratingCount: Number(updates.ratingCount) }),
                ...(updates.videoReviewCount !== undefined && { videoReviewCount: Number(updates.videoReviewCount) }),
                ...(updates.starCounts !== undefined && { starCounts: updates.starCounts }),
                updatedAt: Date.now()
              };
            }));
          } else if (payload.type === "video_deleted" && payload.videoId) {
            const vidId = String(payload.videoId);
            setVideos((prev) => prev.filter((v) => String(v.id) !== vidId));
            setPlaces((prev) => prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && String(r.id) === vidId)) return p;
              return {
                ...p,
                reviews: p.reviews.filter((v: any) => v && String(v.id) !== vidId)
              };
            }));
            setActiveCommentVideo((currentActive) => {
              if (currentActive && String(currentActive.id) === vidId) return null;
              return currentActive;
            });
          } else if (payload.type === "nosql_updated" && payload.collection === "saved_creators") {
            const currentEmail = currentUser?.email || auth.currentUser?.email;
            if (payload.data?.userId === currentEmail && payload.data?.creatorName) {
              const name = String(payload.data.creatorName).toLowerCase();
              setSavedCreators((prev) => Array.from(new Set([...prev, name])));
            }
          } else if (payload.type === "nosql_deleted" && payload.collection === "saved_creators") {
            // For deletions, the ID usually contains the name
            if (payload.id && payload.id.includes('_')) {
              const parts = payload.id.split('_');
              const name = parts[parts.length - 1].replace(/_/g, ' ').toLowerCase();
              setSavedCreators((prev) => prev.filter(n => n !== name));
            }
          } else if (payload.type === "user_updated" && payload.user) {
            const u = payload.user;
            const uId = String(u.id || u.uid || "").trim().toLowerCase();
            const uEmail = String(u.email || "").trim().toLowerCase();
            updateUserRegistry(u);
            setAllRegisteredUsers((prev) => {
              const idx = prev.findIndex((item) =>
                (uId && (String(item.id || "").toLowerCase() === uId || String(item.uid || "").toLowerCase() === uId)) ||
                (uEmail && String(item.email || "").toLowerCase() === uEmail)
              );
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = { ...copy[idx], ...u };
                return copy;
              }
              return [u, ...prev];
            });
            setCurrentUser((prev) => {
              if (!prev) return prev;
              const matchesCur =
                (uId && (String(prev.id || "").toLowerCase() === uId || String(prev.uid || "").toLowerCase() === uId)) ||
                (uEmail && String(prev.email || "").toLowerCase() === uEmail);
              if (!matchesCur) return prev;
              const merged = { ...prev, ...u };
              try {
                localStorage.setItem("copo_user_profile", JSON.stringify(merged));
                localStorage.setItem("yoouz_current_user", JSON.stringify(merged));
              } catch {}
              return merged;
            });
            const matchesVideoAuthor = (v: any) => {
              if (!v) return false;
              const vId = String(v.userId || v.author?.id || v.author?.userId || "").trim().toLowerCase();
              const vEm = String(v.userEmail || v.author?.email || "").trim().toLowerCase();
              return (uId && vId === uId) || (uEmail && vEm === uEmail);
            };
            setVideos((prev) => {
              const next = prev.map((v) =>
                matchesVideoAuthor(v)
                  ? {
                      ...v,
                      authorName: u.name ?? v.authorName,
                      authorAvatar: u.avatar ?? v.authorAvatar,
                      author: {
                        ...(v.author || {}),
                        name: u.name ?? v.author?.name,
                        firstName: u.firstName ?? v.author?.firstName,
                        lastName: u.lastName ?? v.author?.lastName,
                        handle: u.handle ?? v.author?.handle,
                        avatar: u.avatar ?? v.author?.avatar,
                        bio: u.bio ?? v.author?.bio
                      }
                    }
                  : v
              );
              try { localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(next)); } catch {}
              return next;
            });
            setPlaces((prev) =>
              prev.map((p) => {
                if (!p.reviews || !p.reviews.some(matchesVideoAuthor)) return p;
                return {
                  ...p,
                  reviews: p.reviews.map((r: any) =>
                    matchesVideoAuthor(r)
                      ? {
                          ...r,
                          authorName: u.name ?? r.authorName,
                          authorAvatar: u.avatar ?? r.authorAvatar,
                          author: {
                            ...(r.author || {}),
                            name: u.name ?? r.author?.name,
                            firstName: u.firstName ?? r.author?.firstName,
                            lastName: u.lastName ?? r.author?.lastName,
                            handle: u.handle ?? r.author?.handle,
                            avatar: u.avatar ?? r.author?.avatar,
                            bio: u.bio ?? r.author?.bio
                          }
                        }
                      : r
                  )
                };
              })
            );
            setSelectedAuthorForDrawer((prev) => {
              if (!prev) return prev;
              const prevId = String((prev as any).id || (prev as any).uid || (prev as any).userId || "").trim().toLowerCase();
              const prevEm = String((prev as any).email || "").trim().toLowerCase();
              if ((uId && prevId === uId) || (uEmail && prevEm === uEmail)) {
                return {
                  ...prev,
                  name: u.name ?? prev.name,
                  handle: u.handle ?? prev.handle,
                  avatar: u.avatar ?? prev.avatar,
                  bio: u.bio ?? prev.bio
                };
              }
              return prev;
            });
          }
        } catch (e) {}
      }, 0);
    };
      sse.onerror = () => {
        if (sse) sse.close();
        reconnectTimeout = setTimeout(setupSse, 5000);
      };
    };

    const sseInitTimer = setTimeout(() => {
      if (active) setupSse();
    }, 1800);

    const handlePageHide = () => {
      if (sse) {
        try { sse.close(); } catch {}
        sse = null;
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      active = false;
      clearTimeout(sseInitTimer);
      window.removeEventListener("pagehide", handlePageHide);
      if (sse) sse.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [currentUser?.email, currentUser?.userId]);

  useEffect(() => {
    if (!Array.isArray(places) || places.length === 0) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem("yoouz_cached_places", JSON.stringify(places));
      } catch (e) {}
    }, 600);
    return () => clearTimeout(t);
  }, [places]);

  const { videos, setVideos, isLoading: isLoadingVideos, loadMore: loadMoreVideos, hasMore } = useFeedPagination();

  // Globally warm and pin ALL review card photos & logos in category-friendly waves right after first paint
  useEffect(() => {
    if (!Array.isArray(videos) || videos.length === 0) return;
    const isDirectSubRoute =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/business") ||
        window.location.pathname.startsWith("/reviews/") ||
        window.location.pathname.startsWith("/u/"));
    if (isDirectSubRoute) return;
    const t = setTimeout(() => {
      preloadAllReviewPhotos(videos, 10);
    }, 350);
    return () => clearTimeout(t);
  }, [videos]);

  // Fast background prefetch of ALL interactive views, drawers & modals so every button click opens in 0ms
  useEffect(() => {
    return scheduleCoreChunkWarmup();
  }, []);
  const [notifications, setNotifications] = useState<CopoNotification[]>([]);
  const [savedPlaceIds, setSavedPlaceIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("copo_saved_place_ids");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [savedCreators, setSavedCreators] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("yoouz_saved_creators");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [messages, setMessages] = useState<CopoMessage[]>([]);
  const [allRegisteredUsers, setAllRegisteredUsers] = useState<any[]>([]);

  // Load user likes, bookmarks & saved creators from server on mount/login (for both signed-in and zero-friction anonymous users)
  useEffect(() => {
    const userIdentifier = currentUser?.email || currentUser?.id || currentUser?.uid || auth.currentUser?.email || auth.currentUser?.uid || "";
    if (!userIdentifier) return;

    const loadUserData = async () => {
      try {
        const res = await fetch(`/api/interactions/user-interactions?userId=${encodeURIComponent(userIdentifier)}`, { cache: "no-store" });
        const data = await res.json();
        if (data?.success) {
          const likedIds: string[] = Array.isArray(data.likedVideoIds) ? data.likedVideoIds.map(String) : [];
          const savedIds: string[] = Array.isArray(data.savedVideoIds) ? data.savedVideoIds.map(String) : [];
          if (Array.isArray(data.savedPlaceIds) && data.savedPlaceIds.length > 0) {
            setSavedPlaceIds((prev) => Array.from(new Set([...prev, ...data.savedPlaceIds])));
          }
          try {
            localStorage.setItem("copo_liked_video_ids", JSON.stringify(likedIds));
            localStorage.setItem("copo_saved_video_ids", JSON.stringify(savedIds));
          } catch {}
          const likedSet = new Set(likedIds.map((id) => id.toLowerCase()));
          const savedSet = new Set(savedIds.map((id) => id.toLowerCase()));
          setVideos((prev) =>
            prev.map((v) => {
              const vIdLow = String(v.id).toLowerCase();
              const isLk = likedSet.has(vIdLow);
              const isBm = savedSet.has(vIdLow);
              if (Boolean(v.isLiked) === isLk && Boolean(v.isBookmarked) === isBm) return v;
              return { ...v, isLiked: isLk, isBookmarked: isBm };
            })
          );
        }

        // Load saved creators from NoSQL
        const creatorsRes = await fetch(`/api/nosql/saved_creators?userId=${encodeURIComponent(userIdentifier)}`);
        const creatorsData = await creatorsRes.json();
        if (Array.isArray(creatorsData)) {
          const names = creatorsData.map((c: any) => String(c.creatorName).toLowerCase());
          setSavedCreators((prev) => Array.from(new Set([...prev, ...names])));
        }
      } catch (err) {
        console.warn("Error loading user data from server:", err);
      }
    };

    loadUserData();
  }, [currentUser?.email, currentUser?.id, currentUser?.uid]);

  const [isSearchActive, setIsSearchActive] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [inAppToast, setInAppToast] = useState<InAppToastPayload | null>(null);
  const prevNotifIdsRef = useRef<Set<string>>(new Set());
  const isFirstNotifLoadRef = useRef<boolean>(true);
  const appMountTimeRef = useRef<number>(Date.now());
  const prevChatHistoryLengthRef = useRef<Map<string, number>>(new Map());
  const isFirstChatLoadRef = useRef<boolean>(true);

  // 2. Navigation & Active Tab States
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    // Immediate sync from URL on boot to prevent flash of home
    try {
      const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
      if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/yoouzadmin" || pathname.startsWith("/yoouzadmin")) return "admin";
      if (pathname === "/testembed" || pathname === "/test-embed" || pathname === "/embed-test") return "testembed";
      if (pathname === "/searchtest" || pathname === "/search-test") return "searchtest";
      if (pathname === "/business" || pathname.startsWith("/business/") || pathname === "/for-business" || pathname === "/portal" || pathname === "/business-dashboard") return "business";
      if (pathname === "/discover" || pathname === "/explore") return "discover";
      if (pathname === "/following") return "following";
      if (pathname === "/search" || pathname.startsWith("/trade/") || pathname.startsWith("/category/") || pathname === "/categories") return "search";
      if (pathname === "/map") return "map";
      if (pathname === "/notifications") return "notifications";
      if (pathname === "/messages" || pathname.startsWith("/messages/")) return "messages";
      if (pathname === "/bookmarks" || pathname === "/saved") return "bookmarks";
      if (pathname === "/record_review") return "record_review";
      if (pathname === "/more" || pathname === "/about" || pathname === "/faq" || pathname === "/settings") return "more";
      if (pathname === "/profile" || pathname === "/me") return "profile";
      if (pathname.startsWith("/profile/") || pathname.startsWith("/@")) return "home"; // Drawer opens on top of home
      
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      const sectionParam = params.get("section") || (hash.startsWith("#/") && !hash.startsWith("#/reviews/") && !hash.startsWith("#/place/") && !hash.startsWith("#/creator/") && !hash.startsWith("#/video/") ? hash.replace("#/", "") : null);
      if (sectionParam && ["discover", "map", "notifications", "messages", "bookmarks", "profile", "admin", "business", "search", "record_review", "following", "more"].includes(sectionParam)) {
        return sectionParam as NavSection;
      }
    } catch (e) {}
    return "home";
  });
  const [activeSubTab, setActiveSubTab] = useState<FeedSubTab>("discover");
  const getInitialVideoIdFromLocation = () => {
    try {
      const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash || "";
      const explicitParam = params.get("video") || params.get("v") || (hash.startsWith("#/video/") ? hash.replace("#/video/", "") : null);
      if (explicitParam) return decodeURIComponent(explicitParam);
      const revMatch = pathname.match(/(rev-[a-zA-Z0-9_\-]+)/i);
      if (revMatch) return revMatch[1];
      const userVideoMatch = pathname.match(/^\/@[^\/]+\/video\/([^\/]+)/) || pathname.match(/^\/creator\/[^\/]+\/video\/([^\/]+)/);
      if (userVideoMatch?.[1]) return decodeURIComponent(userVideoMatch[1]);
      const vMatch = pathname.match(/^\/(?:v|video|review|reviews)\/([^\/]+)(?:\/([^\/]+))?/);
      if (vMatch && (vMatch[2] || !pathname.startsWith("/reviews/"))) return decodeURIComponent(vMatch[2] || vMatch[1]);
    } catch (e) {}
    return null;
  };
  const [currentVideoIndex, setCurrentVideoIndex] = useState<number>(() => {
    try {
      const videoId = getInitialVideoIdFromLocation();
      if (videoId && Array.isArray(videos) && videos.length > 0) {
        const sortedVisible = [...videos]
          .filter((v) => v && !isUserDeactivated(v.author || v.userId || v.authorName))
          .sort((a, b) => getReviewTime(b) - getReviewTime(a));
        const idx = sortedVisible.findIndex((v: any) => v && v.id === videoId);
        if (idx >= 0) return idx;
      }
    } catch (e) {}
    return 0;
  });
  const [searchResetKey, setSearchResetKey] = useState<number>(0);
  const [recordReviewResetKey, setRecordReviewResetKey] = useState<number>(0);
  const [isWatchingVideo, setIsWatchingVideo] = useState<boolean>(() => {
    try {
      const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
      return pathname.startsWith("/review/") || pathname.startsWith("/reviews/") || pathname.startsWith("/video/") || pathname.startsWith("/v/") || /(rev-[a-zA-Z0-9_\-]+)/i.test(pathname);
    } catch (e) {}
    return false;
  });

  const isPitchRoute = useMemo(() => {
    try {
      const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
      return (
        pathname === "/pitch" || pathname.startsWith("/pitch/") ||
        pathname === "/investors" || pathname.startsWith("/investors/") ||
        pathname === "/deck" || pathname.startsWith("/deck/") ||
        pathname === "/memorandum" || pathname.startsWith("/memorandum/")
      );
    } catch {
      return false;
    }
  }, []);

  // Background Upload state for in-app navigation & bottom progress bar
  const [backgroundUpload, setBackgroundUpload] = useState<{
    isPublishing: boolean;
    progress: number;
    placeName: string;
  } | null>(null);

  useEffect(() => {
    if (!backgroundUpload?.isPublishing) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      const msg = "Publishing... Keep Yoouz open until 100% complete.";
      e.returnValue = msg;
      return msg;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [backgroundUpload?.isPublishing]);

  // 3. Drawers & Modals States
  const previousSectionRef = useRef<NavSection | null>(null);
  const previousVideoIndexRef = useRef<number>(0);
  const savedHomeVideoIndexRef = useRef<number>(0);
  const [selectedPlaceIdForDrawer, setSelectedPlaceIdForDrawer] = useState<string | null>(() => {
    try {
      const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
      if (pathname === "/sample" || pathname === "/sample/" || pathname === "/reviews/sample" || pathname === "/reviews/sample/" || pathname === "/place/sample" || pathname === "/place/sample/") {
        return "sample";
      }
      if (/(rev-[a-zA-Z0-9_\-]+)/i.test(pathname)) {
        return null;
      }
      const pMatch = pathname.match(/^\/(reviews|place)\/([^\/]+)$/);
      if (pMatch && pMatch[2]) {
        return decodeURIComponent(pMatch[2]);
      }
    } catch (e) {}
    return null;
  });
  const [embedTargetId, setEmbedTargetId] = useState<string | null>(() => {
    try {
      const pathname = window.location.pathname;
      if (pathname === "/testembed" || pathname === "/test-embed" || pathname === "/embed-test") return null;
      const params = new URLSearchParams(window.location.search);
      if (params.get("embed")) return decodeURIComponent(params.get("embed")!);
      const vidMatch = pathname.match(/^\/embed\/(?:video|v)\/([^\/]+)/i);
      if (vidMatch && vidMatch[1]) return decodeURIComponent(vidMatch[1]);
      const placeMatch = pathname.match(/^\/embed\/(?:place|p)\/([^\/]+)/i);
      if (placeMatch && placeMatch[1]) return decodeURIComponent(placeMatch[1]);
      const match = pathname.match(/^\/(?:embed|e)\/([^\/]+)/i);
      if (match && match[1]) return decodeURIComponent(match[1]);
      if (pathname === "/embed" || pathname === "/embed/") return "yoouz.com";
    } catch (e) {}
    return null;
  });
  const [selectedAuthorForDrawer, setSelectedAuthorForDrawer] = useState<VideoAuthor | null>(null);
  const [pendingCreatorSlug, setPendingCreatorSlug] = useState<string | null>(() => {
    try {
      const { pathWithoutLocale } = parseLocaleFromPath(window.location.pathname || "/");
      const m =
        pathWithoutLocale.match(/^\/@([^\/]+)$/) ||
        pathWithoutLocale.match(/^\/u\/([^\/]+)$/) ||
        pathWithoutLocale.match(/^\/profile\/([^\/]+)$/) ||
        pathWithoutLocale.match(/^\/creator\/([^\/]+)$/) ||
        pathWithoutLocale.match(/^\/user\/([^\/]+)$/);
      return m ? decodeURIComponent(m[1]) : null;
    } catch {
      return null;
    }
  });
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(() => getInitialVideoIdFromLocation());
  const [placeReviewSort, setPlaceReviewSort] = useState<"latest" | "oldest" | "highest" | "lowest" | "popular">("latest");
  const [placeStarFilter, setPlaceStarFilter] = useState<number | "all">("all");
  const [profileVideoSort, setProfileVideoSort] = useState<"latest" | "highest" | "lowest" | "oldest" | "popular">("latest");
  const [profileVideoFilter, setProfileVideoFilter] = useState<number | "all">("all");
  const [activeCommentVideo, setActiveCommentVideo] = useState<VideoReview | null>(null);
  const [activeShareVideo, setActiveShareVideo] = useState<VideoReview | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [activeReportTarget, setActiveReportTarget] = useState<ReportTarget | null>(null);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);
  const focusActiveSearchInput = () => {
    const mobileInputs = document.querySelectorAll<HTMLInputElement>("#yoouz-mobile-search-input");
    const mainInputs = document.querySelectorAll<HTMLInputElement>("#copo-main-search-input");
    const input =
      (mobileInputs.length > 0 ? mobileInputs[mobileInputs.length - 1] : null) ||
      (mainInputs.length > 0 ? mainInputs[mainInputs.length - 1] : null);
    if (input) {
      input.value = "";
      try {
        input.focus({ preventScroll: true });
      } catch {
        input.focus();
      }
    }
  };
  const handleOpenSearchModal = () => {
    flushSync(() => {
      setIsSearchModalOpen(false);
      setSelectedPlaceIdForDrawer(null);
      setSelectedAuthorForDrawer(null);
      setIsWatchingVideo(false);
      setFullscreenFeedContext(null);
      setActiveSection("search");
      setSearchResetKey((prev) => prev + 1);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusActiveSearchInput();
  };
  const [passkeyQrModalMode, setPasskeyQrModalMode] = useState<PasskeyModalMode | null>(null);
  const [isGuestProfileSheetOpen, setIsGuestProfileSheetOpen] = useState(false);
  const [mobilePasskeyHandoffToken, setMobilePasskeyHandoffToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("passkeyLink");
      return token && token.trim().length > 8 ? token.trim() : null;
    } catch {
      return null;
    }
  });
  const handleCloseMobilePasskeyHandoff = useCallback(() => {
    setMobilePasskeyHandoffToken(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("passkeyLink")) {
        url.searchParams.delete("passkeyLink");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    } catch {}
  }, []);
  const handlePasskeySyncSuccess = useCallback((updatedUser: any, syncMode?: PasskeyModalMode) => {
    if (!updatedUser) return;
    setIsGuestProfileSheetOpen(false);
    setCurrentUser(updatedUser);
    setAllRegisteredUsers((prev) => {
      const uid = updatedUser.id || updatedUser.uid;
      if (!uid) return prev;
      const exists = prev.some((u: any) => u && (u.id === uid || u.uid === uid));
      if (exists) {
        return prev.map((u: any) => (u && (u.id === uid || u.uid === uid) ? { ...u, ...updatedUser } : u));
      }
      return [updatedUser, ...prev];
    });
    if (syncMode === "restore") {
      const rawHandle = updatedUser?.username || updatedUser?.name || updatedUser?.email?.split("@")[0] || "me";
      const cleanHandleSlug = String(rawHandle)
        .replace(/^@+/, "")
        .replace(/^U\//i, "u_")
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9_-]/g, "") || "me";
      try {
        window.history.pushState(null, "", buildLocalizedPath("/@" + cleanHandleSlug, language));
      } catch {}
      setSelectedPlaceIdForDrawer(null);
      setSelectedAuthorForDrawer({
        id: updatedUser.id || updatedUser.uid,
        userId: updatedUser.id || updatedUser.uid,
        email: updatedUser.email,
        handle: updatedUser.handle || `@${cleanHandleSlug}`,
        name: updatedUser.name || rawHandle,
        avatar: updatedUser.avatar || "",
        banner: updatedUser.banner || "",
        isVerified: Boolean(updatedUser.isVerified || updatedUser.passkeyProtected),
        passkeyProtected: Boolean(updatedUser.passkeyProtected),
        isFollowed: false,
        bio: updatedUser.bio || "",
        location: updatedUser.location || ""
      } as any);
      return;
    }
    setSelectedAuthorForDrawer((prev) => {
      if (!prev) return prev;
      const isViewingSelf =
        prev.id === "guest_preview" ||
        prev.userId === "guest_preview" ||
        (currentUser && (prev.id === currentUser.id || prev.userId === currentUser.id)) ||
        prev.id === updatedUser.id;
      if (!isViewingSelf) return prev;
      return {
        ...prev,
        id: updatedUser.id || prev.id,
        userId: updatedUser.id || prev.userId,
        name: updatedUser.name || prev.name,
        handle: updatedUser.handle || `@${String(updatedUser.name || "").replace(/^@+/, "")}`,
        avatar: updatedUser.avatar || prev.avatar,
        bio: updatedUser.bio ?? prev.bio,
        passkeyProtected: Boolean(updatedUser.passkeyProtected),
        isVerified: Boolean(updatedUser.isVerified || updatedUser.passkeyProtected)
      } as any;
    });
  }, [currentUser, language]);
  const handleOpenReviewPicker = () => {
    flushSync(() => {
      setPreselectedPlaceForRecording(null);
      setIsCreateModalOpen(true);
    });
    focusActiveSearchInput();
  };
  const handleOpenNotifications = () => {
    setIsSearchModalOpen(false);
    setIsMobileNavDrawerOpen(false);
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);
    setIsWatchingVideo(false);
    setFullscreenFeedContext(null);
    setActiveSection("notifications");
    try {
      window.history.pushState(null, "", buildLocalizedPath("/notifications", language));
    } catch (err) {}
  };
  const [isDiscoverModalOpen, setIsDiscoverModalOpen] = useState<boolean>(false);
  const [isMobileNavDrawerOpen, setIsMobileNavDrawerOpen] = useState<boolean>(false);
  const [hiddenVideoIds, setHiddenVideoIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("yoouz_hidden_videos") || "[]");
      if (Array.isArray(parsed)) return parsed;
      return [];
    } catch {
      return [];
    }
  });
  const hiddenVideoIdsRef = useRef(hiddenVideoIds);
  useEffect(() => {
    hiddenVideoIdsRef.current = hiddenVideoIds;
  }, [hiddenVideoIds]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("yoouz_blocked_users") || "[]");
    } catch {
      return [];
    }
  });

  const handleBlockUser = (userId: string, userName?: string) => {
    setBlockedUserIds((prev) => {
      const cleanId = (userId || "").toLowerCase().trim().replace(/^@/, "");
      const cleanName = (userName || "").toLowerCase().trim();
      const toAdd = [cleanId, cleanName].filter(Boolean);
      const next = Array.from(new Set([...prev, ...toAdd]));
      try {
        localStorage.setItem("yoouz_blocked_users", JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const handleUnblockUser = (userId: string, userName?: string) => {
    setBlockedUserIds((prev) => {
      const cleanId = (userId || "").toLowerCase().trim().replace(/^@/, "");
      const cleanName = (userName || "").toLowerCase().trim().replace(/^@/, "");
      const next = prev.filter((id) => {
        const item = (id || "").toLowerCase().trim().replace(/^@/, "");
        if (cleanId && (item === cleanId || item.includes(cleanId) || cleanId.includes(item))) return false;
        if (cleanName && (item === cleanName || item.includes(cleanName) || cleanName.includes(item))) return false;
        return true;
      });
      try {
        localStorage.setItem("yoouz_blocked_users", JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authIntent, setAuthIntent] = useState<AuthIntent>('general');
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(() => {
    try {
      const { pathWithoutLocale } = parseLocaleFromPath(window.location.pathname);
      return pathWithoutLocale === "/privacy" || pathWithoutLocale === "/terms";
    } catch {
      return false;
    }
  });
  const [legalModalTab, setLegalModalTab] = useState<"terms" | "privacy">(() => {
    try {
      const { pathWithoutLocale } = parseLocaleFromPath(window.location.pathname);
      return pathWithoutLocale === "/privacy" ? "privacy" : "terms";
    } catch {
      return "terms";
    }
  });

  const handleOpenLegal = (tab: "terms" | "privacy" = "terms") => {
    setLegalModalTab(tab);
    setIsLegalModalOpen(true);
  };
  const [isNotificationSettingsOpen, setIsNotificationSettingsOpen] = useState<boolean>(false);

  // Helper to verify active user identity (zero-friction: any provisioned or anonymous account passes)
  const isProfileComplete = (user: UserProfile | null) => {
    return Boolean(user && (user.id || (user as any).uid || user.email || user.name));
  };

  const handleSaveNotificationSettings = async (newSettings: NotificationPreferences) => {
    // 1. Instant synchronous local persistence
    try {
      localStorage.setItem("copo_notification_settings", JSON.stringify(newSettings));
    } catch (e) {}

    const currentEmail = currentUser?.email || auth.currentUser?.email || "";
    const currentUid = auth.currentUser?.uid || (currentUser as any)?.uid || (currentUser as any)?.id || "";

    setCurrentUser((prev) => {
      if (!prev) return null;
      const nextUser: UserProfile = {
        ...prev,
        notificationSettings: newSettings
      };
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(nextUser));
      } catch (e) {}
      return nextUser;
    });

    // Instant local UI state update:
    // If master switch turned off, instantly empty active notifications and dismiss any active pop-up toast!
    if (newSettings.enabled === false) {
      setNotifications([]);
      setInAppToast(null);
    } else {
      // If active toast belongs to a disabled action, dismiss it
      if (inAppToast) {
        const aType = inAppToast.actionType || (inAppToast.type === "message" ? "message" : undefined);
        if (
          (aType === "message" && newSettings.messages === false) ||
          (aType === "like" && newSettings.likes === false) ||
          (aType === "comment" && newSettings.comments === false) ||
          (aType === "follow" && newSettings.follows === false) ||
          (aType === "bookmark" && newSettings.bookmarks === false) ||
          (aType === "review" && newSettings.reviews === false) ||
          ((aType === "repost" || aType === "share") && newSettings.shares === false)
        ) {
          setInAppToast(null);
        }
      }

      // Filter out any newly disabled categories
      setNotifications((prev) => prev.filter((n) => {
        if (n.type === "like" && newSettings.likes === false) return false;
        if (n.type === "comment" && newSettings.comments === false) return false;
        if ((n.type === "message" || (n.type as any) === "chat") && newSettings.messages === false) return false;
        if (n.type === "follow" && newSettings.follows === false) return false;
        if (n.type === "bookmark" && newSettings.bookmarks === false) return false;
        if (n.type === "review" && newSettings.reviews === false) return false;
        if ((n.type === "repost" || n.type === "share") && (newSettings.shares === false || (newSettings.shares === undefined && newSettings.bookmarks === false))) return false;
        return true;
      }));
    }

    // 2. Real-time Live Database Update (Bunny Cloud Database via dedicated API)
    const syncPromises: Promise<any>[] = [
      fetch('/api/users/notification-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUid,
          email: currentEmail,
          handle: currentUser?.handle,
          preferences: newSettings
        })
      }).catch((err) => console.warn("BunnyDB notification preferences save notice:", err))
    ];

    // 3. Real-time Live Database Update (Server NoSQL API)
    const targetUid = currentUid || (currentEmail ? `usr_${currentEmail.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}` : 'guest');
    syncPromises.push(
      fetch(`/api/nosql/users/${targetUid}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { notificationSettings: newSettings }, merge: true })
      }).catch((err) => console.warn("NoSQL notification sync warning:", err))
    );

    if (currentEmail && targetUid !== `usr_${currentEmail.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}`) {
      syncPromises.push(
        fetch(`/api/nosql/users/usr_${currentEmail.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: { notificationSettings: newSettings }, merge: true })
        }).catch(() => {})
      );
    }

    await Promise.allSettled(syncPromises);
  };

  const [preselectedPlaceForRecording, setPreselectedPlaceForRecording] = useState<Place | null>(null);
  const [initialCapturedPhotoFile, setInitialCapturedPhotoFile] = useState<File | null>(null);
  const globalNativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const pendingNativeCameraPlaceRef = useRef<Place | null>(null);
  const [businessClaimTargetPlace, setBusinessClaimTargetPlace] = useState<Place | null>(null);
  const [businessInitialMode, setBusinessInitialMode] = useState<'signin' | 'claim' | 'demo'>('signin');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState<boolean>(false);
  const [comparisonCompetitor, setComparisonCompetitor] = useState<string>('yelp');
  const [deleteSuccessToast, setDeleteSuccessToast] = useState<boolean>(false);
  const [deactivateSuccessToast, setDeactivateSuccessToast] = useState<boolean>(false);
  const [pendingDeleteVideoId, setPendingDeleteVideoId] = useState<string | null>(null);
  const [isDeletingReview, setIsDeletingReview] = useState<boolean>(false);

  const forceLogoutUser = (reason?: string) => {
    try {
      localStorage.removeItem("copo_user_profile");
      localStorage.removeItem("copo_user");
      localStorage.removeItem("copo_business_verified_session");
      sessionStorage.removeItem("copo_temp_user");
      sessionStorage.removeItem("copo_business_session");
    } catch (e) {}

    setCurrentUser(null);
    setIsCreateModalOpen(false);
    setIsAuthModalOpen(false);

    try {
      logOutUser().catch(() => {});
    } catch (e) {}

    try {
      window.dispatchEvent(new CustomEvent("copo_auth_changed", { detail: null }));
    } catch (e) {}

    if (reason) {
      console.warn("[Yoouz Auth] Session reset:", reason);
    }
  };

  const videosRef = useRef(videos);
  useEffect(() => {
    videosRef.current = videos;
  }, [videos]);

  const placesRef = useRef(places);
  useEffect(() => {
    placesRef.current = places;
  }, [places]);

  const currentUserRef = useRef(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Parse URL on initial load and handle browser back/forward navigation
  useEffect(() => {
    const syncFromUrl = () => {
      try {
        const { pathWithoutLocale: pathname } = parseLocaleFromPath(window.location.pathname);
        const params = new URLSearchParams(window.location.search);
        
        if (pathname === "/testembed" || pathname === "/test-embed" || pathname === "/embed-test") {
          setEmbedTargetId(null);
          setActiveSection("testembed");
          return;
        }
        if (pathname === "/searchtest" || pathname === "/search-test") {
          setEmbedTargetId(null);
          setActiveSection("searchtest");
          return;
        }

        const vidMatch = pathname.match(/^\/embed\/(?:video|v)\/([^\/]+)/i);
        const placeMatch = pathname.match(/^\/embed\/(?:place|p)\/([^\/]+)/i);
        const match = pathname.match(/^\/(?:embed|e)\/([^\/]+)/i);
        const queryEmbed = params.get("embed");

        if (queryEmbed) {
          setEmbedTargetId(decodeURIComponent(queryEmbed));
          return;
        } else if (vidMatch && vidMatch[1]) {
          setEmbedTargetId(decodeURIComponent(vidMatch[1]));
          return;
        } else if (placeMatch && placeMatch[1]) {
          setEmbedTargetId(decodeURIComponent(placeMatch[1]));
          return;
        } else if (match && match[1]) {
          setEmbedTargetId(decodeURIComponent(match[1]));
          return;
        } else if (pathname === "/embed" || pathname === "/embed/") {
          setEmbedTargetId("yoouz.com");
          return;
        } else {
          setEmbedTargetId(null);
        }

        if (pathname === "/yoouzadmin" || pathname.startsWith("/yoouzadmin")) {
          setActiveSection("admin");
          return;
        }
        const hash = window.location.hash;

        let placeParam = params.get("place") || params.get("placeId") || params.get("p") || params.get("business") || (hash.startsWith("#/reviews/") ? hash.replace("#/reviews/", "") : (hash.startsWith("#/place/") ? hash.replace("#/place/", "") : null));
        if (!placeParam && hash.includes("placeId=")) {
          const hashParams = new URLSearchParams(hash.split("?")[1] || "");
          placeParam = hashParams.get("placeId") || hashParams.get("place");
        }
        let creatorParam = params.get("creator") || params.get("c") || params.get("user") || params.get("u") || (hash.startsWith("#/creator/") ? hash.replace("#/creator/", "") : null);
        let videoParam = params.get("video") || params.get("v") || (hash.startsWith("#/video/") ? hash.replace("#/video/", "") : null);
        let sectionParam = params.get("section") || (hash.startsWith("#/") && !hash.startsWith("#/reviews/") && !hash.startsWith("#/place/") && !hash.startsWith("#/creator/") && !hash.startsWith("#/video/") ? hash.replace("#/", "") : null);

        // Pathname parsing for elite SEO routes (e.g. /review/domain.com/rev-12345 or /review/rev-12345)
        if (!videoParam) {
          const revMatch = pathname.match(/(rev-[a-zA-Z0-9_\-]+)/i);
          if (revMatch) {
            videoParam = revMatch[1];
          } else {
            const userVideoMatch = pathname.match(/^\/@([^\/]+)\/video\/([^\/]+)/) || pathname.match(/^\/creator\/([^\/]+)\/video\/([^\/]+)/);
            if (userVideoMatch) {
              creatorParam = userVideoMatch[1];
              videoParam = userVideoMatch[2];
            } else {
              const vMatch = pathname.match(/^\/(v|video|review|reviews)\/([^\/]+)(?:\/([^\/]+))?/);
              if (vMatch && (vMatch[3] || vMatch[1] !== "reviews")) {
                videoParam = vMatch[3] || vMatch[2];
              }
            }
          }
        }
        if (!creatorParam && !videoParam) {
          const cMatch = pathname.match(/^\/@([^\/]+)/) || pathname.match(/^\/u\/([^\/]+)/) || pathname.match(/^\/profile\/([^\/]+)/) || pathname.match(/^\/creator\/([^\/]+)/) || pathname.match(/^\/user\/([^\/]+)/);
          if (cMatch) {
            creatorParam = cMatch[1];
          }
        }
        if (!placeParam && !videoParam && !pathname.startsWith("/business/")) {
          if (pathname === "/sample" || pathname === "/sample/" || pathname === "/reviews/sample" || pathname === "/reviews/sample/" || pathname === "/place/sample" || pathname === "/place/sample/") {
            placeParam = "sample";
          } else {
            const pMatch = pathname.match(/^\/(reviews|place)\/([^\/]+)/);
            if (pMatch) {
              placeParam = pMatch[2];
            }
          }
        }
        if (!sectionParam) {
          if (pathname.startsWith("/business") || pathname === "/for-business" || pathname === "/portal" || pathname === "/business-dashboard") sectionParam = "business";
          if (pathname === "/discover" || pathname === "/explore") sectionParam = "discover";
          if (pathname === "/following") sectionParam = "following";
          if (pathname === "/search") sectionParam = "search";
          if (pathname === "/map") sectionParam = "map";
          if (pathname === "/notifications") sectionParam = "notifications";
          if (pathname === "/messages" || pathname.startsWith("/messages/")) sectionParam = "messages";
          if (pathname === "/bookmarks" || pathname === "/saved") sectionParam = "bookmarks";
          if (pathname === "/record_review") sectionParam = "record_review";
          if (pathname === "/more" || pathname === "/about" || pathname === "/faq" || pathname === "/settings") sectionParam = "more";
          if (pathname === "/profile" || pathname === "/me") sectionParam = "profile";
        }
        if (pathname === "/privacy" || pathname === "/terms") {
          setLegalModalTab(pathname === "/privacy" ? "privacy" : "terms");
          setIsLegalModalOpen(true);
        }

        // Competitor comparison and GEO routes
        if (pathname.includes('/vs/') || pathname === '/compare' || pathname.includes('/alternatives/')) {
          let comp = 'yelp';
          if (pathname.includes('google')) comp = 'google';
          else if (pathname.includes('trustpilot')) comp = 'trustpilot';
          else if (pathname.includes('tripadvisor')) comp = 'tripadvisor';
          setComparisonCompetitor(comp);
          setIsComparisonModalOpen(true);
        }

        // Automatically sync URL for existing & new businesses to include their business slug
        if (activeSection === 'business' || pathname.startsWith('/business')) {
          try {
            const saved = localStorage.getItem('copo_business_verified_session');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed && (parsed.placeId || parsed.businessName || parsed.domain)) {
                const placeObj = (places || []).find(p => p.id === parsed.placeId);
                const slug = getPlaceSlug(placeObj || parsed.placeName || parsed.domain || parsed.placeId);
                if (slug && slug !== 'portal') {
                  const expectedPath = buildLocalizedPath(`/business/${slug}`, language);
                  if (window.location.pathname !== expectedPath) {
                    window.history.replaceState(null, "", expectedPath);
                  }
                }
              }
            }
          } catch(e) {}
        }

        if (placeParam) {
          let cleanPlaceId = decodeURIComponent(placeParam).trim();
          if (/-dot-/i.test(cleanPlaceId) && !cleanPlaceId.includes(".")) {
            cleanPlaceId = cleanPlaceId.replace(/-dot-/gi, ".");
          }

          // STRICT POLICY: Do not allow opening profiles for unverified slug IDs that aren't in the database.
          // Profiles MUST have an official domain to exist unless they are already registered in the system.
          const isRealDom = isValidDomainUrl(cleanPlaceId);
          const inLocalDb = (placesRef.current || []).some((p: Place) =>
            p.id === cleanPlaceId ||
            (p.id && p.id.toLowerCase() === cleanPlaceId.toLowerCase()) ||
            getPlaceSlug(p) === cleanPlaceId.toLowerCase()
          );

          if (!isRealDom && !inLocalDb && cleanPlaceId !== "sample") {
            // Check server before rejecting, in case places list hasn't hydrated yet on cold QR scan
            fetch(`/api/nosql/places/${encodeURIComponent(cleanPlaceId)}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((fetchedPlace) => {
                if (fetchedPlace && fetchedPlace.id) {
                  setPlaces((prev) => (prev.some((p) => p.id === fetchedPlace.id) ? prev : [fetchedPlace, ...prev]));
                  setSelectedPlaceIdForDrawer(fetchedPlace.id);
                  setSelectedAuthorForDrawer(null);
                  if (!videoParam) setCurrentVideoIndex(0);
                } else {
                  console.warn("[App] Blocking navigation to unverified placeholder profile:", cleanPlaceId);
                  window.history.replaceState(null, "", buildLocalizedPath("/", language));
                  setSelectedPlaceIdForDrawer(null);
                }
              })
              .catch(() => {
                window.history.replaceState(null, "", buildLocalizedPath("/", language));
                setSelectedPlaceIdForDrawer(null);
              });
            return;
          }

          setSelectedPlaceIdForDrawer(cleanPlaceId);
          setSelectedAuthorForDrawer(null);
          if (!videoParam) {
            setCurrentVideoIndex(0);
          }

          // Keep scanned/linked business profile clean on open (ensure no intermediate camera overlay blocks the official profile)
          if (
            params.get("action") === "record" ||
            params.get("record") === "1" ||
            params.get("record") === "true" ||
            params.get("addReview") === "1" ||
            params.get("addReview") === "true"
          ) {
            setIsCreateModalOpen(false);
            setPreselectedPlaceForRecording(null);
            try {
              window.history.replaceState(null, "", buildLocalizedPath(`/reviews/${cleanPlaceId}`, language));
            } catch {}
          }
        } else if (creatorParam) {
          const rawParam = decodeURIComponent(creatorParam).replace(/^@+/, "").toLowerCase().trim();
          
          // Check if this handle / param corresponds to a business or place
          const matchingPlace = (places || []).find((p: Place) => {
            const pId = (p.id || "").toLowerCase().trim();
            const pName = (p.name || "").toLowerCase().trim();
            const pDomain = (p.website || (p as any).brandDomain || (p as any).domain || p.id || "")
              .toLowerCase()
              .replace(/^https?:\/\//, "")
              .replace(/^www\./, "")
              .split("/")[0]
              .trim();
            const pSlug = pName.replace(/[^a-z0-9]/g, "");
            const rSlug = rawParam.replace(/[^a-z0-9]/g, "");

            return (
              pId === rawParam ||
              pId === `${rawParam}.com` ||
              pDomain === rawParam ||
              pDomain === `${rawParam}.com` ||
              pName === rawParam ||
              (rSlug.length > 2 && pSlug === rSlug) ||
              rawParam === "legal500" ||
              rawParam === "legal500.com"
            );
          });

          if (rawParam === "yoouz" || rawParam === "yoouz.com") {
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer({
              name: "Yoouz",
              handle: "@yoouz",
              email: "info@yoouz.com",
              id: "yoouz",
              userId: "yoouz",
              avatar: "/favicon.svg",
              bio: "Official Yoouz Support & Community Platform",
              location: "Global Platform",
              isVerified: true,
              followersCount: 10000,
            });
            try {
              window.history.replaceState(null, "", buildLocalizedPath(`/@yoouz`, language));
            } catch (e) {}
          } else if (matchingPlace || rawParam === "legal500" || rawParam === "legal500.com") {
            const targetPlaceId = matchingPlace ? matchingPlace.id : "legal500.com";
            setSelectedPlaceIdForDrawer(targetPlaceId);
            setSelectedAuthorForDrawer(null);
            try {
              window.history.replaceState(null, "", buildLocalizedPath(`/reviews/${getPlaceSlug(targetPlaceId)}`, language));
            } catch (e) {}
          } else {
            // STRICT POLICY 31: Fake/mock "reviewer" or generic "guest" pages are strictly banned
            const isDisallowedSlug = !rawParam || 
              rawParam === "guest" ||
              rawParam === "reviewer" || 
              rawParam === "user" || 
              rawParam === "registered-user" || 
              rawParam === "verified-reviewer" || 
              rawParam === "community-member" ||
              rawParam === "community-creator";

            if (isDisallowedSlug) {
              setSelectedAuthorForDrawer(null);
              setSelectedPlaceIdForDrawer(null);
              try { window.history.replaceState(null, "", buildLocalizedPath("/", language)); } catch (e) {}
              return;
            }

            const rawClean = rawParam.replace(/^@+/, "").toLowerCase().trim();
            const rawCompact = rawClean.replace(/[^a-z0-9]/g, "");
            const rawCompactNoPrefix = rawCompact.replace(/^u/, "");
            const rawSlug = rawClean.replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "");
            setPendingCreatorSlug(rawClean);

            const matchingVid = videosRef.current.find((v) => {
              if (!v.author) return false;
              const authorName = (v.author.name || "").trim().toLowerCase();
              const authorHandle = (v.author.handle || "").replace(/^@+/, "").trim().toLowerCase();
              const nameSlug = authorName.replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "");
              const nameCompact = authorName.replace(/[^a-z0-9]/g, "");
              const handleCompact = authorHandle.replace(/[^a-z0-9]/g, "");
              const userEmail = (v as any).userEmail ? (v as any).userEmail.split("@")[0].toLowerCase() : "";

              return (
                authorHandle === rawClean ||
                authorHandle === rawSlug ||
                authorName === rawClean ||
                nameSlug === rawSlug ||
                (rawCompact.length > 2 && (nameCompact === rawCompact || handleCompact === rawCompact)) ||
                (rawCompactNoPrefix.length >= 5 && (nameCompact === `u${rawCompactNoPrefix}` || handleCompact === `u${rawCompactNoPrefix}`)) ||
                (userEmail && userEmail === rawClean)
              );
            });

            if (matchingVid && matchingVid.author) {
              setSelectedAuthorForDrawer(matchingVid.author);
              setPendingCreatorSlug(null);
              setSelectedPlaceIdForDrawer(null);
              setCurrentVideoIndex(0);
            } else if (KNOWN_COMMUNITY_USERS[rawClean] || KNOWN_COMMUNITY_USERS[rawSlug] || KNOWN_COMMUNITY_USERS[rawCompact]) {
              const ku = KNOWN_COMMUNITY_USERS[rawClean] || KNOWN_COMMUNITY_USERS[rawSlug] || KNOWN_COMMUNITY_USERS[rawCompact];
              const displayKuName = formatAnonymousUserDisplayName(ku.name, ku.handle || ku.name, false);
              setSelectedAuthorForDrawer({
                name: displayKuName,
                handle: ku.handle || `@${displayKuName.replace(/^U\//i, "u_").toLowerCase().replace(/[^a-z0-9_]/g, "")}`,
                avatar: getSafeAvatarUrl(ku.avatar, displayKuName, displayKuName),
                bio: ku.bio || "Photo reviewer on Yoouz.",
                location: ku.location || "",
                isVerified: false,
                isFollowed: false
              });
              setPendingCreatorSlug(null);
              setSelectedPlaceIdForDrawer(null);
              setCurrentVideoIndex(0);
            } else {
              // Check registered users for authentic profile
              fetch(`/api/nosql/users`)
                .then(res => res.json())
                .then(usersList => {
                  if (Array.isArray(usersList)) {
                    const matched = usersList.find((u: any) => {
                      const uName = (u.name || "").trim().toLowerCase();
                      const uNameSlug = uName.replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "");
                      const uHandle = (u.handle || "").replace(/^@+/, "").trim().toLowerCase();
                      const uEmail = (u.email || "").split("@")[0].toLowerCase();
                      const uCompact = uName.replace(/[^a-z0-9]/g, "");
                      const uHandleCompact = uHandle.replace(/[^a-z0-9]/g, "");
                      return (
                        uName === rawClean ||
                        uNameSlug === rawSlug ||
                        uHandle === rawClean ||
                        uEmail === rawClean ||
                        (rawCompact.length > 2 && (uCompact === rawCompact || uHandleCompact === rawCompact)) ||
                        (rawCompactNoPrefix.length >= 5 && (uCompact === `u${rawCompactNoPrefix}` || uHandleCompact === `u${rawCompactNoPrefix}`))
                      );
                    });
                    if (matched && matched.name && matched.name.toLowerCase() !== "reviewer") {
                      const anonName = formatAnonymousUserDisplayName(matched.name, matched.id || matched.email || matched.name, Boolean(matched.isBusiness));
                      setSelectedAuthorForDrawer({
                        name: anonName,
                        handle: matched.handle || `@${anonName.replace(/^U\//i, "u_").toLowerCase().replace(/[^a-z0-9_]/g, "")}`,
                        id: matched.id,
                        userId: matched.id,
                        email: matched.email,
                        avatar: getSafeAvatarUrl(matched.avatar, anonName, matched.handle || matched.email || anonName),
                        bio: matched.bio || "",
                        banner: matched.banner || "",
                        location: matched.location || "",
                        isVerified: false,
                        isFollowed: false
                      });
                      setPendingCreatorSlug(null);
                      setSelectedPlaceIdForDrawer(null);
                      setCurrentVideoIndex(0);
                    } else {
                      // No authentic creator found; never fabricate mock pages
                      setPendingCreatorSlug(null);
                      setSelectedAuthorForDrawer(null);
                      setSelectedPlaceIdForDrawer(null);
                      try { window.history.replaceState(null, "", buildLocalizedPath("/", language)); } catch (e) {}
                    }
                  }
                })
                .catch(() => {
                  setPendingCreatorSlug(null);
                  setSelectedAuthorForDrawer(null);
                  setSelectedPlaceIdForDrawer(null);
                });
            }
          }
        } else {
          setPendingCreatorSlug(null);
          setSelectedPlaceIdForDrawer(null);
          setSelectedAuthorForDrawer(null);
          const triggerAddReview =
            params.get("addReview") === "1" ||
            params.get("addReview") === "true" ||
            params.get("record") === "1" ||
            params.get("action") === "record";
          if (triggerAddReview) {
            setPreselectedPlaceForRecording(null);
            setIsCreateModalOpen(true);
          }
          if (
            sectionParam &&
            ["discover", "map", "notifications", "messages", "bookmarks", "profile", "admin", "search", "record_review", "following", "more"].includes(sectionParam)
          ) {
            setActiveSection(sectionParam as NavSection);
          }
        }

        if (videoParam) {
          const targetVidId = decodeURIComponent(videoParam);
          setFullscreenFeedContext(null);
          setSelectedPlaceIdForDrawer(null);
          setSelectedAuthorForDrawer(null);
          setActiveSection("home");
          setPendingVideoId(targetVidId);
          setIsWatchingVideo(true);

          const sortedVisible = [...videosRef.current]
            .filter((v) => !hiddenVideoIdsRef.current.includes(v.id) && !isUserDeactivated(v.author || v.userId || v.authorName))
            .sort((a, b) => getReviewTime(b) - getReviewTime(a));
          const idx = sortedVisible.findIndex((v) => v.id === targetVidId);
          if (idx !== -1) {
            setCurrentVideoIndex(idx);
          } else {
            // Fetch from server API to ensure BunnyDB + seed JSON review resolves
            fetch(`/api/nosql/videoReviews/${encodeURIComponent(targetVidId)}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((vidData) => {
                if (vidData && vidData.id) {
                  const normalized = normalizeReview(vidData);
                  setVideos((prev) => {
                    if (prev.some((v) => v.id === normalized.id)) return prev;
                    return [normalized, ...prev];
                  });
                  setPendingVideoId(normalized.id);
                  setIsWatchingVideo(true);
                } else {
                  setPendingVideoId(null);
                }
              })
              .catch(() => {
                setPendingVideoId(null);
              });
          }
        } else {
          setPendingVideoId(null);
        }
      } catch (err) {
        console.warn("URL sync warning:", err);
      }
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);

    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
    };
  }, []);

  // Self-healing synchronization: push any locally cached/created user reviews to server & BunnyDB on boot (skipping deleted)
  useEffect(() => {
    try {
      const deletedStr = localStorage.getItem("copo_deleted_videos") || "[]";
      let deletedIds: string[] = [];
      try { deletedIds = JSON.parse(deletedStr); } catch (e) {}
      const delSet = new Set(deletedIds.map(String));

      // Clean out any deleted reviews from local created reviews store
      const localPubStr = localStorage.getItem("yoouz_local_created_reviews");
      if (localPubStr) {
        const list = JSON.parse(localPubStr);
        if (Array.isArray(list) && list.length > 0) {
          const nonDeleted = list.filter((rev: any) => rev && rev.id && !delSet.has(String(rev.id)));
          if (nonDeleted.length !== list.length) {
            localStorage.setItem("yoouz_local_created_reviews", JSON.stringify(nonDeleted));
          }
        }
      }
    } catch (e) {}
  }, []);

  // Global cross-device & cross-tab real-time deletion synchronization
  useEffect(() => {
    const handleDeletedEvent = (e: any) => {
      const targetId = e?.detail?.videoId;
      if (!targetId) return;
      const strId = String(targetId);

      // Scrub client storage traces (likes, bookmarks, caches, comments)
      purgeVideoIdFromClientStorage(strId);

      // Instantly remove from videos feed state
      setVideos(prev => prev.filter(v => String(v.id) !== strId));

      // Instantly update places state reviews
      setPlaces(prev => prev.map(p => {
        const remainingReviews = (p.reviews || []).filter(r => String(r.id) !== strId);
        const wasInPlace = (p.reviews || []).some(r => String(r.id) === strId);
        return {
          ...p,
          reviews: remainingReviews,
          totalReviews: Math.max(0, (p.totalReviews || 0) - (wasInPlace ? 1 : 0))
        };
      }));

      // Close comments or share modals if they belonged to the deleted video
      setActiveCommentVideo(prev => (prev && String(prev.id) === strId ? null : prev));
      setActiveShareVideo(prev => (prev && String(prev.id) === strId ? null : prev));
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "copo_deleted_videos" && e.newValue) {
        try {
          const deletedIds: string[] = JSON.parse(e.newValue);
          if (Array.isArray(deletedIds) && deletedIds.length > 0) {
            const delSet = new Set(deletedIds.map(String));
            setVideos(prev => prev.filter(v => !delSet.has(String(v.id))));
            setPlaces(prev => prev.map(p => ({
              ...p,
              reviews: (p.reviews || []).filter(r => !delSet.has(String(r.id)))
            })));
          }
        } catch (err) {}
      }
    };

    window.addEventListener("copo-video-deleted", handleDeletedEvent);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("copo-video-deleted", handleDeletedEvent);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const handleAdminDeleteVideo = async (id: string) => {
    if (!id) return;
    const targetId = String(id);

    // Identify target video before deletion
    const targetVideo = videos.find(v => String(v.id) === targetId);

    // 1. Instantly remove from local videos state
    const remainingVideos = videos.filter(v => String(v.id) !== targetId);
    setVideos(remainingVideos);
    setCurrentVideoIndex(prev => Math.max(0, Math.min(prev, Math.max(0, remainingVideos.length - 1))));

    // Update all registered users and creators video review counts dynamically
    setAllRegisteredUsers(prev => prev.map(u => {
      const remainingUserVideos = remainingVideos.filter(v => isAuthorMatch(v, u));
      return {
        ...u,
        videoReviewCount: remainingUserVideos.length,
        totalReviews: remainingUserVideos.length
      };
    }));

    // Update current logged-in user profile if matching
    setCurrentUser(prev => {
      if (!prev) return prev;
      const remainingUserVideos = remainingVideos.filter(v => isAuthorMatch(v, prev));
      const updated = {
        ...prev,
        videoReviewCount: remainingUserVideos.length,
        totalReviews: remainingUserVideos.length
      };
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // 2. Remove from places reviews list & recalculate counts accurately
    setPlaces(prev => {
      const updated = prev.map(p => {
        const placeRemainingVideos = remainingVideos.filter(v => isPlaceReviewMatch(v, p));
        const newCount = placeRemainingVideos.length;
        const newRating = newCount > 0
          ? Number((placeRemainingVideos.reduce((acc, v) => acc + (v.rating || 5), 0) / newCount).toFixed(1))
          : (p.rating || 5.0);

        const isAffected = targetVideo ? isPlaceReviewMatch(targetVideo, p) : false;

        const updatedPlace = {
          ...p,
          reviews: (p.reviews || []).filter(r => String(r.id) !== targetId),
          totalReviews: newCount,
          videoReviewCount: newCount,
          rating: newRating
        };

        if (isAffected && p.id) {
          // Persist the updated count directly to BunnyDB
          fetch(`/api/nosql/places/${encodeURIComponent(p.id)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              data: {
                ...updatedPlace,
                totalReviews: newCount,
                videoReviewCount: newCount,
                rating: newRating
              }, 
              merge: true 
            })
          }).catch(() => {});
        }

        return updatedPlace;
      });

      try {
        localStorage.setItem("yoouz_cached_places", JSON.stringify(updated));
      } catch (e) {}

      return updated;
    });

    // 3. Dismiss any active modal/drawer viewing this deleted video
    setActiveCommentVideo(prev => (prev?.id === targetId ? null : prev));
    setActiveShareVideo(prev => (prev?.id === targetId ? null : prev));

    // 4. Comprehensively scrub all localStorage keys, likes, bookmarks, saves, comments, and caches
    purgeVideoIdFromClientStorage(targetId);

    // 5. Clear IndexedDB cache
    deleteVideoBlobFromIndexedDB(targetId).catch(() => {});

    // 6. Broadcast window event for instant local component reactivity
    window.dispatchEvent(new CustomEvent("copo-video-deleted", { detail: { videoId: targetId } }));
    
    // 7. Call backend deletion APIs (purges BunnyDB, files, Bunny CDN, memory cache & broadcasts SSE)
    try {
      const deleteRequests: Promise<Response>[] = [
        fetch("/api/videos/delete", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId: targetId })
        }),
        fetch(`/api/nosql/videoReviews/${encodeURIComponent(targetId)}`, {
          method: "DELETE",
          credentials: "include"
        })
      ];
      if (hasAdminToken()) {
        deleteRequests.push(
          adminFetch("/api/admin/videos/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoId: targetId })
          })
        );
      }
      await Promise.allSettled(deleteRequests);
    } catch (e) {
      console.warn("Server delete API notice:", e);
    }
  };

  const handleAdminBulkDeleteVideos = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const targetIds = ids.map(String);
    const idSet = new Set(targetIds);

    // 1. Instantly remove from local videos state
    const remainingVideos = videos.filter(v => !idSet.has(String(v.id)));
    setVideos(remainingVideos);

    // Update all registered users and creators video review counts dynamically
    setAllRegisteredUsers(prev => prev.map(u => {
      const remainingUserVideos = remainingVideos.filter(v => isAuthorMatch(v, u));
      return {
        ...u,
        videoReviewCount: remainingUserVideos.length,
        totalReviews: remainingUserVideos.length
      };
    }));

    // Update current logged-in user profile if matching
    setCurrentUser(prev => {
      if (!prev) return prev;
      const remainingUserVideos = remainingVideos.filter(v => isAuthorMatch(v, prev));
      const updated = {
        ...prev,
        videoReviewCount: remainingUserVideos.length,
        totalReviews: remainingUserVideos.length
      };
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // 2. Remove from places reviews list & accurately recalculate counts
    setPlaces(prev => {
      const updated = prev.map(p => {
        const placeRemainingVideos = remainingVideos.filter(v => isPlaceReviewMatch(v, p));
        const newCount = placeRemainingVideos.length;
        const newRating = newCount > 0
          ? Number((placeRemainingVideos.reduce((acc, v) => acc + (v.rating || 5), 0) / newCount).toFixed(1))
          : (p.rating || 5.0);

        return {
          ...p,
          reviews: (p.reviews || []).filter(r => !idSet.has(String(r.id))),
          totalReviews: newCount,
          videoReviewCount: newCount,
          rating: newRating
        };
      });

      try {
        localStorage.setItem("yoouz_cached_places", JSON.stringify(updated));
      } catch (e) {}

      return updated;
    });

    // 3. Dismiss any active modal/drawer viewing any of these deleted videos
    setActiveCommentVideo(prev => (prev && idSet.has(prev.id) ? null : prev));
    setActiveShareVideo(prev => (prev && idSet.has(prev.id) ? null : prev));

    // 4. Comprehensively scrub all localStorage keys, likes, bookmarks, saves, comments, and caches
    targetIds.forEach(id => purgeVideoIdFromClientStorage(id));

    // 5. Clear IndexedDB cache for bulk deleted videos
    targetIds.forEach(id => deleteVideoBlobFromIndexedDB(id).catch(() => {}));

    // 6. Broadcast window events
    targetIds.forEach(id => {
      window.dispatchEvent(new CustomEvent("copo-video-deleted", { detail: { videoId: id } }));
    });
    
    // 7. Call backend admin API & video delete endpoints
    try {
      const useAdminAuth = hasAdminToken();
      await Promise.allSettled([
        adminFetch("/api/admin/videos/bulk-delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoIds: targetIds })
        }),
        ...targetIds.flatMap(id => [
          (useAdminAuth ? adminFetch : fetch)("/api/videos/delete", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoId: id })
          }),
          (useAdminAuth ? adminFetch : fetch)(`/api/nosql/videoReviews/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include"
          })
        ])
      ]);
    } catch (e) {
      console.error("Error in delete handler:", e);
    }

    // 8. Delete directly from BunnyDB
    try {

    } catch (err) {}
  };

  const handleAdminPurgeAllVideos = async () => {
    // 1. Collect all existing video IDs for persistent blacklist
    const allVidIds = videos.map(v => String(v.id)).filter(Boolean);

    // 2. Instantly clear local videos state
    setVideos([]);
    setPlaces(prev => prev.map(p => ({ ...p, reviews: [], totalReviews: 0, videoReviewCount: 0 })));
    setCurrentVideoIndex(0);
    setActiveCommentVideo(null);
    setActiveShareVideo(null);

    try {
      localStorage.setItem("copo_all_videos_purged", "true");
      localStorage.setItem("copo_all_videos_purged_time", String(Date.now()));
      const deletedStr = localStorage.getItem("copo_deleted_videos") || "[]";
      let deletedList: string[] = [];
      try { deletedList = JSON.parse(deletedStr); } catch (e) {}
      allVidIds.forEach(id => {
        if (!deletedList.includes(id)) deletedList.push(id);
      });
      localStorage.setItem("copo_deleted_videos", JSON.stringify(deletedList));
      localStorage.removeItem("copo_videos");
      localStorage.removeItem(YOOUZ_VIDEOS_CACHE_KEY);
      localStorage.removeItem("yoouz_local_created_reviews");
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("yoouz_cached_videos") || k === "copo_videos")) {
          localStorage.removeItem(k);
        }
      }
    } catch (e) {}

    clearAllVideoBlobsFromIndexedDB().catch(() => {});

    window.dispatchEvent(new CustomEvent("copo-videos-purged"));

    // 3. Clear backend uploads and database on server
    try {
      await adminFetch("/api/admin/videos/purge-all", { method: "POST" });
    } catch (e) {}
  };

  const handleAdminDeletePlace = (id: string) => {
    const targetPlace = places.find(p => p.id === id);
    const variants = targetPlace ? getPlaceVariants(targetPlace) : [id];
    recordDeletedPlacesInLocalStorage([id, ...variants]);

    setPlaces(prev => prev.filter(p => !isPlaceDeleted(p, [id, ...variants])));

    adminFetch(`/api/admin/places/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, variants })
    }).catch(() => {
      adminFetch(`/api/nosql/places/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    });
  };

  const handleAdminBulkDeletePlaces = async (ids: string[]) => {
    const allVariants: string[] = [...ids];
    ids.forEach(id => {
      const targetPlace = places.find(p => p.id === id);
      if (targetPlace) {
        allVariants.push(...getPlaceVariants(targetPlace));
      }
    });
    recordDeletedPlacesInLocalStorage(allVariants);

    setPlaces(prev => prev.filter(p => !isPlaceDeleted(p, allVariants)));

    try {
      await adminFetch('/api/admin/places/bulk-delete', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, variants: allVariants })
      });
    } catch (e) {
      await Promise.all(ids.map(id => adminFetch(`/api/nosql/places/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {})));
    }
  };

  const handleAdminPurgeAllPlaces = async () => {
    const allPlaceIds = places.flatMap(p => getPlaceVariants(p));
    recordDeletedPlacesInLocalStorage(allPlaceIds);
    setPlaces([]);
    try {
      localStorage.setItem("yoouz_cached_places", "[]");
    } catch (e) {}

    try {
      await adminFetch('/api/admin/places/purge-all', {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
    } catch (e) {}
  };

  const handleAdminDeleteUser = async (userToDelete: any) => {
    const uId = (userToDelete.id || userToDelete.uid || "").toLowerCase().trim();
    const uUid = (userToDelete.uid || "").toLowerCase().trim();
    const uEmail = (userToDelete.email || "").toLowerCase().trim();
    const uName = (userToDelete.name || "").toLowerCase().trim();
    const uHandle = (userToDelete.handle || "").replace(/^@+/, "").toLowerCase().trim();

    // 1. Immediately remove from local registered users state
    setAllRegisteredUsers((prev) =>
      prev.filter((u) => {
        const thisId = (u.id || u.uid || "").toLowerCase().trim();
        const thisUid = (u.uid || "").toLowerCase().trim();
        const thisEmail = (u.email || "").toLowerCase().trim();
        const thisName = (u.name || "").toLowerCase().trim();
        const thisHandle = (u.handle || "").replace(/^@+/, "").toLowerCase().trim();

        if (uId && (thisId === uId || thisId === `usr_${uId}`)) return false;
        if (uUid && (thisUid === uUid || thisId === uUid)) return false;
        if (uEmail && thisEmail === uEmail) return false;
        if (uName && thisName === uName) return false;
        if (uHandle && thisHandle === uHandle) return false;
        return true;
      })
    );

    // Save to local storage blacklist
    try {
      recordDeletedUsersInLocalStorage([uId, uUid, uEmail, uName, uHandle]);
    } catch (e) {}

    // Check if the deleted user is the current active session
    if (currentUser && isUserDeleted(currentUser)) {
      forceLogoutUser("User deleted by admin");
    }

    // Also close drawer if viewing this user
    setSelectedAuthorForDrawer((prev) => {
      if (prev && isUserDeleted(prev)) return null;
      return prev;
    });

    // Remove their videos from the active feed
    setVideos((prev) => prev.filter((v) => !isUserDeleted(v.author || v.userId || v.authorName)));

    // 2. Call backend admin API
    try {
      if (userToDelete.role === "Business" && (userToDelete.id || userToDelete.uid)) {
        handleAdminDeletePlace(userToDelete.id || userToDelete.uid);
      }
      adminFetch("/api/admin/users/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userToDelete.id || userToDelete.uid,
          uid: userToDelete.uid,
          email: userToDelete.email,
          name: userToDelete.name,
          handle: userToDelete.handle
        })
      }).catch(() => {});
      adminFetch(`/api/nosql/users/${encodeURIComponent(userToDelete.id || userToDelete.uid)}`, {
        method: "DELETE"
      }).catch(() => {});
    } catch (e) {}

    // 3. Delete directly from BunnyDB
    try {

    } catch (e) {}
  };

  const handleAdminUpdateUser = (updatedUser: any) => {
    const targetEmail = (updatedUser.email || "").toLowerCase().trim();
    const targetId = (updatedUser.id || updatedUser.uid || "").trim();
    const targetIdLower = targetId.toLowerCase();

    updateUserRegistry(updatedUser);

    setAllRegisteredUsers((prev) =>
      prev.map((u) => {
        const match =
          (targetEmail && u.email && u.email.toLowerCase() === targetEmail) ||
          (targetIdLower && (String(u.id || "").toLowerCase() === targetIdLower || String(u.uid || "").toLowerCase() === targetIdLower));
        return match ? { ...u, ...updatedUser } : u;
      })
    );

    if (
      currentUser &&
      ((targetEmail && currentUser.email && currentUser.email.toLowerCase() === targetEmail) ||
        (targetIdLower && (String(currentUser.id || "").toLowerCase() === targetIdLower || String(currentUser.uid || "").toLowerCase() === targetIdLower)))
    ) {
      setCurrentUser((prev: any) => {
        if (!prev) return prev;
        const merged = { ...prev, ...updatedUser };
        try {
          localStorage.setItem("copo_user_profile", JSON.stringify(merged));
          localStorage.setItem("yoouz_current_user", JSON.stringify(merged));
        } catch {}
        return merged;
      });
    }

    const matchesVideo = (v: any) => {
      if (!v) return false;
      const vId = String(v.userId || v.author?.id || v.author?.userId || "").trim().toLowerCase();
      const vEm = String(v.userEmail || v.author?.email || "").trim().toLowerCase();
      return (targetIdLower && vId === targetIdLower) || (targetEmail && vEm === targetEmail);
    };

    setVideos((prev) => {
      const next = prev.map((v) =>
        matchesVideo(v)
          ? {
              ...v,
              authorName: updatedUser.name ?? v.authorName,
              authorAvatar: updatedUser.avatar ?? v.authorAvatar,
              author: {
                ...(v.author || {}),
                name: updatedUser.name ?? v.author?.name,
                handle: updatedUser.handle ?? v.author?.handle,
                avatar: updatedUser.avatar ?? v.author?.avatar,
                bio: updatedUser.bio ?? v.author?.bio
              }
            }
          : v
      );
      try { localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });

    setPlaces((prev) =>
      prev.map((p) => {
        if (!p.reviews || !p.reviews.some(matchesVideo)) return p;
        return {
          ...p,
          reviews: p.reviews.map((r: any) =>
            matchesVideo(r)
              ? {
                  ...r,
                  authorName: updatedUser.name ?? r.authorName,
                  authorAvatar: updatedUser.avatar ?? r.authorAvatar,
                  author: {
                    ...(r.author || {}),
                    name: updatedUser.name ?? r.author?.name,
                    handle: updatedUser.handle ?? r.author?.handle,
                    avatar: updatedUser.avatar ?? r.author?.avatar,
                    bio: updatedUser.bio ?? r.author?.bio
                  }
                }
              : r
          )
        };
      })
    );

    setSelectedAuthorForDrawer((prev) => {
      if (!prev) return prev;
      const prevId = String((prev as any).id || (prev as any).uid || (prev as any).userId || "").trim().toLowerCase();
      const prevEm = String((prev as any).email || "").trim().toLowerCase();
      if ((targetIdLower && prevId === targetIdLower) || (targetEmail && prevEm === targetEmail)) {
        return {
          ...prev,
          name: updatedUser.name ?? prev.name,
          handle: updatedUser.handle ?? prev.handle,
          avatar: updatedUser.avatar ?? prev.avatar,
          bio: updatedUser.bio ?? prev.bio
        };
      }
      return prev;
    });

    const userUpdatePayload = {
      id: targetId,
      uid: updatedUser.uid || targetId,
      email: updatedUser.email,
      name: updatedUser.name,
      handle: updatedUser.handle,
      bio: updatedUser.bio,
      avatar: updatedUser.avatar,
      role: updatedUser.role,
      isVerified: updatedUser.isVerified ?? true
    };
    const updateEndpoint = hasAdminToken() ? "/api/admin/users/update" : "/api/user/profile";
    const updateFetcher = hasAdminToken() ? adminFetch : fetch;
    updateFetcher(updateEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userUpdatePayload)
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) {
          updateUserRegistry(data.user);
          window.dispatchEvent(new CustomEvent("copo-profile-updated", { detail: data.user }));
        }
      })
      .catch(() => {});
  };

  // BunnyDB Auth state listener and multi-tab reactive sync
  useEffect(() => {

    // 1. Process Magic link token if coming from email
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const magicToken = urlParams.get("magic_token");
      const magicEmail = urlParams.get("email");

      if (magicToken && magicEmail) {
        fetch("/api/auth/verify-magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: magicEmail, token: magicToken })
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.user) {
              const fName = (data.user.firstName || "").trim();
              const lName = (data.user.lastName || "").trim();
              const fullName = (fName && lName) ? `${fName} ${lName}`.trim() : (data.user.name || magicEmail.split("@")[0]);
              const avatarSvg = generateGoogleLetterAvatarSvg(fName || fullName, 128, data.user.email || magicEmail);
              const profile: UserProfile = {
                id: data.user.uid || data.user.id,
                name: fullName,
                firstName: fName,
                lastName: lName,
                city: data.user.city || "",
                country: data.user.country || "",
                location: data.user.location || "",
                email: data.user.email || magicEmail,
                avatar: data.user.avatar || avatarSvg,
                handle: data.user.handle,
                bio: data.user.bio || "Explorer linking real businesses and websites with authentic live photo reviews.",
                memberSince: data.user.memberSince || "August 2026",
                isDeactivated: false
              };
              const reactivateIds = [magicEmail, data.user.email, data.user.id, data.user.uid, profile.name, profile.handle].filter(Boolean);
              unrecordDeactivatedUsersInLocalStorage(reactivateIds);
              unrecordDeletedUsersInLocalStorage(reactivateIds);
              updateUserRegistry(profile);
              fetch('/api/user/reactivate-account', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: profile.id, email: profile.email, name: profile.name, handle: profile.handle })
              }).catch(() => {});
              window.dispatchEvent(new CustomEvent("copo-user-reactivated", {
                detail: { userIds: reactivateIds }
              }));
              setCurrentUser(profile);
              localStorage.setItem("copo_user", JSON.stringify(profile));
              localStorage.setItem("copo_user_profile", JSON.stringify(profile));
              // Clean query parameters from URL
              const cleanUrl = window.location.pathname;
              window.history.replaceState({}, "", cleanUrl);
            }
          })
          .catch((err) => console.warn("Magic token verification error:", err));
      }
    } catch (e) {}

    // 1. Process Google redirect result if returning from full-page redirect
    handleRedirectResult().then((redirectedUser) => {
      if (redirectedUser) {
        setCurrentUser(redirectedUser);
      }
    });

    // 2. Immediate custom auth event listener
    const handleCustomAuth = (e: any) => {
      if (e.detail) {
        setCurrentUser(e.detail);
      } else if (e.detail === null) {
        setCurrentUser(null);
      }
    };
    window.addEventListener("copo_auth_changed", handleCustomAuth);

    // 2b. Business authentication & claim synchronization listener
    const handleBusinessAuthChanged = (e: any) => {
      const session = e?.detail;
      if (session && (session.placeId || session.domain)) {
        setPlaces((prev) =>
          prev.map((p) => {
            const matches =
              p.id === session.placeId ||
              (session.domain &&
                (p.id.includes(session.domain) ||
                  p.brandDomain === session.domain ||
                  (p.website && p.website.includes(session.domain))));
            if (matches) {
              const updated = {
                ...p,
                isClaimed: true,
                isVerified: true,
                claimedByEmail: session.businessEmail || p.claimedByEmail,
                ownerId: session.businessEmail || p.ownerId,
              };
              fetch(`/api/nosql/places/${encodeURIComponent(updated.id)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: updated, merge: true }),
              }).catch(() => {});
              return updated;
            }
            return p;
          })
        );
      }
    };
    window.addEventListener("copo_business_auth_changed", handleBusinessAuthChanged);

    // 3. Multi-tab storage synchronization
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "copo_user_profile") {
        if (e.newValue) {
          try {
            setCurrentUser(JSON.parse(e.newValue));
          } catch (err) {}
        } else {
          setCurrentUser(null);
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);

    // 4. BunnyDB onAuthStateChanged listener
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        let savedProfile: Partial<UserProfile> = {};
        try {
          const str = localStorage.getItem("copo_user_profile");
          if (str) savedProfile = JSON.parse(str);
        } catch (e) {}

        // Priority: authentic Google photoURL or user-uploaded avatar. Never use video frames/thumbnails.
        let validAvatar = user.photoURL;
        if (!validAvatar && savedProfile.avatar) {
          const s = savedProfile.avatar;
          if (
            !s.includes("unsplash.com") &&
            !s.includes("photo-1534528741775") &&
            !s.includes("photo-1535713875002") &&
            !s.includes("dicebear") &&
            !s.includes("/api/videos/") &&
            !s.includes(".mp4") &&
            !s.includes("rev-")
          ) {
            validAvatar = getSafeAvatarUrl(s, user.displayName || user.email?.split("@")[0] || "User", user.email || user.displayName);
          }
        }
        if (!validAvatar) {
          validAvatar = generateGoogleLetterAvatarSvg(
            user.displayName || user.email?.split("@")[0] || "User",
            128,
            user.email || user.displayName
          );
        }

        let initialFollowed: string[] = [];
        try {
          const storedF = localStorage.getItem("copo_followed_authors");
          if (storedF) initialFollowed = JSON.parse(storedF);
        } catch (e) {}
        if (!initialFollowed.length && Array.isArray(savedProfile.followedAuthors)) {
          initialFollowed = savedProfile.followedAuthors;
        }

        const profileObj: UserProfile = {
          id: user.uid || (savedProfile as any)?.id || (savedProfile as any)?.uid || (user.email ? `usr_${user.email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}` : ''),
          uid: user.uid || (savedProfile as any)?.uid || (savedProfile as any)?.id || (user.email ? `usr_${user.email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}` : ''),
          name: user.displayName || savedProfile.name || user.email?.split("@")[0] || "User",
          email: user.email || savedProfile.email || "",
          avatar: validAvatar,
          bio: savedProfile.bio || "Explorer linking real businesses and websites with authentic live photo reviews.",
          memberSince: savedProfile.memberSince || "August 2026",
          followedAuthors: initialFollowed,
          followingCount: initialFollowed.length,
          followersCount: typeof savedProfile.followersCount === "number" ? savedProfile.followersCount : 0,
          followers: Array.isArray(savedProfile.followers) ? savedProfile.followers : [],
          notificationSettings: (() => {
            try {
              const storedNotif = localStorage.getItem("copo_notification_settings");
              if (storedNotif) return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...JSON.parse(storedNotif) };
            } catch (e) {}
            return savedProfile.notificationSettings ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...savedProfile.notificationSettings } : DEFAULT_NOTIFICATION_PREFERENCES;
          })()
        };

        if (user.email || user.uid) {
          unrecordDeletedUsersInLocalStorage([user.email || "", user.uid || "", profileObj.id, profileObj.name]);
          const reactivateIds = [user.email || "", user.uid || "", profileObj.id, profileObj.name, profileObj.handle].filter(Boolean);
          unrecordDeactivatedUsersInLocalStorage(reactivateIds);
          fetch('/api/user/reactivate-account', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: profileObj.id, uid: user.uid, email: user.email, name: profileObj.name, handle: profileObj.handle })
          }).catch(() => {});
          window.dispatchEvent(new CustomEvent("copo-user-reactivated", {
            detail: { userIds: reactivateIds }
          }));
        }
        setCurrentUser(profileObj);
        try {
          localStorage.setItem("copo_user_profile", JSON.stringify(profileObj));
          if (profileObj.email) localStorage.setItem("copo_user_email", profileObj.email);
          if (profileObj.id || profileObj.uid) localStorage.setItem("copo_user_uid", profileObj.id || profileObj.uid);
          localStorage.setItem("yoouz_current_user", JSON.stringify(profileObj));
        } catch (e) {}

        // Try reading custom profile data from BunnyDB if available
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (typeof (userDoc as any).exists === "function" ? (userDoc as any).exists() : Boolean((userDoc as any).exists)) {
            const data = userDoc.data();
            if (data) {
              let finalLocation = data.location || savedProfile.location || "";
              
              // Validate BunnyDB avatar - if it's a video frame, discard it and use Google/clean avatar
              let finalAvatar = profileObj.avatar;
              if (data.avatar && typeof data.avatar === "string") {
                const a = data.avatar;
                if (
                  !a.includes("unsplash.com") &&
                  !a.includes("dicebear") &&
                  !a.includes("/api/videos/") &&
                  !a.includes(".mp4") &&
                  !a.includes("rev-")
                ) {
                  finalAvatar = a;
                }
              }

              // Sync follows from BunnyDB to localStorage
              let fAuthors = initialFollowed;
              let fPlaces: string[] = [];
              if (data.followedAuthors && Array.isArray(data.followedAuthors)) {
                fAuthors = data.followedAuthors;
                localStorage.setItem("copo_followed_authors", JSON.stringify(fAuthors));
              }
              if (data.followedPlaces && Array.isArray(data.followedPlaces)) {
                fPlaces = data.followedPlaces;
                localStorage.setItem("copo_followed_places", JSON.stringify(fPlaces));
              } else {
                try {
                  fPlaces = JSON.parse(localStorage.getItem("copo_followed_places") || "[]");
                } catch(e){}
              }

              const updatedProfile: UserProfile = {
                ...profileObj,
                name: data.name || profileObj.name,
                bio: data.bio || profileObj.bio,
                avatar: finalAvatar,
                location: finalLocation,
                followedAuthors: fAuthors,
                followedPlaces: fPlaces,
                followingCount: fAuthors.length + fPlaces.length,
                followersCount: typeof data.followersCount === "number" ? data.followersCount : (profileObj.followersCount || 0),
                followers: Array.isArray(data.followers) ? data.followers : (profileObj.followers || []),
                isDeactivated: false,
                notificationSettings: data.notificationSettings
                  ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...data.notificationSettings }
                  : profileObj.notificationSettings
              };
              if (data.isDeactivated) {
                updateDoc(doc(db, "users", user.uid), {
                  isDeactivated: false
                }).catch(() => {});
              }
              setCurrentUser(updatedProfile);
              try {
                localStorage.setItem("copo_user_profile", JSON.stringify(updatedProfile));
                
                // Sync bookmarks and likes to localStorage
                let sIds = [];
                let lIds = [];
                if (data.savedVideoIds && Array.isArray(data.savedVideoIds)) {
                  sIds = data.savedVideoIds;
                  localStorage.setItem("copo_saved_video_ids", JSON.stringify(sIds));
                } else {
                  try { sIds = JSON.parse(localStorage.getItem("copo_saved_video_ids") || "[]"); } catch(e){}
                }
                if (data.likedVideoIds && Array.isArray(data.likedVideoIds)) {
                  lIds = data.likedVideoIds;
                  localStorage.setItem("copo_liked_video_ids", JSON.stringify(lIds));
                } else {
                  try { lIds = JSON.parse(localStorage.getItem("copo_liked_video_ids") || "[]"); } catch(e){}
                }
                
                // Instantly re-hydrate existing places and videos with the fresh follow and bookmark state
                setPlaces(prev => prev.map(p => ({ ...p, isFollowed: fPlaces.includes(p.id) })));
                setVideos(prev => prev.map(v => {
                  const isBm = sIds.includes(v.id);
                  const isLk = lIds.includes(v.id);
                  const curBm = typeof v.bookmarksCount === 'number' ? v.bookmarksCount : (typeof (v as any).bookmarks === 'number' ? (v as any).bookmarks : 0);
                  const curLk = typeof v.likesCount === 'number' ? v.likesCount : (typeof (v as any).likes === 'number' ? (v as any).likes : 0);
                  return { 
                    ...v, 
                    isBookmarked: isBm,
                    bookmarksCount: isBm ? Math.max(1, curBm) : curBm,
                    bookmarks: isBm ? Math.max(1, curBm) : curBm,
                    isLiked: isLk,
                    likesCount: isLk ? Math.max(1, curLk) : curLk,
                    likes: isLk ? Math.max(1, curLk) : curLk,
                    author: { ...v.author, isFollowed: fAuthors.includes(v.author.name) } 
                  };
                }));

                // Also sync interactions (bookmarks + likes) from BunnyDB
                const uIdentifier = user.email || user.uid;
                if (uIdentifier) {
                  fetch(`/api/interactions/user-interactions?userId=${encodeURIComponent(uIdentifier)}`)
                    .then(r => r.json())
                    .then(bRes => {
                      if (bRes && bRes.success) {
                        let updatedSaved = sIds;
                        let updatedLiked = lIds;
                        if (Array.isArray(bRes.savedVideoIds)) {
                          updatedSaved = Array.from(new Set([...sIds, ...bRes.savedVideoIds]));
                          localStorage.setItem("copo_saved_video_ids", JSON.stringify(updatedSaved));
                        }
                        if (Array.isArray(bRes.savedPlaceIds) && bRes.savedPlaceIds.length > 0) {
                          setSavedPlaceIds(prev => Array.from(new Set([...prev, ...bRes.savedPlaceIds])));
                        }
                        if (Array.isArray(bRes.likedVideoIds)) {
                          updatedLiked = Array.from(new Set([...lIds, ...bRes.likedVideoIds]));
                          localStorage.setItem("copo_liked_video_ids", JSON.stringify(updatedLiked));
                        }
                        setVideos(prev => prev.map(v => {
                          const isBm = updatedSaved.includes(v.id);
                          const isLk = updatedLiked.includes(v.id);
                          const curBm = typeof v.bookmarksCount === 'number' ? v.bookmarksCount : (typeof (v as any).bookmarks === 'number' ? (v as any).bookmarks : 0);
                          const curLk = typeof v.likesCount === 'number' ? v.likesCount : (typeof (v as any).likes === 'number' ? (v as any).likes : 0);
                          return {
                            ...v,
                            isBookmarked: isBm,
                            bookmarksCount: isBm ? Math.max(1, curBm) : curBm,
                            bookmarks: isBm ? Math.max(1, curBm) : curBm,
                            isLiked: isLk,
                            likesCount: isLk ? Math.max(1, curLk) : curLk,
                            likes: isLk ? Math.max(1, curLk) : curLk
                          };
                        }));
                      }
                    })
                    .catch(() => {});
                }
              } catch (e) {}

              // If the existing user does not have a location set yet, backfill it via Geo-IP!
              if (!finalLocation) {
                try {
                  const res = await fetch("https://freeipapi.com/api/json");
                  if (res.ok) {
                    const geoData = await res.json();
                    if (geoData && geoData.cityName && geoData.countryName) {
                      const city = geoData.cityName.trim();
                      let country = geoData.countryName.trim();
                      if (country === "United States" && geoData.regionName) {
                        const stateMap: Record<string, string> = {
                          "Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA",
                          "Colorado": "CO", "Connecticut": "CT", "Delaware": "DE", "Florida": "FL", "Georgia": "GA",
                          "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL", "Indiana": "IN", "Iowa": "IA",
                          "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
                          "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO",
                          "Montana": "MT", "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ",
                          "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH",
                          "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA", "Rhode Island": "RI", "South Carolina": "SC",
                          "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT",
                          "Virginia": "VA", "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"
                        };
                        country = stateMap[geoData.regionName] || geoData.regionName;
                      }
                      const detectedLocation = `${city}, ${country}`;
                      if (detectedLocation) {
                        const profileWithLocation = {
                          ...updatedProfile,
                          location: detectedLocation
                        };
                        setCurrentUser(profileWithLocation);
                        localStorage.setItem("copo_user_profile", JSON.stringify(profileWithLocation));
                      }
                    }
                  }
                } catch (geoErr) {
                  console.warn("Backfilling IP geo-detection failed for existing user:", geoErr);
                }
              }
            }
          } else {
            // First signup! Perform lightweight automatic IP geolocation lookup
            try {
              const res = await fetch("https://freeipapi.com/api/json");
              let detectedLocation = "";
              if (res.ok) {
                const geoData = await res.json();
                if (geoData && geoData.cityName && geoData.countryName) {
                  const city = geoData.cityName.trim();
                  let country = geoData.countryName.trim();
                  if (country === "United States" && geoData.regionName) {
                    const stateMap: Record<string, string> = {
                      "Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA",
                      "Colorado": "CO", "Connecticut": "CT", "Delaware": "DE", "Florida": "FL", "Georgia": "GA",
                      "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL", "Indiana": "IN", "Iowa": "IA",
                      "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
                      "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO",
                      "Montana": "MT", "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ",
                      "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH",
                      "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA", "Rhode Island": "RI", "South Carolina": "SC",
                      "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT",
                      "Virginia": "VA", "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"
                    };
                    country = stateMap[geoData.regionName] || geoData.regionName;
                  }
                  detectedLocation = `${city}, ${country}`;
                }
              }
              
              const signupProfile: UserProfile = {
                ...profileObj,
                location: detectedLocation || ""
              };
              setCurrentUser(signupProfile);
              localStorage.setItem("copo_user_profile", JSON.stringify(signupProfile));
              
            } catch (geoErr) {
              console.warn("First signup IP geo-detection failed:", geoErr);
            }
        }
        } catch (e) {
          console.warn("Error fetching user from BunnyDB:", e);
        }
      } else {
        // Preserve existing anonymous/registered cached session or silently provision U/XXXXXX
        const storedStr = localStorage.getItem("copo_user_profile");
        if (storedStr) {
          try {
            const parsed = JSON.parse(storedStr);
            if (parsed && (parsed.email || parsed.id || parsed.uid) && Number(parsed.scratchVersion || 0) >= 6) {
              if (parsed.avatar) {
                parsed.avatar = getSafeAvatarUrl(parsed.avatar, parsed.name, parsed.email || parsed.handle);
              }
              setCurrentUser(parsed);
              return;
            }
          } catch (e) {}
        }
        await restoreExistingSessionOnly();
      }
    });

    return () => {
      unsubscribe();
      window.removeEventListener("copo_auth_changed", handleCustomAuth);
      window.removeEventListener("copo_business_auth_changed", handleBusinessAuthChanged);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // Sync currentUser to localStorage for live feed query authentication
  useEffect(() => {
    if (currentUser) {
      try {
        if (currentUser.email) localStorage.setItem("copo_user_email", currentUser.email);
        if (currentUser.id || (currentUser as any).uid) localStorage.setItem("copo_user_uid", currentUser.id || (currentUser as any).uid);
        localStorage.setItem("yoouz_current_user", JSON.stringify(currentUser));
      } catch (e) {}
    }
  }, [currentUser]);

  const activeSectionRef = useRef(activeSection);
  activeSectionRef.current = activeSection;

  const effectiveMessagingUser = useMemo(() => {
    let effective = currentUser;
    if (activeSection === 'business') {
      effective = null;
      try {
        const saved = localStorage.getItem('copo_business_verified_session');
        if (saved) {
          const session = JSON.parse(saved);
          if (session && session.placeId) {
            const isYoouz = session.placeId === 'yoouz.com' || session.placeId === 'yoouz' || (session.placeName || '').toLowerCase() === 'yoouz';
            effective = {
              id: session.placeId,
              uid: session.placeId,
              userId: session.placeId,
              placeId: session.placeId,
              name: session.placeName || 'Business Executive',
              email: session.businessEmail || (isYoouz ? 'info@yoouz.com' : `biz_${session.placeId}@business.yoouz.com`),
              avatar: session.logoUrl || '/favicon.svg',
              handle: (session.domain || session.placeName || 'business').toLowerCase().replace(/[^a-z0-9]/g, ''),
              isVerified: true,
              isBusiness: true
            } as any;
          }
        }
      } catch(e) {}
    }
    return effective;
  }, [currentUser, activeSection]);

  useEffect(() => {
    if ((activeSection as string) === "messages") {
      setInAppToast((cur) => (cur?.type === "message" || cur?.actionType === "message" ? null : cur));
      if (effectiveMessagingUser) {
        messages.forEach((m) => {
          if (m && m.id) {
            const pKey = getThreadPartnerKey(m, effectiveMessagingUser);
            saveReadThreadTimestamp(m.id, effectiveMessagingUser, pKey);
            markChatThreadAsRead(m.id, effectiveMessagingUser);
          }
        });
        setMessages((prev) => prev.map((m) => ({ ...m, unreadCount: 0 })));
      }
    } else if ((activeSection as string) === "notifications") {
      setInAppToast((cur) => (cur?.type === "notification" ? null : cur));
    }
  }, [activeSection, effectiveMessagingUser]);

  // Real-time BunnyDB sync for Notifications
  useEffect(() => {
    if (!effectiveMessagingUser) {
      setNotifications([]);
      prevNotifIdsRef.current.clear();
      isFirstNotifLoadRef.current = true;
      return;
    }

    const unsubscribe = subscribeToNotifications(effectiveMessagingUser, (notifs) => {
      setNotifications(notifs);

      if (isFirstNotifLoadRef.current) {
        isFirstNotifLoadRef.current = false;
        notifs.forEach((n) => prevNotifIdsRef.current.add(n.id));
        return;
      }

      notifs.forEach((n) => prevNotifIdsRef.current.add(n.id));
    });

    return () => unsubscribe();
  }, [effectiveMessagingUser, currentUser, currentUser?.notificationSettings]);

  // Keep notification settings in lockstep with Bunny Cloud Database
  useEffect(() => {
    const userIdentifier = currentUser?.email || currentUser?.id || auth.currentUser?.email || "";
    if (!userIdentifier) return;
    fetch(`/api/users/notification-preferences?user=${encodeURIComponent(userIdentifier)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res && res.settings && typeof res.settings === "object") {
          try {
            localStorage.setItem("copo_notification_settings", JSON.stringify(res.settings));
          } catch (e) {}
          setCurrentUser((prev) => {
            if (!prev) return null;
            if (JSON.stringify(prev.notificationSettings) === JSON.stringify(res.settings)) return prev;
            return {
              ...prev,
              notificationSettings: res.settings
            };
          });
        }
      })
      .catch(() => {});
  }, [currentUser?.email, currentUser?.id]);

  // Real-time effective unread notifications count adhering to user preferences
  const effectiveUnreadNotifsCount = useMemo(() => {
    let prefs = currentUser?.notificationSettings;
    if (!prefs) {
      try {
        const saved = localStorage.getItem("copo_notification_settings");
        if (saved) prefs = JSON.parse(saved);
      } catch (e) {}
    }
    if (prefs?.enabled === false) return 0;
    return notifications.filter((n) => {
      const isRead = Boolean(
        n.isRead === true ||
        (n as any).read === true ||
        (n as any).isRead === 1 ||
        (n as any).read === 1 ||
        (n as any).isRead === "true" ||
        (n as any).read === "true" ||
        (n as any).is_read === true
      );
      if (isRead) return false;
      if (prefs) {
        if (n.type === "like" && prefs.likes === false) return false;
        if (n.type === "comment" && prefs.comments === false) return false;
        if ((n.type === "message" || (n.type as any) === "chat") && prefs.messages === false) return false;
        if (n.type === "follow" && prefs.follows === false) return false;
        if ((n.type === "bookmark" || (n.type as string) === "save") && prefs.bookmarks === false) return false;
        if (n.type === "review" && prefs.reviews === false) return false;
        if ((n.type === "repost" || n.type === "share") && prefs.shares === false) return false;
      }
      return true;
    }).length;
  }, [currentUser?.notificationSettings, notifications]);

  const calculateUnreadMessagesCount = (msgList: CopoMessage[], user: UserProfile | null) => {
    if (!user) return 0;
    if (activeSection === "messages") return 0;

    // Check user notification preferences for messages and master toggle
    let prefs = user.notificationSettings;
    if (!prefs) {
      try {
        const saved = localStorage.getItem("copo_notification_settings");
        if (saved) prefs = JSON.parse(saved);
      } catch (e) {}
    }
    if (prefs?.enabled === false || prefs?.messages === false) return 0;

    const userEmail = (user.email || "").toLowerCase().trim();
    const userId = (user.userId || (user as any).id || "").toLowerCase().trim();
    const userName = (user.name || "").toLowerCase().trim();

    return msgList.reduce((acc, m) => {
      if (!m) return acc;
      // If user is currently in messages viewing this thread, don't count it as unread
      if ((activeSection as string) === "messages" && activeThreadId && (m.id === activeThreadId || getThreadPartnerKey(m, user) === activeThreadId)) {
        return acc;
      }
      const hist = m.history || [];
      const lastMsg = hist.length > 0 ? hist[hist.length - 1] : null;
      if (lastMsg) {
        const sEmail = (lastMsg.senderEmail || "").toLowerCase().trim();
        const sId = (((lastMsg as any).senderId || "") as string).toLowerCase().trim();
        const sName = (lastMsg.senderName || "").toLowerCase().trim();
        const isLastMsgFromMe = Boolean(
          lastMsg.isMe ||
          (userEmail && (sEmail === userEmail || sId === userEmail)) ||
          (userId && (sId === userId || sEmail === userId)) ||
          (userName && sName === userName)
        );
        if (isLastMsgFromMe) return acc;
      }

      // Check persistent read timestamp
      const pKey = getThreadPartnerKey(m, user);
      const readTimestamp = Math.max(
        getReadThreadTimestamp(m.id, user),
        pKey ? getReadThreadTimestamp(pKey, user) : 0
      );
      if (readTimestamp > 0) {
        const threadTime = resolveMessageTimestampMs(m, m.createdAtMs || (m as any).updatedAt || (m as any).createdAt);
        const historyTimes = hist.map((msg: any) => resolveMessageTimestampMs(msg, msg?.createdAt || msg?.createdAtMs || 0));
        const latestTime = Math.max(threadTime, ...historyTimes, 0);
        if (latestTime <= readTimestamp + 5000) {
          return acc;
        }
      }

      return acc + (Number(m.unreadCount) > 0 ? Number(m.unreadCount) : 0);
    }, 0);
  };
  const prevMessagingUserKeyRef = useRef<string>("");
  const pageLoadTimeRef = useRef<number>(Date.now());

  // Real-time BunnyDB sync for Direct Messages & Chats
  useEffect(() => {
    if (!effectiveMessagingUser) {
      setMessages([]);
      prevChatHistoryLengthRef.current.clear();
      isFirstChatLoadRef.current = true;
      prevMessagingUserKeyRef.current = "";
      return;
    }

    const currentMsgUserKey = (effectiveMessagingUser.email || effectiveMessagingUser.userId || (effectiveMessagingUser as any).id || "anon").toLowerCase().trim();
    if (prevMessagingUserKeyRef.current !== currentMsgUserKey) {
      prevMessagingUserKeyRef.current = currentMsgUserKey;
      setMessages([]);
      prevChatHistoryLengthRef.current.clear();
      isFirstChatLoadRef.current = true;
    }

    const unsubscribe = subscribeToChats(effectiveMessagingUser, (threads) => {
      setMessages((prev) => {
        const prevMap = new Map<string, CopoMessage>();
        prev.forEach((t) => prevMap.set(t.id, t));

        const mergedThreads = threads.map((thread) => {
          const prevThread = prevMap.get(thread.id);
          const pKey = getThreadPartnerKey(thread, effectiveMessagingUser);
          const readTimestamp = Math.max(
            getReadThreadTimestamp(thread.id, effectiveMessagingUser),
            pKey ? getReadThreadTimestamp(pKey, effectiveMessagingUser) : 0
          );

          if (!prevThread) {
            const threadTime = resolveMessageTimestampMs(thread, thread.createdAtMs || (thread as any).updatedAt || (thread as any).createdAt);
            const historyTimes = (Array.isArray(thread.history) ? thread.history : []).map((m: any) => resolveMessageTimestampMs(m, m?.createdAt || m?.createdAtMs || 0));
            const latestTime = Math.max(threadTime, ...historyTimes, 0);
            if (readTimestamp > 0 && latestTime <= readTimestamp + 5000) {
              return { ...thread, unreadCount: 0 };
            }
            return thread;
          }

          const mergedHistory = deduplicateChatHistory([
            ...(prevThread.history || []),
            ...(thread.history || [])
          ]);

          const cleanLastMsg = (thread.lastMessage && thread.lastMessage !== "Conversation started" && thread.lastMessage !== "Direct conversation") ? thread.lastMessage : "";
          const histLastMsg = (mergedHistory[mergedHistory.length - 1]?.text) || "";
          const prevCleanMsg = (prevThread.lastMessage && prevThread.lastMessage !== "Conversation started" && prevThread.lastMessage !== "Direct conversation") ? prevThread.lastMessage : "";

          const threadTime = resolveMessageTimestampMs(thread, thread.createdAtMs || (thread as any).updatedAt || (thread as any).createdAt);
          const historyTimes = mergedHistory.map((m: any) => resolveMessageTimestampMs(m, m?.createdAt || m?.createdAtMs || 0));
          const latestTime = Math.max(threadTime, ...historyTimes, 0);
          const isThreadRead = (readTimestamp > 0 && latestTime <= readTimestamp + 5000);

          return {
            ...prevThread,
            ...thread,
            unreadCount: isThreadRead ? 0 : (thread.unreadCount ?? prevThread.unreadCount ?? 0),
            history: mergedHistory,
            lastMessage: histLastMsg || cleanLastMsg || prevCleanMsg || ""
          };
        });

        const currentUserEmail = (effectiveMessagingUser.email || "").toLowerCase().trim();
        const currentUserId = (effectiveMessagingUser.userId || (effectiveMessagingUser as any).id || "").toLowerCase().trim();
        const isBiz = Boolean((effectiveMessagingUser as any).isBusiness);

        const serverIds = new Set(threads.map((t) => t.id));
        const serverPartnerKeys = new Set(threads.map((t) => getThreadPartnerKey(t, effectiveMessagingUser)));
        const pendingLocal = prev.filter((m) => {
          if (!m) return false;
          const pKey = getThreadPartnerKey(m, effectiveMessagingUser);
          if (serverIds.has(m.id) || (pKey && serverPartnerKeys.has(pKey))) return false;
          if (m.id === activeThreadId || (pKey && pKey === activeThreadId)) return true;
          if (m.lastMessage || (m.history && m.history.length > 0)) return true;

          const participants = Array.isArray(m.participants)
            ? m.participants.map(p => (p || "").toLowerCase().trim().replace(/^@/, ''))
            : [];
          const sId = (m.senderId || "").toLowerCase().trim().replace(/^@/, '');
          const rId = (m.recipientId || "").toLowerCase().trim().replace(/^@/, '');
          const sEmail = (m.senderEmail || m.lastSenderEmail || "").toLowerCase().trim();
          const rEmail = (m.recipientEmail || "").toLowerCase().trim();

          if (isBiz) {
            return Boolean(
              (currentUserId && (participants.some(p => p.includes(currentUserId)) || sId === currentUserId || rId === currentUserId)) ||
              (currentUserEmail && (participants.some(p => p.includes(currentUserEmail)) || sEmail === currentUserEmail || rEmail === currentUserEmail))
            );
          } else {
            return Boolean(
              (currentUserEmail && (participants.some(p => p.includes(currentUserEmail)) || sEmail === currentUserEmail || rEmail === currentUserEmail)) ||
              (currentUserId && (participants.some(p => p.includes(currentUserId)) || sId === currentUserId || rId === currentUserId))
            );
          }
        });

        return deduplicateChatThreads([...pendingLocal, ...mergedThreads], effectiveMessagingUser);
      });

      if (isFirstChatLoadRef.current) {
        isFirstChatLoadRef.current = false;
        threads.forEach((t) => {
          prevChatHistoryLengthRef.current.set(t.id, t.history?.length || 0);
        });
        return;
      }

      // Detect new incoming message from partner
      const userEmail = (effectiveMessagingUser.email || "").toLowerCase().trim();
      const userName = (effectiveMessagingUser.name || "").toLowerCase().trim();
      const userHandle = ((effectiveMessagingUser as any).handle || "").toLowerCase().trim();
      const userId = (effectiveMessagingUser.userId || (effectiveMessagingUser as any).id || "").toLowerCase().trim();

      for (const t of threads) {
        const prevCount = prevChatHistoryLengthRef.current.get(t.id);
        const currentCount = t.history?.length || 0;
        prevChatHistoryLengthRef.current.set(t.id, currentCount);

        // Only evaluate incoming messages if we already had a recorded baseline for this thread
        if (prevCount !== undefined && currentCount > prevCount) {
          const lastMsg = t.history && t.history.length > 0 ? t.history[t.history.length - 1] : null;
          if (lastMsg) {
            const senderEmail = (lastMsg.senderEmail || "").toLowerCase().trim();
            const senderName = (lastMsg.senderName || "").toLowerCase().trim();
            const senderId = (((lastMsg as any).senderId || "") as string).toLowerCase().trim().replace(/^@/, "");

            const isMeMsg =
              (userEmail && (senderEmail === userEmail || senderId === userEmail)) ||
              (userName && senderName === userName) ||
              (userHandle && (senderId === userHandle || senderName === userHandle)) ||
              (userId && (senderId === userId || senderEmail === userId));

            const isFromOther = !isMeMsg;
            const msgTime = Number(lastMsg.createdAtMs || (lastMsg as any).createdAt || 0);
            const isLiveRecent = msgTime > 0 && (Date.now() - msgTime) < 15000 && msgTime >= pageLoadTimeRef.current;

            const isUserInMessages = (activeSection as string) === "messages";

            // Check if thread was already marked as read
            const pKey = getThreadPartnerKey(t, effectiveMessagingUser);
            const readTimestamp = Math.max(
              getReadThreadTimestamp(t.id, effectiveMessagingUser),
              pKey ? getReadThreadTimestamp(pKey, effectiveMessagingUser) : 0
            );
            const isAlreadyRead = (Number(t.unreadCount) === 0) || (readTimestamp > 0 && msgTime <= readTimestamp + 5000);

            if (isUserInMessages) {
              setInAppToast((cur) => (cur?.type === "message" ? null : cur));
              if (effectiveMessagingUser && activeThreadId === t.id && (t.unreadCount || 0) > 0) {
                markChatThreadAsRead(t.id, effectiveMessagingUser);
              }
            } else if (isFromOther && isLiveRecent && !isAlreadyRead) {
              let prefs = currentUser?.notificationSettings;
              if (!prefs) {
                try {
                  const saved = localStorage.getItem("copo_notification_settings");
                  if (saved) prefs = JSON.parse(saved);
                } catch (e) {}
              }
              if (prefs?.enabled === false || prefs?.messages === false) return;

              const partner = getThreadPartnerDetails(t, effectiveMessagingUser);
              const toastSenderName = lastMsg.senderName || partner.name || "Member";
              const toastSenderAvatar = lastMsg.senderAvatar || partner.avatar;

              setInAppToast({
                id: `chat_${t.id}_${lastMsg.id || Date.now()}`,
                type: "message",
                actionType: "message",
                title: `1 new message from ${toastSenderName}`,
                subtitle: lastMsg.text || t.lastMessage || "sent you a message",
                avatar: toastSenderAvatar,
                userName: toastSenderName,
                threadId: t.id,
                onAction: () => {
                  if (activeSection !== "business") {
                    setActiveSection("messages");
                    setActiveThreadId(t.id);
                  }
                  setInAppToast(null);
                  if (effectiveMessagingUser) {
                    markChatThreadAsRead(t.id, effectiveMessagingUser);
                  }
                }
              });
            }
          }
        }
      }
    });

    return () => unsubscribe();
  }, [effectiveMessagingUser, currentUser, currentUser?.notificationSettings, activeThreadId, activeSection]);

  // Real-time synchronization of all registered users across the platform
  useEffect(() => {
    let isCancelled = false;
    let isFetchingUsers = false;

    const fetchAllUsers = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (isFetchingUsers) return;
      isFetchingUsers = true;
      try {
        const res = await fetch(`/api/nosql/users?_t=${Date.now()}`);
        if (res.ok) {
          const list = await res.json();
          if (!isCancelled && Array.isArray(list)) {
            let deletedList: string[] = [];
            try {
              const stored = localStorage.getItem("yoouz_deleted_users") || localStorage.getItem("copo_deleted_users");
              if (stored) deletedList = JSON.parse(stored);
            } catch (e) {}
            const deletedSet = new Set(deletedList.map((k) => String(k).toLowerCase()));

            // Self-healing check: if an active user profile was returned by the DB,
            // they are currently active and cannot be considered deleted.
            const restoredIds: string[] = [];
            list.forEach((u: any) => {
              if (!u) return;
              const uEmail = (u.email || "").toLowerCase().trim();
              const uName = (u.name || "").toLowerCase().trim();
              const uId = (u.id || u.uid || u.userId || "").toLowerCase().trim();

              if (uEmail && deletedSet.has(uEmail)) restoredIds.push(uEmail);
              if (uName && deletedSet.has(uName)) restoredIds.push(uName);
              if (uId && deletedSet.has(uId)) restoredIds.push(uId);
            });

            if (restoredIds.length > 0) {
              unrecordDeletedUsersInLocalStorage(restoredIds);
              try {
                const stored = localStorage.getItem("yoouz_deleted_users") || localStorage.getItem("copo_deleted_users");
                if (stored) deletedList = JSON.parse(stored);
                else deletedList = [];
              } catch (e) {}
              deletedSet.clear();
              deletedList.forEach(k => deletedSet.add(String(k).toLowerCase()));
            }

            let validUsers = list.filter((u: any) => {
              if (!u) return false;
              const uEmail = (u.email || "").toLowerCase().trim();
              if (uEmail.includes("undefined")) return false;
              const uName = (u.name || "").toLowerCase().trim();
              const uId = (u.id || u.uid || u.userId || "").toLowerCase().trim();
              // Do not exclude admin users or default placeholders unless explicitly deleted by the admin
              if (deletedSet.has(uEmail) || (uName && deletedSet.has(uName)) || (uId && deletedSet.has(uId))) return false;
              return true;
            });

            // Ensure current active user (from state or localStorage) is integrated into the user directory with their full First & Last Name
            let latestActiveUser: any = currentUser;
            try {
              const storedUserStr = localStorage.getItem("copo_user_profile") || localStorage.getItem("copo_user");
              if (storedUserStr) {
                const parsedStored = JSON.parse(storedUserStr);
                if (parsedStored && (parsedStored.email || parsedStored.uid || parsedStored.id)) {
                  latestActiveUser = parsedStored;
                }
              }
            } catch (e) {}

              if (latestActiveUser && (latestActiveUser.email || latestActiveUser.uid || latestActiveUser.id)) {
              const currentEmail = (latestActiveUser.email || "").toLowerCase().trim();
              const currentUid = (latestActiveUser.uid || latestActiveUser.id || "").toLowerCase().trim();
              const activeDisplayName = formatAnonymousUserDisplayName(
                latestActiveUser.username || latestActiveUser.name || "",
                latestActiveUser.id || latestActiveUser.uid || currentEmail,
                Boolean((latestActiveUser as any).isBusiness)
              );

              let matchedExisting = false;
              validUsers = validUsers.map((u: any) => {
                const e = (u.email || "").toLowerCase().trim();
                const id = (u.id || u.uid || "").toLowerCase().trim();
                if ((currentEmail && e === currentEmail) || (currentUid && id === currentUid)) {
                  matchedExisting = true;
                  const bestName = formatAnonymousUserDisplayName(
                    u.username || u.name || activeDisplayName,
                    u.id || u.uid || e || activeDisplayName,
                    Boolean(u.isBusiness)
                  );
                  return {
                    ...latestActiveUser,
                    ...u,
                    name: bestName,
                    isVerified: false,
                    avatar: u.avatar || latestActiveUser.avatar,
                    location: u.location || latestActiveUser.location,
                    city: u.city || latestActiveUser.city,
                    country: u.country || latestActiveUser.country
                  };
                }
                return {
                  ...u,
                  name: formatAnonymousUserDisplayName(u.username || u.name, u.id || u.uid || u.email || u.name, Boolean(u.isBusiness)),
                  isVerified: false
                };
              });

              if (!matchedExisting) {
                validUsers = [
                  {
                    ...latestActiveUser,
                    name: activeDisplayName,
                    id: latestActiveUser.email || latestActiveUser.uid || latestActiveUser.id || currentEmail,
                    role: latestActiveUser.role || (latestActiveUser.email === "admin@yoouz.com" ? "Super Admin" : "Member"),
                    isVerified: false
                  },
                  ...validUsers
                ];
              }
            } else {
              validUsers = validUsers.map((u: any) => ({
                ...u,
                name: formatAnonymousUserDisplayName(u.username || u.name, u.id || u.uid || u.email || u.name, Boolean(u.isBusiness)),
                isVerified: false
              }));
            }

            setAllRegisteredUsers(validUsers);
            updateUserRegistry(validUsers);

            // Synchronize author details across all videos in memory
            setVideos((prevVideos) => {
              let hasChanged = false;
              const nextVideos = prevVideos.map((v) => {
                const refreshedAuthor = resolveSafeAuthor(v, latestActiveUser, validUsers);
                if (
                  refreshedAuthor.location !== v.author?.location ||
                  refreshedAuthor.avatar !== v.author?.avatar ||
                  refreshedAuthor.bio !== v.author?.bio ||
                  refreshedAuthor.banner !== (v.author as any)?.banner ||
                  refreshedAuthor.name !== v.author?.name
                ) {
                  hasChanged = true;
                  return {
                    ...v,
                    authorName: refreshedAuthor.name,
                    author: refreshedAuthor
                  };
                }
                return v;
              });
              return hasChanged ? nextVideos : prevVideos;
            });
          }
        }
      } catch (e) {
      } finally {
        isFetchingUsers = false;
      }
    };

    let lastUsersFetchAt = Date.now();
    fetchAllUsers();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && (typeof navigator === "undefined" || navigator.onLine)) {
        lastUsersFetchAt = Date.now();
        fetchAllUsers();
      }
    }, 90000);

    const handleUsersRefresh = () => {
      if (document.visibilityState === "visible" && Date.now() - lastUsersFetchAt > 15000) {
        lastUsersFetchAt = Date.now();
        fetchAllUsers();
      }
    };

    window.addEventListener("online", handleUsersRefresh);
    window.addEventListener("focus", handleUsersRefresh);
    document.addEventListener("visibilitychange", handleUsersRefresh);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      window.removeEventListener("online", handleUsersRefresh);
      window.removeEventListener("focus", handleUsersRefresh);
      document.removeEventListener("visibilitychange", handleUsersRefresh);
    };
  }, []);

  // Synchronize current user to remote BunnyDB so admin live stats and user list always reflect active users
  useEffect(() => {
    if (currentUser && (currentUser.email || currentUser.uid)) {
      const fullName = (currentUser.firstName && currentUser.lastName)
        ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
        : currentUser.name;
      updateUserRegistry({ ...currentUser, name: fullName || currentUser.name });
      // Also immediately refresh any video cards in state belonging to currentUser
      setVideos((prevVideos) =>
        prevVideos.map((v) => {
          const vEmail = (v.userEmail || v.userId || "").toLowerCase().trim();
          const cEmail = (currentUser.email || "").toLowerCase().trim();
          if (cEmail && vEmail === cEmail && fullName && v.author?.name !== fullName) {
            return {
              ...v,
              authorName: fullName,
              author: {
                ...v.author,
                name: fullName,
                handle: currentUser.handle || `@${fullName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
                avatar: currentUser.avatar || v.author?.avatar || "",
                location: currentUser.location || v.author?.location,
                city: currentUser.city || v.author?.city,
                country: currentUser.country || v.author?.country
              }
            };
          }
          return v;
        })
      );
      const docId = currentUser.email || currentUser.uid || "user_me";
      fetch(`/api/nosql/users/${encodeURIComponent(docId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...currentUser,
          name: fullName || currentUser.name,
          role: currentUser.role || (currentUser.email === "admin@yoouz.com" ? "Super Admin" : "Member"),
          updatedAt: new Date().toISOString()
        })
      }).catch(() => {});
    }
  }, [currentUser]);

  const handleUpdateProfile = (updated: { name?: string; bio?: string; avatar?: string; banner?: string; location?: string; handle?: string; city?: string; state?: string; country?: string }) => {
    setCurrentUser((prev) => {
      if (!prev) return null;
      const nameParts = String(updated.name !== undefined ? updated.name : prev.name || "").trim().split(/\s+/);
      const nextProfile: UserProfile = {
        ...prev,
        name: updated.name !== undefined ? updated.name : prev.name,
        firstName: updated.name !== undefined ? (nameParts[0] || "") : (prev as any).firstName,
        lastName: updated.name !== undefined ? (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "") : (prev as any).lastName,
        bio: updated.bio !== undefined ? updated.bio : prev.bio,
        avatar: updated.avatar !== undefined ? updated.avatar : prev.avatar,
        banner: updated.banner !== undefined ? updated.banner : (prev as any).banner,
        location: updated.location !== undefined ? updated.location : prev.location,
        city: updated.city !== undefined ? updated.city : prev.city,
        state: updated.state !== undefined ? updated.state : (prev as any).state,
        country: updated.country !== undefined ? updated.country : prev.country,
        handle: updated.handle !== undefined ? updated.handle : (prev as any).handle
      };
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(nextProfile));
        localStorage.setItem("yoouz_current_user", JSON.stringify(nextProfile));
      } catch {}
      updateUserRegistry(nextProfile);
      setAllRegisteredUsers((prevUsers) => {
        const index = prevUsers.findIndex((u) => 
          (nextProfile.id && (u.id === nextProfile.id || u.uid === nextProfile.id)) ||
          (nextProfile.uid && (u.uid === nextProfile.uid || u.id === nextProfile.uid)) ||
          (nextProfile.email && u.email === nextProfile.email) ||
          u.name === prev.name
        );
        if (index >= 0) {
          const copy = [...prevUsers];
          copy[index] = { ...copy[index], ...nextProfile };
          return copy;
        }
        return [nextProfile, ...prevUsers];
      });

      const matchesUpdatedAuthor = (v: any) =>
        isAuthorMatch(v, prev) ||
        isAuthorMatch(v, nextProfile) ||
        Boolean(v?.userId && ((nextProfile.id && v.userId === nextProfile.id) || (nextProfile.uid && v.userId === nextProfile.uid)));

      setVideos((prevVideos) => {
        const nextVideos = prevVideos.map((v) => {
          if (matchesUpdatedAuthor(v)) {
            return {
              ...v,
              authorName: nextProfile.name,
              authorAvatar: nextProfile.avatar,
              author: {
                ...v.author,
                name: nextProfile.name,
                firstName: (nextProfile as any).firstName,
                lastName: (nextProfile as any).lastName,
                handle: (nextProfile as any).handle || v.author?.handle,
                avatar: nextProfile.avatar,
                location: nextProfile.location,
                city: nextProfile.city,
                country: nextProfile.country,
                bio: nextProfile.bio,
                banner: (nextProfile as any).banner
              }
            };
          }
          return v;
        });
        try { localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(nextVideos)); } catch {}
        return nextVideos;
      });

      setPlaces((prevPlaces) =>
        prevPlaces.map((p) => {
          if (!p.reviews || !p.reviews.some(matchesUpdatedAuthor)) return p;
          return {
            ...p,
            reviews: p.reviews.map((r: any) =>
              matchesUpdatedAuthor(r)
                ? {
                    ...r,
                    authorName: nextProfile.name,
                    authorAvatar: nextProfile.avatar,
                    author: {
                      ...r.author,
                      name: nextProfile.name,
                      firstName: (nextProfile as any).firstName,
                      lastName: (nextProfile as any).lastName,
                      handle: (nextProfile as any).handle || r.author?.handle,
                      avatar: nextProfile.avatar,
                      location: nextProfile.location,
                      city: nextProfile.city,
                      country: nextProfile.country,
                      bio: nextProfile.bio,
                      banner: (nextProfile as any).banner
                    }
                  }
                : r
            )
          };
        })
      );

      setSelectedAuthorForDrawer((prevDrawer) => {
        if (!prevDrawer) return prevDrawer;
        return {
          ...prevDrawer,
          name: nextProfile.name,
          handle: (nextProfile as any).handle || prevDrawer.handle,
          avatar: nextProfile.avatar,
          location: nextProfile.location,
          city: nextProfile.city,
          country: nextProfile.country,
          bio: nextProfile.bio,
          banner: (nextProfile as any).banner
        };
      });

      return nextProfile;
    });
  };

  const handleDeactivateProfile = async () => {
    const userToDeactivate = {
      id: currentUser?.uid || currentUser?.id || auth.currentUser?.uid || "",
      uid: currentUser?.uid || currentUser?.id || auth.currentUser?.uid || "",
      email: currentUser?.email || "",
      name: currentUser?.name || "",
      handle: currentUser?.handle || ""
    };

    const userIdentifiers = [
      userToDeactivate.id,
      userToDeactivate.uid,
      userToDeactivate.email,
      userToDeactivate.name,
      userToDeactivate.handle
    ].filter(Boolean);

    // 1. Record in local deactivated list so profile and videos are instantly hidden from public feeds
    recordDeactivatedUsersInLocalStorage(userIdentifiers);

    // 2. Immediately strip videos authored by this user from active feed
    setVideos((prev) => prev.filter((v) => !isAuthorMatch(v, userToDeactivate)));

    // 3. Immediately hide reviews authored by this user from places state
    setPlaces((prev) =>
      prev.map((p) => ({
        ...p,
        reviews: (p.reviews || []).filter((r) => !isAuthorMatch(r, userToDeactivate))
      }))
    );

    // 4. Remove from all registered users in local memory
    setAllRegisteredUsers((prev) => prev.filter((u) => !isAuthorMatch(u, userToDeactivate)));

    // 5. Close drawer if open
    setSelectedAuthorForDrawer(null);

    // 6. Dispatch instant local event for real-time reactivity across all components
    window.dispatchEvent(
      new CustomEvent("copo-user-deactivated", {
        detail: {
          userIds: userIdentifiers,
          email: userToDeactivate.email,
          name: userToDeactivate.name,
          handle: userToDeactivate.handle
        }
      })
    );

    // 7. Notify backend to hide from public feeds & mark deactivated
    try {
      await fetch('/api/user/deactivate-account', {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...userToDeactivate,
          isDeactivated: true,
          deactivatedAt: new Date().toISOString()
        })
      });
    } catch (err) {
      console.warn("Backend deactivate request failed:", err);
    }

    // 8. Update in BunnyDB
    try {
      const docId = userToDeactivate.id || userToDeactivate.uid;
      if (docId) {
        await updateDoc(doc(db, "users", docId), {
          isDeactivated: true,
          deactivatedAt: new Date().toISOString()
        }).catch(() => {});
      }
    } catch (e) {}

    // 9. Clean sign out
    try {
      await logOutUser();
    } catch (e) {
      console.warn("Failed to log out user during profile deactivation:", e);
    }

    // 10. Clear active session (data remains 100% intact on server/storage!)
    setCurrentUser(null);
    try {
      localStorage.removeItem("copo_user_profile");
      localStorage.removeItem("copo_user");
      localStorage.removeItem("copo_business_verified_session");
      sessionStorage.removeItem("copo_temp_user");
      sessionStorage.removeItem("copo_business_session");
    } catch (e) {}

    setDeactivateSuccessToast(true);
    setTimeout(() => {
      setDeactivateSuccessToast(false);
    }, 5000);

    setActiveSection("home");
  };

  const handleDeleteProfile = async () => {
    const userToPurge = {
      id: currentUser?.uid || currentUser?.id || auth.currentUser?.uid || "",
      uid: currentUser?.uid || currentUser?.id || auth.currentUser?.uid || "",
      email: currentUser?.email || "",
      name: currentUser?.name || "",
      handle: currentUser?.handle || ""
    };

    const userIdentifiers = [userToPurge.id, userToPurge.uid, userToPurge.email, userToPurge.name, userToPurge.handle].filter(Boolean);

    // 1. Permanently record in local blacklist so profile can never be re-read or restored
    recordDeletedUsersInLocalStorage(userIdentifiers);

    // 2. Immediately strip all videos authored by this user from application state
    setVideos((prev) => prev.filter((v) => !isAuthorMatch(v, userToPurge)));

    // 3. Immediately strip all reviews authored by this user from places state
    setPlaces((prev) =>
      prev.map((p) => ({
        ...p,
        reviews: (p.reviews || []).filter((r) => !isAuthorMatch(r, userToPurge))
      }))
    );

    // 4. Dispatch instant local event for real-time reactivity across all components and drawers
    window.dispatchEvent(
      new CustomEvent("copo-user-deleted", {
        detail: {
          userIds: userIdentifiers,
          email: userToPurge.email,
          name: userToPurge.name,
          handle: userToPurge.handle
        }
      })
    );

    // 5. Trigger full backend purge of all databases, Bunny CDN storage, and caches
    try {
      await fetch('/api/user/delete-account', {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userToPurge)
      });
    } catch (err) {
      console.warn("Backend purge request failed:", err);
    }

    try {
      await logOutUser();
    } catch (e) {
      console.warn("Failed to log out user during profile deletion:", e);
    }

    // 6. Completely clear all authentication, profile, cache, and session local storage keys
    setCurrentUser(null);
    try {
      localStorage.removeItem("copo_user_profile");
      localStorage.removeItem("copo_user");
      localStorage.removeItem("copo_business_verified_session");
      localStorage.removeItem("yoouz_users_registry_cache");
      sessionStorage.removeItem("copo_temp_user");
      sessionStorage.removeItem("copo_business_session");
    } catch (e) {}

    setDeleteSuccessToast(true);
    setTimeout(() => {
      setDeleteSuccessToast(false);
    }, 5000);

    setActiveSection("home");
  };

  const handleDeleteUserVideo = async (vidId: string) => {
    if (!vidId) return;
    await handleAdminDeleteVideo(vidId);
  };

  const handleUpdateVideoReview = async (
    videoId: string,
    updates: { rating?: number; caption?: string; dishOrItem?: string; tags?: string[] }
  ) => {
    let targetPlaceId: string | null = null;
    let targetPlaceName: string | null = null;

    const targetVid = videos.find((v) => v.id === videoId);
    if (targetVid) {
      targetPlaceId = targetVid.placeId || null;
      targetPlaceName = targetVid.placeName || null;
    }

    const updatedRating = updates.rating;

    // Build the updated videos array immediately for consistency
    const nextVideos = videos.map((v) => {
      if (v.id === videoId) {
        if (!targetPlaceId && v.placeId) targetPlaceId = v.placeId;
        if (!targetPlaceName && v.placeName) targetPlaceName = v.placeName;
        return {
          ...v,
          ...(updatedRating !== undefined && { rating: updatedRating, placeRating: updatedRating }),
          ...(updates.caption !== undefined && { caption: updates.caption }),
          ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
          ...(updates.tags !== undefined && { tags: updates.tags })
        };
      }
      return v;
    });

    setVideos(nextVideos);

    // If rating was changed, recalculate the place average rating across all its videos
    if (updatedRating !== undefined) {
      setPlaces((prev) => {
        const updated = prev.map((p) => {
          const isMatch =
            (targetPlaceId && (p.id === targetPlaceId || (p as any).placeId === targetPlaceId)) ||
            (targetPlaceName && (p.name || (p as any).placeName || "").toLowerCase().trim() === targetPlaceName.toLowerCase().trim()) ||
            isPlaceReviewMatch(targetVid, p);

          if (isMatch) {
            const allPlaceReviews = nextVideos.filter((v) => isPlaceReviewMatch(v, p));

            if (allPlaceReviews.length > 0) {
              const sum = allPlaceReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
              const avg = Number((sum / allPlaceReviews.length).toFixed(1));
              const updatedPlace = {
                ...p,
                rating: avg
              };

              // Persist to BunnyDB using authoritative PUT
              fetch(`/api/nosql/places/${encodeURIComponent(p.id)}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updatedPlace)
              }).catch(err => console.error("Failed to sync place aggregate:", err));

              return updatedPlace;
            }
          }
          return p;
        });

        try {
          localStorage.setItem("yoouz_cached_places", JSON.stringify(updated));
        } catch (e) {}

        return updated;
      });
    }

    // Persist immediately to Backend API (BunnyDB + PostgreSQL + Server Index)
    try {
      const resp = await fetch("/api/videos/update-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          updates
        })
      });
      if (!resp.ok) {
        console.warn("Server update review API responded with status:", resp.status);
      }

      // Update local storage cache immediately
      try {
        const cachedStr = localStorage.getItem(YOOUZ_VIDEOS_CACHE_KEY);
        if (cachedStr) {
          const cached = JSON.parse(cachedStr);
          if (Array.isArray(cached)) {
            const updated = cached.map((c: any) =>
              c.id === videoId
                ? {
                    ...c,
                    ...(updates.rating !== undefined && { rating: updates.rating, placeRating: updates.rating }),
                    ...(updates.caption !== undefined && { caption: updates.caption }),
                    ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
                    ...(updates.tags !== undefined && { tags: updates.tags })
                  }
                : c
            );
            localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(updated));
          }
        }

        const localCreatedStr = localStorage.getItem("yoouz_local_created_reviews");
        if (localCreatedStr) {
          const localCreated = JSON.parse(localCreatedStr);
          if (Array.isArray(localCreated)) {
            const updatedLocal = localCreated.map((c: any) =>
              c.id === videoId
                ? {
                    ...c,
                    ...(updates.rating !== undefined && { rating: updates.rating, placeRating: updates.rating }),
                    ...(updates.caption !== undefined && { caption: updates.caption }),
                    ...(updates.dishOrItem !== undefined && { dishOrItem: updates.dishOrItem }),
                    ...(updates.tags !== undefined && { tags: updates.tags })
                  }
                : c
            );
            localStorage.setItem("yoouz_local_created_reviews", JSON.stringify(updatedLocal));
          }
        }
      } catch (e) {}

      // Fallback mirror to BunnyDB if present

    } catch (err) {
      console.warn("Update video rating error:", err);
    }
  };

  // Video View Recording Session State
  const recordedViewsInSessionRef = useRef<Set<string>>(new Set());
  const pendingLikeClickRef = useRef<Map<string, number>>(new Map());
  const pendingFollowClickRef = useRef<Map<string, number>>(new Map());
  const pendingCommentClickRef = useRef<Map<string, number>>(new Map());

  const handleShareIncrement = async (videoId: string, nextSharesCount?: number) => {
    if (!videoId) return;

    // Optimistic UI Update
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          const currentShares = typeof nextSharesCount === 'number' ? nextSharesCount : (v.sharesCount || v.shares || 0) + 1;
          return {
            ...v,
            sharesCount: currentShares,
            shares: currentShares,
          };
        }
        return v;
      })
    );

    setPlaces((prev) =>
      prev.map((p) => {
        if (!p.reviews || !p.reviews.some((r: any) => r && r.id === videoId)) return p;
        return {
          ...p,
          reviews: p.reviews.map((v: any) => {
            if (v && v.id === videoId) {
              const currentShares = typeof nextSharesCount === 'number' ? nextSharesCount : (v.sharesCount || v.shares || 0) + 1;
              return {
                ...v,
                sharesCount: currentShares,
                shares: currentShares,
              };
            }
            return v;
          })
        };
      })
    );

    // If authoritative nextSharesCount was already passed from an active modal POST, state is updated
    if (typeof nextSharesCount === 'number') return;

    // Otherwise persist to Server and Cloud SQL / BunnyDB via authoritative /api/interactions/share endpoint
    try {
      const activeUser = currentUser;
      const response = await fetch("/api/interactions/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          platform: "general",
          userId: activeUser?.email || (activeUser as any)?.id || "",
          userName: activeUser?.name || "A Yoouz Member",
          userAvatar: activeUser?.avatar || "",
          userEmail: activeUser?.email || ""
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data && typeof data.shares === 'number') {
          const authShares = data.shares;
          setVideos((prev) =>
            prev.map((v) => (v.id === videoId ? { ...v, shares: authShares, sharesCount: authShares } : v))
          );
          setPlaces((prev) =>
            prev.map((p) => {
              if (!p.reviews || !p.reviews.some((r: any) => r && r.id === videoId)) return p;
              return {
                ...p,
                reviews: p.reviews.map((v: any) => v && v.id === videoId ? { ...v, shares: authShares, sharesCount: authShares } : v)
              };
            })
          );
        }
      }
    } catch (error) {
      console.error("Failed to sync share to server:", error);
    }
  };

  const handleRecordVideoView = (videoId: string) => {
    if (!videoId) return;

    // Deduplicate rapid repeat calls within this session
    if (recordedViewsInSessionRef.current.has(videoId)) return;
    recordedViewsInSessionRef.current.add(videoId);

    // 1. Increment in local React state
    setVideos((prev) => {
      const next = prev.map((v) => {
        if (v.id === videoId) {
          const currentViews = getDisplayViews(v);
          const nextViews = currentViews + 1;
          return {
            ...v,
            views: nextViews,
            viewsCount: nextViews
          };
        }
        return v;
      });

      // Update local storage cache
      try {
        localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(next.slice(0, 50)));
      } catch (e) {}

      return next;
    });

    // 2. Persist to backend server API (which updates BunnyDB & reviews index)
    try {
      fetch(`/api/videos/${encodeURIComponent(videoId)}/view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId })
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && typeof data.viewsCount === "number") {
            const serverViews = data.viewsCount;
            setVideos((prev) =>
              prev.map((v) => {
                if (v.id === videoId) {
                  const maxV = Math.max(v.views || 0, v.viewsCount || 0, serverViews);
                  return {
                    ...v,
                    views: maxV,
                    viewsCount: maxV
                  };
                }
                return v;
              })
            );
          }
        })
        .catch(() => {});
    } catch (e) {}
  };

  const handleStartChat = async (senderId: string, senderName: string, senderAvatar: string) => {
    // Check if target recipient is an unclaimed business
    const matchingPlace = places.find(
      (p) =>
        p.id === senderId ||
        (p.name && senderName && p.name.toLowerCase() === senderName.toLowerCase())
    );
    if (matchingPlace) {
      const isPlaceClaimed = Boolean(
        matchingPlace.isClaimed ||
        (matchingPlace.claimedByEmail && matchingPlace.claimedByEmail.trim() !== "") ||
        matchingPlace.subscriptionPlan === "pro" ||
        matchingPlace.subscriptionPlan === "premium"
      );
      if (!isPlaceClaimed) {
        setSelectedPlaceIdForDrawer(matchingPlace.id);
        setActiveSection("home");
        return;
      }
    }

    let targetEmail = senderId && senderId.includes("@") ? senderId : undefined;
    const sName = (senderName || "").toLowerCase().trim();
    const sIdClean = (senderId || "").toLowerCase().trim().replace(/^@/, "");

    // Dynamically match target against all registered users
    const matchedUser = (allRegisteredUsers || []).find((u: any) => {
      const uId = (u.userId || u.id || "").toLowerCase().trim().replace(/^@/, "");
      const uHandle = (u.handle || "").toLowerCase().trim().replace(/^@/, "");
      const uName = (u.name || "").toLowerCase().trim();
      const uEmail = (u.email || "").toLowerCase().trim();
      return (
        (uEmail && (sIdClean === uEmail || sIdClean.includes(uEmail))) ||
        (uId && (sIdClean === uId || uId.includes(sIdClean))) ||
        (uHandle && (sIdClean === uHandle || uHandle.includes(sIdClean))) ||
        (uName && sName && (uName === sName || uName.includes(sName)))
      );
    });

    if (!targetEmail && matchedUser?.email) {
      targetEmail = matchedUser.email;
    }

    if (!senderAvatar && matchedUser?.avatar) {
      senderAvatar = matchedUser.avatar;
    }
    if (!senderAvatar && matchingPlace?.logoUrl) {
      senderAvatar = matchingPlace.logoUrl;
    }

    if (!targetEmail) {
      if (matchingPlace?.claimedByEmail) {
        targetEmail = matchingPlace.claimedByEmail;
      } else if (senderId === "yoouz.com" || senderId === "yoouz" || sName === "yoouz") {
        targetEmail = "info@yoouz.com";
      }
    }

    const effUser = effectiveMessagingUser || currentUser;
    const targetPartnerKey = getThreadPartnerKey({
      senderId,
      senderName,
      senderEmail: targetEmail,
      recipientId: senderId,
      recipientName: senderName,
      recipientEmail: targetEmail
    }, effUser);

    const userEmail = (effUser?.email || "").toLowerCase().trim();
    const userHandle = (effUser?.name || "").toLowerCase().replace(/^@/, "").replace(/\s+/g, "");
    const userId = (effUser?.userId || (effUser as any)?.id || "").toLowerCase().trim();
    const curName = (effUser?.name || "").trim();

    const targetEmailClean = (targetEmail || "").toLowerCase().trim();
    const targetIdClean = (senderId || "").toLowerCase().trim();
    const targetNameClean = (senderName || "").toLowerCase().trim();

    const isPartyMe = (pId?: string, pEmail?: string, pName?: string) => {
      const cleanId = (pId || "").toLowerCase().trim().replace(/^@/, "");
      const cleanEmail = (pEmail || "").toLowerCase().trim();
      const cleanName = (pName || "").toLowerCase().trim();
      if (userEmail && (cleanEmail === userEmail || cleanId === userEmail)) return true;
      if (userId && (cleanId === userId || cleanEmail === userId)) return true;
      if (curName && curName.toLowerCase() !== "user" && curName.toLowerCase() !== "member" && cleanName === curName.toLowerCase()) return true;
      return false;
    };

    const isPartyTarget = (pId?: string, pEmail?: string, pName?: string) => {
      const cleanId = (pId || "").toLowerCase().trim().replace(/^@/, "");
      const cleanEmail = (pEmail || "").toLowerCase().trim();
      const cleanName = (pName || "").toLowerCase().trim();
      if (targetEmailClean && (cleanEmail === targetEmailClean || cleanId === targetEmailClean)) return true;
      if (targetIdClean && (cleanId === targetIdClean || cleanEmail === targetIdClean)) return true;
      if (matchingPlace?.id && (cleanId === matchingPlace.id.toLowerCase() || cleanEmail === matchingPlace.id.toLowerCase())) return true;
      if (targetNameClean && targetNameClean !== "user" && cleanName === targetNameClean) return true;
      return false;
    };

    const existingThread = messages.find((m) => {
      if (!m) return false;
      const sId = (m.senderId || "").toLowerCase().trim();
      const sEmail = (m.senderEmail || "").toLowerCase().trim();
      const sName = (m.senderName || "").toLowerCase().trim();
      const rId = ((m as any).recipientId || "").toLowerCase().trim();
      const rEmail = ((m as any).recipientEmail || "").toLowerCase().trim();
      const rName = ((m as any).recipientName || "").toLowerCase().trim();

      const caseA = isPartyMe(sId, sEmail, sName) && isPartyTarget(rId, rEmail, rName);
      const caseB = isPartyTarget(sId, sEmail, sName) && isPartyMe(rId, rEmail, rName);
      if (caseA || caseB) return true;

      const pKey = getThreadPartnerKey(m, effUser);
      if (targetPartnerKey && pKey === targetPartnerKey) {
        return isPartyMe(sId, sEmail, sName) || isPartyMe(rId, rEmail, rName);
      }
      return false;
    });

    setActiveSection("messages");
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);

    if (existingThread) {
      setActiveThreadId(existingThread.id);
      return;
    }

    const participants = Array.from(
      new Set([
        userEmail,
        userEmail ? userEmail.split("@")[0] : "",
        userHandle,
        curName.toLowerCase(),
        effUser?.userId || "",
        targetEmail,
        targetEmail ? targetEmail.split("@")[0] : "",
        senderId,
        senderId.toLowerCase(),
        senderName.toLowerCase(),
        ...(sName === "yoouz" || senderId === "yoouz.com" || targetEmail === "info@yoouz.com" ? ["yoouz.com", "yoouz", "info@yoouz.com"] : [])
      ].filter(Boolean))
    );

    const nowMs = Date.now();
    const newThreadId = `thread_${nowMs}`;
    const newThread: CopoMessage = {
      id: newThreadId,
      senderId: effUser?.userId || userEmail || "user",
      senderName: curName || "User",
      senderAvatar: effUser?.avatar || currentUser?.avatar || "",
      senderEmail: userEmail,
      recipientId: senderId,
      recipientName: senderName,
      recipientAvatar: senderAvatar,
      recipientEmail: targetEmail,
      placeId: matchingPlace?.id || (senderId.includes(".") ? senderId : undefined),
      placeName: matchingPlace?.name || senderName,
      isBusiness: Boolean(matchingPlace),
      participants,
      lastMessage: "",
      timestamp: new Date(nowMs).toISOString(),
      createdAtMs: nowMs,
      unreadCount: 0,
      history: []
    };

    const updated = [newThread, ...messages];
    setMessages(updated);
    setActiveThreadId(newThreadId);

    const initialPayload = {
      id: newThreadId,
      participants,
      participantProfiles: {
        [userEmail || userHandle || "sender"]: {
          name: curName || "User",
          avatar: currentUser?.avatar || "",
          email: userEmail
        },
        [targetEmail || senderId || "recipient"]: {
          name: senderName,
          avatar: senderAvatar,
          email: targetEmail
        }
      },
      lastMessage: "",
      lastSenderEmail: userEmail,
      lastSenderName: curName || "User",
      senderEmail: userEmail,
      senderName: curName || "User",
      senderAvatar: currentUser?.avatar || "",
      recipientEmail: targetEmail,
      recipientId: senderId,
      recipientName: senderName,
      recipientAvatar: senderAvatar,
      timestamp: new Date(nowMs).toISOString(),
      createdAt: nowMs,
      updatedAt: nowMs,
      history: []
    };

    fetch(`/api/nosql/chats/${newThreadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: initialPayload, merge: true })
    }).catch(() => {});
  };

  // Helper fallback URLs
  function defFallbackUrls(id: string) {
    return [];
  }

  // Places sync from BunnyDB with live subscription & auto-synthesis from reviews
  useEffect(() => {
    try {
      const deletedStr = localStorage.getItem("copo_deleted_places") || "[]";
      let deletedIds: string[] = [];
      try { deletedIds = JSON.parse(deletedStr); } catch (e) {}

      // Initial base
      setPlaces((prev) => {
        const map = new Map<string, Place>();
        prev.forEach(p => map.set(p.id, p));
        return Array.from(map.values());
      });

      // 1. Fetch from BunnyDB / Server NoSQL
      const fetchServerPlaces = async () => {
        try {
          const res = await fetch(`/api/nosql/places?_t=${Date.now()}`);
          if (res.ok) {
            const serverList = await res.json();
            if (Array.isArray(serverList)) {
              const currentDeletedIds = getDeletedPlaceIds();
              const filtered = serverList.filter((p: any) => !isPlaceDeleted(p, currentDeletedIds));
              setPlaces(() => {
                let followedPlaces: string[] = [];
                try { followedPlaces = JSON.parse(localStorage.getItem("copo_followed_places") || "[]"); } catch(e){}
                let claimedPlaces: string[] = [];
                try { claimedPlaces = JSON.parse(localStorage.getItem("copo_claimed_places") || "[]"); } catch(e){}
                let businessSession: any = null;
                try { businessSession = JSON.parse(localStorage.getItem("copo_business_verified_session") || "null"); } catch(e){}

                const map = new Map<string, Place>();
                filtered.forEach((p: any) => {
                  if (!p || !p.id) return;
                  const rawId = String(p.id).toLowerCase().trim();
                  const key = rawId;
                  const canonId = rawId;
                  const domain = (p.brandDomain || (p.website ? p.website.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0] : '') || canonId).toLowerCase().trim();

                  const isFollowed = followedPlaces.includes(p.id) || followedPlaces.includes(canonId);
                  const isClaimedLocally = claimedPlaces.includes(p.id) || claimedPlaces.includes(canonId) || claimedPlaces.includes(domain) ||
                    Boolean(businessSession && (businessSession.placeId === p.id || businessSession.placeId === canonId || businessSession.domain === domain));
                  
                  const isYoouz = key === 'yoouz.com' || canonId === 'yoouz.com' || p.id === 'yoouz.com' || (p.name && p.name.toLowerCase() === 'yoouz');
                  // Only yoouz.com, locally claimed for this place, or explicitly claimed place (never exposing personal owner email publicly)
                  const isClaimed = Boolean(isYoouz || isClaimedLocally || (p.isClaimed && (isYoouz || !p.claimedByEmail || p.claimedByEmail !== 'info@yoouz.com')));
                  const isVerified = Boolean(p.isVerified || isClaimed || isYoouz);
                  const claimedByEmail = isYoouz 
                    ? "info@yoouz.com" 
                    : (isClaimedLocally && businessSession?.placeId === p.id ? businessSession.businessEmail : (p.claimedByEmail && p.claimedByEmail !== "info@yoouz.com" ? p.claimedByEmail : undefined));
                  const rating = typeof p.rating === "number" && !isNaN(p.rating) ? p.rating : (Number(p.rating) || 5.0);
                  const totalReviews = typeof p.totalReviews === "number" ? p.totalReviews : (Number(p.totalReviews) || 0);

                  const placeObj: Place = {
                    ...p,
                    id: p.id,
                    name: isYoouz ? "Yoouz" : p.name,
                    rating,
                    totalReviews,
                    isFollowed,
                    isClaimed,
                    isVerified,
                    claimedByEmail: claimedByEmail,
                    ownerId: isYoouz ? "info@yoouz.com" : (p.ownerId || claimedByEmail || undefined)
                  };

                  const existing = map.get(key);
                  if (!existing) {
                    map.set(key, placeObj);
                  } else {
                    const isValidLogo = (l?: string) => Boolean(l && !l.includes('tap/0.png') && !l.includes('icons/tap') && !l.includes('favicon.svg') && !l.startsWith('<svg') && !l.startsWith('data:;') && l !== 'data:;');
                    const mergedLogo = isValidLogo(placeObj.logoUrl) ? placeObj.logoUrl : (isValidLogo(existing.logoUrl) ? existing.logoUrl : (placeObj.logoUrl || existing.logoUrl || ''));
                    
                    const isValidBanner = (b?: string) => Boolean(b && !b.includes('unsplash.com') && !b.includes('placeholder') && !b.includes('mock') && !b.startsWith('blob:'));
                    const mergedBanner = isValidBanner(placeObj.bannerUrl) ? placeObj.bannerUrl : (isValidBanner(existing.bannerUrl) ? existing.bannerUrl : (placeObj.bannerUrl || existing.bannerUrl || ''));

                    const isValidAddress = (a?: string) => Boolean(a && !a.startsWith('http://') && !a.startsWith('https://') && !a.includes('www.') && a !== 'Verified Location');
                    const mergedAddress = isValidAddress(placeObj.address) ? placeObj.address : (isValidAddress(existing.address) ? existing.address : (placeObj.address || existing.address || ''));

                    const mergedCategory = (placeObj.category && placeObj.category !== 'Website' && placeObj.category !== 'all') ? placeObj.category : (existing.category || placeObj.category);
                    const mergedCity = (placeObj.city && placeObj.city !== 'Online' && placeObj.city !== 'Worldwide') ? placeObj.city : (existing.city || placeObj.city || 'Online');
                    const mergedCountry = placeObj.country || existing.country || '';
                    const mergedPhone = placeObj.phone || (existing as any).phone || '';
                    const mergedHours = (placeObj as any).hours || placeObj.openingHours || (existing as any).hours || existing.openingHours || '';
                    const mergedDesc = (placeObj as any).description || (existing as any).description || '';
                    const mergedWebsite = placeObj.website || existing.website || '';
                    const mergedEmail = (placeObj as any).email || (existing as any).email || '';

                    map.set(key, {
                      ...existing,
                      ...placeObj,
                      id: (canonId.includes('.') ? canonId : (existing.id.includes('.') ? existing.id : placeObj.id)),
                      logoUrl: mergedLogo,
                      avatarUrl: mergedLogo,
                      bannerUrl: mergedBanner,
                      ogImage: mergedBanner,
                      photos: mergedBanner ? [mergedBanner, ...(placeObj.photos || existing.photos || []).filter((ph: any) => ph !== mergedBanner)] : (placeObj.photos || existing.photos || []),
                      category: mergedCategory,
                      address: mergedAddress,
                      city: mergedCity,
                      country: mergedCountry,
                      phone: mergedPhone,
                      hours: mergedHours,
                      openingHours: mergedHours,
                      description: mergedDesc,
                      website: mergedWebsite,
                      email: mergedEmail,
                      isClaimed: Boolean(placeObj.isClaimed || existing.isClaimed),
                      isVerified: Boolean(placeObj.isVerified || existing.isVerified),
                      claimedByEmail: placeObj.claimedByEmail || existing.claimedByEmail,
                      ownerId: placeObj.ownerId || existing.ownerId
                    });
                  }
                });

                if (!map.has('yoouz.com')) {
                  const yoouzBase = derivePlaceFromEmailOrDomain('yoouz.com', []);
                  map.set('yoouz.com', {
                    ...yoouzBase,
                    id: 'yoouz.com',
                    name: 'Yoouz',
                    category: 'Photo Reviews & Discovery Platform',
                    categoryType: 'all',
                    address: '',
                    city: '',
                    country: '',
                    website: 'https://yoouz.com',
                    brandDomain: 'yoouz.com',
                    logoUrl: '/favicon.svg',
                    avatarUrl: '/favicon.svg',
                    bannerUrl: '/yoouz-brand-banner.svg',
                    ogImage: '/yoouz-brand-banner.svg',
                    isClaimed: true,
                    isVerified: true,
                    claimedByEmail: 'info@yoouz.com',
                    rating: 5.0,
                    totalReviews: 1
                  });
                }
                const finalPlacesList = Array.from(map.values());
                try {
                  localStorage.setItem("yoouz_cached_places", JSON.stringify(finalPlacesList));
                } catch (e) {}
                return finalPlacesList;
              });
            }
          }
        } catch (e) {}
      };
      fetchServerPlaces();

      if (!db) return;
      const placesRef = collection(db, "places");
      const unsubscribe = onSnapshot(placesRef, (snapshot) => {
        const list: Place[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Place);
        });

        const currentDeletedIds = getDeletedPlaceIds();
        const filtered = list.filter(p => !isPlaceDeleted(p, currentDeletedIds));
        setPlaces((prev) => {
          let followedPlaces = [];
          try { followedPlaces = JSON.parse(localStorage.getItem("copo_followed_places") || "[]"); } catch(e){}

          const map = new Map<string, Place>();
          prev.filter(p => !isPlaceDeleted(p, currentDeletedIds)).forEach(p => map.set(p.id, p));
          filtered.forEach(p => {
             const existing = map.get(p.id);
             const isFollowed = followedPlaces.includes(p.id);
             const rating = typeof p.rating === "number" && !isNaN(p.rating) ? p.rating : (Number(p.rating) || existing?.rating || 5.0);
             const totalReviews = typeof p.totalReviews === "number" ? p.totalReviews : (Number(p.totalReviews) || existing?.totalReviews || 0);
             map.set(p.id, { ...existing, ...p, rating, totalReviews, isFollowed });
          });
          return Array.from(map.values());
        });
      }, (err) => {
        console.warn("Places snapshot notice:", err);
      });
      return () => unsubscribe();
    } catch (e) {
      console.warn("Places sync error:", e);
    }
  }, []);

  // Real-time synchronization of place & user deletions across tabs and SSE
  useEffect(() => {
    const handlePlaceDeleted = (e: any) => {
      const { placeId, variants } = e.detail || {};
      const targetVariants = Array.isArray(variants) ? variants : (placeId ? [placeId] : []);
      if (targetVariants.length > 0) {
        recordDeletedPlacesInLocalStorage(targetVariants);
        setPlaces(prev => prev.filter(p => !isPlaceDeleted(p, targetVariants)));
      }
    };

    const handlePlacesPurged = () => {
      setPlaces([]);
      try { localStorage.setItem("yoouz_cached_places", "[]"); } catch(e){}
    };

    const handleInitDeletedPlaces = (e: any) => {
      const serverDeleted = e.detail?.deletedPlaceIds;
      if (Array.isArray(serverDeleted) && serverDeleted.length > 0) {
        recordDeletedPlacesInLocalStorage(serverDeleted);
        setPlaces(prev => prev.filter(p => !isPlaceDeleted(p, serverDeleted)));
      }
    };

    const handleUserDeleted = (e: any) => {
      const detail = e.detail || {};
      const userIdentifiers = [
        detail.userId,
        ...(Array.isArray(detail.userIds) ? detail.userIds : []),
        detail.email,
        detail.name,
        detail.handle
      ].filter(Boolean);

      if (userIdentifiers.length > 0) {
        recordDeletedUsersInLocalStorage(userIdentifiers);
      }

      // Check if active user session was deleted
      const activeUser = currentUserRef.current;
      if (activeUser && isUserDeleted(activeUser)) {
        forceLogoutUser("User account deleted live");
      }

      // Remove from active registered users list
      setAllRegisteredUsers(prev => prev.filter(u => !isUserDeleted(u)));

      // Remove from feed videos live
      setVideos(prev => prev.filter(v => !isUserDeleted(v.author || v.userId || v.authorName)));

      // Close profile drawer if open on deleted user
      setSelectedAuthorForDrawer(prev => {
        if (prev && isUserDeleted(prev)) return null;
        return prev;
      });
    };

    const handleUsersPurged = () => {
      forceLogoutUser("All user accounts purged");
      setAllRegisteredUsers([]);
    };

    const handleInitDeletedUsers = (e: any) => {
      const serverDeleted = e.detail?.deletedUserIds;
      if (Array.isArray(serverDeleted) && serverDeleted.length > 0) {
        recordDeletedUsersInLocalStorage(serverDeleted);
        const activeUser = currentUserRef.current;
        if (activeUser && isUserDeleted(activeUser)) {
          forceLogoutUser("Account was deleted on server");
        }
        setAllRegisteredUsers(prev => prev.filter(u => !isUserDeleted(u)));
        setVideos(prev => prev.filter(v => !isUserDeleted(v.author || v.userId || v.authorName)));
      }
    };

    const handleInitDeactivatedUsers = (e: any) => {
      const serverDeactivated = e.detail?.deactivatedUserIds;
      if (Array.isArray(serverDeactivated) && serverDeactivated.length > 0) {
        recordDeactivatedUsersInLocalStorage(serverDeactivated);
        setAllRegisteredUsers(prev => prev.filter(u => !isUserDeactivated(u)));
        setVideos(prev => prev.filter(v => !isUserDeactivated(v.author || v.userId || v.authorName)));
      }
    };

    const handleUserRestored = (e: any) => {
      const ids = e.detail?.ids || [];
      if (Array.isArray(ids) && ids.length > 0) {
        unrecordDeletedUsersInLocalStorage(ids);
      }
    };

    const handleUserDeactivated = (e: any) => {
      const userIdentifiers = e.detail?.userIds || [];
      if (Array.isArray(userIdentifiers) && userIdentifiers.length > 0) {
        recordDeactivatedUsersInLocalStorage(userIdentifiers);
      }
      setAllRegisteredUsers(prev => prev.filter(u => !isUserDeactivated(u)));
      setVideos(prev => prev.filter(v => !isUserDeactivated(v.author || v.userId || v.authorName)));
      setSelectedAuthorForDrawer(prev => (prev && isUserDeactivated(prev)) ? null : prev);
    };

    const handleUserReactivated = (e: any) => {
      const ids = e.detail?.userIds || [];
      if (Array.isArray(ids) && ids.length > 0) {
        unrecordDeactivatedUsersInLocalStorage(ids);
      }
      fetch('/api/videos/feed?page=1&limit=10')
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.videos) && data.videos.length > 0) {
            setVideos(data.videos);
          }
        })
        .catch(() => {});
    };

    const checkActiveUserDeleted = () => {
      const activeUser = currentUserRef.current;
      if (activeUser && isUserDeleted(activeUser)) {
        forceLogoutUser("Account deleted in background");
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "yoouz_deleted_users") {
        checkActiveUserDeleted();
        setAllRegisteredUsers(prev => prev.filter(u => !isUserDeleted(u)));
        setVideos(prev => prev.filter(v => !isUserDeleted(v.author || v.userId || v.authorName)));
      }
      if (e.key === "yoouz_deactivated_users") {
        setAllRegisteredUsers(prev => prev.filter(u => !isUserDeactivated(u)));
        setVideos(prev => prev.filter(v => !isUserDeactivated(v.author || v.userId || v.authorName)));
      }
    };

    const handlePlaceUpdatedEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        const raw = customEvent.detail;
        const updated = (raw.place || raw) as Place;
        if (updated && updated.id) {
          handleUpdatePlace(updated, true);
        }
      }
    };

    window.addEventListener("copo-place-deleted", handlePlaceDeleted);
    window.addEventListener("copo-places-purged", handlePlacesPurged);
    window.addEventListener("copo-init-deleted-places", handleInitDeletedPlaces);
    window.addEventListener("copo-user-deleted", handleUserDeleted);
    window.addEventListener("copo-user-restored", handleUserRestored);
    window.addEventListener("copo-user-deactivated", handleUserDeactivated);
    window.addEventListener("copo-user-reactivated", handleUserReactivated);
    window.addEventListener("copo-users-purged", handleUsersPurged);
    window.addEventListener("copo-init-deleted-users", handleInitDeletedUsers);
    window.addEventListener("copo-init-deactivated-users", handleInitDeactivatedUsers);
    window.addEventListener("copo-place-updated", handlePlaceUpdatedEvent);
    window.addEventListener("yoouz-place-updated", handlePlaceUpdatedEvent);
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("focus", checkActiveUserDeleted);

    // Initial check on mount
    checkActiveUserDeleted();

    return () => {
      window.removeEventListener("copo-place-deleted", handlePlaceDeleted);
      window.removeEventListener("copo-places-purged", handlePlacesPurged);
      window.removeEventListener("copo-init-deleted-places", handleInitDeletedPlaces);
      window.removeEventListener("copo-user-deleted", handleUserDeleted);
      window.removeEventListener("copo-user-restored", handleUserRestored);
      window.removeEventListener("copo-user-deactivated", handleUserDeactivated);
      window.removeEventListener("copo-user-reactivated", handleUserReactivated);
      window.removeEventListener("copo-users-purged", handleUsersPurged);
      window.removeEventListener("copo-init-deleted-users", handleInitDeletedUsers);
      window.removeEventListener("copo-init-deactivated-users", handleInitDeactivatedUsers);
      window.removeEventListener("copo-place-updated", handlePlaceUpdatedEvent);
      window.removeEventListener("yoouz-place-updated", handlePlaceUpdatedEvent);
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("focus", checkActiveUserDeleted);
    };
  }, []);

  // Auto-synthesize places from any published video review (strictly ignoring deleted places)
  useEffect(() => {
    if (videos.length === 0) return;
    const currentDeleted = getDeletedPlaceIds();
    setPlaces((prev) => {
      let modified = false;
      const next = prev.filter(p => !isPlaceDeleted(p, currentDeleted));
      videos.forEach((v) => {
        if (isPlaceDeleted(v.placeId || v.placeWebsite || v.placeName, currentDeleted)) {
          return;
        }
        const idx = next.findIndex((p) => isPlaceReviewMatch(v, p));
        const reviewDomain = extractCleanDomain(v.placeWebsite || v.placeName || v.placeId);
        const knownBanner = reviewDomain && KNOWN_BRAND_BANNERS[reviewDomain] ? KNOWN_BRAND_BANNERS[reviewDomain] : "";
        const knownLogo = reviewDomain && KNOWN_BRAND_LOGOS[reviewDomain] ? KNOWN_BRAND_LOGOS[reviewDomain] : "";

        if (idx === -1) {
          const newPlace = synthesizePlaceFromReview(v, next);
          if (!isPlaceDeleted(newPlace, currentDeleted)) {
            next.push(newPlace);
            modified = true;
          }
        } else {
          // If existing place is missing banner, logo, or website, enrich it from the video review or known metadata!
          const existing = next[idx];
          const isYoouz = reviewDomain === "yoouz.com" || reviewDomain === "yoouz" || existing.id?.toLowerCase().includes("yoouz") || existing.name?.toLowerCase() === "yoouz";
          const YOOUZ_CDN_BANNER = "https://rev1.b-cdn.net/banners/yoouz_brand_banner.jpg";
          
          let reviewBanner = (v as any).placeBannerUrl || (v as any).bannerUrl || (v as any).ogImage || knownBanner;
          if (reviewBanner && (reviewBanner.includes("yoouz.com/og-banner.png") || reviewBanner.includes("1789810172562"))) {
            reviewBanner = isYoouz ? YOOUZ_CDN_BANNER : "";
          }
          const reviewLogo = v.placeLogoUrl && !v.placeLogoUrl.startsWith("data:;") && !isFaviconUrl(v.placeLogoUrl) ? v.placeLogoUrl : (knownLogo || existing.logoUrl);
          const reviewWebsite = v.placeWebsite || (reviewDomain && reviewDomain.includes(".") ? `https://${reviewDomain}` : "");
          const currentWebsite = existing.website && existing.website.trim() !== "" && !existing.website.includes("maps.google.com") ? existing.website : "";
          const effectiveWeb = currentWebsite || reviewWebsite || (existing.brandDomain && existing.brandDomain.includes(".") ? `https://${existing.brandDomain}` : "");

          let existingBanner = existing.bannerUrl;
          if (existingBanner && (existingBanner.includes("yoouz.com/og-banner.png") || existingBanner.includes("1789810172562"))) {
            existingBanner = isYoouz ? YOOUZ_CDN_BANNER : "";
          }
          let existingOg = existing.ogImage;
          if (existingOg && (existingOg.includes("yoouz.com/og-banner.png") || existingOg.includes("1789810172562"))) {
            existingOg = isYoouz ? YOOUZ_CDN_BANNER : "";
          }
          if (isYoouz && (!existingBanner || existingBanner.includes("yoouz.com/og-banner.png") || existingBanner.includes("1789810172562"))) {
            existingBanner = YOOUZ_CDN_BANNER;
          }

          const effectiveBanner = existingBanner || existingOg || reviewBanner || knownBanner || (isYoouz ? YOOUZ_CDN_BANNER : "") || "";
          const effectiveLogo = (existing.logoUrl && !existing.logoUrl.startsWith("data:;") && !existing.logoUrl.includes("760X310") && !isFaviconUrl(existing.logoUrl)) ? existing.logoUrl : ((existing.avatarUrl && !existing.avatarUrl.startsWith("data:;") && !isFaviconUrl(existing.avatarUrl)) ? existing.avatarUrl : (knownLogo || reviewLogo || (isYoouz ? "/favicon.svg" : "")));
          const effectiveDescription = getEffectivePlaceDescription({
            ...existing,
            description: v.placeDescription || existing.description,
            name: existing.name || v.placeName,
            domain: reviewDomain,
            website: effectiveWeb
          });

          if (
            (!existing.bannerUrl && effectiveBanner) ||
            (!existing.ogImage && effectiveBanner) ||
            (!existing.logoUrl && effectiveLogo) ||
            (!existing.website && effectiveWeb) ||
            (!existing.brandDomain && reviewDomain) ||
            (existing.bannerUrl === "" && effectiveBanner !== "") ||
            (effectiveDescription && effectiveDescription !== existing.description)
          ) {
            next[idx] = {
              ...existing,
              bannerUrl: effectiveBanner || existing.bannerUrl || "",
              ogImage: effectiveBanner || existing.ogImage || "",
              logoUrl: effectiveLogo || existing.logoUrl || "",
              avatarUrl: effectiveLogo || existing.avatarUrl || "",
              website: effectiveWeb || existing.website || "",
              brandDomain: existing.brandDomain || reviewDomain || undefined,
              description: effectiveDescription || existing.description || "",
              photos: existing.photos && existing.photos.length > 0 ? existing.photos : (effectiveBanner ? [effectiveBanner] : [])
            };
            modified = true;
          }
        }
      });

      // Recompute in-memory aggregates strictly when loaded reviews show higher count or updated rating.
      // Never fire background POST writes to BunnyDB from passive page visits (prevents socket saturation & zeroing out paginated places).
      next.forEach((p, index) => {
        const matchingV = videos.filter(v => !isPlaceDeleted(v.placeId || v.placeWebsite || v.placeName, currentDeleted) && isPlaceReviewMatch(v, p));
        const computedCount = matchingV.length;
        if (computedCount === 0) return;
        const computedRating = Number((matchingV.reduce((acc, v) => acc + (v.rating || 5), 0) / computedCount).toFixed(1));
        const nextCount = Math.max(Number(p.totalReviews || 0), computedCount);

        if (p.totalReviews !== nextCount || p.videoReviewCount !== nextCount || Math.abs((Number(p.rating) || 0) - computedRating) > 0.01) {
          next[index] = { ...p, totalReviews: nextCount, videoReviewCount: nextCount, rating: computedRating };
          modified = true;
        }
      });

      if (modified) {
        try {
          localStorage.setItem("yoouz_cached_places", JSON.stringify(next));
        } catch (e) {}
      }

      return modified ? next : prev;
    });
  }, [videos]);

  // Sync preferences to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem("copo_notifications", JSON.stringify(notifications));
    } catch (e) { console.warn(e); }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem("copo_saved_place_ids", JSON.stringify(savedPlaceIds));
    } catch (e) { console.warn(e); }
  }, [savedPlaceIds]);

  // Preselected drawer place object
  const drawerPlace = useMemo(() => {
    if (!selectedPlaceIdForDrawer) return null;
    const searchId = selectedPlaceIdForDrawer.trim();
    if (searchId.includes("@") || searchId.startsWith("usr_") || searchId.startsWith("user_")) {
      return null;
    }
    const cleanSearchDomain = extractCleanDomain(searchId);
    let found = places.find(
      (p) => {
        if (cleanSearchDomain) {
          const pDomain = extractCleanDomain(p.website || p.brandDomain || p.id || p.name);
          if (pDomain) return pDomain.toLowerCase() === cleanSearchDomain.toLowerCase();
        }
        const searchIdLow = searchId.toLowerCase().trim();
        const pIdLow = (p.id || '').toLowerCase().trim();
        const pDomLow = (p.brandDomain || '').toLowerCase().trim();
        const pWebDomLow = extractCleanDomain(p.website || '').toLowerCase().trim();
        const pNameLow = (p.name || '').toLowerCase().trim();

        return (
          pIdLow === searchIdLow ||
          pDomLow === searchIdLow ||
          (pWebDomLow && pWebDomLow === searchIdLow) ||
          (pNameLow && pNameLow === searchIdLow)
        );
      }
    );
    if (!found) {
      if (searchId === "sample" || searchId === "sample/") {
        found = {
          id: "sample",
          name: "Colony Clothing (Sample)",
          brandDomain: "colonyclothing.net",
          category: "Luxury Fashion & Lifestyle",
          categoryType: "shopping",
          address: "73 Circular Road, #01-01, Singapore 049427",
          city: "Singapore",
          country: "Singapore",
          rating: 4.9,
          totalReviews: 8,
          ratingDistribution: { stars5: 7, stars4: 1, stars3: 0, stars2: 0, stars1: 0 },
          photos: [
            "/api/brand-banner/colonyclothing.net"
          ],
          openingHours: "Mon-Sat: 11:00 AM - 8:00 PM, Sun: Closed",
          isOpen: true,
          phone: "+65 6222 2556",
          website: "https://colonyclothing.net",
          priceRange: "$$$$",
          description: "Colony Clothing is a premier luxury menswear destination combining bespoke British tailoring with contemporary Japanese minimalism. Verified sample profile showcasing streamlined layout, unified contact card, and uncluttered action buttons.",
          bannerUrl: "/api/brand-banner/colonyclothing.net",
          logoUrl: "https://colonyclothing.net/favicon.ico",
          lat: 1.2862,
          lng: 103.8492,
          avatarUrl: "https://colonyclothing.net/favicon.ico",
          plusCode: "",
          popularKeywords: ["menswear", "tailoring", "bespoke", "japan"],
          amenities: ["Wheelchair accessible", "Private Fitting", "Bespoke Tailoring"],
          topDishes: [],
          isClaimed: false,
          isSavedToProfile: false,
          isSynthetic: true
        } as unknown as Place;
      } else {
        const matchingVideo = videos.find(
          (v) => {
            if (cleanSearchDomain) {
              const vDomain = extractCleanDomain(v.placeWebsite || v.placeId || v.placeName);
              if (vDomain) return vDomain.toLowerCase() === cleanSearchDomain.toLowerCase();
            }
            return v.placeId === searchId || v.id === searchId || (v.placeName && v.placeName.toLowerCase() === searchId.toLowerCase());
          }
        );
        if (matchingVideo) {
          found = synthesizePlaceFromReview(matchingVideo, places);
        } else {
          const domain = extractCleanDomain(searchId);
          const isRealDomain = isValidDomainUrl(domain);
          found = {
            id: searchId,
            name: isRealDomain ? formatBusinessName(domain) : searchId,
            brandDomain: isRealDomain ? domain : undefined,
            category: isRealDomain ? "Verified Business" : "Local Business",
            categoryType: "all",
            address: "",
            city: "",
            country: "",
            rating: 5.0,
            totalReviews: 0,
            ratingDistribution: { stars5: 0, stars4: 0, stars3: 0, stars2: 0, stars1: 0 },
            photos: (isRealDomain && (KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`])) ? [KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`]] : [],
            openingHours: "",
            isOpen: undefined,
            phone: "",
            website: isRealDomain ? `https://${domain}` : "",
            priceRange: "N/A",
            plusCode: "",
            description: "",
            popularKeywords: [],
            amenities: [],
            topDishes: [],
            lat: 0,
            lng: 0,
            bannerUrl: (isRealDomain && (KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`])) ? (KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`]) : "",
            ogImage: (isRealDomain && (KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`])) ? (KNOWN_BRAND_BANNERS[domain] || KNOWN_BRAND_BANNERS[`www.${domain}`]) : "",
            avatarUrl: (isRealDomain && (KNOWN_BRAND_LOGOS[domain] || KNOWN_BRAND_LOGOS[`www.${domain}`])) ? (KNOWN_BRAND_LOGOS[domain] || KNOWN_BRAND_LOGOS[`www.${domain}`]) : "",
            logoUrl: (isRealDomain && (KNOWN_BRAND_LOGOS[domain] || KNOWN_BRAND_LOGOS[`www.${domain}`])) ? (KNOWN_BRAND_LOGOS[domain] || KNOWN_BRAND_LOGOS[`www.${domain}`]) : "",
            isSavedToProfile: true,
            isSkeleton: true,
            isSynthetic: true
          } as Place;
        }
      }
    }

    if (found) {
      const foundDomain = extractCleanDomain(found.brandDomain || found.website || found.id || found.name);
      
      // Only match reviews that strictly belong to THIS exact place or domain
      const matchingVideoWithName = videos.find(
        (v) => {
          const vDomain = extractCleanDomain(v.placeWebsite || (v.placeId?.includes(".") ? v.placeId : "") || (v.placeName?.includes(".") ? v.placeName : ""));
          if (foundDomain && vDomain) {
            return foundDomain.toLowerCase() === vDomain.toLowerCase();
          }
          return v.placeId === found!.id;
        }
      );
      if (matchingVideoWithName?.placeName) {
        const candidateName = formatBusinessName(matchingVideoWithName.placeName, foundDomain, undefined, { fromWebsite: true, fallbackText: found.description });
        const isCurrentNameBad = !found.name ||
          found.name.toLowerCase() === (found.id || "").toLowerCase() ||
          found.name.toLowerCase() === (found.brandDomain || "").toLowerCase() ||
          found.name.includes(".") ||
          !found.name.includes(" ") ||
          isFalseSplitOfDomain(found.name, foundDomain) ||
          isFalseSplitAgainstText(found.name, found.description, foundDomain) ||
          found.name.toLowerCase() === "website";
        if (candidateName && !isFalseSplitOfDomain(candidateName, foundDomain) && (isCurrentNameBad || !found.name)) {
          found = {
            ...found,
            name: candidateName
          };
        }
      }

      const matchingVideoWithBanner = videos.find(
        (v) => {
          const vDomain = extractCleanDomain(v.placeWebsite || (v.placeId?.includes(".") ? v.placeId : "") || (v.placeName?.includes(".") ? v.placeName : ""));
          const matches = foundDomain && vDomain ? foundDomain.toLowerCase() === vDomain.toLowerCase() : v.placeId === found!.id;
          return matches && Boolean((v as any).placeBannerUrl || (v as any).bannerUrl || (v as any).ogImage || v.placeWebsite);
        }
      );
      const reviewDomain = extractCleanDomain(found.brandDomain || matchingVideoWithBanner?.placeWebsite || found.website || found.id);
      const reviewWebsite = matchingVideoWithBanner?.placeWebsite || (reviewDomain && reviewDomain.includes(".") ? `https://${reviewDomain}` : "");
      const currentWebsite = found.website && found.website.trim() !== "" && !found.website.includes("maps.google.com") ? found.website : "";
      const effectiveWeb = currentWebsite || reviewWebsite;

      if (matchingVideoWithBanner || (!found.website && effectiveWeb)) {
        const banner = (matchingVideoWithBanner as any)?.placeBannerUrl || (matchingVideoWithBanner as any)?.bannerUrl || (matchingVideoWithBanner as any)?.ogImage;
        const logo = matchingVideoWithBanner?.placeLogoUrl;
        found = {
          ...found,
          bannerUrl: found.bannerUrl || banner || "",
          ogImage: found.ogImage || banner || "",
          logoUrl: found.logoUrl || logo || "",
          avatarUrl: found.avatarUrl || logo || "",
          website: effectiveWeb || found.website || "",
          brandDomain: found.brandDomain || (reviewDomain && reviewDomain.includes(".") ? reviewDomain : undefined),
          photos: found.photos && found.photos.length > 0 ? found.photos : (banner ? [banner] : [])
        };
      }

      const isYoouz = found.id === 'yoouz.com' || (found.name && found.name.toLowerCase() === 'yoouz') || found.brandDomain === 'yoouz.com' || (found.website && found.website.includes('yoouz.com'));
      if (isYoouz) {
        found = {
          ...found,
          address: '',
          city: '',
          country: '',
          lat: 0,
          lng: 0,
        };
      }
    }

    return found;
  }, [places, selectedPlaceIdForDrawer, videos]);

  // When selectedPlaceIdForDrawer is active, dynamically fetch full rich metadata from database if not present or missing banner/description
  useEffect(() => {
    if (!selectedPlaceIdForDrawer) return;
    const cleanId = selectedPlaceIdForDrawer.trim();
    if (!cleanId) return;

    fetch(`/api/nosql/places/${encodeURIComponent(cleanId)}`)
      .then(res => res.ok ? res.json() : null)
      .then(fetchedPlace => {
        const hasCoreMedia = Boolean(
          fetchedPlace &&
          fetchedPlace.id &&
          fetchedPlace.bannerUrl &&
          !fetchedPlace.bannerUrl.includes('placeholder') &&
          fetchedPlace.logoUrl &&
          fetchedPlace.logoUrl !== fetchedPlace.bannerUrl &&
          fetchedPlace.logoUrl !== fetchedPlace.ogImage &&
          !isFaviconUrl(fetchedPlace.logoUrl) &&
          !fetchedPlace.logoUrl.includes('/api/favicon') &&
          !isWhiteOrInvertedLogo(fetchedPlace.logoUrl)
        );

        if (fetchedPlace && fetchedPlace.id) {
          const isYoouz = fetchedPlace.id === 'yoouz.com' || (fetchedPlace.name && fetchedPlace.name.toLowerCase() === 'yoouz') || fetchedPlace.brandDomain === 'yoouz.com' || (fetchedPlace.website && fetchedPlace.website.includes('yoouz.com'));
          if (isYoouz) {
            fetchedPlace.address = '';
            fetchedPlace.city = '';
            fetchedPlace.country = '';
            fetchedPlace.lat = 0;
            fetchedPlace.lng = 0;
          }
          setPlaces(prev => {
            const exists = prev.some(p => p.id === fetchedPlace.id);
            if (exists) {
              return prev.map(p => {
                if (p.id !== fetchedPlace.id) return p;
                const keepExistingName = p.name &&
                  !isDomainStemName(p.name, fetchedPlace.id) &&
                  !isDomainDerivedGuess(p.name, fetchedPlace.id) &&
                  !isFalseSplitOfDomain(p.name, fetchedPlace.id) &&
                  !isFalseSplitAgainstText(p.name, fetchedPlace.description || p.description, fetchedPlace.id) &&
                  (isDomainStemName(fetchedPlace.name, fetchedPlace.id) || isDomainDerivedGuess(fetchedPlace.name, fetchedPlace.id) || isFalseSplitOfDomain(fetchedPlace.name, fetchedPlace.id) || isFalseSplitAgainstText(fetchedPlace.name, fetchedPlace.description || p.description, fetchedPlace.id));
                const isFetchedLogoDistinct = Boolean(fetchedPlace.logoUrl && fetchedPlace.logoUrl !== fetchedPlace.bannerUrl && fetchedPlace.logoUrl !== p.bannerUrl && !isWhiteOrInvertedLogo(fetchedPlace.logoUrl) && !fetchedPlace.logoUrl.includes('/api/favicon'));
                const isExistingLogoDistinct = Boolean(p.logoUrl && p.logoUrl !== p.bannerUrl && p.logoUrl !== fetchedPlace.bannerUrl && !isWhiteOrInvertedLogo(p.logoUrl) && !p.logoUrl.includes('/api/favicon'));
                const cleanDomKey = (fetchedPlace.id || cleanId || "").toLowerCase().replace(/^www\./, "").trim();
                const knownBrandBanner = (cleanDomKey && (KNOWN_BRAND_BANNERS[cleanDomKey] || KNOWN_BRAND_BANNERS[`www.${cleanDomKey}`])) || "";
                return {
                  ...p,
                  ...fetchedPlace,
                  name: keepExistingName ? p.name : (fetchedPlace.name || p.name),
                  bannerUrl: ((fetchedPlace.bannerUrl && !isBadBanner(fetchedPlace.bannerUrl) && !fetchedPlace.bannerUrl.includes('/api/brand-banner')) ? fetchedPlace.bannerUrl : (knownBrandBanner || ((p.bannerUrl && !isBadBanner(p.bannerUrl) && !p.bannerUrl.includes('/api/brand-banner')) ? p.bannerUrl : (fetchedPlace.bannerUrl || p.bannerUrl || (cleanDomKey && cleanDomKey.includes('.') ? `/api/brand-banner/${encodeURIComponent(cleanDomKey)}` : ""))))),
                  logoUrl: isFetchedLogoDistinct ? fetchedPlace.logoUrl : (isExistingLogoDistinct ? p.logoUrl : ((fetchedPlace.logoUrl && fetchedPlace.logoUrl !== fetchedPlace.bannerUrl) ? fetchedPlace.logoUrl : ((p.logoUrl && p.logoUrl !== p.bannerUrl) ? p.logoUrl : (getCleanLogoUrl(null, cleanDomKey) || ""))))
                };
              });
            }
            return [fetchedPlace, ...prev];
          });
        }

        const hasStemName = !fetchedPlace?.name ||
          isWafOrBlockTitle(fetchedPlace.name, cleanId) ||
          isWafOrBlockDescription(fetchedPlace.description) ||
          isLoginOrPortalUrl(fetchedPlace.website) ||
          isDomainStemName(fetchedPlace.name, cleanId) ||
          isDomainDerivedGuess(fetchedPlace.name, cleanId) ||
          isFalseSplitOfDomain(fetchedPlace.name, cleanId) ||
          isFalseSplitAgainstText(fetchedPlace.name, fetchedPlace.description, cleanId);

        if (!hasCoreMedia || hasStemName || !isValidDomainUrl(cleanId)) {
          // If not in database or missing rich banner/contact data or stem/false-split/WAF name or non-domain query, enrich immediately from /api/url-metadata
          const validFetchedWeb = fetchedPlace?.website && isValidDomainUrl(fetchedPlace.website) && !isLoginOrPortalUrl(fetchedPlace.website) ? fetchedPlace.website : "";
          const validFetchedDom = fetchedPlace?.brandDomain && isValidDomainUrl(fetchedPlace.brandDomain) ? fetchedPlace.brandDomain : "";
          const targetDomainOrUrl = validFetchedWeb || validFetchedDom || (isValidDomainUrl(cleanId) ? cleanId : "");
          const safeHint = ((fetchedPlace as any)?.selectedName && !isWafOrBlockTitle((fetchedPlace as any).selectedName, cleanId))
            ? `&hintName=${encodeURIComponent(String((fetchedPlace as any).selectedName).trim())}`
            : "";
          const metadataEndpoint = targetDomainOrUrl
            ? `/api/url-metadata?url=${encodeURIComponent(targetDomainOrUrl)}${safeHint}`
            : `/api/url-metadata?q=${encodeURIComponent((fetchedPlace && !isWafOrBlockTitle(fetchedPlace.name, cleanId) && fetchedPlace.name) || cleanId)}${safeHint}`;

          fetch(metadataEndpoint)
            .then(r => r.ok ? r.json() : null)
            .then(metaData => {
              if (metaData && (metaData.title || metaData.domain)) {
                const isValidLogo = (l?: string | null): boolean => {
                  if (!l || typeof l !== "string") return false;
                  if (l.startsWith("data:;") || l.includes("brandfetch.io") || isFaviconUrl(l) || l.includes("/api/favicon") || isWhiteOrInvertedLogo(l)) return false;
                  return true;
                };
                const existingValidLogo = fetchedPlace?.logoUrl && fetchedPlace.logoUrl !== fetchedPlace.bannerUrl && fetchedPlace.logoUrl !== fetchedPlace.ogImage && !fetchedPlace.logoUrl.includes('tap/0.png') && !fetchedPlace.logoUrl.startsWith('data:;') && !isFaviconUrl(fetchedPlace.logoUrl) && !fetchedPlace.logoUrl.includes('/api/favicon') && !isWhiteOrInvertedLogo(fetchedPlace.logoUrl) ? fetchedPlace.logoUrl : null;
                const resolvedDom = (metaData.domain && isValidDomainUrl(metaData.domain)) ? extractCleanDomain(metaData.domain) : (isValidDomainUrl(cleanId) ? extractCleanDomain(cleanId) : "");
                const mergedDescText = (!isWafOrBlockDescription(metaData.description) ? metaData.description : "") || (!isWafOrBlockDescription(fetchedPlace?.description) ? fetchedPlace?.description : "");
                const validSelected = ((fetchedPlace as any)?.selectedName && !isWafOrBlockTitle((fetchedPlace as any).selectedName, resolvedDom || cleanId) && !isDomainStemName((fetchedPlace as any).selectedName, resolvedDom || cleanId) && !isDomainDerivedGuess((fetchedPlace as any).selectedName, resolvedDom || cleanId) && !isFalseSplitOfDomain((fetchedPlace as any).selectedName, resolvedDom || cleanId) && !isFalseSplitAgainstText((fetchedPlace as any).selectedName, mergedDescText, resolvedDom || cleanId)) ? (fetchedPlace as any).selectedName : "";
                const officialName = (cleanId && KNOWN_OFFICIAL_NAMES[cleanId]) || (resolvedDom && KNOWN_OFFICIAL_NAMES[resolvedDom]) || validSelected;
                const safeMetaSite = metaData.siteName && !isWafOrBlockTitle(metaData.siteName, resolvedDom || cleanId) ? metaData.siteName : "";
                const safeMetaTitle = metaData.title && !isWafOrBlockTitle(metaData.title, resolvedDom || cleanId) ? metaData.title : "";
                const officialMetaSpelling = extractOfficialBrandSpellingFromText([safeMetaSite, safeMetaTitle, mergedDescText].filter(Boolean).join(" | "), resolvedDom || cleanId);
                const rawMetaBrand = (safeMetaSite && !isDomainStemName(safeMetaSite, resolvedDom || cleanId) && !isDomainDerivedGuess(safeMetaSite, resolvedDom || cleanId) && !isFalseSplitOfDomain(safeMetaSite, resolvedDom || cleanId))
                  ? safeMetaSite
                  : (safeMetaTitle && !isDomainStemName(safeMetaTitle, resolvedDom || cleanId) && !isDomainDerivedGuess(safeMetaTitle, resolvedDom || cleanId) && !isFalseSplitOfDomain(safeMetaTitle, resolvedDom || cleanId) ? safeMetaTitle : (safeMetaSite || safeMetaTitle));
                const descBrand = extractBrandFromDescription(mergedDescText, resolvedDom || cleanId);
                const camelBrand = extractCamelCaseBrandFromText(mergedDescText, resolvedDom || cleanId);
                const mergedMeta = rawMetaBrand && officialMetaSpelling
                  ? (() => {
                      const firstSeg = rawMetaBrand.split(/\s*(?:\||│|｜|—|–|•|·|:\s+|\s+-\s+)\s*/)[0].trim();
                      const rawCompact = firstSeg.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
                      const brandCompact = officialMetaSpelling.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
                      if (rawCompact && brandCompact && rawCompact.length > brandCompact.length && firstSeg.split(/\s+/).length >= 2 && firstSeg.split(/\s+/).length <= 7) {
                        return firstSeg;
                      }
                      return officialMetaSpelling;
                    })()
                  : officialMetaSpelling;
                const formattedMeta = formatBusinessName(mergedMeta || rawMetaBrand, resolvedDom || cleanId, undefined, { fromWebsite: true, fallbackText: mergedDescText });
                const resolvedCleanMetaName = (mergedMeta && !isDomainStemName(mergedMeta, resolvedDom || cleanId) && !isFalseSplitOfDomain(mergedMeta, resolvedDom || cleanId))
                  ? (formattedMeta || mergedMeta)
                  : ((formattedMeta && !isDomainStemName(formattedMeta, resolvedDom || cleanId) && !isDomainDerivedGuess(formattedMeta, resolvedDom || cleanId) && !isFalseSplitOfDomain(formattedMeta, resolvedDom || cleanId))
                    ? formattedMeta
                    : (descBrand && (isDomainStemName(rawMetaBrand, resolvedDom || cleanId) || isDomainDerivedGuess(rawMetaBrand, resolvedDom || cleanId) || /[\p{Ll}][\p{Lu}]/u.test(descBrand)))
                    ? descBrand
                    : (camelBrand && (isDomainStemName(rawMetaBrand, resolvedDom || cleanId) || isDomainDerivedGuess(rawMetaBrand, resolvedDom || cleanId)))
                    ? camelBrand
                    : (formattedMeta || descBrand || camelBrand || cleanId));
                const isFetchedNameSearchQuery = Boolean(
                  fetchedPlace?.name && (
                    /\s+in\s+/i.test(fetchedPlace.name) ||
                    fetchedPlace.name.toLowerCase() === cleanId.toLowerCase() ||
                    isDomainStemName(fetchedPlace.name, resolvedDom || cleanId) ||
                    isDomainDerivedGuess(fetchedPlace.name, resolvedDom || cleanId) ||
                    isFalseSplitOfDomain(fetchedPlace.name, resolvedDom || cleanId) ||
                    isFalseSplitAgainstText(fetchedPlace.name, mergedDescText, resolvedDom || cleanId) ||
                    (!fetchedPlace.name.trim().includes(" ") && resolvedCleanMetaName && resolvedCleanMetaName.trim().includes(" "))
                  )
                );
                const preservedName = officialName
                  || officialMetaSpelling
                  || (resolvedCleanMetaName && !isDomainDerivedGuess(resolvedCleanMetaName, resolvedDom || cleanId) ? resolvedCleanMetaName : "")
                  || (fetchedPlace?.name && !isGenericPlaceName(fetchedPlace.name) && !isFetchedNameSearchQuery ? formatBusinessName(fetchedPlace.name, resolvedDom || cleanId, undefined, { fromWebsite: true, fallbackText: mergedDescText }) : resolvedCleanMetaName);
                const cleanBanner = (url?: string | null): string => {
                  if (!url || typeof url !== "string") return "";
                  const u = url.toLowerCase();
                  if (u.includes("unsplash.com") || u.includes("placeholder") || u.includes("injury-lawyer.jpg")) return "";
                  return url;
                };
                const isGoodPhoto = (u?: string | null) => Boolean(u && !isBadBanner(u) && !u.includes("/api/brand-banner"));
                const cleanDomainLookup = (resolvedDom || cleanId || "").toLowerCase().replace(/^www\./, "").trim();
                const knownBrandBanner = (cleanDomainLookup && (KNOWN_BRAND_BANNERS[cleanDomainLookup] || KNOWN_BRAND_BANNERS[`www.${cleanDomainLookup}`])) || "";
                const canonicalId = (resolvedDom || cleanId).toLowerCase().trim();
                const existingGoodBanner = isGoodPhoto(cleanBanner(fetchedPlace?.bannerUrl))
                  ? cleanBanner(fetchedPlace?.bannerUrl)
                  : (isGoodPhoto(cleanBanner(fetchedPlace?.ogImage)) ? cleanBanner(fetchedPlace?.ogImage) : "");
                const effectiveBannerCandidate = existingGoodBanner
                  || knownBrandBanner
                  || (isGoodPhoto(metaData.image) ? metaData.image : "")
                  || (canonicalId.includes(".") ? `/api/brand-banner/${encodeURIComponent(canonicalId)}` : "");
                const effectiveLogoCandidate = (existingValidLogo && !isWhiteOrInvertedLogo(existingValidLogo))
                  ? existingValidLogo
                  : ((isValidLogo(metaData.logo) && metaData.logo !== effectiveBannerCandidate)
                    ? metaData.logo
                    : (resolvedDom ? (getCleanLogoUrl(null, resolvedDom, effectiveBannerCandidate) || `/api/favicon/${encodeURIComponent(resolvedDom)}`) : ""));
                const isCanonicalValidDomain = isValidDomainUrl(canonicalId);
                const enriched: Place = {
                  id: canonicalId,
                  name: preservedName,
                  category: (metaData.category && metaData.category !== "Website") ? metaData.category : (fetchedPlace?.category || "Website"),
                  categoryType: "all",
                  address: metaData.address || (fetchedPlace?.address && !/\b\d+\s*reviews?\b/i.test(fetchedPlace.address) ? fetchedPlace.address : ""),
                  city: (metaData.city && metaData.city !== "Online") ? metaData.city : (fetchedPlace?.city || "Online"),
                  country: metaData.country || fetchedPlace?.country || "",
                  lat: metaData.lat || fetchedPlace?.lat || 0,
                  lng: metaData.lng || fetchedPlace?.lng || 0,
                  rating: fetchedPlace?.rating || 0,
                  totalReviews: fetchedPlace?.totalReviews !== undefined ? fetchedPlace.totalReviews : 0,
                  ratingDistribution: fetchedPlace?.ratingDistribution || { stars5: 0, stars4: 0, stars3: 0, stars2: 0, stars1: 0 },
                  avatarUrl: effectiveLogoCandidate,
                  logoUrl: effectiveLogoCandidate,
                  bannerUrl: effectiveBannerCandidate,
                  ogImage: effectiveBannerCandidate,
                  photos: fetchedPlace?.photos && fetchedPlace.photos.length > 0 ? fetchedPlace.photos : (effectiveBannerCandidate ? [effectiveBannerCandidate] : []),
                  openingHours: metaData.openingHours || fetchedPlace?.openingHours || metaData.hours || "",
                  isOpen: true,
                  phone: metaData.phone || fetchedPlace?.phone || "",
                  email: metaData.email || fetchedPlace?.email || "",
                  website: metaData.url || validFetchedWeb || (isCanonicalValidDomain ? `https://${canonicalId}` : ""),
                  priceRange: "N/A",
                  plusCode: "",
                  description: metaData.description || fetchedPlace?.description || "",
                  popularKeywords: [],
                  amenities: [],
                  topDishes: [],
                  locations: (metaData.locations && metaData.locations.length > 0) ? metaData.locations : (fetchedPlace?.locations || []),
                  brandDomain: isCanonicalValidDomain ? canonicalId : undefined
                };
                setPlaces(prev => {
                  const filtered = (canonicalId !== cleanId && isCanonicalValidDomain)
                    ? prev.filter(p => p.id !== cleanId)
                    : prev;
                  const exists = filtered.some(p => p.id === canonicalId);
                  if (exists) {
                    return filtered.map(p => p.id === canonicalId ? { ...p, ...enriched, id: canonicalId } : p);
                  }
                  return [enriched, ...filtered];
                });

                // Persist enriched place ONLY if canonicalId is a valid domain
                if (isCanonicalValidDomain) {
                  try {
                    fetch(`/api/nosql/places/${encodeURIComponent(canonicalId)}`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ data: enriched, merge: true })
                    }).catch(() => {});
                  } catch(e) {}
                }

                // If cleanId was a non-domain search phrase, delete the corrupted record and redirect to canonicalId
                if (canonicalId && canonicalId !== cleanId && isCanonicalValidDomain) {
                  if (!isValidDomainUrl(cleanId)) {
                    fetch(`/api/nosql/places/${encodeURIComponent(cleanId)}`, { method: "DELETE" }).catch(() => {});
                  }
                  setSelectedPlaceIdForDrawer(canonicalId);
                  try {
                    const cleanPath = buildLocalizedPath(`/reviews/${encodeURIComponent(canonicalId)}`, language);
                    if (window.location.pathname !== cleanPath) {
                      window.history.replaceState(null, "", cleanPath);
                    }
                  } catch(e) {}
                }
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [selectedPlaceIdForDrawer]);

  // Fullscreen Feed Context for TikTok-style scroll through specific Creator or Business videos
  const [fullscreenFeedContext, setFullscreenFeedContext] = useState<{
    type: "creator" | "place" | "profile";
    id?: string;
    title: string;
    authorData?: VideoAuthor | null;
    placeData?: Place | null;
  } | null>(null);

  // Determine if in Business/Place view or Creator view
  const isPlaceView = Boolean(selectedPlaceIdForDrawer && drawerPlace);
  const isCreatorView = Boolean(selectedAuthorForDrawer);

  const currentFeedContextKey = useMemo(() => {
    if (isPlaceView) return "feed_watching_place";
    if (isCreatorView) return `creator_${selectedAuthorForDrawer?.name || selectedAuthorForDrawer?.name}`;
    if (fullscreenFeedContext) return `fullscreen_${fullscreenFeedContext.type}_${fullscreenFeedContext.id}`;
    return `section_${activeSection}_${activeSubTab}`;
  }, [isPlaceView, isCreatorView, selectedAuthorForDrawer, fullscreenFeedContext, activeSection, activeSubTab]);

  const userVideos = useMemo(() => {
    let filtered = videos;
    if (!currentUser) {
      // If user isn't explicitly signed in, show reviews created in this session or marked 'me'
      filtered = videos.filter((v) => v.author?.name === "me" || v.userId === "me" || v.id.startsWith("rev-"));
    } else {
      filtered = videos.filter((v) => {
        // Robust author match using placeUtils
        if (isAuthorMatch(v, currentUser)) return true;
        // Author handle = "me"
        if (v.author?.name === "me" || v.userId === "me") return true;
        // User recorded video review check
        if (v.id.startsWith("rev-")) return true;
        return false;
      });
    }

    // Apply Profile Filters
    if (profileVideoFilter !== "all") {
      filtered = filtered.filter(v => Math.round(v.rating) === profileVideoFilter);
    }

    // Apply Profile Sort
    return [...filtered].sort((a, b) => {
      if (profileVideoSort === "highest") {
        return (b.rating || 5) - (a.rating || 5) || (getReviewTime(b) - getReviewTime(a));
      }
      return getReviewTime(b) - getReviewTime(a);
    });
  }, [videos, currentUser, profileVideoSort, profileVideoFilter]);

  // Active Feed Videos (Filtered by Fullscreen Context or Drawer state if active, otherwise Home feed)
  const activeFeedVideos = useMemo(() => {
    // Filter out hidden/blocked videos and deactivated users, strictly matching Homepage canonical latest-first order
    const visibleVideos = sortReviewsCanonicalLatestFirst(
      videos.filter((v) => !hiddenVideoIds.includes(v.id) && !isUserDeactivated(v.author || v.userId || v.authorName)),
      (v) => v.id,
      (v) => getReviewTime(v)
    );

    if (embedTargetId) {
      const cleanSlug = embedTargetId.toLowerCase().trim();
      const isYoouz = cleanSlug === "yoouz.com" || cleanSlug === "yoouz";

      // 1. Resolve specific video if embedTargetId matches a specific video ID directly
      const specificVideo = visibleVideos.find((v) => v && (v.id === embedTargetId || v.id.toLowerCase() === cleanSlug)) || null;

      // 2. Resolve matching videos for the place/business
      const matched = visibleVideos.filter((v) => {
        if (!v) return false;
        if (isYoouz) {
          return (
            v.placeId === "yoouz.com" ||
            v.placeId === "place-custom-yoouz-com" ||
            v.placeId === "place-custom" ||
            (v.placeName && v.placeName.toLowerCase().includes("yoouz"))
          );
        }
        const vSlug = getPlaceSlug(v.placeId || v.placeName);
        return (
          vSlug === cleanSlug ||
          v.placeId === cleanSlug ||
          (v.placeName && v.placeName.toLowerCase().trim() === cleanSlug)
        );
      });

      let result = matched;
      if (specificVideo) {
        result = [specificVideo, ...matched.filter((v) => v.id !== specificVideo.id)];
      }

      if (result.length > 0) {
        return result;
      }
      if (specificVideo) {
        return [specificVideo];
      }
      return [];
    }

    if (fullscreenFeedContext) {
      if (fullscreenFeedContext.type === "creator" && fullscreenFeedContext.authorData) {
        return visibleVideos.filter(v => isAuthorMatch(v, fullscreenFeedContext.authorData!));
      }
      if (fullscreenFeedContext.type === "place" && (fullscreenFeedContext.placeData || fullscreenFeedContext.id)) {
        const pObj = fullscreenFeedContext.placeData || places.find(pl => pl.id === fullscreenFeedContext.id || pl.name === fullscreenFeedContext.id) || fullscreenFeedContext.id;
        return visibleVideos.filter(v => isPlaceReviewMatch(v, pObj));
      }
      if (fullscreenFeedContext.type === "profile") {
        return userVideos;
      }
    }

    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;

    // Priority 1: Place Drawer context (business profile open on desktop/mobile)
    if (isPlaceView && drawerPlace) {
      return visibleVideos.filter(v => isPlaceReviewMatch(v, drawerPlace));
    }

    // Priority 2: Creator Drawer context (creator profile open on desktop/mobile)
    if (isCreatorView && selectedAuthorForDrawer) {
      return visibleVideos.filter(v => isAuthorMatch(v, selectedAuthorForDrawer));
    }

    // Priority 3: User Profile context
    if (activeSection === "profile") {
      return userVideos;
    }

    // Priority 4: Standard Home feed sub-tabs
    if (activeSubTab === "following") {
      const followed = visibleVideos.filter((v) => v.author.isFollowed || v.feedCategory === "following");
      return followed.length > 0 ? followed : (visibleVideos.length > 0 ? visibleVideos : videos);
    }

    // Emergency Fallback: If in standard home feed and all items are filtered/hidden, show non-deactivated
    if (!isPlaceView && !isCreatorView && !fullscreenFeedContext && activeSection === "home" && visibleVideos.length === 0 && videos.length > 0) {
      const nonDeactivated = videos.filter((v) => !isUserDeactivated(v.author || v.userId || v.authorName));
      return nonDeactivated;
    }

    return visibleVideos;
  }, [videos, activeSubTab, hiddenVideoIds, fullscreenFeedContext, isPlaceView, drawerPlace, isCreatorView, selectedAuthorForDrawer, activeSection, userVideos, embedTargetId]);

  // Keep drawerPlace strictly authoritative when a specific business profile is selected (selectedPlaceIdForDrawer).
  // Only synthesize from the active video when watching the general feed without an explicit place drawer open.
  const activeDrawerPlace = useMemo(() => {
    if (selectedPlaceIdForDrawer && drawerPlace) {
      return drawerPlace;
    }
    if (isWatchingVideo && activeFeedVideos && activeFeedVideos[currentVideoIndex]) {
      const currentVid = activeFeedVideos[currentVideoIndex];
      const match = places.find(p => isPlaceReviewMatch(currentVid, p));
      if (match) return match;
      return synthesizePlaceFromReview(currentVid, places);
    }
    return drawerPlace;
  }, [selectedPlaceIdForDrawer, isWatchingVideo, activeFeedVideos, currentVideoIndex, places, drawerPlace]);

  const displayedDrawerPlaceName = useMemo(() => {
    const targetPlace = activeDrawerPlace || drawerPlace;
    if (!targetPlace) return undefined;
    const dom = (targetPlace.brandDomain || targetPlace.id || "").toLowerCase().replace(/^www\./, "");
    if (KNOWN_OFFICIAL_NAMES[dom]) return KNOWN_OFFICIAL_NAMES[dom];
    if ((targetPlace as any).selectedName && !isDomainStemName((targetPlace as any).selectedName, dom) && !isDomainDerivedGuess((targetPlace as any).selectedName, dom) && !isFalseSplitOfDomain((targetPlace as any).selectedName, dom) && !isFalseSplitAgainstText((targetPlace as any).selectedName, targetPlace.description, dom)) {
      return (targetPlace as any).selectedName;
    }
    const officialBrand = extractOfficialBrandSpellingFromText(targetPlace.description, dom);
    const descBrand = extractBrandFromDescription(targetPlace.description, dom);
    const camelBrand = extractCamelCaseBrandFromText(targetPlace.description, dom);
    const isPlaceFalseSplit = Boolean(targetPlace.name && (isFalseSplitOfDomain(targetPlace.name, dom) || isFalseSplitAgainstText(targetPlace.name, targetPlace.description, dom)));
    if (officialBrand && (isDomainStemName(targetPlace.name, dom) || isDomainDerivedGuess(targetPlace.name, dom) || isPlaceFalseSplit || !/[\p{Ll}][\p{Lu}]/u.test(targetPlace.name || ""))) {
      return officialBrand;
    }
    if (descBrand && (isDomainStemName(targetPlace.name, dom) || isDomainDerivedGuess(targetPlace.name, dom) || isPlaceFalseSplit || (/[\p{Ll}][\p{Lu}]/u.test(descBrand) && !/[\p{Ll}][\p{Lu}]/u.test(targetPlace.name || "")))) {
      return descBrand;
    }
    if (camelBrand && (isDomainStemName(targetPlace.name, dom) || isDomainDerivedGuess(targetPlace.name, dom) || isPlaceFalseSplit || !/[\p{Ll}][\p{Lu}]/u.test(targetPlace.name || ""))) {
      return camelBrand;
    }
    if (targetPlace.name && !isGenericPlaceName(targetPlace.name) && !targetPlace.name.includes(".com") && !isDomainStemName(targetPlace.name, dom) && !isPlaceFalseSplit) {
      const pLower = targetPlace.name.toLowerCase().trim();
      if (KNOWN_OFFICIAL_NAMES[pLower]) return KNOWN_OFFICIAL_NAMES[pLower];
      const formattedCurrent = formatBusinessName(targetPlace.name, dom, undefined, { fromWebsite: true, fallbackText: targetPlace.description });
      if (formattedCurrent && !isDomainDerivedGuess(formattedCurrent, dom)) return formattedCurrent;
      return targetPlace.name;
    }
    if (officialBrand) return officialBrand;
    if (descBrand) return descBrand;
    if (camelBrand) return camelBrand;
    const formatted = formatBusinessName(targetPlace.name || targetPlace.id, dom, undefined, { fromWebsite: Boolean(targetPlace.name && !targetPlace.name.includes(".")), fallbackText: targetPlace.description });
    return formatted || targetPlace.name || targetPlace.id;
  }, [activeDrawerPlace, drawerPlace]);

  // Real-time URL and Meta Title synchronization during feed scrolling and section transitions
  useEffect(() => {
    try {
      if (isPitchRoute) {
        document.title = "Investor Memorandum | Yoouz";
        if (window.location.pathname !== "/pitch") {
          try {
            window.history.replaceState({}, "", "/pitch");
          } catch (e) {}
        }
        return;
      }
      if (embedTargetId) return;

      let path = "/";
      let title = "Yoouz - Real Photos. Real Proof. | Live Photo Reviews";

      // Current active review in the feed
      const currentVid = activeFeedVideos[currentVideoIndex] || null;
      if (pendingVideoId && (!currentVid || currentVid.id !== pendingVideoId)) {
        return;
      }
      if (pendingCreatorSlug && !selectedAuthorForDrawer) {
        return;
      }

      let metaDesc = "A picture is worth a thousand words. Live camera photo reviews and 1–5 whole-star ratings with zero fake uploads on Yoouz.";

      // Hierarchy of URL synchronization:
      if (isWatchingVideo && !isPlaceView && !isCreatorView && currentVid) {
        const domainSlug = getPlaceSlug(currentVid.placeWebsite || currentVid.placeId || currentVid.placeName || currentVid);
        path = `/reviews/${domainSlug}/${currentVid.id}`;
        const authorName = currentVid.author?.name || (currentVid as any)?.authorName || "Community Member";
        const placeName = formatBusinessName(currentVid.placeName || domainSlug, domainSlug, undefined, { fromWebsite: Boolean(currentVid.placeName) });
        const hasRealDom = domainSlug.includes(".") && !domainSlug.includes(" ");
        const domSuffix = hasRealDom && !placeName.toLowerCase().includes(domainSlug.toLowerCase()) ? ` (${domainSlug})` : "";
        const starVal = Math.min(5, Math.max(1, Math.round(Number(currentVid.rating || 5))));
        title = `${placeName}${domSuffix} – ${starVal}★ Real Photo Review by ${authorName} | Yoouz`;
        metaDesc = `See ${authorName}'s verified ${starVal}/5 live camera photo review of ${placeName}${domSuffix} on Yoouz. Real customer photo proof — zero fake uploads.`;
      } else if (isPlaceView && (activeDrawerPlace || drawerPlace)) {
        const p = activeDrawerPlace || drawerPlace;
        const slug = getPlaceSlug(p || selectedPlaceIdForDrawer);
        path = `/reviews/${slug}`;
        const pName = displayedDrawerPlaceName || p?.name || "Business";
        const hasRealDom = slug.includes(".") && !slug.includes(" ");
        const domSuffix = hasRealDom && !pName.toLowerCase().includes(slug.toLowerCase()) ? ` (${slug})` : "";
        const placeRevs = (videos || []).filter((v) => {
          const vSlug = getPlaceSlug(v.placeWebsite || v.placeId || v.placeName || v);
          return vSlug.toLowerCase() === slug.toLowerCase();
        });
        const revCount = placeRevs.length;
        const avgStr = revCount > 0
          ? (placeRevs.reduce((acc, r) => acc + Math.min(5, Math.max(1, Math.round(Number(r.rating || 5)))), 0) / revCount).toFixed(1)
          : "";
        title = revCount > 0
          ? `${pName}${domSuffix} – ${avgStr}★ Real Photo Reviews (${revCount}) | Yoouz`
          : `${pName}${domSuffix} – Real Customer Photo Reviews & Rating | Yoouz`;
        metaDesc = revCount > 0
          ? `See ${revCount} verified live camera customer photo ${revCount === 1 ? "review" : "reviews"} for ${pName}${domSuffix} (${avgStr}/5 stars) on Yoouz.`
          : `Browse or post the first 3-second live camera photo review for ${pName}${domSuffix} on Yoouz.`;
      } else if (selectedPlaceIdForDrawer) {
        const place = places.find(p => p.id === selectedPlaceIdForDrawer || extractCleanDomain(p.id) === extractCleanDomain(selectedPlaceIdForDrawer) || p.brandDomain === selectedPlaceIdForDrawer);
        const slug = getPlaceSlug(place || selectedPlaceIdForDrawer);
        path = `/reviews/${slug}`;
        const pName = place ? (displayedDrawerPlaceName || place.name) : formatBusinessName(slug, slug);
        const hasRealDom = slug.includes(".") && !slug.includes(" ");
        const domSuffix = hasRealDom && !pName.toLowerCase().includes(slug.toLowerCase()) ? ` (${slug})` : "";
        title = `${pName}${domSuffix} – Real Customer Photo Reviews & Rating | Yoouz`;
        metaDesc = `Discover verified live camera photo reviews and honest ratings for ${pName}${domSuffix} on Yoouz.`;
      } else if ((isCreatorView || selectedAuthorForDrawer) && selectedAuthorForDrawer) {
        const isOwnGuestPreview =
          selectedAuthorForDrawer.id === "guest_preview" ||
          selectedAuthorForDrawer.userId === "guest_preview";
        if (isOwnGuestPreview) {
          path = "/";
          title = "Yoouz - Real Photos. Real Proof. | Live Photo Reviews";
        } else {
          const cleanSlug = (selectedAuthorForDrawer.name || "reviewer")
            .toLowerCase()
            .trim()
            .replace(/^@+/, "")
            .replace(/^u\//i, "u_")
            .replace(/\s+/g, "-")
            .replace(/[^a-z0-9_-]/g, "")
            .replace(/-+/g, "-");
          path = `/@${cleanSlug}`;
          title = `${selectedAuthorForDrawer.name} (@${cleanSlug}) - Photo Reviews | Yoouz`;
        }
      } else if (isLegalModalOpen) {
        path = legalModalTab === "privacy" ? "/privacy" : "/terms";
        title = legalModalTab === "privacy" ? "Privacy Policy | Yoouz" : "Terms & Conditions | Yoouz";
      } else if (activeSection === "home") {
        path = "/";
        title = "Yoouz - Real Photos. Real Proof. | Live Photo Reviews";
      } else if (activeSection === "search") {
        path = "/search";
        title = "Search & Explore Real Photo Reviews | Yoouz";
      } else if (activeSection === "discover") {
        path = "/discover";
        title = "Discover Trending Places & Photo Reviews | Yoouz";
      } else if (activeSection === "business") {
        const bSlug = (() => {
          try {
            const saved = localStorage.getItem('copo_business_verified_session');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed) {
                const placeObj = (places || []).find(p => p.id === parsed.placeId);
                const s = getPlaceSlug(placeObj || parsed.placeName || parsed.domain || parsed.placeId);
                if (s && s !== 'portal') return s;
              }
            }
          } catch(e) {}
          return '';
        })();
        path = bSlug ? `/business/${bSlug}` : "/business";
        title = "Yoouz for Business - Verified Customer Photo Reviews & Feedback";
      } else if (activeSection === "following") {
        path = "/following";
        title = "Following Feed - Live Photo Reviews | Yoouz";
      } else if (activeSection === "bookmarks") {
        path = "/saved";
        title = "Saved Photo Reviews | Yoouz";
      } else if (activeSection === "messages") {
        path = "/messages";
        title = "Direct Messages | Yoouz";
      } else if (activeSection === "notifications") {
        path = "/notifications";
        title = "Notifications | Yoouz";
      } else if (activeSection === "more") {
        path = "/more";
        title = "Settings & Community | Yoouz";
      } else if (activeSection === "profile" && currentUser) {
        const cleanSlug = (currentUser.name || currentUser.name || currentUser.email?.split('@')[0] || "user")
          .toLowerCase()
          .trim()
          .replace(/^@+/, "")
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9_-]/g, "")
          .replace(/-+/g, "-");
        path = `/@${cleanSlug}`;
        title = `${currentUser.name || "My Profile"} | Yoouz`;
      } else {
        path = `/${activeSection}`;
        title = `${activeSection.charAt(0).toUpperCase() + activeSection.slice(1)} | Yoouz`;
      }

      // Update Document Meta Title, Description & Canonical URL for SEO / AEO / GEO
      document.title = title;
      try {
        const descEl = document.querySelector('meta[name="description"]');
        if (descEl) descEl.setAttribute("content", metaDesc);
        const ogTitleEl = document.querySelector('meta[property="og:title"]');
        if (ogTitleEl) ogTitleEl.setAttribute("content", title);
        const ogDescEl = document.querySelector('meta[property="og:description"]');
        if (ogDescEl) ogDescEl.setAttribute("content", metaDesc);
      } catch {}

      // Localize path with active language prefix
      const localizedPath = buildLocalizedPath(path, language);
      try {
        const canonicalEl = document.querySelector('link[rel="canonical"]');
        if (canonicalEl) {
          const origin = window.location.hostname.includes("yoouz.com") ? "https://www.yoouz.com" : window.location.origin;
          canonicalEl.setAttribute("href", `${origin}${localizedPath}`);
        }
      } catch {}

      // Update URL if it differs from current pathname
      if (window.location.pathname !== localizedPath) {
        const isCurrentlyVideo = 
          window.location.pathname.startsWith("/v/") || 
          window.location.pathname.includes("/video/") || 
          window.location.pathname.startsWith("/review/") || 
          window.location.pathname.startsWith("/reviews/");
        const isGoingToVideo = 
          localizedPath.startsWith("/v/") || 
          localizedPath.includes("/video/") || 
          localizedPath.startsWith("/review/") || 
          localizedPath.startsWith("/reviews/");
        
        if (isCurrentlyVideo || isGoingToVideo || isWatchingVideo || isPlaceView) {
          // Use replaceState while scrolling feed to avoid filling up history stack
          window.history.replaceState({}, "", localizedPath);
        } else {
          // Use pushState for section transitions
          window.history.pushState({}, "", localizedPath);
        }
      }
    } catch (err) {
      console.warn("URL sync warning:", err);
    }
  }, [selectedPlaceIdForDrawer, selectedAuthorForDrawer, activeSection, currentVideoIndex, videos, places, currentUser, language, isWatchingVideo, activeFeedVideos, isPlaceView, isCreatorView, activeDrawerPlace, pendingVideoId, pendingCreatorSlug, embedTargetId, isPitchRoute, isLegalModalOpen, legalModalTab]);

  // Synchronize currentVideoIndex when activeFeedVideos recomputes if we have a pending video
  // Synchronize and enrich selectedAuthorForDrawer with authentic Google avatar once videos load
  useEffect(() => {
    if (!selectedAuthorForDrawer) return;
    const authorName = (selectedAuthorForDrawer.name || "").replace(/^@+/, "").toLowerCase().trim();
    if (!authorName) return;

    // Check if we can find a matching author object in videos with a real Google avatar
    const matchingVid = videos.find((v) => {
      if (!v.author) return false;
      const h = (v.author.name || "").replace(/^@+/, "").toLowerCase().trim();
      const n = (v.author.name || "")
        .toLowerCase()
        .trim()
        .replace(/^@+/, "")
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9_-]/g, "")
        .replace(/-+/g, "-");
      return (
        (h === authorName || n === authorName) &&
        v.author.avatar &&
        !v.author.avatar.includes("ui-avatars") &&
        !v.author.avatar.includes("dicebear") &&
        !v.author.avatar.includes("/api/videos/") &&
        !v.author.avatar.includes(".mp4")
      );
    });

    if (matchingVid?.author?.avatar && matchingVid.author.avatar !== selectedAuthorForDrawer.avatar) {
      setSelectedAuthorForDrawer((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          name: matchingVid.author.name || prev.name,
          avatar: matchingVid.author.avatar,
          bio: matchingVid.author.bio || prev.bio,
          banner: matchingVid.author.banner || prev.banner,
          location: matchingVid.author.location || prev.location,
          isVerified: false
        };
      });
    }
  }, [videos]);

  useEffect(() => {
    if (pendingVideoId) {
      const idx = activeFeedVideos.findIndex((v) => v.id === pendingVideoId);
      if (idx !== -1) {
        setCurrentVideoIndex(idx);
        setPendingVideoId(null);
      }
    }
  }, [activeFeedVideos, pendingVideoId]);

  // Auto-sync comments drawer when the active video in the feed changes (Option A)
  // This ensures that if the comments section is open, it automatically refreshes to match the video currently on screen
  useEffect(() => {
    if (activeCommentVideo && activeFeedVideos[currentVideoIndex]) {
      const newVideo = activeFeedVideos[currentVideoIndex];
      if (activeCommentVideo.id !== newVideo.id) {
        setActiveCommentVideo(newVideo);
      }
    }
  }, [currentVideoIndex, activeFeedVideos, activeCommentVideo]);


  // Handle Video Selection from search/map/profile/bookmarks or place/creator drawer
  const handleSelectVideoById = (
    videoId: string,
    source?: "profile" | "creator" | "place" | "general" | "feed"
  ) => {
    setIsWatchingVideo(true);
    const targetVid = videos.find((v) => v.id === videoId);
    if (!targetVid) return;

    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;

    previousVideoIndexRef.current = currentVideoIndex; // Save background feed index before going fullscreen
    if (source === "creator" || (isCreatorView && source !== "feed" && source !== "general")) {
      const author = targetVid.author || selectedAuthorForDrawer;
      if (!author) return;

      const authorVids = videos
        .filter((v) => !hiddenVideoIds.includes(v.id) && isAuthorMatch(v, author))
        .sort((a, b) => getReviewTime(b) - getReviewTime(a));
      const idx = authorVids.findIndex((v) => v.id === videoId);

      if (isDesktop) {
        // Desktop: keep drawer open, update current video index within author vids
        if (idx !== -1) {
          setPendingVideoId(null);
          setCurrentVideoIndex(idx);
        } else {
          setPendingVideoId(videoId);
        }
      } else {
        // Mobile: go fullscreen feed context
        setFullscreenFeedContext({
          type: "creator",
          id: author.name || author.name,
          title: "", // Do not show creator person name at top of video
          authorData: author
        });
        setSelectedPlaceIdForDrawer(null);
        setSelectedAuthorForDrawer(null);
        setActiveSection("home");

        if (idx !== -1) {
          setPendingVideoId(null);
          setCurrentVideoIndex(idx);
        } else {
          setPendingVideoId(videoId);
        }
      }
    } else if (source === "place" || (isPlaceView && source !== "feed" && source !== "general")) {
      const p = drawerPlace || places.find(pl => pl.id === targetVid.placeId || pl.name === targetVid.placeName);
      const placeId = p?.id || targetVid.placeId;
      const placeName = p?.name || targetVid.placeName;

      const placeVids = videos
        .filter((v) => !hiddenVideoIds.includes(v.id) && isPlaceReviewMatch(v, p || placeId || placeName))
        .sort((a, b) => getReviewTime(b) - getReviewTime(a));
      const idx = placeVids.findIndex((v) => v.id === videoId);

      if (isDesktop) {
        // Desktop: keep drawer open, update current video index within place vids
        if (idx !== -1) {
          setPendingVideoId(null);
          setCurrentVideoIndex(idx);
        } else {
          setPendingVideoId(videoId);
        }
      } else {
        // Mobile: go fullscreen feed context
        setFullscreenFeedContext({
          type: "place",
          id: placeId,
          title: placeName || "Business Reviews",
          placeData: p || null
        });
        setSelectedPlaceIdForDrawer(null);
        setSelectedAuthorForDrawer(null);
        setActiveSection("home");

        if (idx !== -1) {
          setPendingVideoId(null);
          setCurrentVideoIndex(idx);
        } else {
          setPendingVideoId(videoId);
        }
      }
    } else if (source === "profile") {
      setFullscreenFeedContext({
        type: "profile",
        title: "My Reviews"
      });
      setSelectedPlaceIdForDrawer(null);
      setSelectedAuthorForDrawer(null);
      setActiveSection("home");

      const idx = userVideos.findIndex((v) => v.id === videoId);
      if (idx !== -1) {
        setPendingVideoId(null);
        setCurrentVideoIndex(idx);
      } else {
        setPendingVideoId(videoId);
      }
    } else {
      // General / Trending Feed / Search video selection:
      // Play video within the FULL discover feed so the index matches activeFeedVideos!
      // Do NOT restrict or lock the feed to a single business.
      setFullscreenFeedContext(null);
      setSelectedPlaceIdForDrawer(null);
      setSelectedAuthorForDrawer(null);
      setActiveSubTab("discover");
      setActiveSection("home");

      const visibleVideos = sortReviewsCanonicalLatestFirst(
        videos.filter((v) => !hiddenVideoIds.includes(v.id) && !isUserDeactivated(v.author || v.userId || v.authorName)),
        (v) => v.id,
        (v) => getReviewTime(v)
      );

      const idx = visibleVideos.findIndex((v) => v.id === videoId);
      if (idx !== -1) {
        setPendingVideoId(null);
        setCurrentVideoIndex(idx);
      } else {
        setPendingVideoId(videoId);
      }
    }
  };

  // Handle "View All" on Trending Video Reviews: opens full feed starting at the exact same #1 latest photo review
  // as the Homepage strip so the user sees 100% consistent order across Home and Explore all.
  const handleViewAllTrending = (startVideoId?: string) => {
    setIsWatchingVideo(true);
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);
    setFullscreenFeedContext(null);
    setActiveSubTab("discover");
    setActiveSection("home");
    setPendingVideoId(null);

    const visibleVideos = sortReviewsCanonicalLatestFirst(
      videos.filter((v) => !hiddenVideoIds.includes(v.id) && !isUserDeactivated(v.author || v.userId || v.authorName)),
      (v) => v.id,
      (v) => getReviewTime(v)
    );

    if (startVideoId) {
      const idx = visibleVideos.findIndex((v) => v.id === startVideoId);
      if (idx !== -1) {
        setCurrentVideoIndex(idx);
        return;
      }
    }
    setCurrentVideoIndex(0);
  };

  // TikTok Back button handler (takes you back to the profile drawer where you came from)
  const handleFeedGoBack = () => {
    // Explicitly pause all videos on the page synchronously to prevent background playback on mobile (e.g. iOS Safari)
    try {
      const vids = document.querySelectorAll("video");
      vids.forEach((v) => {
        try {
          v.pause();
        } catch (e) {}
      });
    } catch (err) {
      console.warn("Failed to pause videos globally on back navigation:", err);
    }

    if (fullscreenFeedContext) {
      if (fullscreenFeedContext.type === "creator" && fullscreenFeedContext.authorData) {
        setSelectedAuthorForDrawer(fullscreenFeedContext.authorData);
        setSelectedPlaceIdForDrawer(null);
      } else if (fullscreenFeedContext.type === "place" && (fullscreenFeedContext.placeData || fullscreenFeedContext.id)) {
        setSelectedPlaceIdForDrawer(fullscreenFeedContext.placeData?.id || fullscreenFeedContext.id || null);
        setSelectedAuthorForDrawer(null);
      } else if (fullscreenFeedContext.type === "profile") {
        handleGoToProfile();
      }
      setFullscreenFeedContext(null);
      setCurrentVideoIndex(previousVideoIndexRef.current);
    } else if (isCreatorView || isPlaceView) {
      handleCloseDrawers();
    } else {
      handleGoHome();
    }
  };

  // Go to main Home Feed (resetting all filters, drawers, and context)
  const handleGoHome = () => {
    setPendingVideoId(null);
    setIsWatchingVideo(false);
    setFullscreenFeedContext(null);
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);
    setActiveSection("home");
    setActiveSubTab("discover");
    setCurrentVideoIndex(0);
  };

  // If the user navigates to 'profile', open the profile drawer (in Guest/Restore mode if no account exists yet)
  useEffect(() => {
    if (activeSection === "profile") {
      handleGoToProfile();
    }
  }, [activeSection, currentUser]);

  const openUserProfileDrawer = (activeUser: UserProfile) => {
    const rawHandle = activeUser?.username || activeUser?.name || activeUser?.email?.split("@")[0] || "me";
    const cleanHandleSlug = rawHandle
      .replace(/^@+/, "")
      .replace(/^U\//i, "u_")
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9_-]/g, "") || "me";
    window.history.pushState(null, "", buildLocalizedPath("/@" + cleanHandleSlug, language));
    handleOpenCreatorDrawer({
      id: activeUser?.id || (activeUser as any)?.uid,
      userId: activeUser?.id || (activeUser as any)?.uid,
      email: activeUser?.email,
      handle: activeUser?.handle || `@${cleanHandleSlug}`,
      name: activeUser?.name || rawHandle,
      avatar: activeUser?.avatar || "",
      banner: activeUser?.banner || "",
      isVerified: Boolean((activeUser as any)?.isVerified || (activeUser as any)?.passkeyProtected),
      isFollowed: false,
      bio: activeUser?.bio || "",
      location: activeUser?.location || ""
    } as any);
    setActiveSection("home");
  };

  const handleGoToProfile = async () => {
    if (currentUser) {
      openUserProfileDrawer(currentUser);
      return;
    }
    // If initial session check already completed and confirmed guest state with no local profile,
    // open the GuestProfileSheet synchronously in 0ms without an extra /api/auth/session round-trip
    let hasStoredProfile = false;
    try {
      hasStoredProfile = Boolean(localStorage.getItem("copo_user_profile"));
    } catch {}
    if (sessionRestoredOnceRef.current && !hasStoredProfile) {
      setActiveSection("home");
      setIsGuestProfileSheetOpen(true);
      return;
    }
    const activeUser = await restoreExistingSessionOnly();
    if (!activeUser) {
      // Never mint a duplicate anonymous handle just for clicking Profile; let returning users restore via Passkey cleanly
      setActiveSection("home");
      setIsGuestProfileSheetOpen(true);
      return;
    }
    openUserProfileDrawer(activeUser);
  };

  // Close Drawers completely (reset to previous section or global feed)
  const handleCloseDrawers = () => {
    setFullscreenFeedContext(null);
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);
    
    if (previousSectionRef.current) {
      setActiveSection(previousSectionRef.current);
      previousSectionRef.current = null;
    }

    // Restore the saved background feed video index!
    if (savedHomeVideoIndexRef.current !== undefined) {
      setCurrentVideoIndex(savedHomeVideoIndexRef.current);
    }
  };

  // Open Place Drawer
  const handleOpenPlaceDrawer = (placeId: string, fromVideoId?: string) => {
    if (!placeId) return;
    const cleanP = placeId.trim().toLowerCase();

    // STRICT GUARD: User accounts (emails, usr_*, user_*) must NEVER open as place drawers!
    const isUserAccount =
      cleanP.includes("@") ||
      cleanP.startsWith("usr_") ||
      cleanP.startsWith("user_") ||
      (allRegisteredUsers || []).some(
        (u: any) =>
          (u.email && u.email.toLowerCase().trim() === cleanP) ||
          (u.userId && u.userId.toLowerCase().trim() === cleanP) ||
          (u.id && u.id.toLowerCase().trim() === cleanP)
      );

    if (isUserAccount) {
      const matchedUser = (allRegisteredUsers || []).find(
        (u: any) =>
          (u.email && u.email.toLowerCase().trim() === cleanP) ||
          (u.userId && u.userId.toLowerCase().trim() === cleanP) ||
          (u.id && u.id.toLowerCase().trim() === cleanP)
      );
      const rawName = matchedUser?.name || cleanP.split("@")[0];
      const cleanName = formatAnonymousUserDisplayName(
        rawName.includes("@") ? rawName.split("@")[0] : rawName,
        matchedUser?.id || matchedUser?.email || cleanP,
        false
      );
      const email = matchedUser?.email || (cleanP.includes("@") ? cleanP : undefined);
      const authorObj: VideoAuthor = {
        name: cleanName,
        email: email,
        userId: matchedUser?.userId || matchedUser?.id || cleanP,
        id: matchedUser?.id || matchedUser?.userId || cleanP,
        avatar: matchedUser?.avatar || getSafeAvatarUrl(null, cleanName, cleanP),
        bio: matchedUser?.bio || "Community Reviewer",
        location: matchedUser?.location || "Global Community",
        followersCount: matchedUser?.followersCount || 0,
        isVerified: false,
      };
      handleOpenCreatorDrawer(authorObj);
      return;
    }

    forceMute();
    // Explicitly pause all playing videos across the DOM immediately
    document.querySelectorAll<HTMLVideoElement>("video").forEach((v) => {
      try { v.pause(); } catch (e) {}
    });
    
    // Save background video index and section before entering the drawer context
    if (!selectedPlaceIdForDrawer && !selectedAuthorForDrawer) {
      savedHomeVideoIndexRef.current = currentVideoIndex;
      previousSectionRef.current = activeSection;
    }

    setPendingVideoId(null);
    setIsWatchingVideo(false);
    setFullscreenFeedContext(null);
    setSelectedAuthorForDrawer(null);
    setSelectedPlaceIdForDrawer(placeId);
    
    const targetPlace = places.find(p => p.id === placeId || extractCleanDomain(p.id) === extractCleanDomain(placeId) || (p as any).brandDomain === placeId) || placeId;
    
    // Find all reviews belonging to this place (sorted latest first, matching activeFeedVideos order in place view)
    const visiblePlaceVids = videos
      .filter((v) => !hiddenVideoIds.includes(v.id) && !isUserDeactivated(v.author || v.userId || v.authorName) && isPlaceReviewMatch(v, targetPlace))
      .sort((a, b) => getReviewTime(b) - getReviewTime(a));

    // Eagerly prewarm banner, logo, and review photos for instant zero-flash display
    if (typeof targetPlace === "object" && targetPlace) {
      if (targetPlace.bannerUrl) prewarmBannerImage(targetPlace.bannerUrl);
      if (targetPlace.logoUrl) prewarmBannerImage(targetPlace.logoUrl);
      if (Array.isArray(targetPlace.photos)) {
        targetPlace.photos.slice(0, 3).forEach((p) => prewarmBannerImage(p));
      }
    }
    if (visiblePlaceVids.length > 0) {
      visiblePlaceVids.forEach((v) => {
        const photo = v.photoUrl || (v as any).photoDataUrl || resolveVideoPosterUrl(v);
        if (photo) preloadImage(photo, "high");
      });
    }

    const currentVid = activeFeedVideos[currentVideoIndex];
    const targetVidId = fromVideoId || (currentVid && isPlaceReviewMatch(currentVid, targetPlace) ? currentVid.id : null);
    if (targetVidId) {
      const matchIdxInPlace = visiblePlaceVids.findIndex((v) => v.id === targetVidId);
      setCurrentVideoIndex(matchIdxInPlace >= 0 ? matchIdxInPlace : 0);
    } else {
      setCurrentVideoIndex(0);
    }
  };

  // Open Creator Drawer
  const handleOpenCreatorDrawer = (author: VideoAuthor) => {
    forceMute();
    document.querySelectorAll<HTMLVideoElement>("video").forEach((v) => {
      try { v.pause(); } catch (e) {}
    });

    if (author.avatar) preloadImage(author.avatar, "high");
    if ((author as any).banner) prewarmBannerImage((author as any).banner);
    // Eagerly prewarm ALL review photos authored by this user for 0ms profile grid display
    videos
      .filter((v) => v && !hiddenVideoIds.includes(v.id) && isAuthorMatch(v, author))
      .forEach((v) => {
        const photo = v.photoUrl || (v as any).photoDataUrl || resolveVideoPosterUrl(v);
        if (photo) preloadImage(photo, "high");
      });

    const authorLower = (author.name || "").toLowerCase().trim();
    const authorIdentifier = (author.name || "").replace(/^@+/, "").trim().toLowerCase();

    const isGuestPreviewSelf = author.id === "guest_preview" || author.userId === "guest_preview";

    // STRICT POLICY 31: Fake/mock "reviewer" or generic "guest" pages are strictly banned from visiting
    if (
      !isGuestPreviewSelf &&
      (!authorLower ||
        authorLower === "guest" ||
        authorLower === "@guest" ||
        authorLower === "community member" ||
        authorLower === "reviewer" ||
        authorLower === "user" ||
        authorLower === "registered user" ||
        authorLower === "verified reviewer")
    ) {
      const matchedRealUser = allRegisteredUsers?.find((u: any) => {
        const uEmail = (u.email || "").toLowerCase().trim();
        const aEmail = (author.email || "").toLowerCase().trim();
        return aEmail && uEmail === aEmail;
      });
      if (!matchedRealUser) {
        return;
      }
    }

    // Check if this author corresponds to a business / place
    const matchingPlace = (places || []).find((p: Place) => {
      const pId = (p.id || "").toLowerCase().trim();
      const pName = (p.name || "").toLowerCase().trim();
      const pDomain = (p.website || (p as any).brandDomain || (p as any).domain || p.id || "")
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0]
        .trim();
      const pSlug = pName.replace(/[^a-z0-9]/g, "");
      const aSlug = authorIdentifier.replace(/[^a-z0-9]/g, "");

      return (
        pId === authorIdentifier ||
        pId === `${authorIdentifier}.com` ||
        pDomain === authorIdentifier ||
        pDomain === `${authorIdentifier}.com` ||
        pName === authorLower ||
        (aSlug.length > 2 && pSlug === aSlug) ||
        authorLower === "legal 500" ||
        authorLower === "legal500" ||
        authorLower === "legal500.com"
      );
    });

    const isYoouzOfficial =
      authorLower === "yoouz" ||
      authorLower === "yoouz.com" ||
      authorLower === "yoouz beta" ||
      authorIdentifier === "yoouz" ||
      authorIdentifier === "yoouz.com" ||
      (author.email && author.email.toLowerCase().trim() === "info@yoouz.com");

    if (isYoouzOfficial) {
      handleOpenPlaceDrawer("yoouz.com");
      return;
    }

    if (matchingPlace || authorLower.includes("legal500")) {
      const targetPlaceId = matchingPlace ? matchingPlace.id : "legal500.com";
      handleOpenPlaceDrawer(targetPlaceId);
      return;
    }
    
    // Save background video index and section before entering the drawer context
    if (!selectedPlaceIdForDrawer && !selectedAuthorForDrawer) {
      savedHomeVideoIndexRef.current = currentVideoIndex;
      previousSectionRef.current = activeSection;
    }

    const registeredUser = allRegisteredUsers?.find((u: any) => {
      const uName = (u.name || "").trim().toLowerCase();
      const uHandle = (u.handle || "").replace(/^@+/, "").trim().toLowerCase();
      const uEmail = (u.email || "").split("@")[0].toLowerCase();
      return uName === authorIdentifier || uHandle === authorIdentifier || uEmail === authorIdentifier;
    });
    const known = KNOWN_COMMUNITY_USERS[authorIdentifier];
    const enrichedAuthor: VideoAuthor = {
      ...author,
      location: author.location || registeredUser?.location || known?.location,
      avatar: author.avatar || registeredUser?.avatar || known?.avatar,
      bio: author.bio || registeredUser?.bio || known?.bio
    };

    setFullscreenFeedContext(null);
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(enrichedAuthor);

    setCurrentVideoIndex(0);
  };

  // Handle Likes - fully synced with BunnyDB & PostgreSQL (zero-friction, React 18/19 batch-safe)
  const handleToggleLike = async (videoId: string) => {
    const now = Date.now();
    const lastClick = pendingLikeClickRef.current.get(videoId) || 0;
    if (now - lastClick < 250) return; // Prevent accidental double-fires
    pendingLikeClickRef.current.set(videoId, now);

    // Compute exact toggle target SYNCHRONOUSLY before React batches setVideos
    const targetVideo =
      videosRef.current.find((v) => v.id === videoId) ||
      videos.find((v) => v.id === videoId) ||
      places.flatMap((p) => p.reviews || []).find((v: any) => v && v.id === videoId);

    const prevIsLiked = Boolean(targetVideo?.isLiked);
    const prevLikes =
      typeof targetVideo?.likesCount === "number" && !isNaN(targetVideo.likesCount)
        ? targetVideo.likesCount
        : typeof targetVideo?.likes === "number" && !isNaN(targetVideo.likes)
        ? targetVideo.likes
        : 0;
    const nextIsLiked = !prevIsLiked;
    const nextLikes = nextIsLiked ? prevLikes + 1 : Math.max(0, prevLikes - 1);

    const applyLikeState = (likedState: boolean, likesVal: number) => {
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? { ...v, isLiked: likedState, likes: likesVal, likesCount: likesVal }
            : v
        )
      );
      setPlaces((prev) =>
        prev.map((p) => {
          if (!p.reviews || !p.reviews.some((r: any) => r && r.id === videoId)) return p;
          return {
            ...p,
            reviews: p.reviews.map((v: any) =>
              v && v.id === videoId
                ? { ...v, isLiked: likedState, likes: likesVal, likesCount: likesVal }
                : v
            )
          };
        })
      );
      setActiveCommentVideo((cur) =>
        cur && cur.id === videoId
          ? { ...cur, isLiked: likedState, likes: likesVal, likesCount: likesVal }
          : cur
      );
      try {
        const likedStr = localStorage.getItem("copo_liked_video_ids") || "[]";
        let likedIds: string[] = [];
        try { likedIds = JSON.parse(likedStr); } catch {}
        if (!Array.isArray(likedIds)) likedIds = [];
        if (likedState) {
          if (!likedIds.includes(videoId)) likedIds.push(videoId);
        } else {
          likedIds = likedIds.filter((id) => id !== videoId);
        }
        localStorage.setItem("copo_liked_video_ids", JSON.stringify(likedIds));
      } catch {}
    };

    // 1. Instant optimistic UI update (zero perceived latency)
    applyLikeState(nextIsLiked, nextLikes);

    // 2. Ensure active user identity (supports both signed-in and zero-friction anonymous profiles)
    let activeUser = currentUserRef.current || currentUser;
    if (!activeUser) {
      activeUser = await ensureAnonymousUser(false);
    }
    const actorId =
      activeUser?.email ||
      activeUser?.id ||
      activeUser?.uid ||
      (() => {
        try { return localStorage.getItem("copo_user_uid") || ""; } catch { return ""; }
      })() ||
      "anon";

    // 3. Persist authoritatively to BunnyDB + PostgreSQL via /api/interactions/like
    try {
      const res = await fetch("/api/interactions/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          userId: actorId,
          userEmail: activeUser?.email || "",
          userName: activeUser?.name || "Community Member",
          userAvatar: activeUser?.avatar || "",
          userHandle: activeUser?.handle || "",
          isLiked: nextIsLiked
        })
      });
      if (!res.ok) {
        throw new Error(`Like HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data && data.success && typeof data.likesCount === "number") {
        applyLikeState(Boolean(data.isLiked), data.likesCount);
      }
    } catch (err) {
      console.error("Like interaction error:", err);
      // Roll back cleanly if server request failed
      applyLikeState(prevIsLiked, prevLikes);
      return;
    }

    // 4. Send social activity notification to photo review author
    if (nextIsLiked && activeUser && targetVideo) {
      const { recipientEmail, recipientId, recipientHandle } = getAuthorNotificationRecipient(targetVideo);
      sendSocialNotification({
        recipientEmail,
        recipientId,
        recipientHandle,
        type: "like",
        user: {
          name: activeUser.name,
          avatar: activeUser.avatar,
          email: activeUser.email
        },
        text: `liked your photo review of ${targetVideo.placeName || "a place"}`,
        videoId: targetVideo.id,
        videoThumbnail: resolveVideoPosterUrl(targetVideo) || targetVideo.author?.avatar,
        placeName: targetVideo.placeName,
        customId: `notif_like_${actorId}_${targetVideo.id}`
      }).catch(() => {});
    }
  };

  const getAuthorNotificationRecipient = (targetVid: VideoReview) => {
    const author = targetVid.author;
    const authorName = (author?.name || "").trim();
    const cleanHandle = authorName.replace(/^@/, "").trim();
    const authorHandle = ((author as any)?.handle || (targetVid as any).userHandle || "").toLowerCase().replace(/^@/, "").trim();

    let email = (targetVid.userEmail && targetVid.userEmail.includes("@") ? targetVid.userEmail : "") ||
                (author?.email && author.email.includes("@") ? author.email : "") ||
                (targetVid.userId && targetVid.userId.includes("@") ? targetVid.userId : "");

    let uid = targetVid.userId || (author as any)?.id || (author as any)?.uid || "";

    if (!email || !email.includes("@")) {
      const match = allRegisteredUsers.find((u) => {
        const uEmail = (u.email || "").toLowerCase();
        const uName = (u.name || "").toLowerCase();
        const uHandle = (u.handle || "").toLowerCase().replace(/^@/, "");
        const uId = (u.id || u.uid || "").toLowerCase();
        return (
          (uid && (uId === uid.toLowerCase() || uEmail === uid.toLowerCase())) ||
          (cleanHandle && (uHandle === cleanHandle.toLowerCase() || uName === cleanHandle.toLowerCase() || uEmail.startsWith(cleanHandle.toLowerCase()))) ||
          (authorHandle && (uHandle === authorHandle || uEmail.startsWith(authorHandle)))
        );
      });
      if (match) {
        if (match.email && match.email.includes("@")) email = match.email;
        if (!uid) uid = match.id || match.uid || "";
      }
    }

    return {
      recipientEmail: email || cleanHandle,
      recipientId: uid || email || cleanHandle,
      recipientHandle: cleanHandle || authorHandle || authorName
    };
  };

  // Handle Bookmarks - fully synced with Server & BunnyDB (zero-friction, React 18/19 batch-safe)
  const handleToggleBookmark = async (videoId: string) => {
    const targetVid =
      videosRef.current.find((v) => v.id === videoId) ||
      videos.find((v) => v.id === videoId) ||
      places.flatMap((p) => p.reviews || []).find((v: any) => v && v.id === videoId);

    const prevBookmarked = Boolean(targetVid?.isBookmarked);
    const prevCount =
      typeof targetVid?.bookmarksCount === "number" && !isNaN(targetVid.bookmarksCount)
        ? targetVid.bookmarksCount
        : typeof (targetVid as any)?.bookmarks === "number" && !isNaN((targetVid as any).bookmarks)
        ? (targetVid as any).bookmarks
        : 0;
    const nextBookmarked = !prevBookmarked;
    const nextCount = nextBookmarked ? Math.max(1, prevCount + 1) : Math.max(0, prevCount - 1);

    const applyBookmarkState = (bmState: boolean, bmCount: number) => {
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? { ...v, isBookmarked: bmState, bookmarksCount: bmCount, bookmarks: bmCount }
            : v
        )
      );
      setPlaces((prev) =>
        prev.map((p) => {
          if (!p.reviews || !p.reviews.some((r: any) => r && r.id === videoId)) return p;
          return {
            ...p,
            reviews: p.reviews.map((v: any) =>
              v && v.id === videoId
                ? { ...v, isBookmarked: bmState, bookmarksCount: bmCount, bookmarks: bmCount }
                : v
            )
          };
        })
      );
      try {
        const savedStr = localStorage.getItem("copo_saved_video_ids") || "[]";
        let savedIds: string[] = [];
        try { savedIds = JSON.parse(savedStr); } catch {}
        if (!Array.isArray(savedIds)) savedIds = [];
        if (bmState) {
          if (!savedIds.includes(videoId)) savedIds.push(videoId);
        } else {
          savedIds = savedIds.filter((id) => id !== videoId);
        }
        localStorage.setItem("copo_saved_video_ids", JSON.stringify(savedIds));
      } catch {}
    };

    applyBookmarkState(nextBookmarked, nextCount);

    let activeUser = currentUserRef.current || currentUser;
    if (!activeUser) {
      activeUser = await ensureAnonymousUser(false);
    }
    const actorId =
      activeUser?.email ||
      activeUser?.id ||
      activeUser?.uid ||
      (() => {
        try { return localStorage.getItem("copo_user_uid") || ""; } catch { return ""; }
      })() ||
      "anon";

    try {
      const res = await fetch("/api/interactions/bookmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          placeId: targetVid?.placeId || "",
          placeName: targetVid?.placeName || "",
          userId: actorId,
          userEmail: activeUser?.email || "",
          userName: activeUser?.name || "Community Member",
          userAvatar: activeUser?.avatar || "",
          userHandle: activeUser?.handle || "",
          isBookmarked: nextBookmarked
        })
      });
      if (!res.ok) throw new Error(`Bookmark HTTP ${res.status}`);
      const data = await res.json();
      if (data && typeof data.bookmarksCount === "number") {
        applyBookmarkState(Boolean(data.isBookmarked), data.bookmarksCount);
      }
    } catch (err) {
      console.error("Bookmark interaction error:", err);
      applyBookmarkState(prevBookmarked, prevCount);
      return;
    }

    if (nextBookmarked && activeUser && targetVid) {
      const { recipientEmail, recipientId, recipientHandle } = getAuthorNotificationRecipient(targetVid);
      sendSocialNotification({
        recipientEmail,
        recipientId,
        recipientHandle,
        type: "bookmark",
        user: {
          name: activeUser.name,
          avatar: activeUser.avatar,
          email: activeUser.email
        },
        text: `saved your photo review of ${targetVid.placeName || "a place"}`,
        videoId: targetVid.id,
        videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
        placeName: targetVid.placeName,
        customId: `notif_bookmark_${actorId}_${targetVid.id}`
      }).catch(() => {});
    }
  };

  // Handle Reposts - fully synced with local storage and BunnyDB (zero-friction)
  const handleToggleRepost = async (videoId: string) => {
    if (!currentUser) {
      await ensureAnonymousUser(false);
    }

    let nextReposted = false;
    let nextCount = 0;

    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          nextReposted = !(v as any).isReposted;
          const currentCount = typeof (v as any).repostsCount === 'number' && !isNaN((v as any).repostsCount) ? (v as any).repostsCount : 0;
          nextCount = nextReposted ? Math.max(1, currentCount + 1) : Math.max(0, currentCount - 1);
          return {
            ...v,
            isReposted: nextReposted,
            repostsCount: nextCount
          };
        }
        return v;
      })
    );

    // Persist to user's reposted list in LocalStorage
    try {
      const repostedStr = localStorage.getItem("copo_reposted_video_ids") || "[]";
      let repostedIds: string[] = [];
      try { repostedIds = JSON.parse(repostedStr); } catch (e) {}
      if (nextReposted) {
        if (!repostedIds.includes(videoId)) repostedIds.push(videoId);
      } else {
        repostedIds = repostedIds.filter((id) => id !== videoId);
      }
      localStorage.setItem("copo_reposted_video_ids", JSON.stringify(repostedIds));
    } catch (e) {}

    // Persist to Server and BunnyDB database
    try {
      const effectiveUserId = currentUser?.email || auth.currentUser?.uid || "community_user";
      fetch("/api/interactions/repost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          userId: effectiveUserId,
          isReposted: nextReposted
        })
      })
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.repostsCount === 'number') {
          const authCount = nextReposted ? Math.max(1, data.repostsCount) : data.repostsCount;
          setVideos(prev => prev.map(v => v.id === videoId ? { ...v, repostsCount: authCount, isReposted: nextReposted } : v));
        }
      })
      .catch(() => {});
    } catch (e) {}

    // Send social activity notification to video author for repost
    if (nextReposted && currentUser) {
      const targetVid =
        videos.find((v) => v.id === videoId) ||
        videosRef.current.find((v) => v.id === videoId) ||
        places.flatMap((p) => p.reviews || []).find((v) => (v as any).id === videoId);
      if (targetVid) {
        const { recipientEmail, recipientId, recipientHandle } = getAuthorNotificationRecipient(targetVid);

        sendSocialNotification({
          recipientEmail,
          recipientId,
          recipientHandle,
          type: "repost",
          user: {
            name: currentUser.name,
            avatar: currentUser.avatar,
            email: currentUser.email
          },
          text: `reposted your photo review of ${targetVid.placeName || "a place"}`,
          videoId: targetVid.id,
          videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
          placeName: targetVid.placeName,
          customId: `notif_share_${currentUser?.email || auth.currentUser?.uid || 'anon'}_${targetVid.id}`
        }).catch(() => {});
      }
    }
  };

  // Handle Share
  const handleOpenShare = async (video: VideoReview) => {
    setActiveShareVideo(video);
  };

  const handleToggleFollow = async (authorHandle: string) => {
    const cleanAuthorHandle = (authorHandle || "").trim();
    if (!cleanAuthorHandle) return;

    const now = Date.now();
    const lastClick = pendingFollowClickRef.current.get(cleanAuthorHandle.toLowerCase()) || 0;
    if (now - lastClick < 100) return; // Ultra-responsive instant toggle (100ms debouncing)
    pendingFollowClickRef.current.set(cleanAuthorHandle.toLowerCase(), now);

    const existingUser = currentUserRef.current || currentUser;

    // Determine current follow state synchronously from currentUser and localStorage (0ms UI flip)
    let followedList: string[] = [];
    try {
      const stored = localStorage.getItem("copo_followed_authors") || "[]";
      followedList = Array.isArray(JSON.parse(stored)) ? JSON.parse(stored) : [];
    } catch (e) {
      followedList = existingUser?.followedAuthors || [];
    }
    if (existingUser?.followedAuthors && Array.isArray(existingUser.followedAuthors)) {
      existingUser.followedAuthors.forEach((h) => {
        if (h && !followedList.some((ex) => ex.toLowerCase() === h.toLowerCase())) {
          followedList.push(h);
        }
      });
    }

    const isCurrentlyFollowed = followedList.some(
      (h) => h.toLowerCase() === cleanAuthorHandle.toLowerCase()
    );
    const newFollowState = !isCurrentlyFollowed;

    // 1. Calculate updated list
    const updatedFollowed = newFollowState
      ? [...followedList.filter((h) => h.toLowerCase() !== cleanAuthorHandle.toLowerCase()), cleanAuthorHandle]
      : followedList.filter((h) => h.toLowerCase() !== cleanAuthorHandle.toLowerCase());

    // 2. Persist to localStorage immediately
    try {
      localStorage.setItem("copo_followed_authors", JSON.stringify(updatedFollowed));
    } catch (e) {}

    // 3. Update videos state immediately (0ms) so cards reflect state & follower counts
    setVideos((prev) =>
      prev.map((v) => {
        if (v.author && v.author.name && v.author.name.toLowerCase() === cleanAuthorHandle.toLowerCase()) {
          const curCount = typeof v.author.followersCount === "number" ? v.author.followersCount : 0;
          return {
            ...v,
            author: {
              ...v.author,
              isFollowed: newFollowState,
              followersCount: Math.max(0, curCount + (newFollowState ? 1 : -1))
            }
          };
        }
        return v;
      })
    );

    // 4. Update selectedAuthorForDrawer immediately (0ms)
    const optimisticIdentifier = existingUser?.name || existingUser?.email || "Reviewer";
    setSelectedAuthorForDrawer((prev) => {
      if (prev && prev.name && prev.name.toLowerCase() === cleanAuthorHandle.toLowerCase()) {
        const curFollowers = Array.isArray((prev as any).followers) ? (prev as any).followers : [];
        const nextFollowers = newFollowState
          ? (curFollowers.includes(optimisticIdentifier) ? curFollowers : [...curFollowers, optimisticIdentifier])
          : curFollowers.filter((f: string) => f !== optimisticIdentifier);
        return {
          ...prev,
          isFollowed: newFollowState,
          followers: nextFollowers,
          followersCount: nextFollowers.length
        };
      }
      return prev;
    });

    // 5. Update allRegisteredUsers immediately (0ms)
    let targetUserObj: any = null;
    setAllRegisteredUsers((prev) =>
      prev.map((u) => {
        const isTarget =
          (u.name && u.name.toLowerCase() === cleanAuthorHandle.toLowerCase()) ||
          (u.handle && u.handle.toLowerCase() === cleanAuthorHandle.toLowerCase()) ||
          (u.email && u.email.toLowerCase().startsWith(cleanAuthorHandle.toLowerCase()));

        if (isTarget) {
          targetUserObj = u;
          const curFollowers = Array.isArray(u.followers) ? u.followers : [];
          const nextFollowers = newFollowState
            ? (curFollowers.includes(optimisticIdentifier) ? curFollowers : [...curFollowers, optimisticIdentifier])
            : curFollowers.filter((f: string) => f !== optimisticIdentifier);
          return {
            ...u,
            followersCount: nextFollowers.length,
            followers: nextFollowers
          };
        }
        return u;
      })
    );

    // 6. Update currentUser immediately if already signed in, or provision silently in background
    if (existingUser) {
      setCurrentUser((prev) => {
        const base = prev || existingUser;
        if (!base) return prev;
        const nextUser = {
          ...base,
          followedAuthors: updatedFollowed,
          followingCount: updatedFollowed.length
        };
        try {
          localStorage.setItem("copo_user_profile", JSON.stringify(nextUser));
        } catch (e) {}
        return nextUser;
      });
    }

    let activeUser = existingUser;
    if (!activeUser) {
      activeUser = await ensureAnonymousUser(false);
    }
    if (!activeUser) return;

    if (!existingUser) {
      setCurrentUser((prev) => {
        const base = prev || activeUser;
        if (!base) return prev;
        const nextUser = {
          ...base,
          followedAuthors: updatedFollowed,
          followingCount: updatedFollowed.length
        };
        try {
          localStorage.setItem("copo_user_profile", JSON.stringify(nextUser));
        } catch (e) {}
        return nextUser;
      });
    }

    // 7. Persist to server backend API instantly for live database sync across everybody
    const followerUid = auth.currentUser?.uid || activeUser.uid || activeUser.id || activeUser.email || "user";
    fetch("/api/interactions/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        followerUserId: followerUid,
        followerName: activeUser.name || "Reviewer",
        followerAvatar: activeUser.avatar || "",
        targetHandle: cleanAuthorHandle,
        targetUserId: targetUserObj?.id || targetUserObj?.uid || "",
        isFollowed: newFollowState
      })
    }).catch((err) => console.warn("Notice updating server follow interaction:", err));

    // 8. Persist follower's profile in BunnyDB and NoSQL sync


    fetch(`/api/nosql/users/${followerUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          followedAuthors: updatedFollowed,
          followingCount: updatedFollowed.length
        },
        merge: true
      })
    }).catch(() => {});

    const cleanEmailKey = (activeUser.email || "").toLowerCase().replace(/[^a-z0-9]/g, '_');
    if (cleanEmailKey && `usr_${cleanEmailKey}` !== followerUid) {
      fetch(`/api/nosql/users/usr_${cleanEmailKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: {
            followedAuthors: updatedFollowed,
            followingCount: updatedFollowed.length
          },
          merge: true
        })
      }).catch(() => {});
    }

    // 9. Persist target user's followers in BunnyDB and NoSQL sync
    const myIdentifier = activeUser.name || activeUser.email || "Reviewer";
    const targetDocId = targetUserObj?.id || targetUserObj?.uid;
    if (targetDocId) {
      fetch(`/api/nosql/users/${targetDocId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: {
            followersCount: Math.max(0, ((targetUserObj?.followersCount || 0) + (newFollowState ? 1 : -1))),
            followers: newFollowState
              ? Array.from(new Set([...(targetUserObj?.followers || []), myIdentifier]))
              : (targetUserObj?.followers || []).filter((f: string) => f !== myIdentifier)
          },
          merge: true
        })
      }).catch(() => {});
    }

  };

  // Handle Follow Place (Business) - Strict Explicit Follow Only (0ms optimistic UI flip)
  const handleToggleFollowPlace = async (placeId: string) => {
    const cleanPlaceId = String(placeId || "").trim();
    if (!cleanPlaceId) return;

    const existingUser = currentUserRef.current || currentUser;
    let currentFollows: string[] = Array.isArray(existingUser?.followedPlaces) ? existingUser.followedPlaces : [];
    if (currentFollows.length === 0) {
      try {
        const stored = JSON.parse(localStorage.getItem("copo_followed_places") || "[]");
        if (Array.isArray(stored)) currentFollows = stored;
      } catch {}
    }

    const targetClean = cleanPlaceId.toLowerCase().trim().replace(/[^a-z0-9]/g, "");

    const isFollowing = currentFollows.some((id) => {
      const clean = String(id).toLowerCase().trim();
      return clean === cleanPlaceId.toLowerCase().trim() || clean.replace(/[^a-z0-9]/g, "") === targetClean;
    });

    const updatedFollowedPlaces = isFollowing
      ? currentFollows.filter((id) => {
          const clean = String(id).toLowerCase().trim();
          return clean !== cleanPlaceId.toLowerCase().trim() && clean.replace(/[^a-z0-9]/g, "") !== targetClean;
        })
      : [...currentFollows.filter((id) => {
          const clean = String(id).toLowerCase().trim();
          return clean !== cleanPlaceId.toLowerCase().trim() && clean.replace(/[^a-z0-9]/g, "") !== targetClean;
        }), cleanPlaceId];

    // 1. Update places UI & localStorage synchronously in 0ms
    try {
      localStorage.setItem("copo_followed_places", JSON.stringify(updatedFollowedPlaces));
    } catch (e) {}

    setPlaces((prev) =>
      prev.map((p) => {
        const pIdMatch = String(p.id).toLowerCase() === cleanPlaceId.toLowerCase();
        const pSlugMatch = (p as any).slug && String((p as any).slug).toLowerCase() === cleanPlaceId.toLowerCase();
        if (pIdMatch || pSlugMatch) {
          return { ...p, isFollowed: !isFollowing };
        }
        return p;
      })
    );

    if (existingUser) {
      const updatedUser = {
        ...existingUser,
        followedPlaces: updatedFollowedPlaces,
        followingCount: (existingUser.followedAuthors?.length || 0) + updatedFollowedPlaces.length
      };
      setCurrentUser(updatedUser);
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(updatedUser));
      } catch (e) {}
    }

    // 2. Provision anonymous session in background if needed, then sync to server
    let activeUser = existingUser;
    if (!activeUser) {
      activeUser = await ensureAnonymousUser(false);
    }
    if (!activeUser) return;

    const followerUid = activeUser.id || activeUser.uid || activeUser.email || "guest";
    if (!existingUser) {
      const updatedUser = {
        ...activeUser,
        followedPlaces: updatedFollowedPlaces,
        followingCount: (activeUser.followedAuthors?.length || 0) + updatedFollowedPlaces.length
      };
      setCurrentUser(updatedUser);
      try {
        localStorage.setItem("copo_user_profile", JSON.stringify(updatedUser));
      } catch (e) {}
    }

    // Persist place follow to backend interactions endpoint
    const matchedPlaceObj = places.find(
      (p) =>
        String(p.id).toLowerCase() === cleanPlaceId.toLowerCase() ||
        ((p as any).slug && String((p as any).slug).toLowerCase() === cleanPlaceId.toLowerCase())
    );
    fetch("/api/interactions/follow", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        followerUserId: followerUid,
        followerName: activeUser.name || "User",
        followerAvatar: activeUser.avatar || "",
        placeId: cleanPlaceId,
        placeName: matchedPlaceObj?.name || "",
        type: "place",
        isFollowed: !isFollowing
      })
    }).catch(() => {});

    // Persist to NoSQL endpoint
    fetch(`/api/nosql/users/${followerUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          followedPlaces: updatedFollowedPlaces
        },
        merge: true
      })
    }).catch(() => {});
  };

  // Handle Adding Comment or Threaded Reply - fully synced with BunnyDB (zero-friction)
  const handleAddComment = async (
    videoId: string,
    text: string,
    options?: {
      replyToId?: string;
      postAsOwner?: boolean;
      postAsCreator?: boolean;
      commentItem?: ReviewComment;
    }
  ) => {
    let commentUser = currentUser;
    if (!commentUser) {
      commentUser = await ensureAnonymousUser(false);
    }
    const safeUser = commentUser || ({ id: "anon", name: "U/ANON", handle: "@u_anon", email: "", avatar: "" } as any);

    const cleanText = (text || "").trim();
    const commentAttachments = Array.isArray(options?.commentItem?.attachments) ? options.commentItem.attachments : [];
    if (!cleanText && commentAttachments.length === 0) return;

    const now = Date.now();
    const commentKey = `${videoId}:${cleanText}:${commentAttachments.length}`;
    const lastCommentTime = pendingCommentClickRef.current.get(commentKey) || 0;
    if (now - lastCommentTime < 1500) return; // Deduplicates rapid double submissions
    pendingCommentClickRef.current.set(commentKey, now);

    const targetVid =
      videos.find((v) => v.id === videoId) ||
      videosRef.current.find((v) => v.id === videoId) ||
      (activeCommentVideo && activeCommentVideo.id === videoId ? activeCommentVideo : null) ||
      places.flatMap((p) => p.reviews || []).find((v) => (v as any).id === videoId);

    const isTargetCreator = Boolean(
      options?.postAsCreator ||
      (safeUser.email && targetVid?.userEmail && safeUser.email.toLowerCase().trim() === (targetVid?.userEmail || "").toLowerCase().trim()) ||
      (safeUser.id && targetVid?.userId && safeUser.id === targetVid?.userId) ||
      (safeUser.name && targetVid?.author?.name && safeUser.name.toLowerCase().trim() === (targetVid?.author?.name || "").toLowerCase().trim())
    );

    const targetPlace = places.find(
      (p) => p.id === targetVid?.placeId || (p.reviews && p.reviews.some((r) => r.id === videoId))
    );
    const placeName = targetPlace?.name || targetVid?.placeName || "Business";
    const placeLogo = targetPlace?.logoUrl || targetVid?.placeLogoUrl || "";

    const authorName = options?.commentItem?.authorName || (options?.postAsOwner
      ? placeName
      : (safeUser.name || (isTargetCreator ? "Photo Reviewer" : "Community Member")));
    const authorHandle = options?.commentItem?.authorHandle || (options?.postAsOwner
      ? (targetPlace?.brandDomain || "owner")
      : (safeUser.handle || (safeUser.email ? safeUser.email.split("@")[0] : (safeUser.name || "user"))));
    const validCurrentAvatar =
      safeUser.avatar &&
      !safeUser.avatar.includes("photo-1534528741775") &&
      !safeUser.avatar.includes("photo-1535713875002")
        ? safeUser.avatar
        : "";

    const authorAvatar = options?.commentItem?.authorAvatar || (options?.postAsOwner
      ? (placeLogo || getSafeAvatarUrl(null, placeName, placeName))
      : getSafeAvatarUrl(validCurrentAvatar, authorName, safeUser?.handle || safeUser?.email || authorName));

    const newCommentItem: ReviewComment = options?.commentItem ? {
      ...options.commentItem,
      text: cleanText,
      attachments: commentAttachments,
      isOwner: Boolean(options.postAsOwner || options.commentItem.isOwner)
    } : {
      id: `comm-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      authorName,
      authorHandle,
      authorAvatar,
      text: cleanText,
      createdAt: "Just now",
      createdAtMs: Date.now(),
      likesCount: 0,
      isLiked: false,
      isOwner: Boolean(options?.postAsOwner),
      isCreator: isTargetCreator,
      attachments: commentAttachments,
      replies: []
    };
    if (options?.replyToId) newCommentItem.replyToId = options.replyToId;

    let nextComments: ReviewComment[] = [];
    if (options?.replyToId) {
      // Add as nested reply under target comment
      nextComments = (targetVid?.comments || []).map((c) => {
        if (c.id === options.replyToId) {
          return {
            ...c,
            replies: [...(c.replies || []), newCommentItem]
          };
        }
        return c;
      });
    } else {
      // Top-level comment
      nextComments = [newCommentItem, ...(targetVid?.comments || [])];
    }

    const tree = buildCommentTree(nextComments);

    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              commentsCount: tree.count,
              comments: tree.comments
            }
          : v
      )
    );

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      setActiveCommentVideo((prev) =>
        prev
          ? {
              ...prev,
              commentsCount: tree.count,
              comments: tree.comments
            }
          : null
      );
    }

    // Persist to BunnyDB database via authoritative /api/interactions/comment endpoint (Live for everyone instantly)
    try {
      fetch("/api/interactions/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          comment: newCommentItem,
          userId: currentUser?.email || (currentUser as any)?.id || "anon",
          userEmail: currentUser?.email || "",
          userName: currentUser?.name || authorName,
          userAvatar: currentUser?.avatar || authorAvatar
        })
      })
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.commentsCount === 'number') {
          const authCommentsCount = data.commentsCount;
          setVideos(prev => prev.map(v => v.id === videoId ? { ...v, commentsCount: authCommentsCount } : v));
          setPlaces(prev => prev.map(p => (!p.reviews || !p.reviews.some((r: any) => r && r.id === videoId)) ? p : { ...p, reviews: p.reviews.map((v: any) => v.id === videoId ? { ...v, commentsCount: authCommentsCount } : v) }));
        }
      })
      .catch((err) => console.error("Comment interaction error:", err));
    } catch (err) {
      console.warn("BunnyDB comment sync warning:", err);
    }

    // Send social notification for comment / reply IMMEDIATELY
    if (currentUser && targetVid) {
      const { recipientEmail, recipientId, recipientHandle } = getAuthorNotificationRecipient(targetVid);

      sendSocialNotification({
        recipientEmail,
        recipientId,
        recipientHandle,
        type: "comment",
        user: {
          name: currentUser.name,
          avatar: currentUser.avatar,
          email: currentUser.email
        },
        text: `commented: "${text.slice(0, 50)}${text.length > 50 ? '...' : ''}" on your review of ${targetVid.placeName || "a place"}`,
        videoId: targetVid.id,
        videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
        placeName: targetVid.placeName,
        customId: `notif_comment_${newCommentItem.id}`
      }).catch(() => {});

      // If replying to someone else's comment, also notify the comment author!
      if (options?.replyToId) {
        const parentComm = (targetVid.comments || []).find((c) => c.id === options.replyToId);
        if (parentComm) {
          const parentAuthor = (parentComm.authorName || parentComm.authorHandle || "").trim();
          const cleanP = parentAuthor.replace(/^@/, "");
          if (parentAuthor && cleanP.toLowerCase() !== (currentUser.name || "").toLowerCase() && parentAuthor !== currentUser.email) {
            let pEmail = parentComm.authorHandle?.includes("@") ? parentComm.authorHandle : "";
            sendSocialNotification({
              recipientEmail: pEmail || cleanP,
              recipientHandle: parentComm.authorHandle || cleanP,
              recipientId: pEmail || cleanP,
              type: "comment",
              user: {
                name: currentUser.name,
                avatar: currentUser.avatar,
                email: currentUser.email
              },
              text: `replied to your comment: "${text.slice(0, 50)}${text.length > 50 ? '...' : ''}"`,
              videoId: targetVid.id,
              videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
              placeName: targetVid.placeName,
              customId: `notif_reply_${newCommentItem.id}`
            }).catch(() => {});
          }
        }
      }
    }
  };

  // Handle Comment Like / Unlike (zero-friction)
  const handleToggleCommentLike = async (
    videoId: string,
    commentId: string,
    replyId?: string
  ) => {
    if (!currentUser) {
      await ensureAnonymousUser(false);
    }

    let updatedComments: ReviewComment[] = [];
    let targetIsLiked = false;
    let targetLikesCount = 0;

    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          const currentList = v.comments || [];
          if (replyId) {
            // Reply like toggle
            updatedComments = currentList.map((c) => {
              if (c.id === commentId && Array.isArray(c.replies)) {
                return {
                  ...c,
                  replies: c.replies.map((r) => {
                    if (r.id === replyId) {
                      const nextLiked = !r.isLiked;
                      const nextCount = nextLiked
                        ? (r.likesCount || 0) + 1
                        : Math.max(0, (r.likesCount || 0) - 1);
                      targetIsLiked = nextLiked;
                      targetLikesCount = nextCount;
                      return { ...r, isLiked: nextLiked, likesCount: nextCount };
                    }
                    return r;
                  })
                };
              }
              return c;
            });
          } else {
            // Top comment like toggle
            updatedComments = currentList.map((c) => {
              if (c.id === commentId) {
                const nextLiked = !c.isLiked;
                const nextCount = nextLiked
                  ? (c.likesCount || 0) + 1
                  : Math.max(0, (c.likesCount || 0) - 1);
                targetIsLiked = nextLiked;
                targetLikesCount = nextCount;
                return { ...c, isLiked: nextLiked, likesCount: nextCount };
              }
              return c;
            });
          }
          return {
            ...v,
            comments: updatedComments
          };
        }
        return v;
      })
    );

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      setActiveCommentVideo((prev) =>
        prev
          ? {
              ...prev,
              comments: updatedComments
            }
          : null
      );
    }

    // Persist to BunnyDB database & SQLite
    try {
      const dataToSave = cleanData({ comments: updatedComments });

      fetch(`/api/nosql/videoReviews/${videoId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: dataToSave, merge: true })
      }).catch(() => {});
      fetch("/api/interactions/comment/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          commentId,
          replyId,
          userId: currentUser?.email || auth.currentUser?.uid,
          isLiked: targetIsLiked,
          likesCount: targetLikesCount
        })
      }).catch(() => {});
    } catch (err) {
      console.warn("BunnyDB comment like sync warning:", err);
    }

    // Send social activity notification to comment/reply author
    if (currentUser) {
      const targetVid =
        videos.find((v) => v.id === videoId) ||
        videosRef.current.find((v) => v.id === videoId) ||
        (activeCommentVideo && activeCommentVideo.id === videoId ? activeCommentVideo : null) ||
        places.flatMap((p) => p.reviews || []).find((v) => (v as any).id === videoId);

      if (targetVid && targetVid.comments) {
        let likedComment: any = null;
        if (replyId) {
          const parent = targetVid.comments.find((c) => c.id === commentId);
          likedComment = parent?.replies?.find((r) => r.id === replyId);
        } else {
          likedComment = targetVid.comments.find((c) => c.id === commentId);
        }

        const isNowLiked = updatedComments.some((c) => {
          if (replyId) {
            return c.replies?.some((r) => r.id === replyId && r.isLiked);
          }
          return c.id === commentId && c.isLiked;
        });

        if (isNowLiked && likedComment) {
          const authorName = (likedComment.authorName || likedComment.authorHandle || likedComment.user?.name || "").trim();
          const cleanH = authorName.replace(/^@/, "");
          let authorEmail = likedComment.authorHandle?.includes("@") ? likedComment.authorHandle : (likedComment.user?.email || "");
          if (authorEmail !== currentUser.email && cleanH.toLowerCase() !== (currentUser.name || "").toLowerCase()) {
            sendSocialNotification({
              recipientEmail: authorEmail || cleanH,
              recipientHandle: cleanH || authorName,
              recipientId: authorEmail || cleanH,
              type: "like",
              user: {
                name: currentUser.name,
                avatar: currentUser.avatar,
                email: currentUser.email
              },
              text: `liked your comment: "${(likedComment.text || "").slice(0, 40)}${(likedComment.text || "").length > 40 ? '...' : ''}"`,
              videoId: targetVid.id,
              videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
              placeName: targetVid.placeName
            }).catch(() => {});
          }
        }
      }
    }
  };

  // Handle Creator Hearting a comment
  const handleToggleCreatorHeart = async (
    videoId: string,
    commentId: string,
    replyId?: string
  ) => {
    let updatedComments: ReviewComment[] = [];

    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          const currentList = v.comments || [];
          if (replyId) {
            updatedComments = currentList.map((c) => {
              if (c.id === commentId && Array.isArray(c.replies)) {
                return {
                  ...c,
                  replies: c.replies.map((r) =>
                    r.id === replyId ? { ...r, likedByCreator: !r.likedByCreator } : r
                  )
                };
              }
              return c;
            });
          } else {
            updatedComments = currentList.map((c) =>
              c.id === commentId ? { ...c, likedByCreator: !c.likedByCreator } : c
            );
          }
          return { ...v, comments: updatedComments };
        }
        return v;
      })
    );

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      setActiveCommentVideo((prev) =>
        prev ? { ...prev, comments: updatedComments } : null
      );
    }

    try {
      const dataToSave = cleanData({ comments: updatedComments });

      fetch(`/api/nosql/videoReviews/${videoId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: dataToSave, merge: true })
      }).catch(() => {});
      fetch("/api/interactions/comment/heart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          commentId,
          replyId,
          userId: currentUser?.email || auth.currentUser?.uid,
          likedByCreator: updatedComments.some((c) => {
            if (replyId) return c.replies?.some((r) => r.id === replyId && r.likedByCreator);
            return c.id === commentId && c.likedByCreator;
          })
        })
      }).catch(() => {});
    } catch (err) {
      console.warn("BunnyDB creator heart sync warning:", err);
    }

    // Send social activity notification to comment author if creator loved it
    if (currentUser) {
      const targetVid =
        videos.find((v) => v.id === videoId) ||
        videosRef.current.find((v) => v.id === videoId) ||
        (activeCommentVideo && activeCommentVideo.id === videoId ? activeCommentVideo : null) ||
        places.flatMap((p) => p.reviews || []).find((v) => (v as any).id === videoId);

      if (targetVid && targetVid.comments) {
        let lovedComment: any = null;
        if (replyId) {
          const parent = targetVid.comments.find((c) => c.id === commentId);
          lovedComment = parent?.replies?.find((r) => r.id === replyId);
        } else {
          lovedComment = targetVid.comments.find((c) => c.id === commentId);
        }

        const isLoved = updatedComments.some((c) => {
          if (replyId) return c.replies?.some((r) => r.id === replyId && r.likedByCreator);
          return c.id === commentId && c.likedByCreator;
        });

        if (isLoved && lovedComment) {
          const cAuthor = (lovedComment.authorName || lovedComment.authorHandle || "").trim();
          const cleanH = cAuthor.replace(/^@/, "");
          let aEmail = lovedComment.authorHandle?.includes("@") ? lovedComment.authorHandle : "";
          if (aEmail !== currentUser.email && cleanH.toLowerCase() !== (currentUser.name || "").toLowerCase()) {
            sendSocialNotification({
              recipientEmail: aEmail || cleanH,
              recipientHandle: cleanH || cAuthor,
              recipientId: aEmail || cleanH,
              type: "like",
              user: {
                name: currentUser.name,
                avatar: currentUser.avatar,
                email: currentUser.email
              },
              text: `loved your comment: "${(lovedComment.text || "").slice(0, 40)}${(lovedComment.text || "").length > 40 ? '...' : ''}"`,
              videoId: targetVid.id,
              videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
              placeName: targetVid.placeName
            }).catch(() => {});
          }
        }
      }
    }
  };

  // Handle Deleting a Comment or Reply
  const handleDeleteComment = async (
    videoId: string,
    commentId: string,
    replyId?: string
  ) => {
    const targetDeletedId = replyId || commentId;
    if (targetDeletedId) {
      try {
        const delRaw = localStorage.getItem("copo_deleted_comments");
        const delList: string[] = delRaw ? JSON.parse(delRaw) : [];
        if (!delList.includes(targetDeletedId)) {
          delList.push(targetDeletedId);
          localStorage.setItem("copo_deleted_comments", JSON.stringify(delList));
        }
      } catch (e) {}
    }

    let updatedComments: ReviewComment[] = [];

    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          const currentList = v.comments || [];
          if (replyId) {
            updatedComments = currentList.map((c) => {
              if (c.id === commentId && Array.isArray(c.replies)) {
                return {
                  ...c,
                  replies: c.replies.filter((r) => r.id !== replyId)
                };
              }
              return c;
            });
          } else {
            updatedComments = currentList.filter((c) => c.id !== commentId);
          }

          let totalCount = 0;
          updatedComments.forEach((c) => {
            totalCount += 1;
            if (Array.isArray(c.replies)) totalCount += c.replies.length;
          });

          return {
            ...v,
            commentsCount: totalCount,
            comments: updatedComments
          };
        }
        return v;
      })
    );

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      let totalCount = 0;
      updatedComments.forEach((c) => {
        totalCount += 1;
        if (Array.isArray(c.replies)) totalCount += c.replies.length;
      });

      setActiveCommentVideo((prev) =>
        prev
          ? {
              ...prev,
              commentsCount: totalCount,
              comments: updatedComments
            }
          : null
      );
    }

    try {
      let totalCount = 0;
      updatedComments.forEach((c) => {
        totalCount += 1;
        if (Array.isArray(c.replies)) totalCount += c.replies.length;
      });

      // Update cached feed immediately to prevent resurrection on page reload
      try {
        const cached = localStorage.getItem(YOOUZ_VIDEOS_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            const updatedCache = parsed.map((v: any) =>
              v.id === videoId ? { ...v, comments: updatedComments, commentsCount: totalCount } : v
            );
            localStorage.setItem(YOOUZ_VIDEOS_CACHE_KEY, JSON.stringify(updatedCache));
          }
        }
      } catch (e) {}

      const dataToSave = cleanData({ comments: updatedComments, commentsCount: totalCount });

      fetch(`/api/nosql/videoReviews/${videoId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: dataToSave, merge: true })
      }).catch(() => {});
      fetch("/api/interactions/comment/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          commentId,
          replyId,
          userId: currentUser?.email || auth.currentUser?.uid
        })
      }).catch(() => {});

      window.dispatchEvent(
        new CustomEvent("copo-delete-comment", {
          detail: { videoId, commentId, replyId, comments: updatedComments, commentsCount: totalCount }
        })
      );
    } catch (err) {
      console.warn("delete comment sync warning:", err);
    }
  };

  // Handle Adding/Updating Owner Response on Review - fully synced with BunnyDB
  const handleSaveOwnerResponse = async (videoId: string, text: string) => {
    const cleanText = text.trim();
    const ownerResp = cleanText ? {
      text: cleanText,
      respondedAt: "Just now",
      respondedAtMs: Date.now()
    } : undefined;

    let updatedComments: ReviewComment[] = [];

    setVideos((prev) => {
      const updated = prev.map((v) => {
        if (v.id === videoId) {
          const existingComments = v.comments || [];
          // Preserve all real user and business owner comments in the thread
          const cleanExisting = existingComments.filter((c) => c.id !== `owner_comm_${videoId}`);
          updatedComments = cleanExisting;

          return {
            ...v,
            ownerResponse: ownerResp,
            comments: updatedComments,
            commentsCount: updatedComments.length
          };
        }
        return v;
      });
      return updated;
    });

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      setActiveCommentVideo((prev) =>
        prev
          ? {
              ...prev,
              ownerResponse: ownerResp,
              comments: updatedComments,
              commentsCount: updatedComments.length
            }
          : null
      );
    }

    // Persist to Server and BunnyDB database via dedicated endpoint
    try {
      fetch("/api/videos/owner-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          text: cleanText
        })
      }).catch(() => {});
    } catch (e) {}

    // Send social notification to review author that business responded
    if (cleanText) {
      const targetVid =
        videos.find((v) => v.id === videoId) ||
        videosRef.current.find((v) => v.id === videoId) ||
        (activeCommentVideo && activeCommentVideo.id === videoId ? activeCommentVideo : null) ||
        places.flatMap((p) => p.reviews || []).find((v) => (v as any).id === videoId);

      if (targetVid) {
        const { recipientEmail, recipientId, recipientHandle } = getAuthorNotificationRecipient(targetVid);
        const placeName = targetVid.placeName || "Business";
        sendSocialNotification({
          recipientEmail,
          recipientId,
          recipientHandle,
          type: "comment",
          user: {
            name: `${placeName} (Owner)`,
            avatar: targetVid.placeLogoUrl || getSafeAvatarUrl(null, placeName, placeName),
            email: currentUser?.email || "owner@yoouz.com"
          },
          text: `responded to your review: "${cleanText.slice(0, 50)}${cleanText.length > 50 ? '...' : ''}"`,
          videoId: targetVid.id,
          videoThumbnail: resolveVideoPosterUrl(targetVid) || targetVid.author?.avatar,
          placeName: targetVid.placeName
        }).catch(() => {});
      }
    }
  };

  // Handle Deleting Owner Response
  const handleDeleteOwnerResponse = async (videoId: string) => {
    let updatedComments: ReviewComment[] = [];

    setVideos((prev) => {
      const updated = prev.map((v) => {
        if (v.id === videoId) {
          const { ownerResponse, ...rest } = v;
          updatedComments = (v.comments || []).filter((c) => c.id !== `owner_comm_${videoId}`);
          return {
            ...rest,
            ownerResponse: undefined,
            comments: updatedComments,
            commentsCount: updatedComments.length
          };
        }
        return v;
      });
      return updated;
    });

    if (activeCommentVideo && activeCommentVideo.id === videoId) {
      setActiveCommentVideo((prev) => {
        if (!prev) return null;
        const { ownerResponse, ...rest } = prev;
        return {
          ...rest,
          ownerResponse: undefined,
          comments: updatedComments,
          commentsCount: updatedComments.length
        };
      });
    }

    try {
      fetch("/api/videos/owner-response", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId })
      }).catch(() => {});
    } catch (e) {}
  };

  // Detect mobile phone / touch tablet where native OS camera capture is available
  const isMobileCameraCapable = (): boolean => {
    if (typeof window === "undefined") return false;
    const ua = navigator.userAgent || "";
    const isMobileOrTabletUA =
      /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
      (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    return isMobileOrTabletUA || window.innerWidth < 768;
  };

  // Synchronous native camera launch inside the direct user tap gesture (iOS Safari + Android Chrome compliant)
  const triggerInstantNativeCamera = (place: Place): boolean => {
    if (!isMobileCameraCapable()) return false;
    const inputEl = globalNativeCameraInputRef.current;
    if (!inputEl) return false;
    pendingNativeCameraPlaceRef.current = place;
    setPreselectedPlaceForRecording(place);
    // Pre-warm lazy CopoCreateModal chunk while user snaps photo so Photo + Star Rating opens in 0ms
    void import("./components/CopoCreateModal").catch(() => {});
    try {
      inputEl.value = "";
      inputEl.click();
      return true;
    } catch {
      return false;
    }
  };

  const handleGlobalNativeCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const targetPlace =
      pendingNativeCameraPlaceRef.current ||
      preselectedPlaceForRecording ||
      activeDrawerPlace ||
      drawerPlace;
    if (targetPlace) {
      setPreselectedPlaceForRecording(targetPlace);
    }
    setInitialCapturedPhotoFile(file);
    setIsCreateModalOpen(true);
  };

  // Handle Opening the Create Review Flow (zero-friction — launches native camera directly on mobile when business is known)
  const handleOpenCreateReview = (place: Place | null = null) => {
    if (place && triggerInstantNativeCamera(place)) {
      return;
    }
    setInitialCapturedPhotoFile(null);
    setPreselectedPlaceForRecording(place);
    setIsCreateModalOpen(true);
  };

  // Handle Deleting a Video Review (opens sleek in-app confirmation modal)
  const handleDeleteVideo = (videoId: string) => {
    if (!videoId) return;
    setPendingDeleteVideoId(videoId);
  };

  const handleConfirmDeleteVideo = async () => {
    if (!pendingDeleteVideoId || isDeletingReview) return;
    const targetId = pendingDeleteVideoId;
    setIsDeletingReview(true);
    try {
      await handleAdminDeleteVideo(targetId);
    } finally {
      setIsDeletingReview(false);
      setPendingDeleteVideoId(null);
    }
  };

  // Helper to robustly check if a place is saved in user's profile
  const isPlaceSaved = (p: Place | null) => {
    if (!p) return false;
    const pId = (p.id || "").toLowerCase().trim();
    const domain = extractCleanDomain(p.brandDomain || p.website || p.id || "").toLowerCase().trim();
    const pName = (p.name || "").toLowerCase().trim();
    return savedPlaceIds.some((id) => {
      if (!id) return false;
      const norm = id.toLowerCase().trim();
      const cleanNorm = extractCleanDomain(norm);
      return (pId && norm === pId) || (domain && (norm === domain || cleanNorm === domain)) || (pName && norm === pName);
    });
  };

  // Handle Grab / Save Place to Profile
  const handleToggleGrabPlace = (place: Place) => {
    if (!place) return;
    setPlaces((prev) => {
      if (prev.some((p) => p.id === place.id)) return prev;
      return [place, ...prev];
    });

    const isCurrentlySaved = isPlaceSaved(place);
    const pId = (place.id || "").toLowerCase().trim();
    const domain = extractCleanDomain(place.brandDomain || place.website || place.id || "").toLowerCase().trim();
    const pName = (place.name || "").toLowerCase().trim();
    const targetKeys = Array.from(new Set([pId, domain, pName].filter(Boolean)));

    setSavedPlaceIds((prev) => {
      let next: string[];
      if (isCurrentlySaved) {
        next = prev.filter((id) => {
          if (!id) return false;
          const norm = id.toLowerCase().trim();
          const cleanNorm = extractCleanDomain(norm);
          return !targetKeys.some((k) => norm === k || cleanNorm === k);
        });
      } else {
        const keyToAdd = place.id || domain || place.name;
        next = Array.from(new Set([keyToAdd, ...prev]));
      }
      
      // Sync with server and send notification to business owner
      const currentEmail = currentUser?.email || auth.currentUser?.email;
      if (currentEmail) {
        fetch("/api/interactions/bookmark", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: "place_bookmark",
            placeId: place.id || domain || place.name,
            placeName: place.name || "Business",
            userId: currentEmail,
            userName: currentUser?.name || "Member",
            userAvatar: currentUser?.avatar || "",
            isBookmarked: !isCurrentlySaved
          })
        }).catch(() => {});
      }
      
      try {
        localStorage.setItem("copo_saved_place_ids", JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  // Handle Save / Bookmark Creator
  const handleToggleSaveCreator = (author: VideoAuthor) => {
    if (!author?.name) return;
    const cleanName = author.name.toLowerCase();
    setSavedCreators((prev) => {
      const exists = prev.includes(cleanName);
      let next;
      if (exists) {
        next = prev.filter((n) => n !== cleanName);
      } else {
        next = [...prev, cleanName];
      }
      
      // Sync with server NoSQL
      const currentEmail = currentUser?.email || auth.currentUser?.email;
      if (currentEmail) {
        const docId = `fav_creator_${currentEmail.replace(/[^a-zA-Z0-9]/g, '_')}_${cleanName.replace(/[^a-zA-Z0-9]/g, '_')}`;
        if (!exists) {
          fetch(`/api/nosql/saved_creators/${docId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: {
                id: docId,
                userId: currentEmail,
                creatorName: cleanName,
                author: author,
                createdAt: new Date().toISOString()
              }
            })
          }).catch(() => {});
        } else {
          fetch(`/api/nosql/saved_creators/${docId}`, { method: "DELETE" }).catch(() => {});
        }
      }

      try {
        localStorage.setItem("yoouz_saved_creators", JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  // Handle Updating Business Information (Claim, Edit, Add Phone/Website/Hours)
  const handleUpdatePlace = (updatedPlace: Place, skipServerSync = false) => {
    if (!updatedPlace || !updatedPlace.id) return;
    const updatedSlug = getPlaceSlug(updatedPlace.id);
    const updatedDomain = extractCleanDomain(updatedPlace.brandDomain || updatedPlace.website || updatedPlace.id);
    const updatedName = (updatedPlace.name || "").toLowerCase().trim();

    setPlaces((prev) => {
      let matched = false;
      const nextList = prev.map((p) => {
        const pSlug = getPlaceSlug(p.id);
        const pDomain = extractCleanDomain(p.brandDomain || p.website || p.id);
        const pName = (p.name || "").toLowerCase().trim();

        const isMatch = p.id === updatedPlace.id || 
                        (updatedSlug && pSlug === updatedSlug) || 
                        (updatedDomain && pDomain === updatedDomain);
        
        if (isMatch) {
          matched = true;
          
          // Safety: If the names are significantly different, it might be a different business 
          // that the search engine incorrectly mapped to the same domain. 
          // In this case, we MUST NOT keep the old banner/logo if the new one is missing, 
          // because it causes "ghost" images from previous businesses.
          const cleanNorm = (str: string) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
          const normUpdated = cleanNorm(updatedName);
          const normP = cleanNorm(pName);
          const isNameDrasticallyDifferent = normUpdated && normP && 
            !normUpdated.includes(normP) && !normP.includes(normUpdated) &&
            normUpdated.length > 3 && normP.length > 3;

          const finalBanner = isNameDrasticallyDifferent ? (updatedPlace.bannerUrl || "") : (updatedPlace.bannerUrl || p.bannerUrl || "");
          const finalLogo = isNameDrasticallyDifferent 
            ? ((updatedPlace.logoUrl && !isFaviconUrl(updatedPlace.logoUrl)) ? updatedPlace.logoUrl : "")
            : ((updatedPlace.logoUrl && !isFaviconUrl(updatedPlace.logoUrl)) ? updatedPlace.logoUrl : ((p.logoUrl && !isFaviconUrl(p.logoUrl)) ? p.logoUrl : ""));

          return {
            ...p,
            ...updatedPlace,
            id: updatedPlace.id || p.id,
            bannerUrl: finalBanner,
            ogImage: finalBanner,
            logoUrl: finalLogo,
            avatarUrl: finalLogo
          };
        }
        return p;
      });

      const finalList = matched ? nextList : [updatedPlace, ...prev];
      try {
        localStorage.setItem("yoouz_cached_places", JSON.stringify(finalList));
        
        // Sync active business session if matching updated place
        const rawSession = localStorage.getItem("copo_business_verified_session");
        if (rawSession) {
          const parsed = JSON.parse(rawSession);
          if (parsed && (parsed.placeId === updatedPlace.id || parsed.domain === updatedPlace.id || parsed.domain === updatedPlace.brandDomain || (updatedPlace.id === 'yoouz.com' && parsed.domain?.includes('yoouz')))) {
            parsed.isPremium = Boolean((updatedPlace as any).isPremium);
            parsed.plan = (updatedPlace as any).plan || ((updatedPlace as any).isPremium ? "premium" : "free");
            localStorage.setItem("copo_business_verified_session", JSON.stringify(parsed));
          }
        }
      } catch (e) {}
      return finalList;
    });

    if (selectedPlaceIdForDrawer && !isValidDomainUrl(selectedPlaceIdForDrawer) && updatedPlace.id && isValidDomainUrl(updatedPlace.id)) {
      const oldNonDomainId = selectedPlaceIdForDrawer;
      setSelectedPlaceIdForDrawer(updatedPlace.id);
      fetch(`/api/nosql/places/${encodeURIComponent(oldNonDomainId)}`, { method: "DELETE" }).catch(() => {});
      try {
        const cleanPath = buildLocalizedPath(`/reviews/${encodeURIComponent(updatedPlace.id)}`, language);
        if (window.location.pathname !== cleanPath) {
          window.history.replaceState(null, "", cleanPath);
        }
      } catch (e) {}
    }

    if (skipServerSync) return;

    // Mirror updates to BunnyDB using canonical domain when available, or direct place ID for scraped venues
    const extractedDomain = extractCleanDomain(updatedPlace.id || updatedPlace.brandDomain || "");
    const canonicalSaveId = (extractedDomain && isValidDomainUrl(extractedDomain))
      ? extractedDomain
      : String(updatedPlace.id || "").trim();
    if (!canonicalSaveId) return;

    try {
      const { explicitBannerUpdate, explicitLogoUpdate, ...cleanPlaceData } = updatedPlace as any;
      const payload = {
        data: {
          ...cleanPlaceData,
          id: canonicalSaveId,
          ...(extractedDomain && isValidDomainUrl(extractedDomain) ? { brandDomain: extractedDomain } : {})
        },
        merge: true,
        ...(explicitBannerUpdate ? { explicitBannerUpdate: true } : {}),
        ...(explicitLogoUpdate ? { explicitLogoUpdate: true } : {})
      };
      fetch(`/api/nosql/places/${encodeURIComponent(canonicalSaveId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch((e) => console.error("Error updating place in BunnyDB:", e));

      fetch(`/api/nosql/business_profiles/${encodeURIComponent(canonicalSaveId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch(() => {});

      if (canonicalSaveId.includes('yoouz') || updatedPlace.name?.toLowerCase() === 'yoouz') {
        fetch(`/api/nosql/places/yoouz.com`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }).catch(() => {});
      }
    } catch (err) {
      console.error("Failed to sync updated place to databases:", err);
    }
  };

  // Handle Publishing New Video Review
  const handlePublishVideoReview = (newReview: VideoReview) => {
    setIsCreateModalOpen(false);
    setPreselectedPlaceForRecording(null);
    
    // Ensure flags for feed pagination persistence
    (newReview as any).isLocalUpload = true;
    if (!newReview.createdAtMs) newReview.createdAtMs = Date.now();

    // Stamp active user's identity/handle cleanly (preserving U/XXXXXX or custom username without clobbering modal state)
    const effectiveUser = currentUser || (() => {
      try {
        const stored = typeof window !== "undefined" ? (localStorage.getItem("copo_user_profile") || localStorage.getItem("copo_user")) : null;
        if (stored) return JSON.parse(stored);
      } catch (e) {}
      return null;
    })();

    const fullUserName = (
      effectiveUser?.username ||
      (((effectiveUser as any)?.firstName && (effectiveUser as any)?.lastName)
        ? `${String((effectiveUser as any).firstName).trim()} ${String((effectiveUser as any).lastName).trim()}`.trim()
        : (effectiveUser?.name || ""))
    ).trim();

    if (fullUserName) {
      const currentAuthor = (newReview.author && typeof newReview.author === "object") ? newReview.author : ({} as any);
      const bestName = currentAuthor.name || fullUserName;
      const defaultHandle = `@${bestName.replace(/^U\//i, "u_").replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_]/g, "")}`;

      newReview.authorName = bestName;
      newReview.author = {
        ...currentAuthor,
        name: bestName,
        handle: currentAuthor.handle || effectiveUser?.handle || defaultHandle,
        avatar: effectiveUser?.avatar || currentAuthor.avatar || newReview.authorAvatar,
        location: effectiveUser?.location || currentAuthor.location || "",
        city: effectiveUser?.city || currentAuthor.city || "",
        country: effectiveUser?.country || currentAuthor.country || "",
        isVerified: false,
        isLocalGuide: false
      };
      if (newReview.author.avatar) {
        newReview.authorAvatar = newReview.author.avatar;
      }
      updateUserRegistry({
        ...effectiveUser,
        name: bestName,
        handle: newReview.author.handle,
        avatar: newReview.author.avatar,
        location: newReview.author.location
      });
    }

    setVideos((prev) => {
      return [newReview, ...prev.filter((v) => v.id !== newReview.id)];
    });
    setSelectedPlaceIdForDrawer(null);
    setSelectedAuthorForDrawer(null);
    setFullscreenFeedContext(null);
    setActiveSection("home");
    setActiveSubTab("discover");
    setCurrentVideoIndex(0);
    savedHomeVideoIndexRef.current = 0;
    setPendingVideoId(newReview.id);

    if (effectiveUser) {
      const nextCount = (effectiveUser.videoReviewCount || effectiveUser.photosCount || 0) + 1;
      const updatedUser: UserProfile = {
        ...effectiveUser,
        name: effectiveUser.username || effectiveUser.name,
        videoReviewCount: nextCount,
        photosCount: nextCount,
        isVerified: false
      };
      setCurrentUser(updatedUser);
      updateUserRegistry(updatedUser);
      try {
        localStorage.setItem("copo_user", JSON.stringify(updatedUser));
        localStorage.setItem("copo_user_profile", JSON.stringify(updatedUser));
      } catch (e) {}

      setAllRegisteredUsers((prev) =>
        prev.map((u) => {
          if (
            (u.email && effectiveUser.email && u.email.toLowerCase() === effectiveUser.email.toLowerCase()) ||
            (u.id && effectiveUser.id && u.id === effectiveUser.id)
          ) {
            return {
              ...u,
              name: updatedUser.name,
              videoReviewCount: nextCount,
              photosCount: nextCount,
              isVerified: false
            };
          }
          return u;
        })
      );

      fetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...updatedUser,
          email: effectiveUser.email,
          name: updatedUser.name,
          location: effectiveUser.location,
          avatar: effectiveUser.avatar,
          bio: effectiveUser.bio,
          videoReviewCount: nextCount,
          photosCount: nextCount,
          isVerified: false
        })
      }).catch(() => {});
    }

    const { photoDataUrl: _omitPhotoDataUrl, ...leanReview } = newReview as any;

    // Persist to local durable backup store so it is never dropped across reload or navigation
    try {
      const existingSaved = localStorage.getItem("yoouz_local_created_reviews");
      let list: any[] = [];
      if (existingSaved) {
        try { list = JSON.parse(existingSaved); } catch (e) {}
      }
      if (!Array.isArray(list)) list = [];
      list = [leanReview, ...list.filter((v: any) => v && v.id !== newReview.id)].slice(0, 50);
      localStorage.setItem("yoouz_local_created_reviews", JSON.stringify(list));
    } catch (e) {}

    // Double-sync to Bunny Database and Server
    try {
      fetch("/api/videos/save-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leanReview)
      }).catch(() => {});

      fetch(`/api/nosql/videoReviews/${newReview.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: leanReview, merge: true })
      }).catch(() => {});
    } catch (e) {}

    // Ensure place exists in places list or update its rating/review count and persist to DB
    setPlaces((prev) => {
      const exists = prev.some((p) => isPlaceReviewMatch(newReview, p));
      let targetPlace: Place;
      let nextList: Place[];

      if (!exists) {
        targetPlace = synthesizePlaceFromReview(newReview, prev);
        targetPlace = {
          ...targetPlace,
          reviews: [newReview, ...(targetPlace.reviews || [])]
        };
        nextList = [targetPlace, ...prev];
      } else {
        nextList = prev.map((p) => {
          if (isPlaceReviewMatch(newReview, p)) {
            const newTotalReviews = (p.totalReviews || 0) + 1;
            const newRating = Number(
              (((p.rating || 5) * (p.totalReviews || 1) + newReview.rating) / newTotalReviews).toFixed(1)
            );
            const existingReviews = Array.isArray(p.reviews) ? p.reviews : [];
            const newReviews = [newReview, ...existingReviews.filter((r) => r.id !== newReview.id)];
            targetPlace = {
              ...p,
              reviews: newReviews,
              rating: newRating,
              totalReviews: newTotalReviews,
              videoReviewCount: (p.videoReviewCount || 0) + 1,
              logoUrl: p.logoUrl || newReview.placeLogoUrl || p.avatarUrl || "",
              avatarUrl: p.avatarUrl || newReview.placeLogoUrl || p.logoUrl || "",
              bannerUrl: p.bannerUrl || newReview.placeBannerUrl || p.ogImage || "",
              ogImage: p.ogImage || newReview.placeBannerUrl || p.bannerUrl || "",
              website: p.website || newReview.placeWebsite || "",
              description: getEffectivePlaceDescription({
                ...p,
                description: newReview.placeDescription || p.description,
                name: p.name || newReview.placeName
              })
            };
            return targetPlace;
          }
          return p;
        });
      }

      // Persist place directly to database so it is remembered forever
      if (targetPlace! && targetPlace.id) {

        fetch(`/api/nosql/places/${targetPlace.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: targetPlace, merge: true })
        }).catch(() => {});
      }

      // Dispatch instant live notification to business owner and subscribers
      try {
        const placeNameClean = newReview.placeName || targetPlace?.name || "your business";
        const placeIdClean = targetPlace?.id || newReview.placeId || "";
        const bizEmail = targetPlace?.claimedByEmail || (placeIdClean.includes(".") ? placeIdClean : undefined);

        sendSocialNotification({
          recipientEmail: bizEmail,
          recipientId: placeIdClean,
          recipientHandle: placeNameClean,
          type: "review",
          user: {
            name: currentUser?.name || newReview.author?.name || "A reviewer",
            avatar: currentUser?.avatar || newReview.author?.avatar || "",
            email: currentUser?.email || ""
          },
          text: `posted a ${newReview.rating}★ photo review for ${placeNameClean}`,
          videoId: newReview.id,
          videoThumbnail: resolveVideoPosterUrl(newReview) || newReview.author?.avatar,
          placeId: placeIdClean,
          placeName: placeNameClean,
          customId: `notif_review_${newReview.id}`
        }).catch(() => {});
      } catch (e) {}

      return nextList;
    });
  };

  const bookmarkedVideos = useMemo(() => {
    return videos.filter((v) => v.isBookmarked);
  }, [videos]);

  const savedPlaces = useMemo(() => {
    return places.filter((p) => isPlaceSaved(p));
  }, [places, savedPlaceIds]);

  const savedCreatorsList = useMemo(() => {
    const authorMap = new Map<string, VideoAuthor>();
    videos.forEach((v) => {
      if (v.author && v.author.name) {
        const key = v.author.name.toLowerCase().replace(/^@+/, '').trim();
        authorMap.set(key, {
          ...v.author,
          location: v.author.location || (v.placeCity && v.placeCity.toLowerCase() !== 'online' ? v.placeCity : undefined)
        });
      }
    });
    allRegisteredUsers.forEach((u) => {
      if (u.name) {
        const uLower = u.name.toLowerCase().replace(/^@+/, '').trim();
        const uLoc = u.location || (u.city && u.country ? `${u.city}, ${u.country}` : (u.city || u.country || ''));
        const existing = authorMap.get(uLower);
        authorMap.set(uLower, {
          name: u.name,
          handle: u.handle || `@${u.name.toLowerCase().replace(/\s+/g, '')}`,
          avatar: getSafeAvatarUrl(u.avatar || existing?.avatar, u.name, u.handle || u.name),
          bio: u.bio || existing?.bio,
          location: uLoc || existing?.location,
          city: u.city || existing?.city,
          country: u.country || existing?.country,
          isVerified: false,
          videoReviewCount: existing?.videoReviewCount,
          followersCount: u.followersCount || existing?.followersCount || 0,
          isFollowed: currentUser?.followedAuthors?.includes(u.name) || false
        });
      }
    });

    return savedCreators.map((name) => {
      const lower = name.toLowerCase().replace(/^@+/, '').trim();
      const existing = authorMap.get(lower) || authorMap.get(name.toLowerCase());
      const regUser = allRegisteredUsers.find((u: any) => {
        const uName = (u.name || '').trim().toLowerCase();
        const uHandle = (u.handle || '').replace(/^@+/, '').trim().toLowerCase();
        const uEmail = (u.email || '').split('@')[0].toLowerCase();
        return uName === lower || uHandle === lower || uEmail === lower;
      });
      const known = KNOWN_COMMUNITY_USERS[lower] || KNOWN_COMMUNITY_USERS[name.toLowerCase()];
      const isCurrent = currentUser && (
        (currentUser.name || '').trim().toLowerCase() === lower ||
        (currentUser.email || '').split('@')[0].toLowerCase() === lower
      );
      const currentLoc = currentUser?.location || (currentUser?.city && currentUser?.country ? `${currentUser.city}, ${currentUser.country}` : (currentUser?.city || currentUser?.country || ''));
      const currentCity = currentUser?.city;
      const currentCountry = currentUser?.country;

      const loc = existing?.location || regUser?.location || known?.location || (isCurrent ? currentLoc : '') || '';
      const city = existing?.city || regUser?.city || (isCurrent ? currentCity : '') || '';
      const country = existing?.country || regUser?.country || (isCurrent ? currentCountry : '') || '';
      const anonDisplay = formatAnonymousUserDisplayName(existing?.name || regUser?.name || known?.name || name, regUser?.id || regUser?.email || name, false);
      const avatar = getSafeAvatarUrl((isCurrent ? currentUser?.avatar : undefined) || regUser?.avatar || existing?.avatar || known?.avatar, anonDisplay, regUser?.handle || known?.handle || anonDisplay);

      return {
        ...(existing || {}),
        name: anonDisplay,
        handle: existing?.handle || regUser?.handle || known?.handle || `@${anonDisplay.replace(/^U\//i, "u_").toLowerCase().replace(/[^a-z0-9_]/g, '')}`,
        avatar,
        location: loc,
        city,
        country,
        isVerified: false,
        isFollowed: currentUser?.followedAuthors?.includes(name) || existing?.isFollowed || false
      };
    });
  }, [videos, allRegisteredUsers, savedCreators, currentUser]);

  const handleOpenReport = (target: ReportTarget | VideoReview | { type: "user"; author: VideoAuthor } | { type: "place"; placeName: string; placeId: string }) => {
    if ("photoUrl" in target || "videoUrl" in target || ("placeId" in target && !("type" in target))) {
      setActiveReportTarget({ type: "video", video: target as VideoReview });
    } else if ("type" in target) {
      setActiveReportTarget(target as ReportTarget);
    }
    setIsReportModalOpen(true);
  };

  const handleBlockOrHide = (target: ReportTarget) => {
    if (target.video?.id) {
      const vidId = target.video.id;
      setHiddenVideoIds((prev) => {
        const next = Array.from(new Set([...prev, vidId]));
        try {
          localStorage.setItem("yoouz_hidden_videos", JSON.stringify(next));
        } catch (e) {}
        return next;
      });
    }
    if (target.author) {
      handleBlockUser(target.author.name || target.author.name, target.author.name);
    }
  };

  const isUserOwnerOfCommentPlace = useMemo(() => {
    if (!activeCommentVideo) return false;

    // 1. In consumer view (Home, Discover, Search), users browse and comment as personal consumer accounts
    if (activeSection !== 'business') return false;

    // 2. Check verified business session or claimed places storage for active business view
    try {
      const rawSession = localStorage.getItem('copo_business_verified_session');
      if (rawSession) {
        const sess = JSON.parse(rawSession);
        if (sess && sess.placeId === activeCommentVideo.placeId) {
          return true;
        }
      }
      const rawClaimed = localStorage.getItem('copo_claimed_places');
      if (rawClaimed) {
        const claimedList = JSON.parse(rawClaimed);
        if (Array.isArray(claimedList) && claimedList.includes(activeCommentVideo.placeId)) {
          return true;
        }
      }
    } catch (e) {}

    // 3. Check logged-in user credentials against place (EXCLUDE admin role check!)
    if (!currentUser) return false;
    const place = places.find((p) => p.id === activeCommentVideo.placeId);
    if (!place) return false;
    return Boolean(
      (place.claimedByEmail && currentUser.email === place.claimedByEmail) ||
      (place.ownerId && currentUser.id === place.ownerId) ||
      (place.staffEmails && currentUser.email && place.staffEmails.includes(currentUser.email))
    );
  }, [activeCommentVideo, places, currentUser, activeSection]);

  const activeCommentPlace = useMemo(() => {
    if (!activeCommentVideo) return null;
    return (
      places.find((p) => p.id === activeCommentVideo.placeId || (p.reviews && p.reviews.some((r) => r.id === activeCommentVideo.id))) ||
      null
    );
  }, [activeCommentVideo, places]);

  const activeCommentPlaceLogo = useMemo(() => {
    if (!activeCommentVideo) return "/favicon.svg";
    if (activeCommentPlace?.logoUrl && activeCommentPlace.logoUrl.trim() !== "" && !activeCommentPlace.logoUrl.startsWith("data:;")) {
      return activeCommentPlace.logoUrl;
    }
    if (activeCommentVideo.placeLogoUrl && activeCommentVideo.placeLogoUrl.trim() !== "" && !activeCommentVideo.placeLogoUrl.startsWith("data:;")) {
      return activeCommentVideo.placeLogoUrl;
    }
    const name = activeCommentPlace?.name || activeCommentVideo.placeName || "";
    const cleanName = name.toLowerCase().trim();
    if (!cleanName || cleanName.includes("yoouz") || cleanName.includes("owner") || cleanName.includes("business")) {
      return "/favicon.svg";
    }
    return getPlaceLogoUrl({ name, website: activeCommentPlace?.website || activeCommentVideo.placeWebsite, category: activeCommentPlace?.category || activeCommentVideo.placeCategory }) || getSafeAvatarUrl(null, name, name);
  }, [activeCommentVideo, activeCommentPlace]);

  const activeCommentPlaceName = useMemo(() => {
    return activeCommentPlace?.name || activeCommentVideo?.placeName || "Yoouz";
  }, [activeCommentPlace, activeCommentVideo]);

  const seoTitle = useMemo(() => {
    if (embedTargetId) return `Embedded Photo Review Feed for ${embedTargetId} - Yoouz`;
    if (activeSection === 'business') return 'Yoouz for Business - Claim Your Profile & Leverage Live Photo Reviews';
    if (activeSection === 'home' && activeSubTab === 'following') return 'Following - Your Favorite Reviewers on Yoouz';
    if (activeSection === 'home' && activeSubTab === 'discover') return 'Discover Authentic Live Photo Reviews on Yoouz';
    if (activeSection === 'admin') return 'Yoouz Admin Dashboard';
    return 'Yoouz - Real Photos. Real Proof. | Live Photo Reviews';
  }, [activeSection, activeSubTab, embedTargetId]);

  const seoDescription = useMemo(() => {
    if (embedTargetId) return `Browse authentic live photo reviews for ${embedTargetId} on Yoouz.`;
    if (activeSection === 'business') return 'Claim your business profile on Yoouz, monitor authentic live photo reviews, and connect with your customers through visual proof.';
    if (activeSection === 'home' && activeSubTab === 'following') return 'Browse the latest live photo reviews from the creators and local businesses you follow on Yoouz.';
    if (activeSection === 'home' && activeSubTab === 'discover') return 'Explore a vertical feed of authentic live photo reviews. Discover the best local businesses, restaurants, and services near you.';
    return 'Yoouz is the #1 authentic live photo review network. Discover local businesses, restaurants, cafes, services, and online brands with 100% genuine camera-only photo proof by real customers.';
  }, [activeSection, activeSubTab, embedTargetId]);

  const seoUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://yoouz.com';
    const url = new URL(window.location.href);
    return url.origin + url.pathname + url.search;
  }, [activeSection, activeSubTab]);

  // Background chunk pre-warmer: silently warm interactive drawers, players, and views
  // in gentle 2-at-a-time micro-batches with full error handling so every tap opens at 0ms
  // without saturating connection pools or emitting unhandled rejections during reloads.
  // Lazy-loaded route chunks are fetched on-demand or politely warmed on idle above without starving active routes.

  if (embedTargetId) {
    return (
      <div
        id="copo-app-root"
        className="w-full max-w-full h-[100dvh] min-h-[100dvh] bg-black text-white flex flex-col items-center justify-center overflow-hidden overscroll-none font-sans select-none antialiased relative"
      >
        <SEOTags title={`Embedded Photo Review Feed - Yoouz`} description={`Browse authentic live photo reviews for ${embedTargetId}`} url={seoUrl} />
        <Suspense fallback={null}>
        <CopoEmbedView
          embedId={embedTargetId}
          places={places}
          videos={videos}
          currentUser={currentUser}
          allUsers={allRegisteredUsers}
          onOpenComments={(video) => setActiveCommentVideo(video)}
          onOpenShare={(video) => setActiveShareVideo(video)}
          onOpenPlace={handleOpenPlaceDrawer}
          onOpenCreator={handleOpenCreatorDrawer}
          onToggleLike={handleToggleLike}
          onToggleBookmark={handleToggleBookmark}
          onToggleFollow={handleToggleFollow}
          onOpenReport={(v) => handleOpenReport({ type: "video", video: v })}
          onRecordReview={(place) => {
            handleOpenCreateReview(place || null);
          }}
          onOpenAuth={() => {}}
          onOpenMenu={() => setIsMobileNavDrawerOpen(true)}
          onOpenSearch={() => setIsSearchModalOpen(true)}
          onSelectSection={(section) => {
            if (section === "home") {
              setEmbedTargetId(null);
              setActiveSection("home");
            } else if (section === "search") {
              setIsSearchModalOpen(true);
            } else if (section === "record_review") {
              setIsCreateModalOpen(true);
            } else if (section === "messages" || section === "profile" || section === "notifications") {
              setEmbedTargetId(null);
              setActiveSection(section);
            } else {
              setEmbedTargetId(null);
              setActiveSection(section);
            }
          }}
          unreadNotifsCount={effectiveUnreadNotifsCount}
          unreadMessagesCount={calculateUnreadMessagesCount(messages, currentUser)}
          onCloseEmbed={() => {
            setEmbedTargetId(null);
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer(null);

            // 1. Send postMessage to host window if inside an iframe
            try {
              if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: "YOOUZ_EMBED_CLOSE", action: "close" }, "*");
                window.parent.postMessage({ type: "YOOUZ_CLOSE_MODAL", action: "close" }, "*");
                window.parent.postMessage("yoouz_close", "*");
              }
            } catch (e) {}

            // 2. If navigated from an external business website, return to referrer
            if (document.referrer && !document.referrer.includes(window.location.host)) {
              window.location.href = document.referrer;
            } else {
              // 3. Otherwise replace URL state synchronously to /
              try {
                window.history.replaceState(null, "", buildLocalizedPath("/", language));
              } catch (e) {}
            }
          }}
        />
        </Suspense>

        {/* Place Drawer */}
        {selectedPlaceIdForDrawer && (activeDrawerPlace || drawerPlace) && (
          <Suspense fallback={<ObsidianRouteSkeleton variant="drawer" />}>
          <CopoPlaceDrawer
            key={(activeDrawerPlace || drawerPlace)!.id}
            place={activeDrawerPlace || drawerPlace}
            allVideos={videos}
            onClose={handleCloseDrawers}
            onSelectVideo={(videoId) => handleSelectVideoById(videoId, "place")}
            onToggleGrabPlace={handleToggleGrabPlace}
            onUpdatePlace={handleUpdatePlace}
            onToggleFollowPlace={handleToggleFollowPlace}
            onOpenReport={handleOpenReport}
            isSaved={isPlaceSaved(activeDrawerPlace || drawerPlace)}
            reviewSort={placeReviewSort}
            onSortChange={(sort) => {
              setPlaceReviewSort(sort);
              setCurrentVideoIndex(0);
            }}
            starFilter={placeStarFilter}
            onStarFilterChange={(stars) => {
              setPlaceStarFilter(stars);
              setCurrentVideoIndex(0);
            }}
            currentUser={currentUser}
            onRecordForPlace={handleOpenCreateReview}
            onStartChat={handleStartChat}
            onClaimBusiness={(place) => {
              setBusinessClaimTargetPlace(place);
              setBusinessInitialMode('claim');
              handleCloseDrawers();
              setActiveSection('business');
            }}
            onOpenPlace={(bizId) => handleOpenPlaceDrawer(bizId)}
            onOpenCreator={(creator) =>
              handleOpenCreatorDrawer({
                id: creator.id || creator.userId || creator.name,
                userId: creator.userId || creator.id,
                name: creator.name,
                handle: creator.handle || creator.name,
                avatar: creator.avatar || "",
              })
            }
          />
          </Suspense>
        )}

        {/* Creator Drawer */}
        {selectedAuthorForDrawer && (
          <Suspense fallback={<ObsidianRouteSkeleton variant="drawer" />}>
          <CopoCreatorDrawer
            author={selectedAuthorForDrawer}
            allVideos={videos}
            places={places}
            currentUser={currentUser}
            allUsers={allRegisteredUsers}
            activeVideoId={videos[currentVideoIndex]?.id}
            onClose={handleCloseDrawers}
            onSelectVideo={(videoId) => handleSelectVideoById(videoId, "creator")}
            onToggleFollow={handleToggleFollow}
            onToggleFollowPlace={handleToggleFollowPlace}
            onStartChat={handleStartChat}
            onUpdateProfile={handleUpdateProfile}
            onOpenReport={(author) => handleOpenReport({ type: "user", author })}
            onRecordReview={handleOpenCreateReview}
            onDeleteVideo={handleDeleteUserVideo}
            isSaved={selectedAuthorForDrawer ? savedCreators.includes(selectedAuthorForDrawer.name.toLowerCase()) : false}
            onToggleSaveCreator={handleToggleSaveCreator}
            onOpenCreator={handleOpenCreatorDrawer}
            onDeactivateProfile={async () => {
              await handleDeactivateProfile();
              handleCloseDrawers();
            }}
            onDeleteProfile={async () => {
              await handleDeleteProfile();
              handleCloseDrawers();
            }}
            onOpenNotificationSettings={() => setIsNotificationSettingsOpen(true)}
            onOpenPlace={handleOpenPlaceDrawer}
            onOpenPasskeyModal={(mode) => setPasskeyQrModalMode(mode)}
          />
          </Suspense>
        )}

        {activeCommentVideo && (
          <Suspense fallback={null}>
          <CopoCommentsDrawer
            video={activeCommentVideo}
            videos={videos}
            currentUser={currentUser}
            allUsers={allRegisteredUsers}
            onClose={() => setActiveCommentVideo(null)}
            onRequireAuth={() => {
              ensureAnonymousUser(false);
            }}
            onAddComment={handleAddComment}
            onToggleCommentLike={handleToggleCommentLike}
            onToggleCreatorHeart={handleToggleCreatorHeart}
            onDeleteComment={handleDeleteComment}
            onAddOwnerResponse={handleSaveOwnerResponse}
            onDeleteOwnerResponse={handleDeleteOwnerResponse}
            isUserOwner={isUserOwnerOfCommentPlace}
            placeName={activeCommentPlaceName}
            placeLogoUrl={activeCommentPlaceLogo}
            onSelectAuthor={(handle, name, avatar) => {
              setActiveCommentVideo(null);
              handleOpenCreatorDrawer({
                name: name || handle,
                avatar: getSafeAvatarUrl(avatar, name || handle, handle || name),
                isVerified: false,
                isFollowed: false
              });
            }}
          />
          </Suspense>
        )}

        {/* Share Video Modal */}
        {Boolean(activeShareVideo) && (
          <Suspense fallback={null}>
          <CopoShareModal
            video={activeShareVideo}
            currentUser={currentUser}
            onClose={() => setActiveShareVideo(null)}
            onOpenReport={(v) => {
              setActiveShareVideo(null);
              handleOpenReport({ type: "video", video: v });
            }}
            onShareIncrement={handleShareIncrement}
          />
          </Suspense>
        )}

        {/* Report Modal */}
        {isReportModalOpen && (
          <Suspense fallback={null}>
          <CopoReportModal
            isOpen={isReportModalOpen}
            target={activeReportTarget}
            currentUser={currentUser}
            onClose={() => {
              setIsReportModalOpen(false);
              setActiveReportTarget(null);
            }}
            onBlockOrHide={handleBlockOrHide}
          />
          </Suspense>
        )}

        {isAuthModalOpen && (
          <Suspense fallback={null}>
          <CopoGoogleAuthModal
            isOpen={isAuthModalOpen}
            intent={authIntent}
            onClose={() => setIsAuthModalOpen(false)}
            onOpenHelp={() => setIsAuthModalOpen(false)}
            onOpenLegal={(tab) => handleOpenLegal(tab)}
            onSuccess={(user) => {
              setCurrentUser(user);
              setIsAuthModalOpen(false);
            }}
          />
          </Suspense>
        )}

        {/* Mobile Navigation Drawer (Hamburger Menu) */}
        {isMobileNavDrawerOpen && (
        <CopoMobileNavDrawer
          isOpen={isMobileNavDrawerOpen}
          onClose={() => setIsMobileNavDrawerOpen(false)}
          activeSection="home"
          onSelectSection={(section) => {
            setIsMobileNavDrawerOpen(false);
            if (section === "home") {
              // Stay on embed
            } else if (section === "search") {
              handleOpenSearchModal();
            } else if (section === "record_review") {
              setIsCreateModalOpen(true);
            } else if (section === "business") {
              setEmbedTargetId(null);
              setActiveSection("business");
              const bSlug = (() => {
                try {
                  const saved = localStorage.getItem('copo_business_verified_session');
                  if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed) {
                      const placeObj = places.find(p => p.id === parsed.placeId);
                      const s = getPlaceSlug(placeObj || parsed.placeName || parsed.domain || parsed.placeId);
                      if (s && s !== 'portal') return s;
                    }
                  }
                  if (businessClaimTargetPlace) {
                    const s = getPlaceSlug(businessClaimTargetPlace);
                    if (s && s !== 'portal') return s;
                  }
                } catch(e) {}
                return '';
              })();
              window.history.pushState(null, "", buildLocalizedPath(bSlug ? `/business/${bSlug}` : "/business", language));
            } else {
              setEmbedTargetId(null);
              setActiveSection(section);
            }
          }}
          currentUser={currentUser}
          unreadNotifsCount={effectiveUnreadNotifsCount}
          unreadMessagesCount={calculateUnreadMessagesCount(messages, currentUser)}
          onOpenCreateModal={() => {
            setIsMobileNavDrawerOpen(false);
            setIsCreateModalOpen(true);
          }}
          onOpenSearch={() => {
            setIsMobileNavDrawerOpen(false);
            handleOpenSearchModal();
          }}
          onOpenAuth={() => {
            setIsMobileNavDrawerOpen(false);
            ensureAnonymousUser(false);
          }}
          onOpenPasskeyModal={(mode) => {
            setIsMobileNavDrawerOpen(false);
            setPasskeyQrModalMode(mode);
          }}
          onOpenLegal={handleOpenLegal}
          onOpenEditProfile={handleGoToProfile}
          onOpenNotificationSettings={() => setIsNotificationSettingsOpen(true)}
        />
        )}

        {/* Mobile Search Overlay */}
        {isSearchModalOpen && (
          <Suspense fallback={null}>
          <CopoMobileSearchView
            key={searchResetKey}
            places={places}
            videos={videos}
            allUsers={allRegisteredUsers}
            currentUser={currentUser}
            onAddPlace={handleUpdatePlace}
            onSelectVideo={(id) => {
              setIsSearchModalOpen(false);
              handleSelectVideoById(id, "feed");
            }}
            onViewAll={() => {
              setIsSearchModalOpen(false);
              handleViewAllTrending();
            }}
            onOpenPlace={(id) => {
              setIsSearchModalOpen(false);
              handleOpenPlaceDrawer(id);
            }}
            onClose={() => setIsSearchModalOpen(false)}
            onOpenCreator={(author) => {
              setIsSearchModalOpen(false);
              handleOpenCreatorDrawer(author);
            }}
            onRecordForPlace={(place) => {
              setIsSearchModalOpen(false);
              handleOpenCreateReview(place);
            }}
            onOpenNotifications={handleOpenNotifications}
            unreadNotifsCount={effectiveUnreadNotifsCount}
          />
          </Suspense>
        )}
        {isCreateModalOpen && (
          <Suspense fallback={null}>
          <CopoCreateModal
            isOpen={isCreateModalOpen}
            onClose={() => {
              setIsCreateModalOpen(false);
              setPreselectedPlaceForRecording(null);
              setInitialCapturedPhotoFile(null);
            }}
            places={places}
            videos={videos}
            preselectedPlace={preselectedPlaceForRecording || activeDrawerPlace || drawerPlace}
            initialCapturedFile={initialCapturedPhotoFile}
            onRequestInstantCamera={(place) => triggerInstantNativeCamera(place)}
            onPublishVideoReview={handlePublishVideoReview}
            currentUser={currentUser}
            onUpdateUserProfile={(u) => setCurrentUser(u)}
            onAddPlace={handleUpdatePlace}
            onStartBackgroundUpload={(placeName, progress) => {
              setBackgroundUpload({ isPublishing: true, progress, placeName });
            }}
            onUpdateBackgroundUpload={(progress) => {
              setBackgroundUpload((prev) => prev ? { ...prev, progress } : null);
            }}
            onCompleteBackgroundUpload={() => {
              setBackgroundUpload(null);
            }}
          />
          </Suspense>
        )}
        <input
          ref={globalNativeCameraInputRef}
          id="yoouz-global-native-camera"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleGlobalNativeCameraChange}
          aria-label="Open native camera to take review photo"
          style={{ position: "fixed", left: "-9999px", top: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
        />
      </div>
    );
  }

  if (isPitchRoute) {
    return (
      <Suspense fallback={<div className="w-full h-[100dvh] bg-[#050506]" />}>
        <YoouzInvestorPitchView
          places={places}
          videos={videos}
          onBackToApp={() => {
            try {
              window.history.pushState(null, "", buildLocalizedPath("/", language));
            } catch (e) {}
            window.location.href = "/";
          }}
        />
      </Suspense>
    );
  }

  return (
    <div
      id="copo-app-root"
      className="flex flex-col w-full max-w-full h-full h-[100dvh] overflow-hidden overscroll-none bg-[#050506] text-white font-sans select-none antialiased relative"
    >
      <SEOTags title={seoTitle} description={seoDescription} url={seoUrl} />
      <AEOBlock />

      {/* 1. Persistent Flagship Top Navigation Bar (Desktop) & Bottom Bar (Mobile) */}
      {(activeSection === "business" || activeSection === "admin") ? null : (
        <CopoSidebar
          activeSection={activeSection}
          currentUser={currentUser}
          onOpenLegal={handleOpenLegal}
          onOpenPasskeyModal={(mode) => setPasskeyQrModalMode(mode)}
          onSelectSection={(section) => {
            if (section === "search") {
              flushSync(() => {
                setSelectedPlaceIdForDrawer(null);
                setSelectedAuthorForDrawer(null);
                setSearchResetKey((prev) => prev + 1);
                setIsWatchingVideo(false);
                setFullscreenFeedContext(null);
                setActiveSection("search");
              });
              focusActiveSearchInput();
              return;
            }
            if (section === "record_review") {
              flushSync(() => {
                setSelectedPlaceIdForDrawer(null);
                setSelectedAuthorForDrawer(null);
                setRecordReviewResetKey((prev) => prev + 1);
                setIsWatchingVideo(false);
                setFullscreenFeedContext(null);
                setActiveSection("record_review");
              });
              focusActiveSearchInput();
              return;
            }
             if (section === "home" || section === "more") {
              setSelectedPlaceIdForDrawer(null);
              setSelectedAuthorForDrawer(null);
              if (section === "home") {
                if (embedTargetId) {
                  setEmbedTargetId(null);
                  try {
                    window.history.replaceState(null, "", buildLocalizedPath("/", language));
                  } catch (e) {}
                }
                setIsWatchingVideo(false);
                setFullscreenFeedContext(null);
                setCurrentVideoIndex(0);
                setActiveSubTab("discover");
                setActiveSection("home");
                return;
              }
            }
            if (section === "discover") {
              if (window.innerWidth < 768) {
                setIsDiscoverModalOpen(true);
              } else {
                setSelectedPlaceIdForDrawer(null);
                setSelectedAuthorForDrawer(null);
                setActiveSection("discover");
              }
              return;
            }
            if (section === "profile") {
              handleGoToProfile();
              return;
            }
            if ((section as string) === "admin") {
              setSelectedPlaceIdForDrawer(null);
              setSelectedAuthorForDrawer(null);
              setActiveSection("admin");
              window.history.pushState(null, "", buildLocalizedPath("/yoouzadmin", language));
              return;
            } else if ((activeSection as string) === "admin" && (section as string) !== "admin") {
              window.history.pushState(null, "", buildLocalizedPath("/", language));
            }
            if ((section as string) === "business") {
              setSelectedPlaceIdForDrawer(null);
              setSelectedAuthorForDrawer(null);
              setActiveSection("business");
              const bSlug = (() => {
                try {
                  const saved = localStorage.getItem('copo_business_verified_session');
                  if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed) {
                      const placeObj = places.find(p => p.id === parsed.placeId);
                      const s = getPlaceSlug(placeObj || parsed.placeName || parsed.domain || parsed.placeId);
                      if (s && s !== 'portal') return s;
                    }
                  }
                  if (businessClaimTargetPlace) {
                    const s = getPlaceSlug(businessClaimTargetPlace);
                    if (s && s !== 'portal') return s;
                  }
                } catch(e) {}
                return '';
              })();
              window.history.pushState(null, "", buildLocalizedPath(bSlug ? `/business/${bSlug}` : "/business", language));
              return;
            } else if ((activeSection as string) === "business" && (section as string) !== "business") {
              window.history.pushState(null, "", buildLocalizedPath("/", language));
              setBusinessClaimTargetPlace(null);
              setBusinessInitialMode('signin');
            }
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer(null);
            setActiveSection(section);
          }}
          unreadNotifsCount={effectiveUnreadNotifsCount}
          unreadMessagesCount={calculateUnreadMessagesCount(messages, currentUser)}
          onOpenSearch={handleOpenSearchModal}
          onOpenCreateModal={handleOpenReviewPicker}
        />
      )}

      {/* 2. Workspace Stage: Optional Left Business/Creator Profile Panel + Main Stage */}
      <div className="flex-1 min-h-0 min-w-0 w-full max-w-full flex flex-row relative overflow-hidden overscroll-none">
        <Suspense fallback={(isPlaceView || isCreatorView) ? <ObsidianRouteSkeleton variant="drawer" /> : null}>
        {isPlaceView ? (
          <CopoPlaceDrawer
            key={(activeDrawerPlace || drawerPlace)?.id || "place-drawer"}
            place={activeDrawerPlace || drawerPlace}
            allVideos={videos}
            onClose={handleCloseDrawers}
            onSelectVideo={(videoId) => handleSelectVideoById(videoId, "place")}
            onToggleGrabPlace={handleToggleGrabPlace}
            onUpdatePlace={handleUpdatePlace}
            onToggleFollowPlace={handleToggleFollowPlace}
            onOpenReport={handleOpenReport}
            isSaved={isPlaceSaved(activeDrawerPlace || drawerPlace)}
            reviewSort={placeReviewSort}
            onSortChange={(sort) => {
              setPlaceReviewSort(sort);
              setCurrentVideoIndex(0);
            }}
            starFilter={placeStarFilter}
            onStarFilterChange={(stars) => {
              setPlaceStarFilter(stars);
              setCurrentVideoIndex(0);
            }}
            currentUser={currentUser}
            onRecordForPlace={handleOpenCreateReview}
            onStartChat={handleStartChat}
            onClaimBusiness={(place) => {
              setBusinessClaimTargetPlace(place);
              setBusinessInitialMode('claim');
              handleCloseDrawers();
              setActiveSection('business');
            }}
            onOpenPlace={(bizId) => handleOpenPlaceDrawer(bizId)}
            onOpenCreator={(creator) =>
              handleOpenCreatorDrawer({
                id: creator.id || creator.userId || creator.name,
                userId: creator.userId || creator.id,
                name: creator.name,
                handle: creator.handle || creator.name,
                avatar: creator.avatar || "",
              })
            }
          />
        ) : isCreatorView ? (
          <CopoCreatorDrawer
            author={selectedAuthorForDrawer}
            allVideos={videos}
            places={places}
            currentUser={currentUser}
            allUsers={allRegisteredUsers}
            activeVideoId={activeFeedVideos[currentVideoIndex]?.id}
            onClose={handleCloseDrawers}
            onSelectVideo={(videoId) => handleSelectVideoById(videoId, "creator")}
            onToggleFollow={handleToggleFollow}
            onToggleFollowPlace={handleToggleFollowPlace}
            onStartChat={handleStartChat}
            onUpdateProfile={handleUpdateProfile}
            onOpenReport={(author) => handleOpenReport({ type: "user", author })}
            onRecordReview={handleOpenCreateReview}
            onDeleteVideo={handleDeleteUserVideo}
            isSaved={selectedAuthorForDrawer ? savedCreators.includes(selectedAuthorForDrawer.name.toLowerCase()) : false}
            onToggleSaveCreator={handleToggleSaveCreator}
            onOpenCreator={handleOpenCreatorDrawer}
            onDeactivateProfile={async () => {
              await handleDeactivateProfile();
              handleCloseDrawers();
            }}
            onDeleteProfile={async () => {
              await handleDeleteProfile();
              handleCloseDrawers();
            }}
            onOpenNotificationSettings={() => setIsNotificationSettingsOpen(true)}
            onOpenPlace={handleOpenPlaceDrawer}
            onOpenPasskeyModal={(mode) => setPasskeyQrModalMode(mode)}
          />
        ) : null}
        </Suspense>

      {/* Main Stage Content Switcher */}
      <div className="copo-has-bottom-nav flex-1 min-h-0 min-w-0 w-full max-w-full flex flex-col relative overflow-hidden overscroll-none bg-[#050506]">
        {/* If in Photo Feed Player mode */}
        {(isPlaceView || isCreatorView || (activeSection === "home" && (isWatchingVideo || fullscreenFeedContext))) && (
          <CopoVideoPlayer
              key={currentFeedContextKey}
              commentsOpen={Boolean(activeCommentVideo)}
              isPaused={Boolean(
                isCreateModalOpen || 
                isAuthModalOpen || 
                (activeSection !== "home" && !isPlaceView && !isCreatorView) ||
                (typeof window !== 'undefined' && window.innerWidth < 768 && (isPlaceView || isCreatorView))
              )}
              contextKey={currentFeedContextKey}
              feedContextType={isCreatorView ? "creator" : isPlaceView ? "place" : "feed"}
              isOwnGuestPreview={Boolean(
                isCreatorView &&
                (selectedAuthorForDrawer?.id === "guest_preview" ||
                  selectedAuthorForDrawer?.userId === "guest_preview")
              )}
              onOpenCreateModal={
                isCreatorView
                  ? undefined
                  : () => {
                      const targetPlaceForReview = isPlaceView ? (activeDrawerPlace || drawerPlace) : null;
                      handleOpenCreateReview(targetPlaceForReview);
                    }
              }
              onLoadMore={loadMoreVideos}
              videos={activeFeedVideos}
              isLoading={isLoadingVideos}
              places={places}
              currentIndex={currentVideoIndex}
              onSelectVideoIndex={setCurrentVideoIndex}
              activeSubTab={activeSubTab}
              onSelectSubTab={(tab) => {
                setActiveSubTab(tab);
                setCurrentVideoIndex(0);
              }}
              onOpenComments={(v) => setActiveCommentVideo(v)}
              onOpenPlace={(placeId, fromVideoId) => handleOpenPlaceDrawer(placeId, fromVideoId)}
              onOpenCreator={handleOpenCreatorDrawer}
              onOpenShare={handleOpenShare}
              onOpenReport={(v) => handleOpenReport({ type: "video", video: v })}
              currentUser={currentUser}
              allUsers={allRegisteredUsers}
              onDeleteVideo={handleDeleteUserVideo}
              onUpdateVideoReview={handleUpdateVideoReview}
              onHideVideo={(vidId) => {
                const targetVid = activeFeedVideos.find((v) => v.id === vidId);
                if (targetVid) {
                  handleBlockOrHide({ type: "video", video: targetVid });
                }
              }}
              onToggleLike={handleToggleLike}
              onToggleBookmark={handleToggleBookmark}
              onToggleFollow={handleToggleFollow}
              onToggleRepost={handleToggleRepost}
              onGoBack={
                embedTargetId
                  ? () => {
                      setEmbedTargetId(null);
                      setSelectedPlaceIdForDrawer(null);
                      setSelectedAuthorForDrawer(null);
                      try {
                        if (window.parent && window.parent !== window) {
                          window.parent.postMessage({ type: "YOOUZ_EMBED_CLOSE", action: "close" }, "*");
                          window.parent.postMessage({ type: "YOOUZ_CLOSE_MODAL", action: "close" }, "*");
                          window.parent.postMessage("yoouz_close", "*");
                        }
                      } catch (err) {}
                      if (document.referrer && !document.referrer.includes(window.location.host)) {
                        window.location.href = document.referrer;
                      } else {
                        try {
                          window.history.replaceState(null, "", buildLocalizedPath("/", language));
                        } catch (err) {}
                      }
                    }
                  : fullscreenFeedContext
                  ? handleFeedGoBack
                  : () => {
                      setIsWatchingVideo(false);
                      setFullscreenFeedContext(null);
                    }
              }
              onCloseEmbed={
                embedTargetId
                  ? () => {
                      setEmbedTargetId(null);
                      setSelectedPlaceIdForDrawer(null);
                      setSelectedAuthorForDrawer(null);
                      try {
                        if (window.parent && window.parent !== window) {
                          window.parent.postMessage({ type: "YOOUZ_EMBED_CLOSE", action: "close" }, "*");
                          window.parent.postMessage({ type: "YOOUZ_CLOSE_MODAL", action: "close" }, "*");
                          window.parent.postMessage("yoouz_close", "*");
                        }
                      } catch (err) {}
                      if (document.referrer && !document.referrer.includes(window.location.host)) {
                        window.location.href = document.referrer;
                      } else {
                        try {
                          window.history.replaceState(null, "", buildLocalizedPath("/", language));
                        } catch (err) {}
                      }
                    }
                  : undefined
              }
              isEmbed={Boolean(embedTargetId)}
              feedContextTitle={embedTargetId ? embedTargetId : (fullscreenFeedContext?.title || (isCreatorView && selectedAuthorForDrawer ? selectedAuthorForDrawer.name : isPlaceView ? displayedDrawerPlaceName : undefined))}
              onGoHome={handleGoHome}
              onOpenMenu={() => setIsMobileNavDrawerOpen(true)}
              onRecordView={handleRecordVideoView}
              unreadCount={effectiveUnreadNotifsCount + calculateUnreadMessagesCount(messages, currentUser)}
            />
        )}

        {/* Premium Minimalist Homepage & Search View */}
        {(activeSection === "home" || activeSection === "search") && !isWatchingVideo && !fullscreenFeedContext && !isPlaceView && !isCreatorView && (
          <CopoHomePage
            key={`copo-main-home-search-${searchResetKey}`}
            places={places}
            videos={videos}
            allUsers={allRegisteredUsers}
            autoFocusSearch={activeSection === "search"}
            searchMode="general"
            onCancelSearch={activeSection === "search" ? () => setActiveSection("home") : undefined}
            onSelectVideo={(vidId) => {
              setIsWatchingVideo(true);
              handleSelectVideoById(vidId, "feed");
            }}
            onOpenPlace={handleOpenPlaceDrawer}
            onAddPlace={handleUpdatePlace}
            onOpenCreator={handleOpenCreatorDrawer}
            onOpenMenu={() => setIsMobileNavDrawerOpen(true)}
            setIsSearchActive={setIsSearchActive}
            onViewAll={() => handleViewAllTrending()}
            onRecordReview={(place) => {
              handleOpenCreateReview(place || null);
            }}
            onOpenLegal={handleOpenLegal}
            onOpenMore={() => setActiveSection("more")}
            onOpenBusiness={() => setActiveSection("business")}
            currentUser={currentUser}
            onOpenNotifications={handleOpenNotifications}
            unreadNotifsCount={effectiveUnreadNotifsCount}
          />
        )}

        {/* Search Test Sandbox Route (/searchtest) */}
        {window.location.pathname.startsWith("/searchtest") ? (
          <Suspense fallback={null}>
          <CopoSearchTestView
            places={places}
            videos={videos}
            onOpenPlace={handleOpenPlaceDrawer}
            onRecordForPlace={(place) => {
              handleOpenCreateReview(place);
            }}
          />
          </Suspense>
        ) : !isPlaceView && !isCreatorView && (
          <>
            {activeSection === "record_review" && (
              <CopoHomePage
                key={`record-review-${recordReviewResetKey}`}
                places={places}
                videos={videos}
                allUsers={allRegisteredUsers}
                autoFocusSearch={true}
                searchMode="review"
                onCancelSearch={() => setActiveSection("home")}
                onSelectVideo={(vidId) => {
                  setIsWatchingVideo(true);
                  handleSelectVideoById(vidId, "feed");
                }}
                onOpenPlace={(placeId) => {
                  const p = places.find(p => p.id === placeId || p.brandDomain === placeId);
                  handleOpenCreateReview(p || null);
                }}
                onAddPlace={handleUpdatePlace}
                onOpenCreator={handleOpenCreatorDrawer}
                onOpenMenu={() => setIsMobileNavDrawerOpen(true)}
                setIsSearchActive={setIsSearchActive}
                onViewAll={() => handleViewAllTrending()}
                onRecordReview={(place) => {
                  handleOpenCreateReview(place || null);
                }}
                onOpenLegal={handleOpenLegal}
                onOpenMore={() => setActiveSection("more")}
                onOpenBusiness={() => setActiveSection("business")}
                currentUser={currentUser}
                onOpenNotifications={handleOpenNotifications}
                unreadNotifsCount={effectiveUnreadNotifsCount}
              />
            )}

            {/* Discover Reviewers / Creators Directory View */}
            {activeSection === "discover" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoDiscoverView
                videos={videos}
                allUsers={allRegisteredUsers}
                currentUser={currentUser}
                onOpenCreator={handleOpenCreatorDrawer}
                onToggleFollow={handleToggleFollow}
                onStartChat={handleStartChat}
                onSelectVideo={handleSelectVideoById}
                onNavigateHome={handleGoHome}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
              />
              </Suspense>
            )}

            {/* Map View (Map pins & place video cards) */}
            {activeSection === "map" && (
              <Suspense fallback={null}>
              <CopoMapView
                places={places}
                videos={videos}
                onOpenPlace={handleOpenPlaceDrawer}
                onSelectVideo={handleSelectVideoById}
              />
              </Suspense>
            )}

            {/* Live Embed Tester View */}
            {activeSection === "testembed" && (
              <Suspense fallback={null}>
              <CopoTestEmbedView
                places={places}
                videos={videos}
                onExit={() => {
                  setActiveSection("home");
                  try {
                    window.history.pushState(null, "", buildLocalizedPath("/", language));
                  } catch (e) {}
                }}
              />
              </Suspense>
            )}

            {/* Live Search Sandbox Test View (/searchtest) */}
            {activeSection === "searchtest" && (
              <Suspense fallback={null}>
              <CopoSearchTestView
                places={places}
                videos={videos}
                onRecordForPlace={(targetPlace) => handleOpenCreateReview(targetPlace)}
                onOpenPlace={handleOpenPlaceDrawer}
                onSelectVideo={handleSelectVideoById}
                onAddPlace={(newPlace) => {
                  setPlaces((prev) => [newPlace, ...prev.filter((p) => p.id !== newPlace.id)]);
                }}
              />
              </Suspense>
            )}


            {/* Admin View */}
            {activeSection === "admin" && (
              <Suspense fallback={null}>
              <CopoAdminPanel
                currentUser={currentUser}
                videos={videos}
                places={places}
                allUsers={allRegisteredUsers}
                onDeleteUser={handleAdminDeleteUser}
                onUpdateUser={handleAdminUpdateUser}
                onPurgeAllUsers={() => {
                  forceLogoutUser("All users purged by admin");
                  setAllRegisteredUsers([]);
                }}
                onDeleteVideo={handleAdminDeleteVideo}
                onBulkDeleteVideos={handleAdminBulkDeleteVideos}
                onPurgeAllVideos={handleAdminPurgeAllVideos}
                onUpdateVideo={(updatedVid) => {
                  setVideos((prev) => prev.map((v) => (v.id === updatedVid.id ? updatedVid : v)));
                  // Mirror to BunnyDB and Server
                  fetch("/api/videos/save-review", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(updatedVid)
                  }).catch(() => {});
                  fetch(`/api/nosql/videoReviews/${updatedVid.id}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ data: updatedVid, merge: true })
                  }).catch(() => {});

                }}
                onDeletePlace={handleAdminDeletePlace}
                onBulkDeletePlaces={handleAdminBulkDeletePlaces}
                onPurgeAllPlaces={handleAdminPurgeAllPlaces}
                onUpdatePlace={(updatedPlace) => {
                  handleUpdatePlace(updatedPlace);
                }}
                onAddPlace={(newPlace) => {
                  setPlaces((prev) => [newPlace, ...prev.filter((p) => p.id !== newPlace.id)]);
                  // Mirror to BunnyDB
                  fetch(`/api/nosql/places/${newPlace.id}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ data: newPlace, merge: true })
                  }).catch(() => {});

                }}
                onDeleteComment={handleDeleteComment}
                onBroadcastNotification={async (notif) => {
                  try {
                    const audience = notif.audience || "all";
                    const recipients = new Map<string, { email: string; name: string }>();
                    const allU = allRegisteredUsers || [];
                    for (const u of allU) {
                      const roleLower = String(u.role || "").toLowerCase();
                      if (audience === "creators" && !roleLower.includes("creator")) continue;
                      if (audience === "businesses" && !roleLower.includes("business") && !roleLower.includes("owner")) continue;
                      const recEmail = u.email || u.name || u.id;
                      if (recEmail) {
                        recipients.set(String(recEmail).toLowerCase(), { email: recEmail, name: u.name || recEmail });
                      }
                    }
                    if (audience === "all" || audience === "businesses") {
                      for (const p of places || []) {
                        if (p.isClaimed && p.claimedByEmail) {
                          recipients.set(String(p.claimedByEmail).toLowerCase(), { email: p.claimedByEmail, name: p.name || p.claimedByEmail });
                        }
                      }
                    }
                    await Promise.allSettled(
                      Array.from(recipients.values()).map((r) =>
                        sendSocialNotification({
                          recipientEmail: r.email,
                          recipientHandle: r.name,
                          type: "message",
                          user: {
                            name: notif.title?.trim() || "Yoouz Admin",
                            avatar: "/api/avatar?name=Yoouz+Admin&background=27272a&color=fff&bold=true",
                            email: "admin@yoouz.com"
                          },
                          text: notif.message,
                          videoId: notif.targetUrl
                        })
                      )
                    );
                  } catch (e) {}
                }}
                onExit={() => {
                  setActiveSection("home");
                  window.history.pushState(null, "", buildLocalizedPath("/", language));
                }}
              />
              </Suspense>
            )}

            {/* Notifications View */}
            {activeSection === "notifications" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoNotificationsView
                notifications={notifications}
                currentUser={currentUser}
                allVideos={videos}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
                onOpenHelp={() => setActiveSection('more')}
                onOpenLegal={handleOpenLegal}
                onOpenSettings={() => setIsNotificationSettingsOpen(true)}
                onOpenCreator={handleOpenCreatorDrawer}
                onSuccessAuth={(user) => setCurrentUser(user)}
                onSelectNotificationVideo={(vidId) => vidId && handleSelectVideoById(vidId)}
                onNavigateToMessages={(targetKey) => {
                  setActiveSection("messages");
                  if (targetKey) {
                    const normTarget = String(targetKey).toLowerCase().trim();
                    const msgUser = effectiveMessagingUser || currentUser;
                    const match = messages.find((m) => {
                      if (!m) return false;
                      if (m.id === targetKey) return true;
                      const partner = getThreadPartnerDetails(m, msgUser);
                      const pName = (partner.name || "").toLowerCase().trim();
                      const pEmail = (partner.email || "").toLowerCase().trim();
                      const pId = (partner.id || "").toLowerCase().trim();
                      if (normTarget && (pEmail === normTarget || pId === normTarget || pName === normTarget)) return true;
                      if (normTarget.includes("@") && (m.senderEmail?.toLowerCase() === normTarget || m.recipientEmail?.toLowerCase() === normTarget)) return true;
                      return false;
                    });
                    if (match) {
                      setActiveThreadId(match.id);
                    }
                  }
                }}
                onNavigateHome={handleGoHome}
                onUpdateNotifications={setNotifications}
                onMarkRead={(id) => {
                  markNotificationAsRead(id, currentUser);
                  if (effectiveMessagingUser) markNotificationAsRead(id, effectiveMessagingUser as any);
                  setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true, read: true } : n));
                }}
                onMarkAllRead={() => {
                  const ids = notifications.map(n => n.id);
                  markAllNotificationsAsRead(ids, currentUser);
                  if (effectiveMessagingUser) markAllNotificationsAsRead(ids, effectiveMessagingUser as any);
                  setNotifications(prev => prev.map(n => ({ ...n, isRead: true, read: true })));
                }}
                onDeleteNotification={(id) => deleteNotification(id, currentUser)}
                onClearAll={() => {
                  clearAllNotifications(notifications.map(n => n.id), currentUser);
                  setNotifications([]);
                }}
              />
              </Suspense>
            )}

            {/* Direct Messages View */}
            {activeSection === "messages" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoMessagesView
                messages={messages}
                currentUser={currentUser}
                places={places}
                userVideos={userVideos}
                allVideos={videos}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
                onOpenHelp={() => setActiveSection('more')}
                onOpenLegal={handleOpenLegal}
                onSuccessAuth={(user) => setCurrentUser(user)}
                selectedThreadId={activeThreadId}
                onSelectThreadId={(id) => {
                  setActiveThreadId(id);
                  if (id) {
                    const msgUser = effectiveMessagingUser || currentUser;
                    if (msgUser) {
                      markChatThreadAsRead(id, msgUser);
                    }
                    setMessages((prev) =>
                      prev.map((m) => (m.id === id ? { ...m, unreadCount: 0 } : m))
                    );
                  }
                }}
                onOpenReport={handleOpenReport}
                onSelectPlace={handleOpenPlaceDrawer}
                onNavigateToNotifications={() => setActiveSection("notifications")}
                onNavigateHome={handleGoHome}
                unreadNotifsCount={effectiveUnreadNotifsCount}
                blockedUserIds={blockedUserIds}
                onBlockUser={handleBlockUser}
                onUnblockUser={handleUnblockUser}
                allUsers={allRegisteredUsers}
                onOpenCreator={handleOpenCreatorDrawer}
                onDeleteThread={(threadId, targetPartnerKey) => {
                  const pKey = typeof targetPartnerKey === "string" ? targetPartnerKey : (targetPartnerKey ? getThreadPartnerKey(targetPartnerKey, currentUser) : "");
                  const targetPartnerInfo = targetPartnerKey && typeof targetPartnerKey === "object" ? getThreadPartnerIdentifiers(targetPartnerKey, currentUser) : null;
                  deleteChatThreadFromBunnyDB(threadId, currentUser, targetPartnerKey);
                  setMessages((prev) => prev.filter((m) => {
                    if (!m) return false;
                    if (threadId && m.id === threadId) return false;
                    const mPKey = getThreadPartnerKey(m, currentUser);
                    if (pKey && mPKey === pKey) return false;
                    if (targetPartnerInfo) {
                      const mPartnerInfo = getThreadPartnerIdentifiers(m, currentUser);
                      if (targetPartnerInfo.partnerId && mPartnerInfo.partnerId && mPartnerInfo.partnerId === targetPartnerInfo.partnerId) return false;
                      if (targetPartnerInfo.partnerEmail && mPartnerInfo.partnerEmail && mPartnerInfo.partnerEmail === targetPartnerInfo.partnerEmail) return false;
                    }
                    return true;
                  }));
                }}
                onSendMessage={async (threadId, text, recipient, videoUrl, customVideoId, customMessageId, customCreatedAt, cardData) => {
                  const msgUser = effectiveMessagingUser || currentUser;
                  if (msgUser) {
                    await sendChatMessageToBunnyDB(
                      threadId,
                      text,
                      msgUser,
                      recipient,
                      videoUrl,
                      customVideoId,
                      customMessageId,
                      customCreatedAt,
                      cardData
                    );
                  }
                }}
                onMarkThreadRead={(threadId) => {
                  const msgUser = effectiveMessagingUser || currentUser;
                  if (msgUser) {
                    markChatThreadAsRead(threadId, msgUser);
                  }
                  setMessages((prev) =>
                    prev.map((m) => (m.id === threadId ? { ...m, unreadCount: 0 } : m))
                  );
                }}
                onUpdateMessages={async (updated) => {
                  setMessages(updated);
                }}
                onSelectVideo={handleSelectVideoById}
              />
              </Suspense>
            )}

            {/* Bookmarks / Bucket List View */}
            {activeSection === "bookmarks" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoBookmarksView
                bookmarkedVideos={bookmarkedVideos}
                savedPlaces={savedPlaces}
                savedCreators={savedCreatorsList}
                currentUser={currentUser}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
                onOpenHelp={() => setActiveSection('more')}
                onOpenLegal={handleOpenLegal}
                onSuccessAuth={(user) => setCurrentUser(user)}
                onSelectVideo={handleSelectVideoById}
                onRemoveBookmark={handleToggleBookmark}
                onNavigateHome={handleGoHome}
                onSelectPlace={handleOpenPlaceDrawer}
                onSelectCreator={handleOpenCreatorDrawer}
                onRemovePlace={handleToggleGrabPlace}
                onRemoveCreator={handleToggleSaveCreator}
              />
              </Suspense>
            )}

            {/* Following Directory View */}
            {activeSection === "following" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoFollowingView
                places={places}
                videos={videos}
                currentUser={currentUser}
                allUsers={allRegisteredUsers}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
                onOpenHelp={() => setActiveSection('more')}
                onOpenLegal={handleOpenLegal}
                onSuccessAuth={(user) => setCurrentUser(user)}
                onSelectVideo={handleSelectVideoById}
                onOpenPlace={handleOpenPlaceDrawer}
                onNavigateHome={handleGoHome}
                onOpenCreator={handleOpenCreatorDrawer}
                onToggleFollow={handleToggleFollow}
                onToggleFollowPlace={handleToggleFollowPlace}
              />
              </Suspense>
            )}

            {/* Profile hydrating placeholder (zero-friction auto-provision) */}
            {activeSection === "profile" && !currentUser && (
              <div className="flex-1 h-full flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm font-medium">
                Loading profile...
              </div>
            )}

            {/* More / About & FAQ View */}
            {/* Pricing View */}
            {/* Business Dashboard View */}
            {activeSection === "business" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="business" />}>
              <CopoBusinessDashboardView 
                onNavigate={(sec) => {
                  if (sec === "home") {
                    window.history.pushState(null, "", buildLocalizedPath("/", language));
                    setBusinessClaimTargetPlace(null);
                    setBusinessInitialMode('signin');
                  }
                  setActiveSection(sec);
                }}
                places={places}
                videos={videos}
                currentUser={null}
                allUsers={allRegisteredUsers}
                messages={messages}
                notifications={notifications}
                onOpenPlaceDrawer={handleOpenPlaceDrawer}
                onOpenCreator={(author) => {
                  handleOpenCreatorDrawer(author);
                  previousSectionRef.current = "business";
                }}
                initialPlace={businessClaimTargetPlace}
                initialMode={businessInitialMode}
                onClearInitialPlace={() => {
                  setBusinessClaimTargetPlace(null);
                  setBusinessInitialMode('signin');
                }}
                onSaveOwnerResponse={handleSaveOwnerResponse}
                onDeleteOwnerResponse={handleDeleteOwnerResponse}
                onAddComment={handleAddComment}
                onToggleCommentLike={handleToggleCommentLike}
                onToggleCreatorHeart={handleToggleCreatorHeart}
                onDeleteComment={handleDeleteComment}
                onUpdatePlace={handleUpdatePlace}
                onOpenLegal={handleOpenLegal}
                onRecordReview={(targetPlace) => handleOpenCreateReview(targetPlace)}
                onSendMessage={async (threadId, text, recipient, videoUrl, customVideoId, customMessageId, customCreatedAt, cardData) => {
                  let effectiveSender: any = null;
                  try {
                    const saved = localStorage.getItem('copo_business_verified_session');
                    if (saved) {
                      const session = JSON.parse(saved);
                      if (session && session.placeId) {
                        const matchingPlace = places.find(p => p.id === session.placeId);
                        const bEmail = session.businessEmail || (matchingPlace as any)?.claimedByEmail || (session.placeId === 'yoouz.com' ? 'info@yoouz.com' : 'business@yoouz.com');
                        effectiveSender = {
                          id: session.placeId,
                          uid: session.placeId,
                          placeId: session.placeId,
                          name: session.placeName || matchingPlace?.name || 'Business Manager',
                          email: bEmail,
                          avatar: matchingPlace?.logoUrl || session.logoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
                          handle: (session.domain || session.placeName || 'business').toLowerCase().replace(/[^a-z0-9]/g, ''),
                          isVerified: true,
                          isBusiness: true
                        };
                      }
                    }
                  } catch(e) {}
                  
                  if (!effectiveSender) {
                    effectiveSender = {
                      id: 'business_owner',
                      uid: 'business_owner',
                      name: 'Business Manager',
                      email: 'business@yoouz.com',
                      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
                      handle: 'business',
                      isVerified: true,
                      isBusiness: true
                    };
                  }
                  
                  await sendChatMessageToBunnyDB(
                    threadId,
                    text,
                    effectiveSender,
                    recipient,
                    videoUrl,
                    customVideoId,
                    customMessageId,
                    customCreatedAt,
                    cardData
                  );
                }}
                onDeleteThread={(threadId, targetPartnerKey) => {
                  const effUser = effectiveMessagingUser || currentUser;
                  const pKey = typeof targetPartnerKey === "string" ? targetPartnerKey : (targetPartnerKey ? getThreadPartnerKey(targetPartnerKey, effUser) : "");
                  const targetPartnerInfo = targetPartnerKey && typeof targetPartnerKey === "object" ? getThreadPartnerIdentifiers(targetPartnerKey, effUser) : null;
                  deleteChatThreadFromBunnyDB(threadId, effUser as any, targetPartnerKey);
                  setMessages((prev) => prev.filter((m) => {
                    if (!m) return false;
                    if (threadId && m.id === threadId) return false;
                    const mPKey = getThreadPartnerKey(m, effUser);
                    if (pKey && mPKey === pKey) return false;
                    if (targetPartnerInfo) {
                      const mPartnerInfo = getThreadPartnerIdentifiers(m, effUser);
                      if (targetPartnerInfo.partnerId && mPartnerInfo.partnerId && mPartnerInfo.partnerId === targetPartnerInfo.partnerId) return false;
                      if (targetPartnerInfo.partnerEmail && mPartnerInfo.partnerEmail && mPartnerInfo.partnerEmail === targetPartnerInfo.partnerEmail) return false;
                    }
                    return true;
                  }));
                }}
                onMarkThreadRead={(threadId) => {
                  if (effectiveMessagingUser) {
                    markChatThreadAsRead(threadId, effectiveMessagingUser as any);
                  }
                }}
                onUpdateMessages={async (updated) => {
                  setMessages(updated);
                }}
                onSelectVideo={handleSelectVideoById}
                onToggleFollow={handleToggleFollow}
                onToggleFollowPlace={handleToggleFollowPlace}
                onMarkNotificationRead={(id) => {
                  if (effectiveMessagingUser) {
                    markNotificationAsRead(id, effectiveMessagingUser as any);
                  }
                  if (currentUser) {
                    markNotificationAsRead(id, currentUser);
                  }
                  setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true, read: true } : n));
                }}
                onDeleteNotification={(id) => {
                  if (effectiveMessagingUser) {
                    deleteNotification(id, effectiveMessagingUser as any);
                  }
                  if (currentUser) {
                    deleteNotification(id, currentUser);
                  }
                  setNotifications(prev => prev.filter(n => n.id !== id));
                }}
                onUpdateNotifications={(updated) => {
                  setNotifications(updated);
                }}
                onClearAllNotifications={() => {
                  if (effectiveMessagingUser) {
                    clearAllNotifications(notifications.map(n => n.id), effectiveMessagingUser as any);
                  }
                  if (currentUser) {
                    clearAllNotifications(notifications.map(n => n.id), currentUser);
                  }
                  setNotifications([]);
                }}
                onSaveNotificationSettings={handleSaveNotificationSettings}
              />
              </Suspense>
            )}
            {activeSection === "more" && (
              <Suspense fallback={<ObsidianRouteSkeleton variant="page" />}>
              <CopoMoreView
                currentUser={currentUser}
                onOpenLegal={handleOpenLegal}
                onOpenComparison={(comp) => {
                  if (comp) setComparisonCompetitor(comp);
                  setIsComparisonModalOpen(true);
                }}
                onOpenAuth={() => {
                  ensureAnonymousUser(false);
                }}
                onSuccessAuth={(user) => setCurrentUser(user)}
                onOpenNotificationSettings={() => setIsNotificationSettingsOpen(true)}
                onNavigate={(section) => {
                  if (section === "home") {
                    setSelectedPlaceIdForDrawer(null);
                    setSelectedAuthorForDrawer(null);
                    setCurrentVideoIndex(0);
                    setActiveSubTab("discover");
                    setActiveSection("home");
                  } else if (section === "discover") {
                    if (window.innerWidth < 768) {
                      setIsDiscoverModalOpen(true);
                    } else {
                      setSelectedPlaceIdForDrawer(null);
                      setSelectedAuthorForDrawer(null);
                      setActiveSection("discover");
                    }
                  } else if (section === "profile") {
                    handleGoToProfile();
                  } else {
                    setActiveSection(section);
                  }
                }}
                onDeactivateProfile={handleDeactivateProfile}
                onDeleteProfile={handleDeleteProfile}
              />
              </Suspense>
            )}
          </>
        )}
      </div>
      </div>

      {/* Video Comments Drawer */}
      {activeCommentVideo && (
        <Suspense fallback={null}>
        <CopoCommentsDrawer
          video={activeCommentVideo}
          videos={videos}
          currentUser={currentUser}
          allUsers={allRegisteredUsers}
          hasTopBar={activeSection !== "business" && activeSection !== "admin"}
          onClose={() => setActiveCommentVideo(null)}
          onRequireAuth={() => {
            ensureAnonymousUser(false);
          }}
          onAddComment={handleAddComment}
          onToggleCommentLike={handleToggleCommentLike}
          onToggleCreatorHeart={handleToggleCreatorHeart}
          onDeleteComment={handleDeleteComment}
          onAddOwnerResponse={handleSaveOwnerResponse}
          onDeleteOwnerResponse={handleDeleteOwnerResponse}
          isUserOwner={isUserOwnerOfCommentPlace}
          placeName={activeCommentPlaceName}
          placeLogoUrl={activeCommentPlaceLogo}
          onSelectAuthor={(handle, name, avatar) => {
            setActiveCommentVideo(null); // Close the drawer first
            
            // Then open the creator profile
            handleOpenCreatorDrawer({
              name: name || handle,
              //handle: handle,
              avatar: getSafeAvatarUrl(avatar, name || handle, handle || name),
              isVerified: false,
              isFollowed: false
            });
          }}
        />
        </Suspense>
      )}

      {/* Share Video Modal */}
      {Boolean(activeShareVideo) && (
        <Suspense fallback={null}>
        <CopoShareModal
          video={activeShareVideo}
          currentUser={currentUser}
          onClose={() => setActiveShareVideo(null)}
          onOpenReport={(v) => {
            setActiveShareVideo(null);
            handleOpenReport({ type: "video", video: v });
          }}
          onShareIncrement={handleShareIncrement}
        />
        </Suspense>
      )}

      {/* Special Yoouz In-App Reporting Flow (TikTok / FB / YouTube style -> report@yoouz.com) */}
      {isReportModalOpen && (
        <Suspense fallback={null}>
        <CopoReportModal
          isOpen={isReportModalOpen}
          target={activeReportTarget}
          currentUser={currentUser}
          onClose={() => {
            setIsReportModalOpen(false);
            setActiveReportTarget(null);
          }}
          onBlockOrHide={handleBlockOrHide}
        />
        </Suspense>
      )}

      {/* Mobile Navigation Drawer */}
      {isMobileNavDrawerOpen && (
        <CopoMobileNavDrawer
          isOpen={isMobileNavDrawerOpen}
          onClose={() => setIsMobileNavDrawerOpen(false)}
        activeSection={activeSection}
        onSelectSection={(section) => {
          if (section === "home") {
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer(null);
            setIsWatchingVideo(false);
            setFullscreenFeedContext(null);
            setCurrentVideoIndex(0);
            setActiveSubTab("discover");
            setActiveSection("home");
            return;
          }
          if (section === "discover") {
            setIsDiscoverModalOpen(true);
            return;
          }
          if (section === "profile") {
            handleGoToProfile();
            return;
          }
          if (section === "search") {
            handleOpenSearchModal();
            return;
          }
          if ((section as string) === "business") {
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer(null);
            setActiveSection("business");
            const bSlug = (() => {
              try {
                const saved = localStorage.getItem('copo_business_verified_session');
                if (saved) {
                  const parsed = JSON.parse(saved);
                  if (parsed) {
                    const placeObj = places.find(p => p.id === parsed.placeId);
                    const s = getPlaceSlug(placeObj || parsed.placeName || parsed.domain || parsed.placeId);
                    if (s && s !== 'portal') return s;
                  }
                }
                if (businessClaimTargetPlace) {
                  const s = getPlaceSlug(businessClaimTargetPlace);
                  if (s && s !== 'portal') return s;
                }
              } catch(e) {}
              return '';
            })();
            window.history.pushState(null, "", buildLocalizedPath(bSlug ? `/business/${bSlug}` : "/business", language));
            return;
          } else if ((activeSection as string) === "business" && (section as string) !== "business") {
            setBusinessClaimTargetPlace(null);
            setBusinessInitialMode('signin');
          }
          setSelectedPlaceIdForDrawer(null);
          setSelectedAuthorForDrawer(null);
          setActiveSection(section);
        }}
        currentUser={currentUser}
        unreadNotifsCount={effectiveUnreadNotifsCount}
        unreadMessagesCount={calculateUnreadMessagesCount(messages, currentUser)}
        onOpenCreateModal={handleOpenReviewPicker}
        onOpenSearch={handleOpenSearchModal}
        onOpenAuth={() => {
          ensureAnonymousUser(false);
        }}
        onOpenPasskeyModal={(mode) => {
          setPasskeyQrModalMode(mode);
        }}
        onOpenLegal={handleOpenLegal}
        onOpenEditProfile={handleGoToProfile}
        onOpenNotificationSettings={() => setIsNotificationSettingsOpen(true)}
      />
      )}

      {/* Mobile Bottom Navigation Bar: visible on Home, Photo Reviews & top-level tabs; hidden on Business Profile, User Profile & Camera capture */}
      {!isSearchActive && !isSearchModalOpen && !embedTargetId && !selectedPlaceIdForDrawer && !selectedAuthorForDrawer && !isCreateModalOpen && !isPitchRoute && activeSection !== "business" && activeSection !== "admin" && activeSection !== "search" && activeSection !== "discover" && (
        <CopoMobileBottomNav
          activeSection={activeSection}
          suppressHomeIndicator={Boolean(isWatchingVideo || fullscreenFeedContext)}
          currentUser={currentUser}
          unreadNotifsCount={effectiveUnreadNotifsCount}
          unreadMessagesCount={calculateUnreadMessagesCount(messages, currentUser)}
          onSelectSection={(section) => {
            if (section === "home") {
              setSelectedPlaceIdForDrawer(null);
              setSelectedAuthorForDrawer(null);
              setIsWatchingVideo(false);
              setFullscreenFeedContext(null);
              setCurrentVideoIndex(0);
              setActiveSubTab("discover");
              setActiveSection("home");
              return;
            }
            if (section === "search") {
              handleOpenSearchModal();
              return;
            }
            if (section === "discover") {
              setIsDiscoverModalOpen(true);
              return;
            }
            if (section === "profile") {
              handleGoToProfile();
              return;
            }
            setSelectedPlaceIdForDrawer(null);
            setSelectedAuthorForDrawer(null);
            setIsWatchingVideo(false);
            setFullscreenFeedContext(null);
            setActiveSection(section as NavSection);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onOpenSearch={() => {
            handleOpenSearchModal();
          }}
          onOpenCreateModal={handleOpenReviewPicker}
        />
      )}

      {/* Mobile Search Overlay */}
      {isSearchModalOpen && (
        <Suspense fallback={null}>
        <CopoMobileSearchView
          key={searchResetKey}
          places={places}
          videos={videos}
          allUsers={allRegisteredUsers}
          currentUser={currentUser}
          setIsSearchActive={setIsSearchActive}
          onSelectVideo={(id) => {
            setIsSearchModalOpen(false);
            handleSelectVideoById(id, "feed");
          }}
          onViewAll={() => {
            setIsSearchModalOpen(false);
            handleViewAllTrending();
          }}
          onClose={() => setIsSearchModalOpen(false)}
          onOpenPlace={(id) => {
            setIsSearchModalOpen(false);
            handleOpenPlaceDrawer(id);
          }}
          onOpenCreator={(author) => {
            setIsSearchModalOpen(false);
            handleOpenCreatorDrawer(author);
          }}
          onRecordForPlace={(place) => {
            setIsSearchModalOpen(false);
            handleOpenCreateReview(place);
          }}
          onAddPlace={(newPlace, skipServerSync = false) => {
            if (!newPlace) return;
            const [safeLat, safeLng] = sanitizeLatLng(newPlace.lat, newPlace.lng);
            const cleanPlace = { ...newPlace, lat: safeLat, lng: safeLng };

            if (!skipServerSync) {
              // Mirror to BunnyDB database after enrichment resolves
              fetch(`/api/nosql/places/${cleanPlace.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: cleanPlace, merge: true })
              }).catch(() => {});
            }

            // Persist to BunnyDB immediately so it's "already saved" as per user request


            setPlaces((prev) => {
              const map = new Map<string, Place>();
              map.set(cleanPlace.id, cleanPlace);
              prev.forEach((p) => {
                if (!map.has(p.id)) map.set(p.id, p);
              });
              return Array.from(map.values());
            });
          }}
          onOpenNotifications={handleOpenNotifications}
          unreadNotifsCount={effectiveUnreadNotifsCount}
        />
        </Suspense>
      )}

      {/* Mobile Discover Overlay */}
      {isDiscoverModalOpen && (
        <Suspense fallback={null}>
        <CopoMobileDiscoverView
          videos={videos}
          allUsers={allRegisteredUsers}
          currentUser={currentUser}
          onOpenCreator={(author) => {
            setIsDiscoverModalOpen(false);
            handleOpenCreatorDrawer(author);
          }}
          onToggleFollow={handleToggleFollow}
          onStartChat={(id, name, avatar) => {
            setIsDiscoverModalOpen(false);
            handleStartChat(id, name, avatar);
          }}
          onSelectVideo={(id, source) => {
            setIsDiscoverModalOpen(false);
            handleSelectVideoById(id, (source as "profile" | "creator" | "place" | "general") || "general");
          }}
          onOpenAuth={() => {
            setIsDiscoverModalOpen(false);
            ensureAnonymousUser(false);
          }}
          onNavigateHome={() => setIsDiscoverModalOpen(false)}
          onClose={() => setIsDiscoverModalOpen(false)}
        />
        </Suspense>
      )}

      {/* Google Sign-In Modal */}
      {isAuthModalOpen && (
        <Suspense fallback={null}>
        <CopoGoogleAuthModal
          isOpen={isAuthModalOpen}
        intent={authIntent}
        currentUser={currentUser}
        onClose={() => setIsAuthModalOpen(false)}
        onOpenHelp={() => {
          setIsAuthModalOpen(false);
          setActiveSection('more');
        }}
        onOpenLegal={(tab) => {
          handleOpenLegal(tab);
        }}
        onSuccess={(user) => {
          const anyUser = user as any;
          const userIds = [anyUser.id || anyUser.uid, anyUser.email, anyUser.name, anyUser.handle].filter(Boolean);
          unrecordDeactivatedUsersInLocalStorage(userIds);
          fetch('/api/user/reactivate-account', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: anyUser.id || anyUser.uid, email: anyUser.email, name: anyUser.name, handle: anyUser.handle })
          }).catch(() => {});
          window.dispatchEvent(new CustomEvent("copo-user-reactivated", {
            detail: { userIds }
          }));

          const fullName = (anyUser.firstName && anyUser.lastName)
            ? `${String(anyUser.firstName).trim()} ${String(anyUser.lastName).trim()}`.trim()
            : anyUser.name;

          const updatedUserObj = {
            ...user,
            name: fullName || user.name,
            firstName: anyUser.firstName,
            lastName: anyUser.lastName
          };

          setCurrentUser(updatedUserObj);
          updateUserRegistry(updatedUserObj);

          if (fullName && fullName.includes(" ")) {
            setVideos((prevVideos) =>
              prevVideos.map((vid) => {
                const authorKey = (vid.userId || vid.userEmail || vid.author?.id || (vid.author as any)?.userId || "").toLowerCase().trim();
                const userKey = (anyUser.email || anyUser.id || "").toLowerCase().trim();
                const emailPrefix = userKey.includes("@") ? userKey.split("@")[0] : "";
                if (
                  (userKey && authorKey && (authorKey === userKey || authorKey === emailPrefix)) ||
                  (emailPrefix && (vid.author?.name?.toLowerCase() === emailPrefix || vid.authorName?.toLowerCase() === emailPrefix))
                ) {
                  return {
                    ...vid,
                    authorName: fullName,
                    author: {
                      ...(vid.author || {}),
                      name: fullName,
                      firstName: anyUser.firstName || vid.author?.firstName || fullName.split(" ")[0],
                      lastName: anyUser.lastName || vid.author?.lastName || fullName.split(" ").slice(1).join(" "),
                      handle: anyUser.handle || vid.author?.handle,
                      avatar: anyUser.avatar || vid.author?.avatar,
                      location: anyUser.location || vid.author?.location
                    }
                  };
                }
                return vid;
              })
            );
          }

          setIsAuthModalOpen(false);
          if (authIntent === 'record') {
            setIsCreateModalOpen(true);
          } else if (authIntent === 'notifications') {
            setActiveSection('notifications');
            try {
              window.history.pushState(null, "", buildLocalizedPath("/notifications", language));
            } catch (err) {}
          }
          setAuthIntent('general');
        }}
        />
        </Suspense>
      )}

      {/* Terms & Conditions / Privacy Policy Legal Modal */}
      {isLegalModalOpen && (
        <Suspense fallback={null}>
        <CopoLegalModal
          isOpen={isLegalModalOpen}
          onClose={() => setIsLegalModalOpen(false)}
          initialTab={legalModalTab}
        />
        </Suspense>
      )}

      {/* User Notification Preferences Modal */}
      {isNotificationSettingsOpen && (
        <Suspense fallback={null}>
        <CopoNotificationSettingsModal
          isOpen={isNotificationSettingsOpen}
          onClose={() => setIsNotificationSettingsOpen(false)}
          settings={currentUser?.notificationSettings}
          onSave={handleSaveNotificationSettings}
        />
        </Suspense>
      )}

      {/* Competitor Comparison (GEO & Conversion) Modal */}
      {isComparisonModalOpen && (
        <Suspense fallback={null}>
        <CopoComparisonModal
          isOpen={isComparisonModalOpen}
          onClose={() => setIsComparisonModalOpen(false)}
          initialCompetitor={comparisonCompetitor}
          onStartReview={() => {
            setIsCreateModalOpen(true);
          }}
        />
        </Suspense>
      )}

      {/* Persistent Root Native Mobile Camera Input — always mounted for synchronous 0ms iOS/Android launch */}
      <input
        ref={globalNativeCameraInputRef}
        id="yoouz-global-native-camera"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleGlobalNativeCameraChange}
        aria-label="Open native camera to take review photo"
        style={{ position: "fixed", left: "-9999px", top: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
      />

      {/* Add Photo Review Modal */}
      {isCreateModalOpen && (
        <Suspense fallback={null}>
        <CopoCreateModal
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setPreselectedPlaceForRecording(null);
            setInitialCapturedPhotoFile(null);
          }}
          places={places}
          videos={videos}
          preselectedPlace={(() => {
            if (!preselectedPlaceForRecording) return null;
            const liveDrawer = activeDrawerPlace || drawerPlace;
            if (!liveDrawer) return preselectedPlaceForRecording;
            const preDom = (extractCleanDomain(preselectedPlaceForRecording.website || preselectedPlaceForRecording.brandDomain || preselectedPlaceForRecording.id || "") || "").toLowerCase();
            const liveDom = (extractCleanDomain(liveDrawer.website || liveDrawer.brandDomain || liveDrawer.id || "") || "").toLowerCase();
            const isSamePlace =
              liveDrawer.id === preselectedPlaceForRecording.id ||
              (preDom && liveDom && preDom === liveDom);
            return isSamePlace ? liveDrawer : preselectedPlaceForRecording;
          })()}
          initialCapturedFile={initialCapturedPhotoFile}
          onRequestInstantCamera={(place) => triggerInstantNativeCamera(place)}
          onPublishVideoReview={handlePublishVideoReview}
          currentUser={currentUser}
          onUpdateUserProfile={(u) => setCurrentUser(u)}
          onAddPlace={handleUpdatePlace}
          onStartBackgroundUpload={(placeName, progress) => {
            setBackgroundUpload({ isPublishing: true, progress, placeName });
          }}
          onUpdateBackgroundUpload={(progress) => {
            setBackgroundUpload((prev) => prev ? { ...prev, progress } : null);
          }}
          onCompleteBackgroundUpload={() => {
            setBackgroundUpload(null);
          }}
        />
        </Suspense>
      )}

      {isGuestProfileSheetOpen && (
        <Suspense fallback={null}>
        <GuestProfileSheet
          isOpen={isGuestProfileSheetOpen}
          onClose={() => setIsGuestProfileSheetOpen(false)}
          onRestorePasskey={() => {
            setIsGuestProfileSheetOpen(false);
            setPasskeyQrModalMode("restore");
          }}
          onAddReview={() => {
            setIsGuestProfileSheetOpen(false);
            handleOpenReviewPicker();
          }}
          onCreateProfileNow={async () => {
            const created = await ensureAnonymousUser(false);
            setIsGuestProfileSheetOpen(false);
            if (created) {
              openUserProfileDrawer(created);
            }
          }}
        />
        </Suspense>
      )}

      {Boolean(passkeyQrModalMode) && (
        <Suspense fallback={null}>
        <PasskeyQrModal
          isOpen={Boolean(passkeyQrModalMode)}
          initialMode={passkeyQrModalMode || "save"}
          currentUser={currentUser}
          onEnsureAccountProvisioned={async () => {
            const ensured = await ensureAnonymousUser(false);
            if (!ensured) return null;
            return { id: ensured.id || (ensured as any).uid, name: ensured.name };
          }}
          onClose={() => setPasskeyQrModalMode(null)}
          onSuccess={(user, mode) => {
            handlePasskeySyncSuccess(user, mode);
          }}
        />
        </Suspense>
      )}

      {Boolean(mobilePasskeyHandoffToken) && (
        <Suspense fallback={null}>
        <MobilePasskeyHandoffModal
          token={mobilePasskeyHandoffToken}
          currentPhoneUserId={currentUser?.id || (currentUser as any)?.uid || ""}
          onClose={handleCloseMobilePasskeyHandoff}
          onSuccess={(user) => {
            handlePasskeySyncSuccess(user);
          }}
        />
        </Suspense>
      )}

      {/* Background Upload Top Progress Bar (Non-blocking for video captions & text) */}
      {backgroundUpload?.isPublishing && (
        <div className="fixed top-3 md:top-6 left-4 right-4 md:left-auto md:right-6 md:w-[420px] z-50 bg-zinc-950/95 backdrop-blur-xl text-white rounded-2xl p-4 border border-zinc-800 shadow-2xl animate-in slide-in-from-top-3 duration-300 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
                <div className="w-4 h-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  Publishing review for {backgroundUpload.placeName}...
                </p>
                <p className="text-[11px] text-amber-400/90 font-medium">
                  Publishing... Keep Yoouz open until 100% complete.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-zinc-300 shrink-0">
              {Math.round(backgroundUpload.progress)}%
            </span>
          </div>

          <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-zinc-800">
            <div
              className="bg-gradient-to-r from-amber-500 to-amber-400 h-full transition-all duration-300 rounded-full"
              style={{ width: `${backgroundUpload.progress}%` }}
            />
          </div>
        </div>
      )}

      {pendingDeleteVideoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-review-modal-title"
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => !isDeletingReview && setPendingDeleteVideoId(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !isDeletingReview) setPendingDeleteVideoId(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#111113] border border-white/[0.1] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <h3 id="delete-review-modal-title" className="text-lg font-bold text-white tracking-tight">
                Delete review?
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                This will permanently remove your review photo and rating. This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeletingReview}
                onClick={() => setPendingDeleteVideoId(null)}
                className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingReview}
                onClick={handleConfirmDeleteVideo}
                className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isDeletingReview ? "Deleting..." : "Delete Review"}
              </button>
            </div>
          </div>
        </div>
      )}

      <GlobalUploadToast />

      {deleteSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-zinc-900 text-white rounded-2xl px-5 py-4 border border-zinc-800 shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-300">
          <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="3">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-black">Profile Successfully Deleted</p>
            <p className="text-[10px] text-zinc-200 font-semibold">Your profile data has been cleared permanently.</p>
          </div>
        </div>
      )}

      {deactivateSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-zinc-900 text-white rounded-2xl px-5 py-4 border border-zinc-800 shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-300">
          <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-black">Account Deactivated</p>
            <p className="text-[10px] text-zinc-300 font-semibold">Your profile and reviews are now hidden. Restore with your Passkey anytime to reactivate.</p>
          </div>
        </div>
      )}


      {activeIntegrityProofReviewId && (
        <Suspense fallback={null}>
          <ActivityProofDrawer
            reviewId={activeIntegrityProofReviewId}
            onClose={() => setActiveIntegrityProofReviewId(null)}
            currentUserId={currentUser?.uid || currentUser?.id || null}
            currentUserHandle={currentUser?.name || currentUser?.handle || null}
            onSelectBusiness={(bizId) => {
              setActiveIntegrityProofReviewId(null);
              handleOpenPlaceDrawer(bizId);
            }}
            onSelectUser={(uid, handle) => {
              setActiveIntegrityProofReviewId(null);
              handleOpenCreatorDrawer({
                id: uid,
                userId: uid,
                name: handle,
                handle,
                avatar: "",
              });
            }}
          />
        </Suspense>
      )}

    </div>
  );
}

export default App;

