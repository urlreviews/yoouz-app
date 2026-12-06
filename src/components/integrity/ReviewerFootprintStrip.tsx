import React from "react";
import { MapPin, Camera, Globe2, ShieldCheck, AlertTriangle } from "lucide-react";

interface ReviewerFootprintStripProps {
  homeCity?: string | null;
  homeCountry?: string | null;
  hideHomeBase?: boolean;
  totalReviews: number;
  uniqueCitiesCount: number;
  uniqueCountriesCount: number;
  passkeyVerified?: boolean;
  activeFlagCount?: number;
  onInspectNotices?: () => void;
}

/**
 * Compact dark footprint summary displayed under a reviewer's header.
 * Keeps clean profiles calm and uncluttered; amber pill appears ONLY when active notices exist.
 */
export const ReviewerFootprintStrip: React.FC<ReviewerFootprintStripProps> = ({
  homeCity,
  homeCountry,
  hideHomeBase = false,
  totalReviews,
  uniqueCitiesCount,
  uniqueCountriesCount,
  passkeyVerified = false,
  activeFlagCount = 0,
  onInspectNotices,
}) => {
  const homeLabel = hideHomeBase ? "" : [homeCity, homeCountry].filter(Boolean).join(", ");

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 px-3.5 py-2.5 text-[11px] text-zinc-300">
      {homeLabel && (
        <span className="inline-flex items-center gap-1.5 text-zinc-200">
          <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Based in {homeLabel}</span>
        </span>
      )}

      <span className="inline-flex items-center gap-1.5">
        <Camera className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <span>
          {totalReviews} {totalReviews === 1 ? "live photo" : "live photos"}
        </span>
      </span>

      {(uniqueCitiesCount > 0 || uniqueCountriesCount > 0) && (
        <span className="inline-flex items-center gap-1.5">
          <Globe2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>
            {uniqueCitiesCount} {uniqueCitiesCount === 1 ? "city" : "cities"}
            {uniqueCountriesCount > 0
              ? ` · ${uniqueCountriesCount} ${uniqueCountriesCount === 1 ? "country" : "countries"}`
              : ""}
          </span>
        </span>
      )}

      {passkeyVerified && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
          <ShieldCheck className="w-3 h-3 shrink-0" />
          <span>Verified Reviewer</span>
        </span>
      )}

      {activeFlagCount > 0 && (
        <button
          type="button"
          onClick={onInspectNotices}
          className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-medium text-amber-400 hover:bg-amber-500/20 transition-colors ml-auto"
        >
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>
            {activeFlagCount} Pattern {activeFlagCount === 1 ? "Notice" : "Notices"}
          </span>
        </button>
      )}
    </div>
  );
};
