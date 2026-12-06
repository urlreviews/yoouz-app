import React from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Users,
  Activity,
  MapPin,
  ArrowLeftRight,
  Building2,
  User,
  ExternalLink,
  Copy,
} from "lucide-react";
import type { CoReviewerClusterStatus, LiveIntegrityNotice } from "../../types/integrity";

interface LiveIntegrityNoticesPanelProps {
  notices?: LiveIntegrityNotice[];
  clusterStatus?: CoReviewerClusterStatus | null;
  compact?: boolean;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

function getRuleIcon(ruleCode: LiveIntegrityNotice["ruleCode"]) {
  switch (ruleCode) {
    case "rule_b_co_reviewer_ring":
      return Users;
    case "rule_c_impossible_travel":
      return MapPin;
    case "rule_d_reciprocal_trading":
      return ArrowLeftRight;
    case "rule_d_review_bomb":
      return AlertTriangle;
    case "rule_e_duplicate_caption":
      return Copy;
    case "rule_a_synchronized_activity":
    default:
      return Activity;
  }
}

/**
 * Renders live Bunny Database coordination, burst, impossible-travel, and reciprocal notices.
 * Clean state: calm emerald "No coordinated cluster detected" pill.
 * Flagged state: amber/red factual cards with 1-click links to overlapping businesses and co-reviewers.
 */
export const LiveIntegrityNoticesPanel: React.FC<LiveIntegrityNoticesPanelProps> = ({
  notices = [],
  clusterStatus,
  compact = false,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  // Merge clusterStatus fallback if notices array hasn't already included Rule B
  const effectiveNotices: LiveIntegrityNotice[] = [...notices];
  if (
    clusterStatus?.detected &&
    !effectiveNotices.some((n) => n.ruleCode === "rule_b_co_reviewer_ring")
  ) {
    effectiveNotices.unshift({
      id: "cluster_fallback",
      ruleCode: "rule_b_co_reviewer_ring",
      severity: clusterStatus.windowHours <= 72 ? "alert" : "warning",
      title: "Shared Reviewer Cluster",
      summary: clusterStatus.summaryText,
      windowLabel: clusterStatus.windowHours <= 72 ? `${clusterStatus.windowHours}h window` : "30d window",
      evidenceBusinesses: clusterStatus.sharedBusinesses.map((b) => ({
        businessId: b.businessId,
        businessName: b.businessName,
        city: b.city,
        country: b.country,
        sharedCount: b.sharedReviewerCount,
      })),
      evidenceReviewers: clusterStatus.overlappingReviewers.map((u) => ({
        userId: u.userId,
        handle: u.handle,
        reviewCount: u.reviewCountInCluster,
      })),
    });
  }

  if (effectiveNotices.length === 0) {
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 ${
          compact ? "px-3.5 py-2 text-[11px]" : "px-4 py-2.5 text-xs"
        } text-zinc-400`}
      >
        <span className="inline-flex items-center gap-2 text-zinc-200 font-medium">
          <ShieldCheck className={`${compact ? "w-3.5 h-3.5" : "w-4 h-4"} text-emerald-400 shrink-0`} />
          <span>No coordinated cluster detected</span>
        </span>
        <span className="text-[10px] text-zinc-500">Verified live</span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {effectiveNotices.map((notice) => {
        const Icon = getRuleIcon(notice.ruleCode);
        const isAlert = notice.severity === "alert";
        return (
          <div
            key={notice.id}
            className={`rounded-2xl border p-3.5 space-y-2.5 ${
              isAlert
                ? "border-red-500/35 bg-red-500/[0.08]"
                : "border-amber-500/35 bg-amber-500/[0.08]"
            }`}
          >
            {/* Header Row */}
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  isAlert ? "text-red-300" : "text-amber-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{notice.title}</span>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium tabular-nums ${
                  isAlert
                    ? "border-red-500/30 bg-red-500/15 text-red-200"
                    : "border-amber-500/30 bg-amber-500/15 text-amber-200"
                }`}
              >
                {notice.windowLabel}
              </span>
            </div>

            {/* Exact Factual Summary */}
            <p
              className={`text-[11.5px] leading-relaxed ${
                isAlert ? "text-red-100/90" : "text-amber-100/90"
              }`}
            >
              {notice.summary}
            </p>

            {/* Clickable Overlapping Businesses */}
            {notice.evidenceBusinesses.length > 0 && (
              <div className="space-y-1.5 pt-0.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Affected Businesses ({notice.evidenceBusinesses.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {notice.evidenceBusinesses.map((biz) => {
                    const loc = [biz.city, biz.country].filter(Boolean).join(", ");
                    return (
                      <button
                        key={biz.businessId}
                        type="button"
                        onClick={() => onSelectBusiness?.(biz.businessId, biz.businessName)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-zinc-950/90 hover:bg-zinc-900 hover:border-white/[0.22] px-2.5 py-1 text-[11px] text-zinc-100 transition-colors cursor-pointer max-w-full"
                        title={`Inspect ${biz.businessName}`}
                      >
                        <Building2 className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="truncate max-w-[160px] font-medium">
                          {biz.businessName}
                        </span>
                        {loc && (
                          <span className="text-[10px] text-zinc-400 truncate max-w-[90px]">
                            · {loc}
                          </span>
                        )}
                        <ExternalLink className="w-2.5 h-2.5 text-zinc-500 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Clickable Co-Reviewer Handles */}
            {notice.evidenceReviewers.length > 0 && (
              <div className="space-y-1.5 pt-0.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Overlapping Accounts ({notice.evidenceReviewers.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {notice.evidenceReviewers.map((rev) => (
                    <button
                      key={`${notice.id}_${rev.userId}`}
                      type="button"
                      onClick={() => onSelectReviewer?.(rev.userId, rev.handle)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-zinc-950/90 hover:bg-zinc-900 hover:border-amber-400/40 px-2.5 py-1 text-[11px] font-mono text-zinc-200 hover:text-white transition-colors cursor-pointer"
                      title={`Inspect public timeline for ${rev.handle}`}
                    >
                      <User className="w-3 h-3 text-zinc-400 shrink-0" />
                      <span>{rev.handle}</span>
                      {typeof rev.rating === "number" && (
                        <span className="text-[10px] text-amber-300 tabular-nums">
                          {rev.rating}★
                        </span>
                      )}
                      {rev.homeLocation && (
                        <span className="text-[10px] font-sans text-zinc-400 truncate max-w-[100px]">
                          · {rev.homeLocation}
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
  );
};
