import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import type { BusinessIntegritySummary } from "../../types/integrity";
import { BusinessAuditDrawer } from "./BusinessAuditDrawer";

export type IntegrityFilterMode = "all" | "counted" | "flagged";

interface BusinessIntegrityHeaderProps {
  businessId?: string | null;
  businessName?: string;
  totalLocalReviews: number;
  excludedLocalCount: number;
  flaggedSoftLocalCount: number;
  filterMode: IntegrityFilterMode;
  onFilterModeChange: (mode: IntegrityFilterMode) => void;
  onInspectFlaggedReview?: () => void;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

/**
 * Renders the Business Review Transparency button, active pattern notice bar (when triggered),
 * filter toggle, and opens the full BusinessAuditDrawer on click.
 */
export const BusinessIntegrityHeader: React.FC<BusinessIntegrityHeaderProps> = ({
  businessId,
  businessName = "Business",
  totalLocalReviews,
  excludedLocalCount,
  flaggedSoftLocalCount,
  filterMode,
  onFilterModeChange,
  onInspectFlaggedReview,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const [summary, setSummary] = useState<BusinessIntegritySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  useEffect(() => {
    if (!businessId) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/integrity/business/${encodeURIComponent(businessId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: BusinessIntegritySummary | null) => {
        if (!cancelled && json) setSummary(json);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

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
  const liveNotices = (summary?.liveNotices || []).filter(
    (n) => n.ruleCode !== "rule_e_duplicate_caption"
  );
  const networkOverlaps = summary?.coReviewerNetworkOverlap?.overlaps || [];
  const hasNotice = Boolean(
    liveNotices.length > 0 ||
      networkOverlaps.length > 0 ||
      summary?.activeAlertType ||
      summary?.hasSixtyMinuteSpike ||
      cluster?.detected ||
      totalFlagged > 0
  );

  // Clean business: refined single-row obsidian + warm champagne gold button
  if (!hasNotice) {
    return (
      <>
        <div className="mb-3.5">
          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 rounded-2xl border border-white/[0.09] bg-white/[0.025] hover:bg-white/[0.05] hover:border-[#E8C78A]/35 px-4 py-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-[18px] h-[18px] text-[#E8C78A] shrink-0" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <span className="text-[13.5px] font-semibold text-white whitespace-nowrap">
                  Review Trust Check
                </span>
                <span className="text-xs text-zinc-400 truncate">
                  · Looks normal
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs text-zinc-300 tabular-nums">
              {typeof summary?.passkeyVerifiedPct === "number" && totalLocalReviews > 0 && (
                <span className="hidden sm:inline text-[#E8C78A] font-medium">
                  {summary.passkeyVerifiedPct}% Verified
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </div>
          </button>
        </div>

        <BusinessAuditDrawer
          isOpen={auditOpen}
          onClose={() => setAuditOpen(false)}
          businessName={summary?.businessName || businessName}
          summary={summary}
          loading={loading}
          onSelectBusiness={onSelectBusiness}
          onSelectReviewer={onSelectReviewer}
        />
      </>
    );
  }

  const primaryNotice = liveNotices[0] || null;
  const primaryOverlap = networkOverlaps[0] || null;
  const isHighAlert =
    liveNotices.some((n) => n.severity === "alert") ||
    networkOverlaps.some((m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h");
  const alertHeadline =
    primaryNotice?.title ||
    (primaryOverlap
      ? "Same Group Reviewed Multiple Places"
      : summary?.hasSixtyMinuteSpike || summary?.activeAlertType === "velocity_burst"
      ? "Sudden Burst of Reviews"
      : cluster?.detected || summary?.activeAlertType === "reviewer_ring_overlap"
      ? "Same Group Reviewed Multiple Places"
      : "Unusual Activity Notice");

  const alertSubline =
    primaryNotice?.summary ||
    (primaryOverlap
      ? primaryOverlap.summarySentence
      : cluster?.detected
      ? cluster.summaryText
      : effectiveExcluded > 0
      ? `${effectiveExcluded} ${effectiveExcluded === 1 ? "photo" : "photos"} excluded from star rating · All photos remain visible`
      : `${totalFlagged} ${totalFlagged === 1 ? "photo has" : "photos have"} an unusual activity notice`);

  const series = summary?.activitySeries || [];
  const maxBar = Math.max(1, ...series.map((p) => p.totalCount));

  return (
    <>
      <div className="space-y-3 mb-3.5">
        {/* Active Notice Card */}
        <div
          className={`rounded-2xl border px-4 py-3.5 ${
            isHighAlert
              ? "border-red-500/35 bg-red-500/[0.08]"
              : "border-amber-400/30 bg-zinc-900/90"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border shrink-0 mt-0.5 ${
                  isHighAlert
                    ? "bg-red-500/15 border-red-500/35 text-red-400"
                    : "bg-amber-500/10 border-amber-400/30 text-amber-300"
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div
                  className={`text-[13.5px] font-semibold ${
                    isHighAlert ? "text-red-300" : "text-amber-300"
                  }`}
                >
                  {alertHeadline}
                  {liveNotices.length > 1 ? ` (+${liveNotices.length - 1} more)` : ""}
                </div>
                <div className="text-xs text-zinc-200 leading-relaxed">
                  {alertSubline}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAuditOpen(true)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isHighAlert
                    ? "border-red-500/40 bg-red-500/15 text-red-200 hover:bg-red-500/25"
                    : "border-[#E8C78A]/40 bg-[#E8C78A]/12 text-[#E8C78A] hover:bg-[#E8C78A]/20"
                }`}
              >
                Full Report
              </button>
              {onInspectFlaggedReview && totalFlagged > 0 && (
                <button
                  type="button"
                  onClick={onInspectFlaggedReview}
                  className="rounded-full border border-white/[0.12] bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-white/[0.22] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  See Details
                </button>
              )}
              {series.length > 0 && (
                <button
                  type="button"
                  onClick={() => setChartOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-white/[0.22] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Activity</span>
                  {chartOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Collapsible 12-Week Activity Chart */}
          {chartOpen && series.length > 0 && (
            <div className="mt-3.5 pt-3.5 border-t border-white/[0.08]">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>Weekly Reviews (Last 12 Weeks)</span>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-[#E8C78A] inline-block" />
                    Normal
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <span className="h-2 w-2 rounded-sm bg-amber-400 inline-block" />
                    Surge
                  </span>
                </div>
              </div>
              <svg
                viewBox="0 0 360 76"
                className="w-full h-20 overflow-visible"
                role="img"
                aria-label="12-week business review activity chart"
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
                        fill={pt.isBurstSpike ? "#F59E0B" : pt.totalCount > 0 ? "#E8C78A" : "#27272A"}
                      >
                        <title>{`Week of ${pt.label}: ${pt.totalCount} total (${pt.countedCount} counted, ${pt.flaggedCount} flagged)`}</title>
                      </rect>
                      {pt.totalCount > 0 && (
                        <text
                          x={x + barW / 2}
                          y={Math.max(9, y - 3)}
                          textAnchor="middle"
                          className={`text-[9px] font-mono ${
                            pt.isBurstSpike ? "fill-amber-300" : "fill-[#E8C78A]"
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
                          className="fill-zinc-400 text-[9px]"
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

        {/* Review Filter Toggle */}
        {totalFlagged > 0 && (
          <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-zinc-900/90 p-1 text-xs">
            {(
              [
                { id: "all", label: `All Photos (${totalLocalReviews})` },
                {
                  id: "counted",
                  label: `Counted (${Math.max(0, totalLocalReviews - effectiveExcluded)})`,
                },
                { id: "flagged", label: `Notices (${totalFlagged})` },
              ] as Array<{ id: IntegrityFilterMode; label: string }>
            ).map((tab) => {
              const active = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onFilterModeChange(tab.id)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? tab.id === "flagged"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-white text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <BusinessAuditDrawer
        isOpen={auditOpen}
        onClose={() => setAuditOpen(false)}
        businessName={summary?.businessName || businessName}
        summary={summary}
        loading={loading}
        onSelectBusiness={onSelectBusiness}
        onSelectReviewer={onSelectReviewer}
      />
    </>
  );
};
