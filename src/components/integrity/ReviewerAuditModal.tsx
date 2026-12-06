import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CheckCircle,
  MapPin,
  History,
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
 * Centered Obsidian 2-column Reviewer Audit Modal (Desktop) & Tabbed Bottom Sheet (Mobile).
 * Desktop: Left pane shows plain-English verdict, Co-Reviewer Network Overlap, active notices,
 * forensic charts, and handle history; Right pane shows full-height chronological timeline.
 * Mobile: Crisp 2-tab bottom sheet ("Audit Summary" | "Timeline") with zero nested scrolling.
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

  useEffect(() => {
    if (!isOpen) return;
    setMobileTab("summary");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cluster = timeline?.clusterStatus;
  const liveNotices = timeline?.liveNotices || [];
  const networkOverlaps = timeline?.coReviewerNetworkOverlap?.overlaps || [];
  const checkedReviewsCount = timeline?.coReviewerNetworkOverlap?.checkedReviewsCount ?? 0;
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

  const hist = timeline?.handleHistory || [];
  const handleSummary =
    hist.length === 0
      ? "Original handle · Never renamed"
      : hist.length === 1
      ? `Originally ${timeline?.originalHandle || hist[0].previousHandle} · Renamed once`
      : `Originally ${timeline?.originalHandle || hist[0].previousHandle} · Renamed ${hist.length} times`;

  const totalReviews = timeline?.totalReviews ?? 0;
  const uniqueCities = timeline?.uniqueCitiesCount ?? 0;
  const uniqueCountries = timeline?.uniqueCountriesCount ?? 0;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} full activity audit`}
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-6 lg:p-8 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-5xl h-[92dvh] md:h-[86vh] md:max-h-[840px] rounded-t-[24px] md:rounded-[24px] bg-[#09090b] border border-white/[0.12] shadow-[0_32px_96px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Mobile Drag Handle */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center bg-[#070709] shrink-0">
          <div className="w-9 h-1 rounded-full bg-white/15" />
        </div>

        {/* Clean Single-Row Modal Top Bar */}
        <header className="px-4 sm:px-6 py-3.5 md:py-4 border-b border-white/[0.08] bg-[#070709] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-10 h-10 md:w-11 md:h-11 rounded-full object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-zinc-800 border border-white/15 flex items-center justify-center text-white font-semibold text-base shrink-0">
                {(displayName || "U").slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate tracking-tight">
                  {displayName}
                </h2>
                {timeline?.passkeyVerified && (
                  <CheckCircle
                    className="w-4 h-4 fill-white text-zinc-950 shrink-0"
                    aria-label="Verified Reviewer"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-zinc-400 tabular-nums mt-0.5">
                <span>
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
                      <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
                      <span className="truncate max-w-[180px]">{locationLabel}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close full audit view"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Plain-English 3-Second At-a-Glance Verdict Banner */}
        <div
          className={`px-4 sm:px-6 py-2.5 border-b border-white/[0.07] shrink-0 flex items-start sm:items-center gap-2.5 text-xs ${
            hasNotices
              ? hasHighAlert
                ? "bg-red-500/[0.09] text-red-100"
                : "bg-amber-500/[0.09] text-amber-100"
              : "bg-emerald-500/[0.06] text-emerald-100"
          }`}
        >
          {hasNotices ? (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
                hasHighAlert ? "text-red-400" : "text-amber-400"
              }`}
            />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <p className="leading-snug text-[11.5px] sm:text-xs">
            {hasNotices ? (
              <>
                <span className="font-semibold">
                  {totalSignalCount || 1}{" "}
                  {(totalSignalCount || 1) === 1
                    ? "unusual activity pattern found."
                    : "unusual activity patterns found."}
                </span>{" "}
                <span className="text-zinc-300">
                  Tap any highlighted business or reviewer below to inspect shared reviews and exact
                  dates. Every live photo remains visible so you can decide.
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-emerald-200">
                  No coordinated review patterns found.
                </span>{" "}
                <span className="text-zinc-300">
                  Checked across {checkedReviewsCount.toLocaleString()} live reviews — no shared
                  reviewer rings or rating bursts detected.
                </span>
              </>
            )}
          </p>
        </div>

        {/* Mobile Segmented Switcher (Zero Nested Scrolling on Phones) */}
        <div className="md:hidden px-4 py-2.5 border-b border-white/[0.07] bg-[#070709] shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMobileTab("summary")}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                mobileTab === "summary"
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Audit Summary</span>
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
              onClick={() => setMobileTab("timeline")}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums ${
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

        {/* Body: 2-Column Split on Desktop (md+), Clean Single-Scroll Active Tab on Mobile */}
        <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 md:divide-x divide-white/[0.07] overflow-hidden">
          {/* Left Pane: At-a-Glance KPIs + Co-Reviewer Overlap + Notices + Forensic Charts + Handle History */}
          <div
            className={`${
              mobileTab === "summary" ? "flex-1 block" : "hidden"
            } md:block md:col-span-5 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#070709]/60 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent`}
          >
            {/* Quick Scannable KPI Tiles */}
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-xl border border-white/[0.07] bg-zinc-900/65 px-3 py-2.5">
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Overlap</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    networkOverlaps.length > 0 ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {networkOverlaps.length}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {networkOverlaps.length === 1 ? "shared venue" : "shared venues"}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-zinc-900/65 px-3 py-2.5">
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Footprint</div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {uniqueCities > 0 ? uniqueCities : "Online"}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {uniqueCities > 0
                    ? uniqueCities === 1
                      ? "verified city"
                      : "verified cities"
                    : "no city venues"}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-zinc-900/65 px-3 py-2.5">
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Renames</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    hist.length > 0 ? "text-amber-300" : "text-zinc-100"
                  }`}
                >
                  {hist.length}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {hist.length === 0 ? "original handle" : "handle changes"}
                </div>
              </div>
            </div>

            <CoReviewerNetworkOverlapCard
              report={timeline?.coReviewerNetworkOverlap}
              contextLabel={displayName}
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

            {/* Full Forensic Charts (Ratings + Cadence + Venue/Category Mix) */}
            {timeline && <ReviewerAuditCharts timeline={timeline} mode="full" />}

            {/* Public Handle-Change Audit Log */}
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/55 px-4 py-3 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                  <History className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Handle History</span>
                </span>
                <span className="text-[10px] text-zinc-500">Permanently public</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{handleSummary}</p>
            </div>
          </div>

          {/* Right Pane: Full-Height Chronological Activity Timeline */}
          <div
            className={`${
              mobileTab === "timeline" ? "flex-1 block" : "hidden"
            } md:block md:col-span-7 min-h-0 overflow-y-auto p-4 sm:p-5 bg-[#050506] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent`}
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
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
