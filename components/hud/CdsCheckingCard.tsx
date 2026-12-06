"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

export interface CdsCheckingCardProps {
  className?: string;
  delayMs?: number;
}

export default function CdsCheckingCard({ className = "", delayMs = 400 }: CdsCheckingCardProps) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setVisible(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [delayMs]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "surface-enter flex w-full max-w-sm flex-col items-center gap-unit-4 rounded-card border border-outline-variant bg-surface-container-low p-unit-6 text-center",
        className
      )}
    >
      <span className="inline-flex items-center gap-unit-2 rounded-full border border-outline-variant bg-surface-container-high px-unit-2 py-unit-1 font-mono text-mono-sm text-on-surface-variant">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-on-surface-variant motion-safe:animate-pulse"
          aria-hidden="true"
        />
        Estableciendo enlace
        <span className="inline-flex tracking-normal" aria-hidden="true">
          <span className="animate-cds-dot-1 motion-reduce:animate-none">.</span>
          <span className="animate-cds-dot-2 motion-reduce:animate-none">.</span>
          <span className="animate-cds-dot-3 motion-reduce:animate-none">.</span>
        </span>
      </span>

      <div className="flex flex-col gap-unit-2">
        <h2 className="font-headline text-headline-md text-on-surface">Enlace con el CDS</h2>
        <p className="text-body-sm text-on-surface-variant">
          Comprobando disponibilidad del Centro de Datos de Estrasburgo.
        </p>
      </div>

      {/* Barra de escaneo indeterminada */}
      <div
        className="relative h-1 w-full overflow-hidden rounded-full bg-surface-container-high"
        aria-hidden="true"
      >
        <div className="cds-scan-bar absolute inset-y-0 w-1/3 rounded-full bg-on-surface-variant" />
      </div>
    </div>
  );
}
