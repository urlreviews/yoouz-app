import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  AlertTriangle,
  MapPin,
  Users,
  Activity,
  Clock,
  ArrowRight,
  CheckCircle2,
  Send,
} from "lucide-react";
import type {
  ImpossibleTravelProof,
  IntegrityAppeal,
  IntegrityStatus,
  ReviewIntegrityFlag,
  ReviewerRingProof,
  VelocityBurstProof,
} from "../../types/integrity";

interface ReviewIntegrityPayload {
  reviewId: string;
  businessId: string | null;
  businessName: string | null;
  userId: string | null;
  authorHandle: string | null;
  rating: number | null;
  createdAt: string | null;
  integrityStatus: IntegrityStatus;
  integrityRiskScore: number;
  flags: ReviewIntegrityFlag[];
  appeals: IntegrityAppeal[];
}

interface ActivityProofDrawerProps {
  reviewId: string | null;
  onClose: () => void;
  currentUserId?: string | null;
  currentUserHandle?: string | null;
  onSelectUser?: (userId: string, handle: string) => void;
  onSelectBusiness?: (businessId: string, businessName: string) => void;
}

function formatDualTimestamp(iso?: string | null): { local: string; utc: string } {
  if (!iso) return { local: "—", utc: "—" };
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return { local: String(iso), utc: String(iso) };
  const local = dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const utc = dt.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  return { local, utc };
}

function formatElapsed(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

const ImpossibleTravelCard: React.FC<{ proof: ImpossibleTravelProof }> = ({ proof }) => {
  const prevTs = formatDualTimestamp(proof.previousCreatedAt);
  const currTs = formatDualTimestamp(proof.currentCreatedAt);

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-zinc-900/90 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-400">
          <MapPin className="w-4 h-4 shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Rapid Distance Gap
          </span>
        </div>
        <span className="text-xs font-mono text-zinc-400">
          ~{proof.impliedSpeedKmh.toLocaleString()} km/h
        </span>
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed">{proof.summaryText}</p>

      {/* 2-Stop Objective Route Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5 pt-1">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Stop 1</div>
          <div className="text-xs font-semibold text-zinc-100 truncate">
            {proof.previousBusinessName}
          </div>
          <div className="text-[11px] text-zinc-400 truncate">
            {[proof.previousCity, proof.previousCountry].filter(Boolean).join(", ") || "Physical Venue"}
          </div>
          <div className="text-[10px] text-zinc-500 font-mono pt-1">{prevTs.local}</div>
          <div className="text-[10px] text-zinc-600 font-mono">{prevTs.utc}</div>
        </div>

        <div className="flex flex-col items-center justify-center px-2 py-1 text-center">
          <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-400">
            <span>{proof.distanceKm.toLocaleString()} km</span>
            <ArrowRight className="w-3 h-3" />
          </div>
          <span className="text-[10px] text-zinc-400 mt-1">
            {formatElapsed(proof.elapsedMinutes)} apart
          </span>
          <span className="text-[10px] text-zinc-500">
            ({proof.distanceMiles.toLocaleString()} mi)
          </span>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Stop 2</div>
          <div className="text-xs font-semibold text-zinc-100 truncate">
            {proof.currentBusinessName}
          </div>
          <div className="text-[11px] text-zinc-400 truncate">
            {[proof.currentCity, proof.currentCountry].filter(Boolean).join(", ") || "Physical Venue"}
          </div>
          <div className="text-[10px] text-zinc-500 font-mono pt-1">{currTs.local}</div>
          <div className="text-[10px] text-zinc-600 font-mono">{currTs.utc}</div>
        </div>
      </div>
    </div>
  );
};

const ReviewerRingCard: React.FC<{
  proof: ReviewerRingProof;
  onSelectUser?: (userId: string, handle: string) => void;
  onSelectBusiness?: (businessId: string, businessName: string) => void;
}> = ({ proof, onSelectUser, onSelectBusiness }) => {
  return (
    <div className="rounded-2xl border border-amber-500/25 bg-zinc-900/90 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-400">
          <Users className="w-4 h-4 shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Overlapping Activity
          </span>
        </div>
        <span className="text-[11px] text-zinc-400">
          {proof.overlappingReviewerCount} accounts · {proof.sharedBusinessCount} places
        </span>
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed">{proof.summaryText}</p>

      <div className="space-y-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Shared Physical Businesses ({proof.windowDays}d window)
        </div>
        <div className="space-y-1.5">
          {proof.sharedBusinesses.map((biz) => (
            <button
              key={biz.businessId}
              type="button"
              onClick={() => onSelectBusiness?.(biz.businessId, biz.businessName)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-left hover:border-zinc-700 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-100 truncate">
                  {biz.businessName}
                </div>
                {(biz.city || biz.country) && (
                  <div className="text-[10px] text-zinc-500 truncate">
                    {[biz.city, biz.country].filter(Boolean).join(", ")}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[10px] font-medium text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5">
                {biz.sharedReviewerCount} shared
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Overlapping Public Handles
        </div>
        <div className="flex flex-wrap gap-1.5">
          {proof.overlappingReviewers.map((member) => (
            <button
              key={member.userId}
              type="button"
              onClick={() => onSelectUser?.(member.userId, member.handle)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-mono text-zinc-200 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
            >
              <span>{member.handle}</span>
              <span className="text-[10px] text-zinc-500">({member.reviewCountInCluster})</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const VelocityBurstCard: React.FC<{ proof: VelocityBurstProof }> = ({ proof }) => {
  const maxCount = Math.max(1, ...proof.buckets.map((b) => b.count));

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-zinc-900/90 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-400">
          <Activity className="w-4 h-4 shrink-0" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Unusual Activity Spike
          </span>
        </div>
        <span className="text-xs font-mono text-amber-400">
          {proof.multiplier}x baseline
        </span>
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed">{proof.summaryText}</p>

      {/* Pure-SVG Mini Spike Chart */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
        <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-2">
          <span>Daily review volume (10-day window)</span>
          <span className="text-amber-400">Burst: {proof.burstWindowHours}h</span>
        </div>
        <svg
          viewBox="0 0 300 72"
          className="w-full h-20 overflow-visible"
          role="img"
          aria-label="Daily review volume comparison chart"
        >
          {proof.buckets.map((bucket, idx) => {
            const barWidth = 20;
            const gap = 10;
            const x = idx * (barWidth + gap) + 5;
            const h = Math.max(3, Math.round((bucket.count / maxCount) * 50));
            const y = 56 - h;
            return (
              <g key={bucket.dateKey}>
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={h}
                  rx={4}
                  className={bucket.isBurstWindow ? "fill-amber-400" : "fill-zinc-700"}
                >
                  <title>{`${bucket.label}: ${bucket.count} review(s)`}</title>
                </rect>
                {bucket.count > 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={Math.max(9, y - 3)}
                    textAnchor="middle"
                    className={`text-[8px] font-mono ${
                      bucket.isBurstWindow ? "fill-amber-300" : "fill-zinc-400"
                    }`}
                  >
                    {bucket.count}
                  </text>
                )}
                {(idx === 0 || idx === proof.buckets.length - 1 || idx === 5) && (
                  <text
                    x={x + barWidth / 2}
                    y={69}
                    textAnchor="middle"
                    className="fill-zinc-500 text-[8px]"
                  >
                    {bucket.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Star Rating Distribution in Burst */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 pt-1">
        <span>30d Baseline: {proof.baselineDailyAvg}/day</span>
        <span>
          5★: {proof.starBreakdown["5"] || 0} · 1★: {proof.starBreakdown["1"] || 0} ({proof.extremeRatingRatio}% extreme)
        </span>
      </div>
    </div>
  );
};

export const ActivityProofDrawer: React.FC<ActivityProofDrawerProps> = ({
  reviewId,
  onClose,
  currentUserId,
  currentUserHandle,
  onSelectUser,
  onSelectBusiness,
}) => {
  const [data, setData] = useState<ReviewIntegrityPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appealNote, setAppealNote] = useState("");
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [appealMessage, setAppealMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reviewId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAppealMessage(null);
    setAppealNote("");

    fetch(`/api/integrity/review/${encodeURIComponent(reviewId)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load pattern data");
        return res.json();
      })
      .then((payload: ReviewIntegrityPayload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Could not load pattern details");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reviewId]);

  if (!reviewId) return null;

  const isOwner = Boolean(
    data &&
      ((currentUserId && data.userId && currentUserId.toLowerCase() === data.userId.toLowerCase()) ||
        (currentUserHandle &&
          data.authorHandle &&
          currentUserHandle.replace(/^@/, "").toLowerCase() ===
            data.authorHandle.replace(/^@/, "").toLowerCase()))
  );

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !data.flags[0] || appealNote.trim().length < 5) return;

    setSubmittingAppeal(true);
    setAppealMessage(null);
    try {
      const res = await fetch("/api/integrity/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flagId: data.flags[0].id,
          reviewId: data.reviewId,
          userId: currentUserId || currentUserHandle || data.userId,
          note: appealNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not save context note");
      setData((prev) =>
        prev ? { ...prev, appeals: [json, ...(prev.appeals || [])] } : prev
      );
      setAppealNote("");
      setAppealMessage("Context note saved for transparent review.");
    } catch (err: any) {
      setAppealMessage(err?.message || "Could not submit context note.");
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[10010] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Activity Pattern Notice"
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white truncate">
                Activity Pattern Notice
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                Objective public data · Photo remains publicly visible
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
            aria-label="Close pattern notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {loading && (
            <div className="py-10 text-center text-xs text-zinc-400">
              Loading activity math...
            </div>
          )}

          {error && !loading && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-xs text-zinc-300">
              {error}
            </div>
          )}

          {data && !loading && (
            <>
              {/* Score Isolation Explanation */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 flex items-start gap-3">
                <Clock className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-zinc-300 leading-relaxed">
                  <div>
                    <span className="font-semibold text-white">
                      {data.integrityStatus === "excluded_from_score"
                        ? "Excluded from Star Score:"
                        : "Pattern Notice:"}
                    </span>{" "}
                    {data.integrityStatus === "excluded_from_score"
                      ? "This live photo stays publicly visible for transparency, but its star rating is automatically excluded from the business's overall star average."
                      : "An unusual activity pattern was detected on this review. The photo and data below are shown transparently so you can judge for yourself."}
                  </div>
                  {(data.businessName || data.authorHandle) && (
                    <div className="text-[11px] text-zinc-500 pt-0.5">
                      {data.businessName && <span>{data.businessName}</span>}
                      {data.businessName && data.authorHandle && <span> · </span>}
                      {data.authorHandle && <span className="font-mono">{data.authorHandle}</span>}
                    </div>
                  )}
                </div>
              </div>

              {/* Objective Proof Cards */}
              {data.flags.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400 text-center">
                  No unusual patterns are currently recorded on this review.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.flags.map((flag) => {
                    if (flag.proof.kind === "impossible_travel") {
                      return <ImpossibleTravelCard key={flag.id} proof={flag.proof} />;
                    }
                    if (flag.proof.kind === "reviewer_ring_overlap") {
                      return (
                        <ReviewerRingCard
                          key={flag.id}
                          proof={flag.proof}
                          onSelectUser={onSelectUser}
                          onSelectBusiness={onSelectBusiness}
                        />
                      );
                    }
                    if (flag.proof.kind === "velocity_burst") {
                      return <VelocityBurstCard key={flag.id} proof={flag.proof} />;
                    }
                    return null;
                  })}
                </div>
              )}

              {/* Existing Reviewer Context Notes */}
              {data.appeals && data.appeals.length > 0 && (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E8C78A]" />
                    <span>Reviewer Context Note</span>
                  </div>
                  {data.appeals.map((appeal) => (
                    <div
                      key={appeal.id}
                      className="rounded-xl bg-zinc-950 border border-zinc-800/80 p-2.5 text-xs text-zinc-300"
                    >
                      <p className="leading-relaxed">{appeal.note}</p>
                      <div className="mt-1 text-[10px] text-zinc-500">
                        Status: {appeal.status === "reviewed" ? "Reviewed" : "Open"}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Owner Context Note / Appeal Submission */}
              {isOwner && data.flags.length > 0 && (
                <form
                  onSubmit={handleSubmitAppeal}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-2.5"
                >
                  <label className="block text-xs font-medium text-zinc-200">
                    Add Context Note (Visible for Review)
                  </label>
                  <textarea
                    value={appealNote}
                    onChange={(e) => setAppealNote(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder="Share factual context (e.g., travel itinerary or timing details)..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none resize-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-zinc-500">
                      {appealMessage || `${appealNote.length}/500 characters`}
                    </span>
                    <button
                      type="submit"
                      disabled={submittingAppeal || appealNote.trim().length < 5}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/25 disabled:opacity-40 transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>{submittingAppeal ? "Saving..." : "Submit Note"}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
