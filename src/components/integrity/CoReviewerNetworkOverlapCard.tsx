import React from "react";
import {
  Network,
  ShieldCheck,
  AlertTriangle,
  Building2,
  MapPin,
  Clock,
  User,
  Database,
  Globe2,
} from "lucide-react";
import type { CoReviewerNetworkOverlapReport } from "../../types/integrity";

interface CoReviewerNetworkOverlapCardProps {
  report?: CoReviewerNetworkOverlapReport | null;
  contextLabel?: string;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

function formatShortTimestamp(iso?: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Dedicated Fake Review Watch–style Co-Reviewer Network Overlap card.
 * Shown transparently on BOTH `/@username` (Full Audit modal) and `/reviews/[business]`
 * (Business Profile Public Audit drawer), even when clean (`0 shared reviewer overlaps`).
 */
export const CoReviewerNetworkOverlapCard: React.FC<CoReviewerNetworkOverlapCardProps> = ({
  report,
  contextLabel,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const overlaps = report?.overlaps || [];
  const checkedCount = report?.checkedReviewsCount ?? 0;
  const hasOverlaps = overlaps.length > 0;
  const hasHighSeverity = overlaps.some(
    (m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h"
  );

  if (!hasOverlaps) {
    return (
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
            <Network className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Co-Reviewer Network Overlap</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            <span>Clean</span>
          </span>
        </div>

        <p className="text-xs text-zinc-200 leading-relaxed">
          0 shared reviewer overlaps detected across other businesses
          {contextLabel ? ` for ${contextLabel}` : ""}.
        </p>

        <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Database className="w-3 h-3 text-emerald-400/80 shrink-0" />
            <span>
              Checked against {checkedCount.toLocaleString()} live{" "}
              {checkedCount === 1 ? "review" : "reviews"} in Bunny DB
            </span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${
        hasHighSeverity
          ? "border-red-500/40 bg-red-500/[0.08]"
          : "border-amber-500/35 bg-amber-500/[0.08]"
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className={`flex items-center gap-2 text-xs font-semibold ${
            hasHighSeverity ? "text-red-200" : "text-amber-200"
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 ${
              hasHighSeverity ? "text-red-400" : "text-amber-400"
            }`}
          />
          <span>Co-Reviewer Network Overlap</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
            hasHighSeverity
              ? "border-red-500/35 bg-red-500/15 text-red-200"
              : "border-amber-500/35 bg-amber-500/15 text-amber-200"
          }`}
        >
          <Network className="w-3 h-3 shrink-0" />
          <span>
            {overlaps.length}{" "}
            {overlaps.length === 1 ? "shared overlap" : "shared overlaps"} detected
          </span>
        </span>
      </div>

      <div className="space-y-2.5">
        {overlaps.map((match) => {
          const isTight =
            match.sharedReviewerCount >= 3 || match.windowLabel === "within 24h";
          const startLabel = formatShortTimestamp(match.earliestTimestamp);
          const endLabel = formatShortTimestamp(match.latestTimestamp);

          return (
            <div
              key={`${match.sourceBusinessId}_${match.otherBusinessId}`}
              className="rounded-xl border border-white/[0.08] bg-zinc-950/85 p-3 space-y-2.5"
            >
              {/* Factual Overlap Headline */}
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-zinc-100 leading-snug">
                  {match.summarySentence}
                </p>
                {match.isCrossLocation && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[9.5px] font-medium text-amber-300">
                    <Globe2 className="w-2.5 h-2.5 shrink-0" />
                    <span>Cross-location</span>
                  </span>
                )}
              </div>

              {/* Overlapping Business Chips + Location */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSelectBusiness?.(match.sourceBusinessId, match.sourceBusinessName)
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-900 hover:bg-zinc-800 px-2.5 py-1 text-[10.5px] text-zinc-200 transition-colors cursor-pointer"
                >
                  <Building2 className="w-3 h-3 text-zinc-400 shrink-0" />
                  <span className="font-medium truncate max-w-[140px]">
                    {match.sourceBusinessName}
                  </span>
                  {match.sourceLocation && (
                    <span className="text-zinc-400 truncate max-w-[110px]">
                      · {match.sourceLocation}
                    </span>
                  )}
                </button>

                <span className="text-[10px] text-zinc-500">↔</span>

                <button
                  type="button"
                  onClick={() =>
                    onSelectBusiness?.(match.otherBusinessId, match.otherBusinessName)
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] transition-colors cursor-pointer ${
                    isTight
                      ? "border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-200"
                      : "border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200"
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0 opacity-80" />
                  <span className="font-medium truncate max-w-[140px]">
                    {match.otherBusinessName}
                  </span>
                  {match.otherLocation && (
                    <span className="opacity-80 truncate max-w-[110px]">
                      · {match.otherLocation}
                    </span>
                  )}
                </button>
              </div>

              {/* Timestamp Window */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400 font-mono">
                <Clock className="w-3 h-3 text-zinc-500 shrink-0" />
                <span>
                  {startLabel === endLabel
                    ? startLabel
                    : `${startLabel} → ${endLabel}`}
                </span>
                <span className="text-zinc-600">·</span>
                <span className={isTight ? "text-red-300" : "text-amber-300"}>
                  {match.windowLabel}
                </span>
              </div>

              {/* Clickable Overlapping Reviewer Handles */}
              {match.reviewers.length > 0 && (
                <div className="space-y-1 pt-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Shared Reviewers ({match.sharedReviewerCount})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {match.reviewers.map((rev) => (
                      <button
                        key={`${match.otherBusinessId}_${rev.userId}`}
                        type="button"
                        onClick={() => onSelectReviewer?.(rev.userId, rev.handle)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 px-2.5 py-1 text-[10.5px] text-zinc-200 transition-colors cursor-pointer"
                      >
                        <User className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="font-mono font-medium">{rev.handle}</span>
                        {rev.sourceRating != null && rev.otherRating != null && (
                          <span className="text-amber-400 text-[10px]">
                            {rev.sourceRating}★/{rev.otherRating}★
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-400 pt-0.5">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Database className="w-3 h-3 text-zinc-400 shrink-0" />
          <span>
            Checked against {checkedCount.toLocaleString()} live{" "}
            {checkedCount === 1 ? "review" : "reviews"} in Bunny DB
          </span>
        </span>
      </div>
    </div>
  );
};
