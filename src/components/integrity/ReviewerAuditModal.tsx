import React, { useEffect } from "react";
import { X, ShieldCheck, Users, CheckCircle, MapPin, History } from "lucide-react";
import type { UserIntegrityTimelineResponse, UserTimelineEntry } from "../../types/integrity";
import { ReviewerAuditCharts } from "./ReviewerAuditCharts";
import { UserActivityTimeline } from "./UserActivityTimeline";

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
}

/**
 * Centered Google/Apple-grade 2-column Obsidian Audit Modal for Desktop (and spacious tablet view).
 * Left column: all 3 forensic audit charts + co-reviewer cluster status + handle-change audit log.
 * Right column: full-height interactive chronological activity timeline with location filters & Haversine connectors.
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
}) => {
  useEffect(() => {
    if (!isOpen) return;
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
  const hist = timeline?.handleHistory || [];
  const handleSummary =
    hist.length === 0
      ? "Original handle · Never renamed"
      : hist.length === 1
      ? `Originally ${timeline?.originalHandle || hist[0].previousHandle} · Renamed once`
      : `Originally ${timeline?.originalHandle || hist[0].previousHandle} · Renamed ${hist.length} times`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} full activity audit`}
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 lg:p-8 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86vh] max-h-[840px] rounded-[24px] bg-[#09090b] border border-white/[0.1] shadow-[0_32px_96px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Single-Row Modal Top Bar */}
        <header className="px-6 py-4 border-b border-white/[0.08] bg-[#070709] flex items-center justify-between gap-4 shrink-0">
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
                <h2 className="text-base font-semibold text-white truncate tracking-tight">
                  {displayName}
                </h2>
                {timeline?.passkeyVerified && (
                  <CheckCircle
                    className="w-4 h-4 fill-white text-zinc-950 shrink-0"
                    aria-label="Verified Reviewer"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 tabular-nums mt-0.5">
                <span>
                  {timeline?.totalReviews ?? 0}{" "}
                  {(timeline?.totalReviews ?? 0) === 1 ? "live photo" : "live photos"}
                </span>
                {(timeline?.uniqueCitiesCount || 0) > 0 && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span>
                      {timeline!.uniqueCitiesCount}{" "}
                      {timeline!.uniqueCitiesCount === 1 ? "city" : "cities"}
                      {timeline!.uniqueCountriesCount > 0
                        ? `, ${timeline!.uniqueCountriesCount} ${timeline!.uniqueCountriesCount === 1 ? "country" : "countries"}`
                        : ""}
                    </span>
                  </>
                )}
                {locationLabel && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="inline-flex items-center gap-1 text-zinc-300">
                      <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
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
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close full audit view"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Spacious 2-Column Split Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/[0.07]">
          {/* Left Pane: All 3 Forensic Audit Charts + Cluster + Handle Audit */}
          <div className="md:col-span-5 min-h-0 overflow-y-auto p-5 space-y-4 bg-[#070709]/60 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {/* Co-Reviewer Cluster Transparency Card */}
            {cluster?.detected ? (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Coordinated Activity Detected · Shared Reviewer Cluster</span>
                </div>
                <p className="text-[11.5px] text-amber-200/85 leading-relaxed">
                  {cluster.summaryText}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-2.5 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-2 text-zinc-200 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>No coordinated cluster detected</span>
                </span>
                <span className="text-[10.5px] text-zinc-500">Public audit</span>
              </div>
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
          <div className="md:col-span-7 min-h-0 overflow-y-auto p-5 bg-[#050506] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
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
};
