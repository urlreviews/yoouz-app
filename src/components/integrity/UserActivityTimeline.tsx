import React, { useMemo, useState } from "react";
import {
  Star,
  MapPin,
  Clock,
  ArrowDown,
  Globe2,
  AlertTriangle,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import type { UserIntegrityTimelineResponse, UserTimelineEntry } from "../../types/integrity";
import { IntegrityBadgePill } from "./IntegrityBadgePill";
import { ReviewerAuditCharts } from "./ReviewerAuditCharts";
import { LiveIntegrityNoticesPanel } from "./LiveIntegrityNoticesPanel";

interface UserActivityTimelineProps {
  timeline: UserIntegrityTimelineResponse | null;
  loading?: boolean;
  hideTopSummary?: boolean;
  onExpandFullView?: () => void;
  onInspectReviewProof: (reviewId: string) => void;
  onSelectReview?: (entry: UserTimelineEntry) => void;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

function formatExactTime(iso: string): { local: string; utc: string } {
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return { local: iso, utc: iso };
  return {
    local: dt.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    utc: dt.toISOString().replace("T", " ").slice(0, 16) + " UTC",
  };
}

function formatDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
  }
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

export const UserActivityTimeline: React.FC<UserActivityTimelineProps> = ({
  timeline,
  loading = false,
  hideTopSummary = false,
  onExpandFullView,
  onInspectReviewProof,
  onSelectReview,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const [selectedLocation, setSelectedLocation] = useState<string>("all");

  const filteredEntries = useMemo(() => {
    if (!timeline?.entries) return [];
    if (selectedLocation === "all") return timeline.entries;
    return timeline.entries.filter((entry) => {
      const hasVerifiedCoords =
        typeof entry.latitude === "number" &&
        typeof entry.longitude === "number" &&
        Number.isFinite(entry.latitude) &&
        Number.isFinite(entry.longitude) &&
        !(entry.latitude === 0 && entry.longitude === 0);
      const locLabel =
        entry.venueMode === "online"
          ? "Online"
          : !hasVerifiedCoords
          ? "Location unverified"
          : entry.city && entry.country
          ? `${entry.city}, ${entry.country}`
          : entry.city || entry.country || "Location unverified";
      return locLabel === selectedLocation;
    });
  }, [timeline, selectedLocation]);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        Loading activity timeline...
      </div>
    );
  }

  if (!timeline || timeline.entries.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] py-10 px-4 text-center text-sm text-zinc-400">
        No live photo review activity yet.
      </div>
    );
  }

  const cluster = timeline.clusterStatus;
  const liveNotices = timeline.liveNotices || [];
  const overlapCount = timeline.coReviewerNetworkOverlap?.overlaps?.length || 0;
  const checkedCount = timeline.coReviewerNetworkOverlap?.checkedReviewsCount ?? 0;
  const hasAnyFlag = liveNotices.length > 0 || overlapCount > 0 || Boolean(cluster?.detected);

  return (
    <div className="space-y-4">
      {hideTopSummary ? (
        <div className="flex items-center justify-between gap-2 pb-1">
          <h3 className="text-sm font-semibold text-white">Review History</h3>
          <span className="text-xs text-zinc-400 tabular-nums">
            {timeline.totalReviews} {timeline.totalReviews === 1 ? "live photo" : "live photos"}
          </span>
        </div>
      ) : (
        <>
          {/* Single Unified Review Transparency Row (replaces 2 redundant stacked status boxes) */}
          {hasAnyFlag ? (
            <div className="space-y-3">
              <LiveIntegrityNoticesPanel
                notices={liveNotices}
                clusterStatus={cluster}
                compact
                onSelectBusiness={onSelectBusiness}
                onSelectReviewer={onSelectReviewer}
              />
              {onExpandFullView && (
                <button
                  type="button"
                  onClick={onExpandFullView}
                  className="w-full min-h-[44px] rounded-2xl border border-amber-400/35 bg-amber-500/[0.08] hover:bg-amber-500/[0.14] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-amber-200 truncate">
                      {overlapCount > 0
                        ? `${overlapCount} shared reviewer ${
                            overlapCount === 1 ? "overlap" : "overlaps"
                          } detected`
                        : "Inspect full pattern details"}
                    </div>
                    <div className="text-xs text-zinc-300 tabular-nums">
                      Checked across {checkedCount.toLocaleString()} live reviews
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 shrink-0 text-xs font-semibold text-[#E8C78A] whitespace-nowrap">
                    <span>Full Report</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onExpandFullView}
              disabled={!onExpandFullView}
              className="w-full min-h-[48px] rounded-2xl border border-white/[0.09] bg-white/[0.025] hover:bg-white/[0.05] hover:border-[#E8C78A]/35 px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="w-[18px] h-[18px] text-[#E8C78A] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-white truncate">
                    All review checks clear
                  </div>
                  <div className="text-xs text-zinc-400 tabular-nums truncate">
                    0 shared reviewer rings · {checkedCount.toLocaleString()} reviews checked
                  </div>
                </div>
              </div>
              {onExpandFullView && (
                <span className="inline-flex items-center gap-1 shrink-0 text-xs font-medium text-[#E8C78A] whitespace-nowrap">
                  <span>Full Report</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          )}

          {/* Clean Segmented Charts (Ratings | Activity | Places) */}
          <ReviewerAuditCharts timeline={timeline} mode="compact" />
        </>
      )}

      {/* Interactive Location Filter Row */}
      {timeline.topLocations.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-400">Filter by location</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLocation("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                selectedLocation === "all"
                  ? "bg-white text-zinc-950 border-white font-semibold"
                  : "bg-white/[0.03] text-zinc-300 border-white/[0.09] hover:border-white/[0.2]"
              }`}
            >
              All ({timeline.totalReviews})
            </button>
            {timeline.topLocations.map((loc) => {
              const active = selectedLocation === loc.label;
              return (
                <button
                  key={loc.label}
                  type="button"
                  onClick={() => setSelectedLocation(active ? "all" : loc.label)}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-zinc-950 border-white font-semibold"
                      : "bg-white/[0.03] text-zinc-300 border-white/[0.09] hover:border-white/[0.2]"
                  }`}
                >
                  <span>{loc.label}</span>
                  <span className="opacity-70">({loc.count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronological Timeline Entries */}
      <div className="space-y-3">
        {filteredEntries.map((entry) => {
          const ts = formatExactTime(entry.createdAt);
          const stars = Math.min(5, Math.max(1, Math.round(entry.rating || 5)));
          const isOnline = entry.venueMode === "online";
          const hasVerifiedCoords =
            typeof entry.latitude === "number" &&
            typeof entry.longitude === "number" &&
            Number.isFinite(entry.latitude) &&
            Number.isFinite(entry.longitude) &&
            !(entry.latitude === 0 && entry.longitude === 0);
          const locText = isOnline
            ? "Online order"
            : !hasVerifiedCoords
            ? "Location unverified"
            : entry.city || entry.country
            ? [entry.city, entry.country].filter(Boolean).join(", ")
            : "Location unverified";

          const conn = entry.connectorToPrevious;
          const isImpossible = Boolean(conn?.isImpossibleTravel);
          const isRapid = Boolean(conn?.isRapidGap);
          const showConnector =
            selectedLocation === "all" &&
            Boolean(conn) &&
            (conn!.mode === "online" ||
              (conn!.mode === "physical" &&
                conn!.distanceKm != null &&
                conn!.distanceKm > 0));

          return (
            <div key={entry.reviewId} className="space-y-2">
              <div
                onClick={() => onSelectReview?.(entry)}
                className="group flex items-start gap-3.5 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 hover:border-white/[0.18] transition-colors cursor-pointer"
              >
                {/* Live Photo Thumbnail */}
                <div className="h-14 w-14 rounded-xl overflow-hidden bg-zinc-950 border border-white/[0.08] shrink-0">
                  {entry.thumbnailUrl ? (
                    <img
                      src={entry.thumbnailUrl}
                      alt={entry.businessName}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-zinc-600 text-xs">
                      Photo
                    </div>
                  )}
                </div>

                {/* Metadata */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-white truncate">
                        {entry.businessName}
                      </div>
                      {locText && (
                        <div
                          className={`flex items-center gap-1.5 text-xs truncate mt-0.5 ${
                            !isOnline && !hasVerifiedCoords
                              ? "text-zinc-500 italic"
                              : "text-zinc-400"
                          }`}
                        >
                          {isOnline ? (
                            <Globe2 className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                          )}
                          <span className="truncate">{locText}</span>
                        </div>
                      )}
                    </div>

                    {/* Whole-number 1–5 solid champagne gold stars */}
                    <div
                      className="flex items-center gap-0.5 shrink-0 mt-0.5"
                      aria-label={`Rated ${stars} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i <= stars
                              ? "fill-[#E8C78A] text-[#E8C78A]"
                              : "text-zinc-700"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Exact Local + UTC Timestamp & Conditional Notice Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono">
                      <Clock className="w-3 h-3 shrink-0 text-zinc-500" />
                      <span>{ts.local}</span>
                      <span className="hidden sm:inline text-zinc-500">({ts.utc})</span>
                    </div>

                    <IntegrityBadgePill
                      status={entry.integrityStatus}
                      compact
                      onClick={() => onInspectReviewProof(entry.reviewId)}
                    />
                  </div>
                </div>
              </div>

              {/* Gap Connector between consecutive reviews */}
              {showConnector && conn && (
                <div className="flex items-center justify-center">
                  <button
                    type="button"
                    title={
                      conn.tooltipText ||
                      (isImpossible
                        ? "Impossible Travel Flag — click to inspect coordinates & timestamps"
                        : undefined)
                    }
                    onClick={() =>
                      isImpossible || isRapid
                        ? onInspectReviewProof(entry.reviewId)
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-medium transition-colors ${
                      isImpossible
                        ? "border-red-500/45 bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                        : isRapid
                        ? "border-amber-400/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                        : "border-white/[0.08] bg-white/[0.02] text-zinc-400 cursor-default"
                    }`}
                  >
                    {isImpossible ? (
                      <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
                    ) : (
                      <ArrowDown className="w-3 h-3 shrink-0" />
                    )}
                    {conn.mode === "online" ? (
                      <span>Online order · {formatDuration(conn.elapsedMinutes)} apart</span>
                    ) : (
                      <>
                        {isImpossible && <span className="font-semibold">Impossible Travel ·</span>}
                        {conn.fromCity && conn.toCity && conn.fromCity !== conn.toCity && (
                          <span className="hidden sm:inline">
                            {conn.fromCity} → {conn.toCity} ·
                          </span>
                        )}
                        <span>{conn.distanceKm!.toLocaleString()} km</span>
                        <span>·</span>
                        <span>{formatDuration(conn.elapsedMinutes)} apart</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
