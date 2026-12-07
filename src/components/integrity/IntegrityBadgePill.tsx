import React from "react";
import { AlertTriangle } from "lucide-react";
import type { IntegrityStatus } from "../../types/integrity";

interface IntegrityBadgePillProps {
  status?: IntegrityStatus | string | null;
  onClick?: (e: React.MouseEvent) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Calm, neutral amber indicator rendered ONLY on reviews with detected mathematical patterns.
 * Clean (`standard`) reviews render nothing to preserve zero-clutter visual calm.
 */
export const IntegrityBadgePill: React.FC<IntegrityBadgePillProps> = ({
  status,
  onClick,
  compact = false,
  className = "",
}) => {
  if (!status || status === "standard") return null;

  const isExcluded = status === "excluded_from_score";
  const label = isExcluded
    ? compact
      ? "Not counted"
      : "Not counted in rating"
    : "Unusual pattern";

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      title={
        isExcluded
          ? "View details — photo stays public, rating not counted"
          : "View details about this unusual pattern"
      }
      className={`inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors backdrop-blur-md cursor-pointer select-none ${
        compact ? "px-2 py-0.5 text-[10px] font-medium" : "px-2.5 py-1 text-[11px] font-medium"
      } ${className}`}
    >
      <AlertTriangle className={compact ? "w-2.5 h-2.5 shrink-0" : "w-3 h-3 shrink-0"} />
      <span className="leading-none whitespace-nowrap">{label}</span>
    </button>
  );
};
