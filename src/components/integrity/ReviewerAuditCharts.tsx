import React, { useMemo, useState } from "react";
import { Star, BarChart3, Activity, Layers } from "lucide-react";
import type { UserIntegrityTimelineResponse, UserTimelineEntry } from "../../types/integrity";

interface ReviewerAuditChartsProps {
  timeline: UserIntegrityTimelineResponse;
  /** Compact mode uses a clean 3-tab segmented switcher (Ratings | Activity | Places); full mode stacks all 3 inside the modal. */
  mode?: "compact" | "full";
  onExpandFullView?: () => void;
}

function hasVerifiedCoords(entry: UserTimelineEntry): boolean {
  return (
    typeof entry.latitude === "number" &&
    typeof entry.longitude === "number" &&
    Number.isFinite(entry.latitude) &&
    Number.isFinite(entry.longitude) &&
    !(entry.latitude === 0 && entry.longitude === 0)
  );
}

function normalizeCategoryLabel(raw?: string | null): string {
  const clean = String(raw || "").trim();
  if (!clean) return "General Business";
  const lower = clean.toLowerCase();
  if (/^(apparel\s*&\s*fashion|fashion\s*&\s*apparel|apparel\s*&\s*clothing|clothing\s*&\s*apparel|fashion|apparel)$/.test(lower)) {
    return "Fashion & Apparel";
  }
  if (/^(restaurant\s*&\s*dining|dining\s*&\s*restaurants|restaurants|food\s*&\s*dining)$/.test(lower)) {
    return "Dining & Restaurants";
  }
  if (/^(beauty\s*&\s*cosmetics|cosmetics\s*&\s*beauty|beauty\s*&\s*personal\s*care)$/.test(lower)) {
    return "Beauty & Cosmetics";
  }
  if (/^(hotel\s*&\s*hospitality|hotels\s*&\s*lodging|hospitality)$/.test(lower)) {
    return "Hotels & Hospitality";
  }
  if (/^(e-commerce\s*&\s*retail|retail\s*&\s*shopping|shopping)$/.test(lower)) {
    return "Shopping & Retail";
  }
  return clean;
}

function formatCompactSpan(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 60) return `${days}d`;
  const months = Math.round(days / 30);
  return `${months}mo`;
}

function formatShortDay(ms: number): string {
  const dt = new Date(ms);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Clean Obsidian & Champagne-Gold reviewer pattern charts.
 * Zero green/blue clashes, comfortable typography, plain-English labels.
 */
export const ReviewerAuditCharts: React.FC<ReviewerAuditChartsProps> = ({
  timeline,
  mode = "compact",
}) => {
  const entries = timeline.entries || [];
  const [activeChart, setActiveChart] = useState<"ratings" | "cadence" | "mix">("ratings");

  const stats = useMemo(() => {
    const total = entries.length;
    if (total === 0) return null;

    // 1. 1★–5★ Rating Distribution
    const starCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let ratingSum = 0;
    for (const e of entries) {
      const s = Math.min(5, Math.max(1, Math.round(Number(e.rating) || 5)));
      starCounts[s] = (starCounts[s] || 0) + 1;
      ratingSum += s;
    }
    const avgRating = ratingSum / total;
    const extremeCount = starCounts[5] + starCounts[1];
    const extremePct = Math.round((extremeCount / total) * 100);

    // 2. Posting Pace (sorted oldest -> newest)
    const sortedAsc = [...entries].sort((a, b) => a.createdAtMs - b.createdAtMs);
    const firstMs = sortedAsc[0].createdAtMs;
    const lastMs = sortedAsc[sortedAsc.length - 1].createdAtMs;
    const spanMs = Math.max(0, lastMs - firstMs);

    let peak24h = 1;
    for (let i = 0; i < sortedAsc.length; i++) {
      let count = 1;
      for (let j = i + 1; j < sortedAsc.length; j++) {
        if (sortedAsc[j].createdAtMs - sortedAsc[i].createdAtMs <= 24 * 60 * 60 * 1000) {
          count++;
        } else {
          break;
        }
      }
      if (count > peak24h) peak24h = count;
    }

    const gapsMs: number[] = [];
    for (let i = 1; i < sortedAsc.length; i++) {
      gapsMs.push(Math.max(60000, sortedAsc[i].createdAtMs - sortedAsc[i - 1].createdAtMs));
    }
    gapsMs.sort((a, b) => a - b);
    const medianGapMs = gapsMs.length > 0 ? gapsMs[Math.floor(gapsMs.length / 2)] : null;

    const bucketCount = 10;
    const effectiveWindowMs = Math.max(spanMs, 7 * 24 * 60 * 60 * 1000);
    const startWindowMs = spanMs > 0 ? firstMs : lastMs - effectiveWindowMs;
    const stepMs = effectiveWindowMs / bucketCount;
    const cadenceBuckets = Array.from({ length: bucketCount }, (_, idx) => {
      const bStart = startWindowMs + idx * stepMs;
      return {
        idx,
        startMs: bStart,
        label: formatShortDay(bStart),
        count: 0,
        flaggedCount: 0,
      };
    });

    for (const e of sortedAsc) {
      const rel = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor((e.createdAtMs - startWindowMs) / stepMs))
      );
      cadenceBuckets[rel].count += 1;
      if (e.integrityStatus !== "standard" || (e.flags && e.flags.length > 0)) {
        cadenceBuckets[rel].flaggedCount += 1;
      }
    }
    const maxBucketCount = Math.max(1, ...cadenceBuckets.map((b) => b.count));

    // 3. Places & Categories Mix
    let verifiedPhysical = 0;
    let onlineOrders = 0;
    let unverifiedPhysical = 0;
    const categoryMap = new Map<string, number>();

    for (const e of entries) {
      if (e.venueMode === "online") {
        onlineOrders++;
      } else if (hasVerifiedCoords(e)) {
        verifiedPhysical++;
      } else {
        unverifiedPhysical++;
      }
      const cat = normalizeCategoryLabel(e.category);
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }

    const topCategories = Array.from(categoryMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    return {
      total,
      starCounts,
      avgRating,
      extremePct,
      spanMs,
      firstMs,
      lastMs,
      peak24h,
      medianGapMs,
      cadenceBuckets,
      maxBucketCount,
      verifiedPhysical,
      onlineOrders,
      unverifiedPhysical,
      uniqueCategoriesCount: categoryMap.size,
      topCategories,
    };
  }, [entries]);

  if (!stats) return null;

  const hasBurstPeak = stats.peak24h >= 3;

  const ratingsPanel = (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
          <BarChart3 className="w-3.5 h-3.5 text-[#E8C78A] shrink-0" />
          <span>Rating Breakdown</span>
        </div>
        <div className="text-xs text-zinc-400">
          <span className="text-zinc-200 font-medium">Avg {stats.avgRating.toFixed(1)}★</span>
          <span className="mx-1.5 text-zinc-600">·</span>
          <span
            className={
              stats.extremePct === 100 && stats.total >= 5 ? "text-amber-300" : "text-zinc-400"
            }
          >
            {stats.extremePct}% 1★/5★
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = stats.starCounts[star] || 0;
          const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
          return (
            <div key={star} className="grid grid-cols-[32px_1fr_58px] items-center gap-2.5 text-xs">
              <div className="flex items-center gap-1 text-zinc-200 font-medium">
                <span>{star}</span>
                <Star className="w-3 h-3 fill-[#E8C78A] text-[#E8C78A] shrink-0" />
              </div>
              <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    star === 5 || star === 1 ? "bg-[#E8C78A]" : "bg-zinc-400"
                  }`}
                  style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                />
              </div>
              <div className="text-right font-mono text-[11px] text-zinc-400">
                {count} ({pct}%)
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const cadencePanel = (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
          <Activity className="w-3.5 h-3.5 text-[#E8C78A] shrink-0" />
          <span>How Often They Review</span>
        </div>
        <div className="text-xs text-zinc-400">
          <span className={hasBurstPeak ? "text-amber-300 font-medium" : "text-zinc-200"}>
            Most in 1 day: {stats.peak24h}
          </span>
          {stats.medianGapMs != null && (
            <>
              <span className="mx-1.5 text-zinc-600">·</span>
              <span>Typical gap: {formatCompactSpan(stats.medianGapMs)}</span>
            </>
          )}
        </div>
      </div>

      <div className="w-full pt-1">
        <svg
          viewBox="0 0 280 56"
          className="w-full h-14 overflow-visible"
          role="img"
          aria-label={`Posting pace chart across ${stats.total} reviews`}
        >
          <line
            x1="0"
            y1="44"
            x2="280"
            y2="44"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />
          {stats.cadenceBuckets.map((b, i) => {
            const barW = 20;
            const gap = 8;
            const x = i * (barW + gap) + 4;
            const maxBarH = 36;
            const h =
              b.count > 0 ? Math.max(6, Math.round((b.count / stats.maxBucketCount) * maxBarH)) : 2;
            const y = 44 - h;
            const isBurst = b.count >= 3 || b.flaggedCount > 0;
            const fill =
              b.count === 0
                ? "rgba(255,255,255,0.08)"
                : isBurst
                ? "#F59E0B"
                : "#E8C78A";
            return (
              <g key={b.idx}>
                <title>
                  {`${b.label}: ${b.count} ${b.count === 1 ? "review" : "reviews"}${
                    b.flaggedCount > 0 ? ` (${b.flaggedCount} with notice)` : ""
                  }`}
                </title>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="3"
                  fill={fill}
                  opacity={b.count === 0 ? 0.6 : 0.94}
                />
              </g>
            );
          })}
        </svg>
        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mt-0.5">
          <span>{formatShortDay(stats.firstMs)}</span>
          <span>
            {stats.spanMs > 0
              ? `Over ${formatCompactSpan(stats.spanMs)}`
              : "Single date"}
          </span>
          <span>{formatShortDay(stats.lastMs)}</span>
        </div>
      </div>
    </div>
  );

  const mixPanel = (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
          <Layers className="w-3.5 h-3.5 text-[#E8C78A] shrink-0" />
          <span>Places &amp; Categories</span>
        </div>
        <span className="text-xs text-zinc-400">
          {stats.uniqueCategoriesCount}{" "}
          {stats.uniqueCategoriesCount === 1 ? "category" : "categories"}
        </span>
      </div>

      {/* Cohesive Obsidian & Champagne Gold stacked bar (Zero green/blue) */}
      <div className="space-y-2">
        <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden flex">
          {stats.verifiedPhysical > 0 && (
            <div
              className="h-full bg-[#E8C78A]"
              style={{ width: `${(stats.verifiedPhysical / stats.total) * 100}%` }}
              title={`${stats.verifiedPhysical} in-person venue(s)`}
            />
          )}
          {stats.onlineOrders > 0 && (
            <div
              className="h-full bg-zinc-400"
              style={{ width: `${(stats.onlineOrders / stats.total) * 100}%` }}
              title={`${stats.onlineOrders} online order(s)`}
            />
          )}
          {stats.unverifiedPhysical > 0 && (
            <div
              className="h-full bg-zinc-600"
              style={{ width: `${(stats.unverifiedPhysical / stats.total) * 100}%` }}
              title={`${stats.unverifiedPhysical} location unverified`}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#E8C78A]" />
            <span>{stats.verifiedPhysical} in-person</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-400">
            <span className="w-2 h-2 rounded-full bg-zinc-400" />
            <span>{stats.onlineOrders} online</span>
          </span>
          {stats.unverifiedPhysical > 0 && (
            <span className="inline-flex items-center gap-1.5 text-zinc-500">
              <span className="w-2 h-2 rounded-full bg-zinc-600" />
              <span>{stats.unverifiedPhysical} unverified</span>
            </span>
          )}
        </div>
      </div>

      {stats.topCategories.length > 0 && (
        <div className="pt-1.5 space-y-1.5 border-t border-white/[0.06]">
          {stats.topCategories.map((cat) => (
            <div key={cat.name} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-200 truncate">{cat.name}</span>
              <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                {cat.count} ({cat.pct}%)
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (mode === "full") {
    return (
      <section
        aria-label="Reviewer activity charts"
        className="rounded-2xl border border-white/[0.08] bg-white/[0.025] divide-y divide-white/[0.07] overflow-hidden tabular-nums"
      >
        {ratingsPanel}
        {cadencePanel}
        {mixPanel}
      </section>
    );
  }

  // Compact mode: clean 3-tab segmented control with zero duplicate expand buttons
  return (
    <section
      aria-label="Reviewer activity charts"
      className="rounded-2xl border border-white/[0.08] bg-white/[0.025] overflow-hidden tabular-nums"
    >
      <div className="px-3.5 py-2.5 border-b border-white/[0.07] bg-white/[0.015]">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-950/90 border border-white/[0.07]">
          {(
            [
              { id: "ratings", label: "Ratings" },
              { id: "cadence", label: "Activity" },
              { id: "mix", label: "Places" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveChart(tab.id)}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeChart === tab.id
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeChart === "ratings" && ratingsPanel}
      {activeChart === "cadence" && cadencePanel}
      {activeChart === "mix" && mixPanel}
    </section>
  );
};
