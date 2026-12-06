"use client";

import { cn } from "@/lib/utils/cn";

interface CdsDownCardProps {
  lastCheckedTime?: string;
  className?: string;
}

export default function CdsDownCard({ lastCheckedTime, className = "" }: CdsDownCardProps) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "surface-enter flex w-full max-w-sm flex-col items-center gap-unit-4 rounded-card border border-outline-variant bg-surface-container-low p-unit-6 text-center",
        className
      )}
    >
      <span className="inline-flex items-center gap-unit-2 rounded-full border border-outline-variant bg-surface-container-high px-unit-2 py-unit-1 font-mono text-mono-sm text-error">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-error" aria-hidden="true" />
        Enlace interrumpido
      </span>

      <div className="flex flex-col gap-unit-2">
        <h2 className="font-headline text-headline-md text-on-surface">
          Servicios CDS fuera de línea
        </h2>
        <p className="text-body-sm text-on-surface-variant">
          El mapa celeste depende del Centro de Datos de Estrasburgo, que está caído. Se reanudará
          automáticamente cuando vuelva.
        </p>
      </div>

      {lastCheckedTime && (
        <div className="w-full border-t border-outline-variant pt-unit-3 font-mono text-mono-sm text-on-surface-variant">
          Última comprobación{" "}
          <span className="text-on-surface tabular-nums">{lastCheckedTime}</span>
        </div>
      )}
    </div>
  );
}
