"use client";

import { useSpace } from "@/context/SpaceContext";
import { isCdsHost } from "@/lib/astronomy/surveys";
import type { CdsState } from "@/lib/hooks/useCdsRecovery";
import { cn } from "@/lib/utils/cn";

interface DataSourceIndicatorProps {
  cdsState: CdsState;
  className?: string;
}

/** Corto institucional de la agencia que sirve el HiPS activo. */
function resolveSourceLabel(hipsUrl: string, agency: string): string {
  if (isCdsHost(hipsUrl)) return "CDS Estrasburgo";
  if (hipsUrl.includes("esac.esa.int") || hipsUrl.includes("esa.int")) return "ESA";
  if (hipsUrl.includes("cfa.harvard.edu")) return "CXC / Harvard";
  if (hipsUrl.includes("stsci.edu") || hipsUrl.includes("mast")) return "MAST";
  if (hipsUrl.includes("csiro.au")) return "CSIRO";
  return agency.split("/")[0].trim() || "Fuente remota";
}

/**
 * Chip de fuente de datos: muestra el proveedor REAL del survey base activo
 * y la disponibilidad actual del enlace CDS. No inventa espejos ni latencias.
 */
export default function DataSourceIndicator({ cdsState, className }: DataSourceIndicatorProps) {
  const { primarySurvey } = useSpace();
  const source = resolveSourceLabel(primarySurvey.hipsUrl, primarySurvey.agency);

  const status =
    cdsState === "down"
      ? { dot: "bg-error", text: "Enlace CDS interrumpido", label: "Fuente de datos" }
      : cdsState === "checking"
      ? { dot: "bg-on-surface-variant", text: "Comprobando enlace CDS", label: "Fuente de datos" }
      : { dot: "bg-success", text: source, label: "Fuente de datos" };

  return (
    <div
      role="status"
      aria-label={`${status.label}: ${status.text}`}
      className={cn(
        "inline-flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container/85 px-unit-3 py-unit-2 backdrop-blur-md",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", status.dot)} aria-hidden="true" />
      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
        {status.text}
      </span>
    </div>
  );
}
