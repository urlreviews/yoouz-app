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
 * Clean obsidian & warm champagne-gold footprint summary displayed under a reviewer's header.
 * Zero green pills; unboxed inline metadata with subtle separators.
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-2.5 text-xs text-zinc-300 tabular-nums">
      {homeLabel && (
        <span className="inline-flex items-center gap-1.5 text-zinc-200">
          <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Based in {homeLabel}</span>
        </span>
      )}

      <span className="inline-flex items-center gap-1.5 text-zinc-200">
        <Camera className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <span>
          {totalReviews} {totalReviews === 1 ? "live photo" : "live photos"}
        </span>
      </span>

      {(uniqueCitiesCount > 0 || uniqueCountriesCount > 0) && (
        <span className="inline-flex items-center gap-1.5 text-zinc-300">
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
        <span className="inline-flex items-center gap-1.5 text-[#E8C78A] font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Verified account</span>
        </span>
      )}

      {activeFlagCount > 0 && (
        <button
          type="button"
          onClick={onInspectNotices}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors ml-auto cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {activeFlagCount} {activeFlagCount === 1 ? "Notice" : "Notices"}
          </span>
        </button>
      )}
    </div>
  );
};
