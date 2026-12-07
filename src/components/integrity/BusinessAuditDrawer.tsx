import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Activity,
  MapPin,
  Globe2,
  CheckCircle2,
  BarChart3,
  Users,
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
 * Centered Obsidian & Champagne-Gold Business Review Transparency Modal (Desktop)
 * & Tabbed Bottom Sheet (Mobile). Uses ONE unified smooth scroll body so desktop and mobile
 * users can scroll cleanly all the way down without competing inner scrollbars.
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
  const [mobileTab, setMobileTab] = useState<"overview" | "checks">("overview");
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const liveNotices = (summary?.liveNotices || []).filter(
    (n) => n.ruleCode !== "rule_e_duplicate_caption"
  );
  const networkOverlaps = summary?.coReviewerNetworkOverlap?.overlaps || [];
  const hasNotices =
    liveNotices.length > 0 ||
    networkOverlaps.length > 0 ||
    Boolean(summary?.clusterStatus?.detected);
  const hasNoticesRef = useRef(hasNotices);
  hasNoticesRef.current = hasNotices;

  useEffect(() => {
    if (!isOpen) return;
    setMobileTab(hasNoticesRef.current ? "checks" : "overview");
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      } else if (scrollBodyRef.current) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop += 72;
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop -= 72;
        } else if (e.key === "PageDown") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop += 320;
        } else if (e.key === "PageUp") {
          e.preventDefault();
          e.stopPropagation();
          scrollBodyRef.current.scrollTop -= 320;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen]);

  if (!isOpen) return null;

  const hasHighAlert =
    liveNotices.some((n) => n.severity === "alert") ||
    networkOverlaps.some((m) => m.sharedReviewerCount >= 3 || m.windowLabel === "within 24h");
  const totalAlertCount =
    liveNotices.length +
    (liveNotices.some((n) => n.ruleCode === "rule_b_co_reviewer_ring") ? 0 : networkOverlaps.length);
  const series = summary?.activitySeries || [];
  const maxBar = Math.max(1, ...series.map((p) => p.totalCount));
  const totalReviews = summary?.totalReviewCount || 0;
  const passkeyCount = summary?.passkeyVerifiedCount || 0;
  const passkeyPct = summary?.passkeyVerifiedPct || 0;
  const spread = summary?.reviewerLocationSpread;
  const velocity = summary?.velocityStats;
  const isOnlineBrand = summary?.venueMode === "online";

  const venueLabel = isOnlineBrand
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

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${businessName} review transparency`}
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-6 animate-in fade-in duration-150"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full md:max-w-4xl max-h-[92dvh] md:max-h-[88vh] rounded-t-[24px] md:rounded-[24px] bg-[#09090b] border border-white/[0.11] shadow-[0_32px_96px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Mobile Drag Handle */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center bg-[#070709] shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/15" />
        </div>

        {/* Pinned Header */}
        <header className="px-5 md:px-6 py-4 border-b border-white/[0.08] bg-[#070709] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-white truncate tracking-tight">
              {summary?.businessName || businessName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-zinc-400 mt-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                {isOnlineBrand ? (
                  <Globe2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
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
                  <span className="text-amber-300 font-medium">
                    {summary!.excludedReviewCount} excluded from rating
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close review transparency"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Pinned 3-Second Plain-English Verdict Bar */}
        {!loading && summary && (
          <div
            className={`px-5 md:px-6 py-3 border-b border-white/[0.08] shrink-0 flex items-start sm:items-center gap-3 ${
              hasNotices
                ? hasHighAlert
                  ? "bg-red-500/[0.09] text-red-100"
                  : "bg-amber-500/[0.09] text-amber-100"
                : "bg-[#E8C78A]/[0.05] text-zinc-100"
            }`}
          >
            {hasNotices ? (
              <AlertTriangle
                className={`w-[18px] h-[18px] shrink-0 mt-0.5 sm:mt-0 ${
                  hasHighAlert ? "text-red-400" : "text-amber-300"
                }`}
              />
            ) : (
              <ShieldCheck className="w-[18px] h-[18px] text-[#E8C78A] shrink-0 mt-0.5 sm:mt-0" />
            )}
            <p className="text-[13px] sm:text-sm leading-snug">
              {hasNotices ? (
                <>
                  <span className="font-semibold text-white">
                    {totalAlertCount || 1}{" "}
                    {(totalAlertCount || 1) === 1
                      ? "unusual pattern found."
                      : "unusual patterns found."}
                  </span>{" "}
                  <span className="text-zinc-300">
                    Tap any business or person below to see the exact reviews and dates. Every
                    photo stays public so you can decide for yourself.
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-[#E8C78A]">Everything looks normal.</span>{" "}
                  <span className="text-zinc-300">
                    No shared review groups, sudden bursts, or review swaps found.
                  </span>
                </>
              )}
            </p>
          </div>
        )}

        {/* Mobile Segmented Switcher */}
        <div className="md:hidden px-4 py-2.5 border-b border-white/[0.07] bg-[#070709] shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setMobileTab("overview");
                if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mobileTab === "overview"
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Overview</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileTab("checks");
                if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mobileTab === "checks"
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Trust Checks</span>
              {hasNotices && (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    hasHighAlert ? "bg-red-500" : "bg-amber-400"
                  }`}
                />
              )}
            </button>
          </div>
        </div>

        {/* Unified Single-Scroll Modal Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 md:p-6 bg-[#050506]"
        >
          {loading && !summary ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Loading review transparency...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left Column: Activity + Verified Accounts + Reviewer Locations */}
              <div
                className={`${
                  mobileTab === "overview" ? "block" : "hidden"
                } md:block md:col-span-6 space-y-6`}
              >
                {/* 1. Recent Review Activity */}
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Activity className="w-4 h-4 text-[#E8C78A] shrink-0" />
                      <span>Recent Review Activity</span>
                    </div>
                    <span className="text-xs text-zinc-500">Last 12 weeks</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                      <div className="text-xs text-zinc-400">24 hours</div>
                      <div className="text-lg font-semibold text-white mt-0.5">
                        {velocity?.last24h ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                      <div className="text-xs text-zinc-400">7 days</div>
                      <div className="text-lg font-semibold text-white mt-0.5">
                        {velocity?.last7d ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                      <div className="text-xs text-zinc-400">30 days</div>
                      <div className="text-lg font-semibold text-white mt-0.5">
                        {velocity?.last30d ?? 0}
                      </div>
                    </div>
                  </div>

                  {series.length > 0 && (
                    <div className="pt-1">
                      <svg
                        viewBox="0 0 360 78"
                        className="w-full h-[84px] overflow-visible"
                        role="img"
                        aria-label="12-week review activity chart"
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
                                fill={
                                  pt.isBurstSpike
                                    ? "#F59E0B"
                                    : pt.totalCount > 0
                                    ? "#E8C78A"
                                    : "rgba(255,255,255,0.08)"
                                }
                              >
                                <title>{`Week of ${pt.label}: ${pt.totalCount} total (${pt.countedCount} counted, ${pt.flaggedCount} flagged)`}</title>
                              </rect>
                              {pt.totalCount > 0 && (
                                <text
                                  x={x + barW / 2}
                                  y={Math.max(10, y - 4)}
                                  textAnchor="middle"
                                  className={`text-[10px] font-mono ${
                                    pt.isBurstSpike ? "fill-amber-300" : "fill-[#E8C78A]"
                                  }`}
                                >
                                  {pt.totalCount}
                                </text>
                              )}
                              {(idx === 0 || idx === 5 || idx === series.length - 1) && (
                                <text
                                  x={x + barW / 2}
                                  y={74}
                                  textAnchor="middle"
                                  className="fill-zinc-400 text-[10px]"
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
                </section>

                <div className="border-t border-white/[0.07]" />

                {/* 2. Verified People */}
                <section className="space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <ShieldCheck className="w-4 h-4 text-[#E8C78A] shrink-0" />
                      <span>Verified People</span>
                    </div>
                    <span className="text-sm font-semibold text-white">
                      {passkeyPct}%
                      <span className="text-zinc-400 font-normal ml-1.5 text-xs">
                        ({passkeyCount} of {totalReviews})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E8C78A] transition-all duration-300"
                      style={{ width: `${Math.min(100, passkeyPct)}%` }}
                    />
                  </div>
                  <p className="text-[13px] text-zinc-400 leading-relaxed">
                    Photos posted by people who verified their account with Face ID or Touch ID.
                  </p>
                </section>

                <div className="border-t border-white/[0.07]" />

                {/* 3. Where Reviewers Live */}
                <section className="space-y-3 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      {isOnlineBrand ? (
                        <Globe2 className="w-4 h-4 text-[#E8C78A] shrink-0" />
                      ) : (
                        <MapPin className="w-4 h-4 text-[#E8C78A] shrink-0" />
                      )}
                      <span>Where Reviewers Live</span>
                    </div>
                    <span className="text-xs text-zinc-400 truncate max-w-[170px]">
                      {venueLabel}
                    </span>
                  </div>

                  {isOnlineBrand ? (
                    <div className="space-y-2.5">
                      <p className="text-[13px] text-zinc-400 leading-relaxed">
                        Online and global brands get real reviews from customers anywhere.
                      </p>
                      {spread && spread.topHomeLocations.length > 0 && (
                        <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-white/[0.02]">
                          {spread.topHomeLocations.map((loc) => (
                            <div
                              key={loc.label}
                              className="flex items-center justify-between px-3.5 py-2.5 text-[13px]"
                            >
                              <span className="text-zinc-200">{loc.label}</span>
                              <span className="text-zinc-400 font-mono text-xs">
                                {loc.count} {loc.count === 1 ? "review" : "reviews"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2.5">
                        {[
                          {
                            label: "Lives nearby",
                            count: spread?.localCount || 0,
                            pct: localPct,
                            barClass: "bg-[#E8C78A]",
                          },
                          {
                            label: "Visiting from elsewhere",
                            count: spread?.outOfRegionCount || 0,
                            pct: outPct,
                            barClass: "bg-zinc-400",
                          },
                          {
                            label: "City not listed",
                            count: spread?.unverifiedHomeCount || 0,
                            pct: unknownPct,
                            barClass: "bg-zinc-600",
                          },
                        ].map((row) => (
                          <div key={row.label} className="space-y-1.5">
                            <div className="flex items-center justify-between text-[13px]">
                              <span className="text-zinc-200">{row.label}</span>
                              <span className="text-zinc-400 text-xs">
                                {row.count} ({row.pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${row.barClass}`}
                                style={{ width: `${Math.min(100, row.pct)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {spread && spread.topHomeLocations.length > 0 && (
                        <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                          {spread.topHomeLocations.map((loc, i) => (
                            <React.Fragment key={loc.label}>
                              {i > 0 && <span className="text-zinc-600">·</span>}
                              <span className={loc.isLocal ? "text-[#E8C78A]" : "text-zinc-300"}>
                                {loc.label} ({loc.count})
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>

              {/* Right Column: Shared Group Check + Active Notices + 4 Yoouz Photo/Video Checks */}
              <div
                className={`${
                  mobileTab === "checks" ? "block" : "hidden"
                } md:block md:col-span-6 md:border-l md:border-white/[0.08] md:pl-6 space-y-5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">Fake Review Checks</h3>
                  {summary?.checkedAt && (
                    <span className="text-xs text-zinc-500 tabular-nums">
                      Updated{" "}
                      {new Date(summary.checkedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                {/* Shared Group Check */}
                <CoReviewerNetworkOverlapCard
                  report={summary?.coReviewerNetworkOverlap}
                  contextLabel={summary?.businessName || businessName}
                  mode="business"
                  onSelectBusiness={(bizId, bizName) => {
                    onClose();
                    onSelectBusiness?.(bizId, bizName);
                  }}
                  onSelectReviewer={(uid, handle) => {
                    onClose();
                    onSelectReviewer?.(uid, handle);
                  }}
                />

                {/* Active Pattern Notices */}
                {(liveNotices.length > 0 || Boolean(summary?.clusterStatus?.detected)) && (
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
                )}

                {/* Plain-English 4-Check Breakdown tailored to Yoouz's live photo/video reviews */}
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold text-zinc-400">4 Things We Check</h4>
                  <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4">
                    {[
                      {
                        code: "network_overlap",
                        title: "Same group of people",
                        detail:
                          "Checks if the same accounts also reviewed other unrelated businesses around the same time",
                        triggered: networkOverlaps.length > 0,
                      },
                      {
                        code: "rule_a_synchronized_activity",
                        title: "Sudden burst of reviews",
                        detail:
                          "Checks if 3 or more accounts posted the same 5★ or 1★ rating within 24 hours",
                        triggered: liveNotices.some(
                          (n) => n.ruleCode === "rule_a_synchronized_activity"
                        ),
                      },
                      {
                        code: "rule_d_review_bomb",
                        title: "Sudden 1★ attack",
                        detail:
                          "Checks if 3 or more new or far-away accounts left 1★ ratings on the same day",
                        triggered: liveNotices.some((n) => n.ruleCode === "rule_d_review_bomb"),
                      },
                      {
                        code: "rule_d_reciprocal_trading",
                        title: "Businesses trading 5★ reviews",
                        detail:
                          "Checks if two businesses are leaving 5★ reviews for each other",
                        triggered: liveNotices.some(
                          (n) => n.ruleCode === "rule_d_reciprocal_trading"
                        ),
                      },
                    ].map((rule) => (
                      <div
                        key={rule.code}
                        className="py-3 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-zinc-100 leading-snug">
                            {rule.title}
                          </div>
                          <div className="text-xs text-zinc-400 leading-snug mt-0.5">
                            {rule.detail}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-medium mt-0.5 ${
                            rule.triggered ? "text-amber-300" : "text-[#E8C78A]"
                          }`}
                        >
                          {rule.triggered ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Flagged</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Looks normal</span>
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
