"use client";

import { useState } from "react";
import { useSpace } from "@/context/SpaceContext";
import {
  formatCoordinates,
  formatFov,
  getConstellation,
} from "@/lib/astronomy/coordinates";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface CoordinateOverlayProps {
  ra?: number;
  dec?: number;
  fov?: number;
  /** Dentro del contenedor inferior compartido: deja de posicionarse solo. */
  embedded?: boolean;
}

export default function CoordinateOverlay(props: CoordinateOverlayProps = {}) {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const space = useSpace();
  const { activeTelescope } = space;

  const ra = props.ra ?? space.currentRa;
  const dec = props.dec ?? space.currentDec;
  const fov = props.fov ?? space.currentFov;
  const coords = formatCoordinates(ra, dec);
  const fovInfo = formatFov(fov);
  const constellation = getConstellation(ra, dec);

  const fovNumber = fovInfo.value;
  const fovUnit = fovInfo.unit.toUpperCase();

  return (
    <aside
      aria-label="Telemetría J2000.0"
      className={cn(
        "pointer-events-auto flex select-none flex-col gap-unit-2",
        props.embedded ? "relative w-full sm:w-[350px]" : "fixed bottom-unit-5 left-unit-5 z-30 w-[350px]"
      )}
    >
      {/* Barra compacta móvil */}
      <button
        type="button"
        onClick={() => setIsMobileExpanded((v) => !v)}
        className="flex w-full items-center justify-between rounded-control border border-outline-variant bg-surface-container/85 px-unit-3 py-unit-2 text-left backdrop-blur-md md:hidden"
        aria-expanded={isMobileExpanded}
      >
        <span className="flex min-w-0 items-center gap-unit-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
          <span className="shrink-0 font-label text-label-sm text-on-surface">J2000.0</span>
          <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {coords.raHms} {coords.decDms}
          </span>
          <span className="shrink-0 font-mono text-mono-sm text-on-surface tabular-nums">
            {fovNumber}
            {fovUnit}
          </span>
        </span>
        <span className="ml-unit-2 flex shrink-0 items-center gap-unit-1 font-label text-label-sm text-on-surface-variant">
          {isMobileExpanded ? "Cerrar" : "Telemetría"}
          {isMobileExpanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      <div className={cn("flex-col gap-unit-2", isMobileExpanded ? "flex" : "hidden md:flex")}>
        {/* Panel de coordenadas y campo de visión */}
        <section className="flex flex-col gap-unit-3 rounded-card border border-outline-variant bg-surface-container/85 p-unit-4 backdrop-blur-md">
          <div className="flex items-baseline justify-between gap-unit-4 border-b border-outline-variant pb-unit-2">
            <span className="font-label text-label-sm text-on-surface-variant">Época J2000.0</span>
            <span className="truncate font-label text-label-md text-on-surface">{constellation}</span>
          </div>

          <div className="grid grid-cols-2 gap-unit-4">
            <div className="flex flex-col gap-unit-1">
              <span className="text-body-sm text-on-surface-variant">Ascensión recta</span>
              <span className="font-mono text-mono-md text-on-surface tabular-nums">
                {coords.raHms}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {coords.raDegrees}
              </span>
            </div>
            <div className="flex flex-col gap-unit-1">
              <span className="text-body-sm text-on-surface-variant">Declinación</span>
              <span className="font-mono text-mono-md text-on-surface tabular-nums">
                {coords.decDms}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {coords.decDegrees}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-outline-variant pt-unit-2">
            <span className="text-body-sm text-on-surface-variant">Campo de visión (FOV)</span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {fovNumber} {fovUnit}
            </span>
          </div>
        </section>

        {/* Tarjeta del telescopio activo */}
        <article className="hidden w-full flex-col gap-unit-2 rounded-card border border-outline-variant bg-surface-container/85 p-unit-4 backdrop-blur-md sm:flex sm:w-64">
          <div className="flex items-baseline justify-between gap-unit-2">
            <h2 className="font-title text-title-md text-on-surface">Telescopio activo</h2>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {activeTelescope.altitudeInfo.split(" ")[0]}
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant">
            {activeTelescope.name} · {activeTelescope.orbitType}
          </p>
        </article>
      </div>
    </aside>
  );
}
