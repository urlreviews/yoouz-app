import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CheckCircle,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  BarChart3,
  Clock,
} from "lucide-react";
import type { UserIntegrityTimelineResponse, UserTimelineEntry } from "../../types/integrity";
import { ReviewerAuditCharts } from "./ReviewerAuditCharts";
import { UserActivityTimeline } from "./UserActivityTimeline";
import { LiveIntegrityNoticesPanel } from "./LiveIntegrityNoticesPanel";
import { CoReviewerNetworkOverlapCard } from "./CoReviewerNetworkOverlapCard";

interface ReviewerAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl?: string;
  locationLabel?: string;
  timeline: UserIntegrityTimelineResponse | null;
  loading?: boolean;
  onInspectReviewProof: (reviewId: string) => void;
  onSelectReview?: (entry: UserTimelineEntry) => void;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

/**
 * Centered Obsidian & Champagne-Gold Reviewer Full Report (Desktop) & Tabbed Bottom Sheet (Mobile).
 * Uses ONE single unified smooth scroll body so desktop users can scroll all the way down from
 * anywhere in the modal (mouse wheel, trackpad, or arrow keys) without competing hidden scrollbars.
 */
export const ReviewerAuditModal: React.FC<ReviewerAuditModalProps> = ({
  isOpen,
  onClose,
  displayName,
  avatarUrl,
  locationLabel,
  timeline,
  loading = false,
  onInspectReviewProof,
  onSelectReview,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const [mobileTab, setMobileTab] = useState<"summary" | "timeline">("summary");
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setMobileTab("summary");
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      } else if (scrollBodyRef.current) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop += 72;
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop -= 72;
        } else if (e.key === "PageDown") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop += 320;
        } else if (e.key === "PageUp") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop -= 320;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen]);

  if (!isOpen) return null;

  const cluster = timeline?.clusterStatus;
  const liveNotices = (timeline?.liveNotices || []).filter(
    (n) => n.ruleCode !== "rule_e_duplicate_caption"
  );
  const networkOverlaps = timeline?.coReviewerNetworkOverlap?.overlaps || [];
  const hasNotices =
    liveNotices.length > 0 ||
    networkOverlaps.length > 0 ||
    Boolean(cluster?.detected);
  const hasHighAlert =
    liveNotices.some((n) => n.severity === "alert") ||
    networkOverlaps.some((m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h");
  const totalSignalCount =
    liveNotices.length +
    (liveNotices.some((n) => n.ruleCode === "rule_b_co_reviewer_ring") ? 0 : networkOverlaps.length);

  const totalReviews = timeline?.totalReviews ?? 0;
  const uniqueCities = timeline?.uniqueCitiesCount ?? 0;
  const uniqueCountries = timeline?.uniqueCountriesCount ?? 0;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} review report`}
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-6 lg:p-8 animate-in fade-in duration-150"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full md:max-w-5xl max-h-[92dvh] md:max-h-[88vh] rounded-t-[24px] md:rounded-[24px] bg-[#09090b] border border-white/[0.11] shadow-[0_32px_96px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Mobile Drag Handle */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center bg-[#070709] shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/15" />
        </div>

        {/* Pinned Top Bar */}
        <header className="px-5 md:px-6 py-4 border-b border-white/[0.08] bg-[#070709] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-11 h-11 rounded-full object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-zinc-800 border border-white/15 flex items-center justify-center text-white font-semibold text-base shrink-0">
                {(displayName || "U").slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-base sm:text-lg font-semibold text-white truncate tracking-tight">
                  {displayName}
                </h2>
                {timeline?.passkeyVerified && (
                  <CheckCircle
                    className="w-4 h-4 fill-[#E8C78A] text-zinc-950 shrink-0"
                    aria-label="Verified account"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-[13px] text-zinc-400 tabular-nums mt-0.5">
                <span className="text-zinc-300">
                  {totalReviews} {totalReviews === 1 ? "live photo" : "live photos"}
                </span>
                {uniqueCities > 0 && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span>
                      {uniqueCities} {uniqueCities === 1 ? "city" : "cities"}
                      {uniqueCountries > 0
                        ? `, ${uniqueCountries} ${uniqueCountries === 1 ? "country" : "countries"}`
                        : ""}
                    </span>
                  </>
                )}
                {locationLabel && (
                  <>
                    <span className="text-zinc-600 hidden sm:inline">·</span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-zinc-300">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate max-w-[200px]">{locationLabel}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close review report"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Pinned 3-Second Plain-English Verdict Bar */}
        <div
          className={`px-5 md:px-6 py-3 border-b border-white/[0.08] shrink-0 flex items-start sm:items-center gap-3 ${
            hasNotices
              ? hasHighAlert
                ? "bg-red-500/[0.09] text-red-100"
                : "bg-amber-500/[0.09] text-amber-100"
              : "bg-[#E8C78A]/[0.05] text-zinc-100"
          }`}
        >
          {hasNotices ? (
            <AlertTriangle
              className={`w-[18px] h-[18px] shrink-0 mt-0.5 sm:mt-0 ${
                hasHighAlert ? "text-red-400" : "text-amber-300"
              }`}
            />
          ) : (
            <ShieldCheck className="w-[18px] h-[18px] text-[#E8C78A] shrink-0 mt-0.5 sm:mt-0" />
          )}
          <p className="leading-snug text-[13px] sm:text-sm">
            {hasNotices ? (
              <>
                <span className="font-semibold text-white">
                  {totalSignalCount || 1}{" "}
                  {(totalSignalCount || 1) === 1
                    ? "unusual pattern found."
                    : "unusual patterns found."}
                </span>{" "}
                <span className="text-zinc-300">
                  Tap any business or person below to see the exact reviews and dates. Every photo
                  stays public.
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#E8C78A]">Everything looks normal.</span>{" "}
                <span className="text-zinc-300">
                  No shared review groups, sudden bursts, or impossible travel found.
                </span>
              </>
            )}
          </p>
        </div>

        {/* Mobile Segmented Switcher */}
        <div className="md:hidden px-4 py-2.5 border-b border-white/[0.07] bg-[#070709] shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setMobileTab("summary");
                if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mobileTab === "summary"
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Summary</span>
              {hasNotices && (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    hasHighAlert ? "bg-red-500" : "bg-amber-400"
                  }`}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileTab("timeline");
                if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[13px] font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                mobileTab === "timeline"
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Timeline ({totalReviews})</span>
            </button>
          </div>
        </div>

        {/* Unified Single-Scroll Modal Body: scrolls smoothly from ANY cursor position on Desktop & Mobile */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 md:p-6 bg-[#050506]"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Left Column: Fake Review Ring Check + Notices + Full Charts */}
            <div
              className={`${
                mobileTab === "summary" ? "block" : "hidden"
              } md:block md:col-span-5 space-y-5`}
            >
              <CoReviewerNetworkOverlapCard
                report={timeline?.coReviewerNetworkOverlap}
                contextLabel={displayName}
                mode="reviewer"
                onSelectBusiness={(bizId, bizName) => {
                  onClose();
                  onSelectBusiness?.(bizId, bizName);
                }}
                onSelectReviewer={(uid, handle) => {
                  onClose();
                  onSelectReviewer?.(uid, handle);
                }}
              />

              {(liveNotices.length > 0 || Boolean(cluster?.detected)) && (
                <LiveIntegrityNoticesPanel
                  notices={liveNotices}
                  clusterStatus={cluster}
                  onSelectBusiness={(bizId, bizName) => {
                    onClose();
                    onSelectBusiness?.(bizId, bizName);
                  }}
                  onSelectReviewer={(uid, handle) => {
                    onClose();
                    onSelectReviewer?.(uid, handle);
                  }}
                />
              )}

              {/* Full Charts (Ratings + Posting Pace + Places & Categories) */}
              {timeline && <ReviewerAuditCharts timeline={timeline} mode="full" />}
            </div>

            {/* Right Column: Complete Chronological Review History */}
            <div
              className={`${
                mobileTab === "timeline" ? "block" : "hidden"
              } md:block md:col-span-7 md:border-l md:border-white/[0.08] md:pl-6`}
            >
              <UserActivityTimeline
                timeline={timeline}
                loading={loading}
                hideTopSummary
                onInspectReviewProof={(rid) => {
                  onInspectReviewProof(rid);
                }}
                onSelectReview={(entry) => {
                  onClose();
                  onSelectReview?.(entry);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
