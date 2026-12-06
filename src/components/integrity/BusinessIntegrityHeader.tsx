import React, { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import type { BusinessIntegritySummary } from "../../types/integrity";

export type IntegrityFilterMode = "all" | "counted" | "flagged";

interface BusinessIntegrityHeaderProps {
  businessId?: string | null;
  totalLocalReviews: number;
  excludedLocalCount: number;
  flaggedSoftLocalCount: number;
  filterMode: IntegrityFilterMode;
  onFilterModeChange: (mode: IntegrityFilterMode) => void;
  onInspectFlaggedReview?: () => void;
}

/**
 * Renders the Business Integrity Notice Bar, Review Integrity Filter Toggle,
 * and collapsible pure-SVG 12-week Activity Chart on Business Profile pages.
 * Renders cleanly with ZERO clutter when a business has no active notices or flagged reviews.
 */
export const BusinessIntegrityHeader: React.FC<BusinessIntegrityHeaderProps> = ({
  businessId,
  totalLocalReviews,
  excludedLocalCount,
  flaggedSoftLocalCount,
  filterMode,
  onFilterModeChange,
  onInspectFlaggedReview,
}) => {
  const [summary, setSummary] = useState<BusinessIntegritySummary | null>(null);
  const [chartOpen, setChartOpen] = useState(false);

  useEffect(() => {
    if (!businessId) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/integrity/business/${encodeURIComponent(businessId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: BusinessIntegritySummary | null) => {
        if (!cancelled && json) setSummary(json);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [businessId, totalLocalReviews, excludedLocalCount]);

  const effectiveExcluded = Math.max(
    excludedLocalCount,
    summary?.excludedReviewCount || 0
  );
  const effectiveFlaggedSoft = Math.max(
    flaggedSoftLocalCount,
    summary?.flaggedSoftCount || 0
  );
  const totalFlagged = effectiveExcluded + effectiveFlaggedSoft;
  const cluster = summary?.clusterStatus;
  const hasNotice = Boolean(
    summary?.activeAlertType ||
      summary?.hasSixtyMinuteSpike ||
      cluster?.detected ||
      totalFlagged > 0
  );

  // Zero-clutter rule: clean businesses display nothing extra
  if (!hasNotice) return null;

  const alertHeadline =
    summary?.hasSixtyMinuteSpike || summary?.activeAlertType === "velocity_burst"
      ? "Unusual Review Spike"
      : cluster?.detected || summary?.activeAlertType === "reviewer_ring_overlap"
      ? "Coordinated Activity Detected · Shared Reviewer Cluster"
      : "Activity Pattern Notice";

  const series = summary?.activitySeries || [];
  const maxBar = Math.max(1, ...series.map((p) => p.totalCount));

  return (
    <div className="space-y-2.5 mb-3">
      {/* Calm Integrity Notice Bar */}
      <div className="rounded-2xl border border-amber-500/30 bg-zinc-900/90 px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-300">
                {alertHeadline}
              </div>
              <div className="text-[11px] text-zinc-400">
                {cluster?.detected
                  ? `${cluster.overlappingAccountCount} accounts shared across ${cluster.sharedBusinessCount} businesses · ${
                      effectiveExcluded > 0
                        ? `${effectiveExcluded} excluded from star score`
                        : "All live photos remain visible"
                    }`
                  : effectiveExcluded > 0
                  ? `${effectiveExcluded} ${effectiveExcluded === 1 ? "photo" : "photos"} excluded from star score · All live photos remain visible`
                  : `${totalFlagged} ${totalFlagged === 1 ? "photo has" : "photos have"} an inspectable pattern notice`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onInspectFlaggedReview && (
              <button
                type="button"
                onClick={onInspectFlaggedReview}
                className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                View Math
              </button>
            )}
            {series.length > 0 && (
              <button
                type="button"
                onClick={() => setChartOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
              >
                <BarChart3 className="w-3 h-3" />
                <span>Activity</span>
                {chartOpen ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Pure-SVG 12-Week Activity Chart */}
        {chartOpen && series.length > 0 && (
          <div className="mt-3 pt-3 border-t border-zinc-800/80">
            <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-2">
              <span>Weekly Live Photo Volume (12 Weeks)</span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-zinc-600 inline-block" />
                  Standard
                </span>
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <span className="h-2 w-2 rounded-sm bg-amber-400 inline-block" />
                  Unusual Spike
                </span>
              </div>
            </div>
            <svg
              viewBox="0 0 360 76"
              className="w-full h-20 overflow-visible"
              role="img"
              aria-label="12-week business review activity histogram"
            >
              {series.map((pt, idx) => {
                const barW = 20;
                const gap = 10;
                const x = idx * (barW + gap) + 4;
                const h = Math.max(3, Math.round((pt.totalCount / maxBar) * 52));
                const y = 58 - h;
                return (
                  <g key={pt.weekStart}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={4}
                      className={pt.isBurstSpike ? "fill-amber-400" : "fill-zinc-700"}
                    >
                      <title>{`Week of ${pt.label}: ${pt.totalCount} total (${pt.countedCount} counted, ${pt.flaggedCount} flagged)`}</title>
                    </rect>
                    {pt.totalCount > 0 && (
                      <text
                        x={x + barW / 2}
                        y={Math.max(9, y - 3)}
                        textAnchor="middle"
                        className={`text-[8px] font-mono ${
                          pt.isBurstSpike ? "fill-amber-300" : "fill-zinc-400"
                        }`}
                      >
                        {pt.totalCount}
                      </text>
                    )}
                    {(idx === 0 || idx === 5 || idx === series.length - 1) && (
                      <text
                        x={x + barW / 2}
                        y={72}
                        textAnchor="middle"
                        className="fill-zinc-500 text-[8px]"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Integrity Filter Toggle: All Photos | Counted in Score | Flagged Patterns */}
      <div className="inline-flex items-center rounded-full border border-zinc-800 bg-zinc-900/90 p-0.5 text-[11px]">
        {(
          [
            { id: "all", label: `All Photos (${totalLocalReviews})` },
            {
              id: "counted",
              label: `Counted in Score (${Math.max(0, totalLocalReviews - effectiveExcluded)})`,
            },
            { id: "flagged", label: `Pattern Notices (${totalFlagged})` },
          ] as Array<{ id: IntegrityFilterMode; label: string }>
        ).map((tab) => {
          const active = filterMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterModeChange(tab.id)}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                active
                  ? tab.id === "flagged"
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
