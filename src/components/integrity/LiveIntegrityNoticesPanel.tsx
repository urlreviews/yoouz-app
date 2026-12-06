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
 * Renders live pattern notices (shared groups, rating surges, impossible travel, swaps).
 * Clean state uses calm Obsidian & Champagne Gold (#E8C78A); flagged state uses amber/red
 * factual evidence cards with clickable business & reviewer links.
 */
export const LiveIntegrityNoticesPanel: React.FC<LiveIntegrityNoticesPanelProps> = ({
  notices = [],
  clusterStatus,
  compact = false,
  onSelectBusiness,
  onSelectReviewer,
}) => {
  const effectiveNotices: LiveIntegrityNotice[] = [...notices];
  if (
    clusterStatus?.detected &&
    !effectiveNotices.some((n) => n.ruleCode === "rule_b_co_reviewer_ring")
  ) {
    effectiveNotices.unshift({
      id: "cluster_fallback",
      ruleCode: "rule_b_co_reviewer_ring",
      severity: clusterStatus.windowHours <= 72 ? "alert" : "warning",
      title: "Shared Reviewer Group",
      summary: clusterStatus.summaryText,
      windowLabel:
        clusterStatus.windowHours <= 72 ? `${clusterStatus.windowHours}h window` : "30d window",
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
        className={`flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.025] ${
          compact ? "px-4 py-2.5 text-xs" : "px-4 py-3 text-[13px]"
        } text-zinc-400`}
      >
        <span className="inline-flex items-center gap-2 text-zinc-100 font-medium">
          <ShieldCheck className="w-4 h-4 text-[#E8C78A] shrink-0" />
          <span>No suspicious patterns found</span>
        </span>
        <span className="text-xs text-[#E8C78A]">Clear</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {effectiveNotices.map((notice) => {
        const Icon = getRuleIcon(notice.ruleCode);
        const isAlert = notice.severity === "alert";
        return (
          <div
            key={notice.id}
            className={`rounded-2xl border p-4 space-y-3 ${
              isAlert
                ? "border-red-500/35 bg-red-500/[0.08]"
                : "border-amber-400/35 bg-amber-500/[0.08]"
            }`}
          >
            {/* Header Row */}
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex items-center gap-2 text-[13.5px] font-semibold ${
                  isAlert ? "text-red-200" : "text-amber-200"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{notice.title}</span>
              </div>
              <span
                className={`shrink-0 text-xs font-medium tabular-nums ${
                  isAlert ? "text-red-300" : "text-amber-300"
                }`}
              >
                {notice.windowLabel}
              </span>
            </div>

            {/* Exact Factual Summary */}
            <p
              className={`text-[13px] leading-relaxed ${
                isAlert ? "text-red-100/90" : "text-amber-100/90"
              }`}
            >
              {notice.summary}
            </p>

            {/* Clickable Overlapping Businesses */}
            {notice.evidenceBusinesses.length > 0 && (
              <div className="space-y-2 pt-0.5">
                <div className="text-xs font-medium text-zinc-400">
                  Businesses Involved ({notice.evidenceBusinesses.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {notice.evidenceBusinesses.map((biz) => {
                    const loc = [biz.city, biz.country].filter(Boolean).join(", ");
                    return (
                      <button
                        key={biz.businessId}
                        type="button"
                        onClick={() => onSelectBusiness?.(biz.businessId, biz.businessName)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-zinc-950/90 hover:bg-zinc-900 hover:border-[#E8C78A]/40 px-3 py-1.5 text-xs text-zinc-100 transition-colors cursor-pointer max-w-full"
                        title={`Inspect ${biz.businessName}`}
                      >
                        <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate max-w-[170px] font-medium">
                          {biz.businessName}
                        </span>
                        {loc && (
                          <span className="text-xs text-zinc-400 truncate max-w-[100px]">
                            · {loc}
                          </span>
                        )}
                        <ExternalLink className="w-3 h-3 text-zinc-500 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Clickable Co-Reviewer Handles */}
            {notice.evidenceReviewers.length > 0 && (
              <div className="space-y-2 pt-0.5">
                <div className="text-xs font-medium text-zinc-400">
                  Shared Accounts ({notice.evidenceReviewers.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {notice.evidenceReviewers.map((rev) => (
                    <button
                      key={`${notice.id}_${rev.userId}`}
                      type="button"
                      onClick={() => onSelectReviewer?.(rev.userId, rev.handle)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-zinc-950/90 hover:bg-zinc-900 hover:border-[#E8C78A]/45 px-3 py-1.5 text-xs font-mono text-zinc-200 hover:text-white transition-colors cursor-pointer"
                      title={`Inspect public timeline for ${rev.handle}`}
                    >
                      <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span>{rev.handle}</span>
                      {typeof rev.rating === "number" && (
                        <span className="text-xs text-[#E8C78A] tabular-nums">
                          {rev.rating}★
                        </span>
                      )}
                      {rev.homeLocation && (
                        <span className="text-xs font-sans text-zinc-400 truncate max-w-[110px]">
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
