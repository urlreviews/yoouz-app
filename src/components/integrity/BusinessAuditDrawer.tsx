import React, { useEffect } from "react";
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Activity,
  MapPin,
  Globe2,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import type { BusinessIntegritySummary } from "../../types/integrity";
import { LiveIntegrityNoticesPanel } from "./LiveIntegrityNoticesPanel";
import { CoReviewerNetworkOverlapCard } from "./CoReviewerNetworkOverlapCard";

interface BusinessAuditDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  summary: BusinessIntegritySummary | null;
  loading?: boolean;
  onSelectBusiness?: (businessId: string, businessName?: string) => void;
  onSelectReviewer?: (userId: string, handle: string) => void;
}

/**
 * Centered Obsidian Business Public Audit Drawer for `/reviews/[business]`.
 * Displays live Bunny Database analytics:
 * 1. Review velocity over time (24h / 7d / 30d + 12-week pure-SVG histogram)
 * 2. Passkey-verified reviewer percentage
 * 3. Reviewer home location spread vs. verified venue location
 * 4. Active Rules A / B / D notices with clickable co-reviewer & overlapping business evidence
 */
export const BusinessAuditDrawer: React.FC<BusinessAuditDrawerProps> = ({
  isOpen,
  onClose,
  businessName,
  summary,
  loading = false,
  onSelectBusiness,
  onSelectReviewer,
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

  const liveNotices = summary?.liveNotices || [];
  const networkOverlaps = summary?.coReviewerNetworkOverlap?.overlaps || [];
  const hasNotices =
    liveNotices.length > 0 ||
    networkOverlaps.length > 0 ||
    Boolean(summary?.clusterStatus?.detected);
  const hasHighAlert =
    liveNotices.some((n) => n.severity === "alert") ||
    networkOverlaps.some((m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h");
  const totalAlertCount = liveNotices.length + (liveNotices.some((n) => n.ruleCode === "rule_b_co_reviewer_ring") ? 0 : networkOverlaps.length);
  const series = summary?.activitySeries || [];
  const maxBar = Math.max(1, ...series.map((p) => p.totalCount));
  const totalReviews = summary?.totalReviewCount || 0;
  const passkeyCount = summary?.passkeyVerifiedCount || 0;
  const passkeyPct = summary?.passkeyVerifiedPct || 0;
  const spread = summary?.reviewerLocationSpread;
  const velocity = summary?.velocityStats;

  const venueLabel =
    summary?.venueMode === "online"
      ? "Online / Global Brand"
      : summary?.venueCity || summary?.venueCountry
      ? [summary.venueCity, summary.venueCountry].filter(Boolean).join(", ")
      : "Location unverified";

  const localPct =
    totalReviews > 0 && spread ? Math.round((spread.localCount / totalReviews) * 100) : 0;
  const outPct =
    totalReviews > 0 && spread ? Math.round((spread.outOfRegionCount / totalReviews) * 100) : 0;
  const unknownPct =
    totalReviews > 0 && spread ? Math.round((spread.unverifiedHomeCount / totalReviews) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${businessName} public review audit`}
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-6 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-4xl h-[90dvh] md:h-[84vh] md:max-h-[800px] rounded-t-[24px] md:rounded-[24px] bg-[#09090b] border border-white/[0.1] shadow-[0_32px_96px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <header className="px-5 md:px-6 py-4 border-b border-white/[0.08] bg-[#070709] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-white truncate tracking-tight">
                {summary?.businessName || businessName}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${
                  hasNotices
                    ? hasHighAlert
                      ? "border-red-500/35 bg-red-500/15 text-red-300"
                      : "border-amber-500/35 bg-amber-500/15 text-amber-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                {hasNotices ? (
                  <>
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>
                      {totalAlertCount || 1}{" "}
                      {(totalAlertCount || 1) === 1 ? "Active Notice" : "Active Notices"}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>No coordinated cluster detected</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-1 tabular-nums">
              <span className="inline-flex items-center gap-1">
                {summary?.venueMode === "online" ? (
                  <Globe2 className="w-3 h-3 text-zinc-500 shrink-0" />
                ) : (
                  <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
                )}
                <span>{venueLabel}</span>
              </span>
              <span className="text-zinc-600">·</span>
              <span>
                {totalReviews} {totalReviews === 1 ? "live photo" : "live photos"}
              </span>
              {(summary?.excludedReviewCount || 0) > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-amber-300">
                    {summary!.excludedReviewCount} excluded from score
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close public audit"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body: 2-Column Split on Desktop, Single Unified Scroll on Mobile */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/[0.07]">
          {/* Left Column: Velocity + Passkey Verification + Reviewer Location Spread */}
          <div className="md:col-span-6 md:min-h-0 md:overflow-y-auto p-5 space-y-4 bg-[#070709]/60 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {loading && !summary ? (
              <div className="py-12 text-center text-xs text-zinc-400">
                Running live Bunny Database audit...
              </div>
            ) : (
              <>
                {/* 1. Review Velocity Over Time */}
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                      <Activity className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span>Review Velocity Over Time</span>
                    </div>
                    <span className="text-[10px] text-zinc-500">12-week live query</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div className="rounded-xl border border-white/[0.06] bg-zinc-950/90 px-3 py-2">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider">24h</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {velocity?.last24h ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-zinc-950/90 px-3 py-2">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider">7d</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {velocity?.last7d ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-zinc-950/90 px-3 py-2">
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider">30d</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {velocity?.last30d ?? 0}
                      </div>
                    </div>
                  </div>

                  {series.length > 0 && (
                    <div className="pt-1">
                      <svg
                        viewBox="0 0 360 76"
                        className="w-full h-20 overflow-visible"
                        role="img"
                        aria-label="12-week business review velocity histogram"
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

                {/* 2. Passkey-Verified Reviewers % */}
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                      <KeyRound className="w-3.5 h-3.5 text-[#E8C78A] shrink-0" />
                      <span>Passkey-Verified Reviewers</span>
                    </div>
                    <span className="text-xs font-semibold text-white">
                      {passkeyPct}%
                      <span className="text-zinc-400 font-normal ml-1">
                        ({passkeyCount}/{totalReviews})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-950 border border-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, passkeyPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Share of live photo reviews backed by hardware WebAuthn Passkeys.
                  </p>
                </div>

                {/* 3. Reviewer Location Spread vs. Venue Location */}
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 space-y-3 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span>Reviewer Origin vs. Venue</span>
                    </div>
                    <span className="text-[10.5px] text-zinc-500 truncate max-w-[160px]">
                      {venueLabel}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {[
                      {
                        label: "Local to venue",
                        count: spread?.localCount || 0,
                        pct: localPct,
                        barClass: "bg-emerald-400/90",
                      },
                      {
                        label: "Out-of-region",
                        count: spread?.outOfRegionCount || 0,
                        pct: outPct,
                        barClass: "bg-amber-400/90",
                      },
                      {
                        label: "Origin unverified / Online",
                        count: spread?.unverifiedHomeCount || 0,
                        pct: unknownPct,
                        barClass: "bg-zinc-600",
                      },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-300">{row.label}</span>
                          <span className="text-zinc-400">
                            {row.count} ({row.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.barClass}`}
                            style={{ width: `${Math.min(100, row.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {spread && spread.topHomeLocations.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {spread.topHomeLocations.map((loc) => (
                        <span
                          key={loc.label}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] ${
                            loc.isLocal
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border-zinc-800 bg-zinc-950 text-zinc-300"
                          }`}
                        >
                          <span>{loc.label}</span>
                          <span className="opacity-70">({loc.count})</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Column: Live Pattern Notices (Rules A, B, D) + Clickable Evidence */}
          <div className="md:col-span-6 md:min-h-0 md:overflow-y-auto p-5 space-y-4 bg-[#050506] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Live Coordination &amp; Burst Audit
              </div>
              {summary?.checkedAt && (
                <span className="text-[10px] text-zinc-500 font-mono">
                  Checked {new Date(summary.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>

            {/* Dedicated Co-Reviewer Network Overlap Card (Live Bunny DB SQL Check) */}
            <CoReviewerNetworkOverlapCard
              report={summary?.coReviewerNetworkOverlap}
              contextLabel={summary?.businessName || businessName}
              onSelectBusiness={(bizId, bizName) => {
                onClose();
                onSelectBusiness?.(bizId, bizName);
              }}
              onSelectReviewer={(uid, handle) => {
                onClose();
                onSelectReviewer?.(uid, handle);
              }}
            />

            {/* Same-Day Rating Bursts (Rule A / D1), Cluster Rings & Reciprocal Review Swaps (Rule D2) */}
            <LiveIntegrityNoticesPanel
              notices={liveNotices}
              clusterStatus={summary?.clusterStatus}
              onSelectBusiness={(bizId, bizName) => {
                onClose();
                onSelectBusiness?.(bizId, bizName);
              }}
              onSelectReviewer={(uid, handle) => {
                onClose();
                onSelectReviewer?.(uid, handle);
              }}
            />

            {/* Transparent Checklist of All Live Rules Evaluated */}
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-4 space-y-2.5">
              <div className="text-[11px] font-semibold text-zinc-200">
                Automated Rules Evaluated Live
              </div>
              {[
                {
                  code: "network_overlap",
                  label: "Co-Reviewer Network Overlap (2+ shared reviewers across other businesses)",
                  triggered: networkOverlaps.length > 0,
                },
                {
                  code: "rule_a_synchronized_activity",
                  label: "Same-Day Rating Bursts (3+ matching 5★ or 1★ reviews within 24h & out-of-region check)",
                  triggered: liveNotices.some((n) => n.ruleCode === "rule_a_synchronized_activity"),
                },
                {
                  code: "rule_d_review_bomb",
                  label: "1★ Review-Bomb Spike (3+ new/out-of-region accounts within 24h)",
                  triggered: liveNotices.some((n) => n.ruleCode === "rule_d_review_bomb"),
                },
                {
                  code: "rule_d_reciprocal_trading",
                  label: "Reciprocal Review Swaps (claimed business accounts trading 5★ reviews)",
                  triggered: liveNotices.some((n) => n.ruleCode === "rule_d_reciprocal_trading"),
                },
              ].map((rule) => {
                const triggered = rule.triggered;
                return (
                  <div
                    key={rule.code}
                    className="flex items-start justify-between gap-2 text-[11px]"
                  >
                    <span className="text-zinc-400 leading-snug">{rule.label}</span>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 font-medium ${
                        triggered ? "text-amber-300" : "text-emerald-400"
                      }`}
                    >
                      {triggered ? (
                        <>
                          <AlertTriangle className="w-3 h-3" />
                          <span>Flagged</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Clear</span>
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
