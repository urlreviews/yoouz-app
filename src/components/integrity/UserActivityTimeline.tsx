import React, { useMemo, useState } from "react";
import {
  Star,
  MapPin,
  Clock,
  ArrowDown,
  Globe2,
  AlertTriangle,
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
      <div className="py-12 text-center text-xs text-zinc-400">
        Loading activity timeline...
      </div>
    );
  }

  if (!timeline || timeline.entries.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 py-10 px-4 text-center text-xs text-zinc-400">
        No live photo review timeline activity yet.
      </div>
    );
  }

  const cluster = timeline.clusterStatus;
  const liveNotices = timeline.liveNotices || [];

  return (
    <div className="space-y-4">
      {hideTopSummary ? (
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Chronological Activity Timeline
          </div>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {timeline.totalReviews} {timeline.totalReviews === 1 ? "live photo" : "live photos"}
          </span>
        </div>
      ) : (
        <>
          {/* Live Transparency Status & Clickable Evidence */}
          <LiveIntegrityNoticesPanel
            notices={liveNotices}
            clusterStatus={cluster}
            compact
            onSelectBusiness={onSelectBusiness}
            onSelectReviewer={onSelectReviewer}
          />

          {/* Compact Co-Reviewer Network Overlap Status Row -> 1-tap Full Audit */}
          {timeline.coReviewerNetworkOverlap && onExpandFullView && (
            <button
              type="button"
              onClick={onExpandFullView}
              className={`w-full rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                (timeline.coReviewerNetworkOverlap.overlaps?.length || 0) > 0
                  ? "border-amber-500/35 bg-amber-500/[0.08] hover:bg-amber-500/[0.13] text-amber-200"
                  : "border-zinc-800/80 bg-zinc-900/60 hover:bg-zinc-900 text-zinc-200"
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium truncate">
                  {(timeline.coReviewerNetworkOverlap.overlaps?.length || 0) > 0
                    ? `${timeline.coReviewerNetworkOverlap.overlaps.length} shared reviewer ${
                        timeline.coReviewerNetworkOverlap.overlaps.length === 1
                          ? "overlap"
                          : "overlaps"
                      } across other businesses`
                    : "0 shared reviewer overlaps across other businesses"}
                </div>
                <div className="text-[10.5px] text-zinc-400 tabular-nums mt-0.5">
                  Checked across {timeline.coReviewerNetworkOverlap.checkedReviewsCount.toLocaleString()} live reviews
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-medium text-zinc-300 whitespace-nowrap">
                Full Audit →
              </span>
            </button>
          )}

          {/* Compact Segmented Forensic Profile Charts (Ratings | Cadence | Mix) + Full View Trigger */}
          <ReviewerAuditCharts
            timeline={timeline}
            mode="compact"
            onExpandFullView={onExpandFullView}
          />
        </>
      )}

      {/* Interactive Top Cities / Countries Breakdown Bar */}
      {timeline.topLocations.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Activity by Location
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLocation("all")}
              className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                selectedLocation === "all"
                  ? "bg-zinc-100 text-zinc-950 border-zinc-100"
                  : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700"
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
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                    active
                      ? "bg-zinc-100 text-zinc-950 border-zinc-100"
                      : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700"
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
      <div className="space-y-2.5">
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
                className="group flex items-start gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/75 p-3 hover:border-zinc-700 transition-colors cursor-pointer"
              >
                {/* Live Photo Thumbnail */}
                <div className="h-14 w-14 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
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
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">
                        {entry.businessName}
                      </div>
                      {locText && (
                        <div
                          className={`flex items-center gap-1 text-[11px] truncate mt-0.5 ${
                            !isOnline && !hasVerifiedCoords
                              ? "text-zinc-500 italic"
                              : "text-zinc-400"
                          }`}
                        >
                          {isOnline ? (
                            <Globe2 className="w-3 h-3 shrink-0 text-zinc-500" />
                          ) : (
                            <MapPin className="w-3 h-3 shrink-0 text-zinc-500" />
                          )}
                          <span className="truncate">{locText}</span>
                        </div>
                      )}
                    </div>

                    {/* Whole-number 1–5 solid stars */}
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      aria-label={`Rated ${stars} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${
                            i <= stars
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-700"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Exact Local + UTC Timestamp & Conditional Integrity Pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 font-mono">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>{ts.local}</span>
                      <span className="hidden sm:inline text-zinc-600">({ts.utc})</span>
                    </div>

                    <IntegrityBadgePill
                      status={entry.integrityStatus}
                      compact
                      onClick={() => onInspectReviewProof(entry.reviewId)}
                    />
                  </div>
                </div>
              </div>

              {/* Gap Connector Pill between consecutive timeline reviews (strict physical vs online rules; omitted if coordinates unverified) */}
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
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-medium transition-colors ${
                      isImpossible
                        ? "border-red-500/45 bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                        : isRapid
                        ? "border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 cursor-default"
                    }`}
                  >
                    {isImpossible ? (
                      <AlertTriangle className="w-3 h-3 shrink-0 text-red-400" />
                    ) : (
                      <ArrowDown className="w-3 h-3 shrink-0" />
                    )}

                    {conn.mode === "online" ? (
                      <span>Online order · {formatDuration(conn.elapsedMinutes)} apart</span>
                    ) : (
                      <span>
                        {conn.fromCity || conn.fromBusinessName} →{" "}
                        {conn.toCity || conn.toBusinessName} ·{" "}
                        {conn.distanceKm!.toLocaleString()} km ·{" "}
                        {formatDuration(conn.elapsedMinutes)} apart
                        {isImpossible ? " · Impossible Travel Flag" : ""}
                      </span>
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
