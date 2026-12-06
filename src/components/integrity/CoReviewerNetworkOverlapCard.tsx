import React from "react";
import {
  Network,
  ShieldCheck,
  AlertTriangle,
  Building2,
  MapPin,
  Clock,
  User,
  CheckCircle2,
  Globe2,
  Layers,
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

function formatCompactCellTime(iso?: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Shared Reviewers Across Businesses card & interactive multi-business overlap matrix.
 * Clean state uses refined Obsidian & Champagne Gold (#E8C78A); flagged clusters highlight
 * clearly in amber/red with clickable businesses and reviewer handles.
 */
export const CoReviewerNetworkOverlapCard: React.FC<CoReviewerNetworkOverlapCardProps> = ({
  report,
  contextLabel,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const overlaps = report?.overlaps || [];
  const matrix = report?.networkMatrix || null;
  const checkedCount = report?.checkedReviewsCount ?? 0;
  const hasOverlaps = overlaps.length > 0 || Boolean(matrix && matrix.businesses.length >= 2);
  const hasHighSeverity =
    overlaps.some((m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h") ||
    Boolean(matrix && (matrix.businesses.length >= 3 || matrix.reviewers.length >= 3));

  if (!hasOverlaps) {
    return (
      <div className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
            <Network className="w-4 h-4 text-[#E8C78A] shrink-0" />
            <span>Shared Reviewers Across Businesses</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E8C78A] shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Clear</span>
          </span>
        </div>

        <p className="text-[13px] text-zinc-300 leading-relaxed">
          No shared reviewer groups found across other businesses
          {contextLabel ? ` for ${contextLabel}` : ""}.
        </p>

        <div className="flex items-center gap-1.5 pt-0.5 text-xs text-zinc-400 tabular-nums">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#E8C78A]/80 shrink-0" />
          <span>
            Checked across {checkedCount.toLocaleString()} live{" "}
            {checkedCount === 1 ? "review" : "reviews"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-4 space-y-4 ${
        hasHighSeverity
          ? "border-red-500/40 bg-red-500/[0.08]"
          : "border-amber-400/35 bg-amber-500/[0.08]"
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className={`flex items-center gap-2 text-[13.5px] font-semibold ${
            hasHighSeverity ? "text-red-200" : "text-amber-200"
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 ${
              hasHighSeverity ? "text-red-400" : "text-amber-400"
            }`}
          />
          <span>Shared Reviewers Across Businesses</span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
            hasHighSeverity ? "text-red-200" : "text-amber-200"
          }`}
        >
          <Network className="w-3.5 h-3.5 shrink-0" />
          <span>
            {matrix
              ? `${matrix.reviewers.length} accounts · ${matrix.businesses.length} businesses`
              : `${overlaps.length} ${overlaps.length === 1 ? "shared overlap" : "shared overlaps"}`}
          </span>
        </span>
      </div>

      {/* Connected Multi-Business Overlap Matrix (Reviewer × Business Footprint Grid) */}
      {matrix && matrix.businesses.length >= 2 && matrix.reviewers.length >= 2 && (
        <div className="rounded-xl border border-white/[0.1] bg-zinc-950/90 overflow-hidden space-y-3 p-3.5">
          {/* Footprint Metrics Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-200 font-medium tabular-nums">
              <span>{matrix.reviewers.length} shared reviewers</span>
              <span className="text-zinc-600">·</span>
              <span>{matrix.businesses.length} businesses</span>
              {matrix.distinctCitiesCount > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span>
                    {matrix.distinctCitiesCount}{" "}
                    {matrix.distinctCitiesCount === 1 ? "city" : "cities"}
                  </span>
                </>
              )}
              {matrix.distinctCountriesCount > 1 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span>{matrix.distinctCountriesCount} countries</span>
                </>
              )}
              {matrix.distinctCategoriesCount > 1 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span>{matrix.distinctCategoriesCount} industries</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {matrix.isMultiLocation && (
                <span className="inline-flex items-center gap-1 font-medium text-red-300">
                  <Globe2 className="w-3 h-3 shrink-0" />
                  <span>Multi-location</span>
                </span>
              )}
              {matrix.isMultiIndustry && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                  <Layers className="w-3 h-3 shrink-0" />
                  <span>Unrelated industries</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono text-zinc-400">
                <Clock className="w-3 h-3 shrink-0 text-zinc-500" />
                <span>{matrix.windowLabel}</span>
              </span>
            </div>
          </div>

          {/* Horizontal-Scroll Reviewer × Business Matrix */}
          <div className="overflow-x-auto -mx-1 px-1 pb-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08]">
                  <th className="sticky left-0 z-10 bg-zinc-950/95 py-2.5 pr-3 font-semibold text-zinc-400 text-[11px] min-w-[120px]">
                    Reviewer
                  </th>
                  {matrix.businesses.map((biz) => (
                    <th
                      key={biz.businessId}
                      className="py-2.5 px-2.5 font-medium align-top min-w-[128px]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBusiness?.(biz.businessId, biz.businessName)}
                        className="text-left group cursor-pointer block max-w-[140px]"
                        title={`Open ${biz.businessName}`}
                      >
                        <div className="text-xs font-semibold text-zinc-100 group-hover:text-[#E8C78A] transition-colors truncate">
                          {biz.businessName}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {biz.location || "Online"}
                        </div>
                        {biz.category && (
                          <div className="text-[10.5px] text-zinc-500 truncate">
                            {biz.category}
                          </div>
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {matrix.reviewers.map((rev) => (
                  <tr key={rev.userId} className="hover:bg-white/[0.02] transition-colors">
                    <td className="sticky left-0 z-10 bg-zinc-950/95 py-2.5 pr-3 align-middle">
                      <button
                        type="button"
                        onClick={() => onSelectReviewer?.(rev.userId, rev.handle)}
                        className="inline-flex flex-col items-start text-left group cursor-pointer"
                        title={`Inspect public timeline for ${rev.handle}`}
                      >
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-200 group-hover:text-[#E8C78A] transition-colors">
                          <User className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                          <span>{rev.handle}</span>
                        </span>
                        <span className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                          {rev.businessesHitCount}/{matrix.businesses.length} matched
                          {rev.extremeRatingPct >= 90 ? " · 1★/5★ only" : ""}
                        </span>
                      </button>
                    </td>
                    {matrix.businesses.map((biz) => {
                      const cell = rev.cells[biz.businessId];
                      if (!cell) {
                        return (
                          <td
                            key={`${rev.userId}_${biz.businessId}`}
                            className="py-2.5 px-2.5 text-zinc-700 align-middle"
                          >
                            —
                          </td>
                        );
                      }
                      const isOneStar = cell.rating <= 1;
                      return (
                        <td
                          key={`${rev.userId}_${biz.businessId}`}
                          className="py-2.5 px-2.5 align-middle"
                        >
                          <div
                            className={`inline-flex flex-col rounded-lg border px-2.5 py-1.5 tabular-nums ${
                              isOneStar
                                ? "border-red-500/35 bg-red-500/15 text-red-200"
                                : "border-[#E8C78A]/35 bg-[#E8C78A]/10 text-[#E8C78A]"
                            }`}
                          >
                            <span className="font-semibold text-xs leading-none">
                              {cell.rating}★
                            </span>
                            <span className="text-[10.5px] text-zinc-300 font-mono mt-1 whitespace-nowrap">
                              {formatCompactCellTime(cell.reviewedAt)}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Pairwise Evidence Cards */}
      {overlaps.length > 0 && (
        <div className="space-y-2.5">
          {overlaps.slice(0, matrix ? 3 : 6).map((match) => {
            const isTight =
              match.sharedReviewerCount >= 3 || match.windowLabel === "within 24h";
            const startLabel = formatShortTimestamp(match.earliestTimestamp);
            const endLabel = formatShortTimestamp(match.latestTimestamp);

            return (
              <div
                key={`${match.sourceBusinessId}_${match.otherBusinessId}`}
                className="rounded-xl border border-white/[0.08] bg-zinc-950/85 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-medium text-zinc-100 leading-snug">
                    {match.summarySentence}
                  </p>
                  {match.isCrossLocation && (
                    <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                      <Globe2 className="w-3 h-3 shrink-0" />
                      <span>Different cities</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectBusiness?.(match.sourceBusinessId, match.sourceBusinessName)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 transition-colors cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="font-medium truncate max-w-[150px]">
                      {match.sourceBusinessName}
                    </span>
                    {match.sourceLocation && (
                      <span className="text-zinc-400 truncate max-w-[120px]">
                        · {match.sourceLocation}
                      </span>
                    )}
                  </button>

                  <span className="text-xs text-zinc-500">↔</span>

                  <button
                    type="button"
                    onClick={() =>
                      onSelectBusiness?.(match.otherBusinessId, match.otherBusinessName)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      isTight
                        ? "border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-200"
                        : "border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200"
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <span className="font-medium truncate max-w-[150px]">
                      {match.otherBusinessName}
                    </span>
                    {match.otherLocation && (
                      <span className="opacity-80 truncate max-w-[120px]">
                        · {match.otherLocation}
                      </span>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono">
                  <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>
                    {startLabel === endLabel ? startLabel : `${startLabel} → ${endLabel}`}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className={isTight ? "text-red-300" : "text-amber-300"}>
                    {match.windowLabel}
                  </span>
                </div>

                {!matrix && match.reviewers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {match.reviewers.map((rev) => (
                      <button
                        key={`${match.otherBusinessId}_${rev.userId}`}
                        type="button"
                        onClick={() => onSelectReviewer?.(rev.userId, rev.handle)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 px-3 py-1 text-xs text-zinc-200 transition-colors cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="font-mono font-medium">{rev.handle}</span>
                        {rev.sourceRating != null && rev.otherRating != null && (
                          <span className="text-[#E8C78A] text-xs">
                            {rev.sourceRating}★/{rev.otherRating}★
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-1.5 text-xs text-zinc-400 pt-0.5 tabular-nums">
        <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <span>
          Checked across {checkedCount.toLocaleString()} live{" "}
          {checkedCount === 1 ? "review" : "reviews"}
        </span>
      </div>
    </div>
  );
};
