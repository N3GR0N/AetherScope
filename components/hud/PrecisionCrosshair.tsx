"use client";

import { useSpace } from "@/context/SpaceContext";
import { formatFov } from "@/lib/astronomy/coordinates";
import { cn } from "@/lib/utils/cn";

interface PrecisionCrosshairProps {
  visible?: boolean;
  fov?: number;
  variant?: "full" | "compact";
  label?: string;
}

export default function PrecisionCrosshair(props: PrecisionCrosshairProps = {}) {
  const space = useSpace();
  const visible = props.visible ?? space.showCrosshair;
  const fov = props.fov ?? space.currentFov;
  const variant = props.variant ?? "full";
  const label = props.label;

  if (!visible) return null;

  const fovInfo = formatFov(fov);
  const isCompact = variant === "compact";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none z-20 flex select-none items-center justify-center",
        isCompact ? "absolute inset-0" : "fixed inset-0"
      )}
    >
      <div className="relative flex items-center justify-center">
        <svg
          viewBox="0 0 280 280"
          fill="none"
          className={cn(
            "text-on-surface",
            isCompact ? "h-[180px] w-[180px] sm:h-[200px] sm:w-[200px]" : "h-[200px] w-[200px] sm:h-[280px] sm:w-[280px]"
          )}
        >
          <circle cx="140" cy="140" r="108" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="140" cy="140" r="24" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1" />
          <line x1="140" y1="16" x2="140" y2="42" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
          <line x1="140" y1="238" x2="140" y2="264" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
          <line x1="16" y1="140" x2="42" y2="140" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
          <line x1="238" y1="140" x2="264" y2="140" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
          <line x1="133" y1="140" x2="147" y2="140" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1" />
          <line x1="140" y1="133" x2="140" y2="147" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1" />
          <text
            x="140"
            y="12"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.75"
            fontFamily="var(--font-mono)"
            fontSize="11"
          >
            N
          </text>
          <text
            x="10"
            y="144"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.75"
            fontFamily="var(--font-mono)"
            fontSize="11"
          >
            E
          </text>
        </svg>

        <div
          suppressHydrationWarning
          className="absolute top-full mt-unit-2 rounded-sm border border-outline-variant bg-surface-container/85 px-unit-2 py-unit-1 backdrop-blur-md"
        >
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {label || `Ø ${fovInfo.rawText}`}
          </span>
        </div>
      </div>
    </div>
  );
}
