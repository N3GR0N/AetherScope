"use client";

import { useState } from "react";
import { Info, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface ReducedVisionBannerProps {
  /** Visible solo cuando el enlace principal está caído. */
  visible: boolean;
  className?: string;
}

/**
 * Aviso descartable de visión reducida. Se muestra únicamente cuando el CDS
 * no responde; el texto describe el estado real sin cifras inventadas.
 */
export default function ReducedVisionBanner({ visible, className }: ReducedVisionBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!visible || dismissed) return null;

  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto flex items-center gap-unit-3 self-center rounded-control border border-outline-variant bg-surface-container/90 px-unit-4 py-unit-2 backdrop-blur-md",
        className
      )}
    >
      <Info className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
      <p className="text-body-sm text-on-surface">
        Visión reducida: CDS Estrasburgo no responde. El cielo se restablece al recuperar el enlace.
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Descartar aviso"
        className="inline-flex h-7 w-7 max-sm:h-11 max-sm:w-11 shrink-0 items-center justify-center rounded-sm text-on-surface-variant transition-colors duration-150 ease-out hover:text-on-surface"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
