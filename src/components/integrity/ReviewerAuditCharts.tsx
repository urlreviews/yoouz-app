import React, { useMemo, useState } from "react";
import { Star, BarChart3, Activity, Layers, Maximize2 } from "lucide-react";
import type { UserIntegrityTimelineResponse, UserTimelineEntry } from "../../types/integrity";

interface ReviewerAuditChartsProps {
  timeline: UserIntegrityTimelineResponse;
  /** Compact mode uses a sleek 3-tab segmented switcher (ideal for mobile & narrow sidebar); full mode renders all 3 charts stacked (ideal for centered desktop modal). */
  mode?: "compact" | "full";
  /** Desktop-only callback to open the centered Full Audit Pop-Up Modal */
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
 * Objective, factual reviewer pattern charts inspired by public-profile forensic review audits.
 * Uses strictly verifiable Bunny Database metrics (zero synthetic trust scores, zero accusatory labels).
 */
export const ReviewerAuditCharts: React.FC<ReviewerAuditChartsProps> = ({
  timeline,
  mode = "compact",
  onExpandFullView,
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

    // 2. Posting Cadence & Burst-and-Gap Analysis (sorted oldest -> newest)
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

    // 3. Venue Verification Mix & Normalized Business Category Spread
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
    <div className="p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
          <BarChart3 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Rating Distribution</span>
        </div>
        <div className="text-[10.5px] text-zinc-400">
          <span>Avg {stats.avgRating.toFixed(1)}★</span>
          <span className="mx-1.5 text-zinc-600">·</span>
          <span className={stats.extremePct === 100 && stats.total >= 5 ? "text-amber-300" : "text-zinc-400"}>
            {stats.extremePct}% extreme (1★/5★)
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = stats.starCounts[star] || 0;
          const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
          return (
            <div key={star} className="grid grid-cols-[28px_1fr_52px] items-center gap-2 text-[10.5px]">
              <div className="flex items-center gap-0.5 text-zinc-300 font-medium">
                <span>{star}</span>
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400 shrink-0" />
              </div>
              <div className="h-2 rounded-full bg-zinc-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    star === 5 || star === 1 ? "bg-amber-400/90" : "bg-zinc-400/80"
                  }`}
                  style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                />
              </div>
              <div className="text-right font-mono text-[10px] text-zinc-400">
                {count} ({pct}%)
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const cadencePanel = (
    <div className="p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
          <Activity className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Posting Cadence</span>
        </div>
        <div className="text-[10.5px] text-zinc-400">
          <span className={hasBurstPeak ? "text-amber-300" : "text-zinc-300"}>
            Peak 24h: {stats.peak24h}
          </span>
          {stats.medianGapMs != null && (
            <>
              <span className="mx-1.5 text-zinc-600">·</span>
              <span>Median gap: {formatCompactSpan(stats.medianGapMs)}</span>
            </>
          )}
        </div>
      </div>

      <div className="w-full pt-1">
        <svg
          viewBox="0 0 280 56"
          className="w-full h-14 overflow-visible"
          role="img"
          aria-label={`Posting cadence chart across ${stats.total} reviews`}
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
            const h = b.count > 0 ? Math.max(6, Math.round((b.count / stats.maxBucketCount) * maxBarH)) : 2;
            const y = 44 - h;
            const isBurst = b.count >= 3 || b.flaggedCount > 0;
            const fill =
              b.count === 0
                ? "rgba(255,255,255,0.06)"
                : isBurst
                ? "#F59E0B"
                : "#E4E4E7";
            return (
              <g key={b.idx}>
                <title>
                  {`${b.label}: ${b.count} ${b.count === 1 ? "review" : "reviews"}${b.flaggedCount > 0 ? ` (${b.flaggedCount} with notice)` : ""}`}
                </title>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="3"
                  fill={fill}
                  opacity={b.count === 0 ? 0.6 : 0.92}
                />
              </g>
            );
          })}
        </svg>
        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 -mt-1">
          <span>{formatShortDay(stats.firstMs)}</span>
          <span>
            {stats.spanMs > 0
              ? `Active span: ${formatCompactSpan(stats.spanMs)}`
              : "Single timestamp"}
          </span>
          <span>{formatShortDay(stats.lastMs)}</span>
        </div>
      </div>
    </div>
  );

  const mixPanel = (
    <div className="p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
          <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Venue Proof &amp; Categories</span>
        </div>
        <span className="text-[10.5px] text-zinc-400">
          {stats.uniqueCategoriesCount}{" "}
          {stats.uniqueCategoriesCount === 1 ? "category" : "categories"}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="h-2 w-full rounded-full bg-zinc-800/90 overflow-hidden flex">
          {stats.verifiedPhysical > 0 && (
            <div
              className="h-full bg-emerald-400/90"
              style={{ width: `${(stats.verifiedPhysical / stats.total) * 100}%` }}
              title={`${stats.verifiedPhysical} verified physical venue(s)`}
            />
          )}
          {stats.onlineOrders > 0 && (
            <div
              className="h-full bg-sky-400/90"
              style={{ width: `${(stats.onlineOrders / stats.total) * 100}%` }}
              title={`${stats.onlineOrders} online order(s)`}
            />
          )}
          {stats.unverifiedPhysical > 0 && (
            <div
              className="h-full bg-zinc-500/80"
              style={{ width: `${(stats.unverifiedPhysical / stats.total) * 100}%` }}
              title={`${stats.unverifiedPhysical} location unverified`}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>{stats.verifiedPhysical} verified physical</span>
          </span>
          <span className="text-zinc-700">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            <span>{stats.onlineOrders} online</span>
          </span>
          <span className="text-zinc-700">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
            <span>{stats.unverifiedPhysical} unverified</span>
          </span>
        </div>
      </div>

      {stats.topCategories.length > 0 && (
        <div className="pt-1 space-y-1">
          {stats.topCategories.map((cat) => (
            <div key={cat.name} className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="text-zinc-300 truncate">{cat.name}</span>
              <span className="font-mono text-[10px] text-zinc-400 shrink-0">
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
        aria-label="Reviewer pattern audit charts"
        className="rounded-2xl border border-zinc-800/80 bg-zinc-900/65 divide-y divide-zinc-800/75 overflow-hidden tabular-nums"
      >
        {ratingsPanel}
        {cadencePanel}
        {mixPanel}
      </section>
    );
  }

  // Compact segmented mode (for mobile & narrow desktop side drawer): keeps charts crisp (~155px) so timeline entries stay visible immediately below
  return (
    <section
      aria-label="Reviewer pattern audit charts"
      className="rounded-2xl border border-zinc-800/80 bg-zinc-900/65 overflow-hidden tabular-nums"
    >
      <div className="px-3 py-2 border-b border-zinc-800/75 flex items-center justify-between gap-2 bg-zinc-950/40">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
          {(
            [
              { id: "ratings", label: "Ratings" },
              { id: "cadence", label: "Cadence" },
              { id: "mix", label: "Mix" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveChart(tab.id)}
              className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeChart === tab.id
                  ? "bg-zinc-100 text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {onExpandFullView && (
          <button
            type="button"
            onClick={onExpandFullView}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[10.5px] font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Open centered Full Audit View"
          >
            <Maximize2 className="w-3 h-3 shrink-0" />
            <span>Full View</span>
          </button>
        )}
      </div>

      {activeChart === "ratings" && ratingsPanel}
      {activeChart === "cadence" && cadencePanel}
      {activeChart === "mix" && mixPanel}
    </section>
  );
};
