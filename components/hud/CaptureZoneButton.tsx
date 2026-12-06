"use client";

import { useSpace } from "@/context/SpaceContext";
import {
  formatCoordinates,
  formatFov,
  MAX_ANALYSIS_FOV_THRESHOLD_DEG,
  TARGET_ANALYSIS_ZOOM_FOV_DEG,
} from "@/lib/astronomy/coordinates";
import { matchLocalDossierCapture } from "@/lib/astronomy/crossmatch";
import { Microscope, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

interface CaptureZoneButtonProps {
  /** Dentro del contenedor inferior compartido: deja de posicionarse solo. */
  embedded?: boolean;
}

export default function CaptureZoneButton({ embedded = false }: CaptureZoneButtonProps) {
  const router = useRouter();
  const space = useSpace();
  const { currentRa, currentDec, currentFov, getAladinInstance, setFovPreset } = space;
  const [isScanning, setIsScanning] = useState(false);
  const [, startTransition] = useTransition();

  const isZoomSufficient = currentFov <= MAX_ANALYSIS_FOV_THRESHOLD_DEG;
  const currentFovFormatted = formatFov(currentFov);
  const thresholdFovFormatted = formatFov(MAX_ANALYSIS_FOV_THRESHOLD_DEG);

  // Quick cross-match preview using Layer 1 local footprint classification
  const localMatchResult = isZoomSufficient
    ? matchLocalDossierCapture({
        raDeg: currentRa,
        decDeg: currentDec,
        radiusDeg: currentFov / 2,
      })
    : null;
  const localMatch = localMatchResult?.object ?? null;
  const matchState = localMatchResult?.state ?? "none";
  const coords = formatCoordinates(currentRa, currentDec);

  const objectLabel =
    matchState === "inside" && localMatch
      ? localMatch.name
      : matchState === "edge" && localMatch
      ? `Borde de ${localMatch.name}`
      : "Sector enfocado";

  const handleCapture = () => {
    if (!isZoomSufficient) return;

    setIsScanning(true);

    let finalRa = currentRa;
    let finalDec = currentDec;
    let finalFov = currentFov;

    const aladin = getAladinInstance();
    if (aladin) {
      try {
        const [liveRa, liveDec] = aladin.getRaDec();
        const liveFovVal = aladin.getFov();
        const liveFov = Array.isArray(liveFovVal) ? liveFovVal[0] : liveFovVal;

        if (typeof liveRa === "number" && !isNaN(liveRa)) finalRa = liveRa;
        if (typeof liveDec === "number" && !isNaN(liveDec)) finalDec = liveDec;
        if (typeof liveFov === "number" && !isNaN(liveFov)) finalFov = liveFov;
      } catch (err) {
        console.warn("[AetherScope] Error extrayendo coordenadas vivas de Aladin:", err);
      }
    }

    // Persist in sessionStorage for immediate state recovery
    try {
      sessionStorage.setItem(
        "aetherscope_active_coords",
        JSON.stringify({ ra: finalRa, dec: finalDec })
      );
      sessionStorage.setItem("aetherscope_active_fov", JSON.stringify(finalFov));
      sessionStorage.setItem("aetherscope_lab_panel_open", JSON.stringify(true));
    } catch (err) {
      console.warn("[AetherScope] Error guardando sesión en CaptureZoneButton:", err);
    }

    startTransition(() => {
      router.push(
        `/analyze?ra=${finalRa.toFixed(5)}&dec=${finalDec.toFixed(5)}&fov=${finalFov.toFixed(4)}`
      );
    });
  };

  const handleAssistiveZoom = () => {
    setFovPreset(TARGET_ANALYSIS_ZOOM_FOV_DEG);
  };

  return (
    <aside
      aria-label="Control de captura y análisis"
      className={cn(
        "pointer-events-auto flex select-none flex-col gap-unit-2",
        embedded ? "relative w-full sm:w-[420px]" : "fixed bottom-unit-5 right-unit-5 z-30 w-[420px]"
      )}
    >
      {/* Aviso de campo amplio */}
      {!isZoomSufficient && (
        <div className="flex items-center justify-between gap-unit-3 rounded-card border border-outline-variant bg-surface-container/90 px-unit-4 py-unit-3 backdrop-blur-md">
          <span className="flex-1 text-body-sm leading-tight text-on-surface">
            Campo muy amplio ({currentFovFormatted.rawText}). Acercá a ≤{" "}
            {thresholdFovFormatted.rawText} para analizar.
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAssistiveZoom}
            title="Aproximar cámara automáticamente"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Aproximar
          </Button>
        </div>
      )}

      {/* Panel de análisis */}
      <div className="flex flex-col gap-unit-3 rounded-card border border-outline-variant bg-surface-container/90 p-unit-4 backdrop-blur-md">
        <div className="flex items-center justify-between gap-unit-2">
          <span className="text-body-sm text-on-surface-variant">Objeto en retícula</span>
          <span className="truncate font-mono text-mono-sm text-on-surface tabular-nums">
            {isZoomSufficient ? objectLabel : `FOV > ${thresholdFovFormatted.rawText}`}
          </span>
        </div>

        <p className="text-body-sm text-on-surface-variant">
          {isZoomSufficient
            ? "Campo enfocado (≤ 2°). Listo para captura espectroscópica."
            : "Campo demasiado amplio. Acercá el mapa para capturar el sector."}
        </p>

        <Button
          type="button"
          variant={isZoomSufficient ? "primary" : "secondary"}
          size="md"
          className="w-full"
          onClick={isZoomSufficient ? handleCapture : handleAssistiveZoom}
          isLoading={isScanning}
          title={
            isZoomSufficient
              ? "Analizar e investigar sector enfocado en el Laboratorio Astrofísico"
              : "Aproximar la cámara automáticamente al sector específico"
          }
        >
          {!isScanning &&
            (isZoomSufficient ? (
              <Microscope className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            ))}
          <span className="truncate">
            {isScanning
              ? "Iniciando análisis…"
              : isZoomSufficient
              ? localMatch
                ? `Analizar ${localMatch.name}`
                : "Analizar sector"
              : "Acercar para analizar"}
          </span>
        </Button>

        <div className="flex items-center justify-between gap-unit-2 border-t border-outline-variant pt-unit-2">
          <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {coords.raHms} · {coords.decDms}
          </span>
          <span className="shrink-0 font-mono text-mono-sm text-on-surface tabular-nums">
            {currentFovFormatted.rawText}
          </span>
        </div>
      </div>
    </aside>
  );
}
