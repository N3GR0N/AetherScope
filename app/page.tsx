"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { sanitizeCoordinateParams } from "@/lib/astronomy/coordinates";
import { SpaceProvider, useSpace } from "@/context/SpaceContext";
import SpaceCanvas from "@/components/space-canvas/SpaceCanvas";
import HeaderBar from "@/components/hud/HeaderBar";
import PrecisionCrosshair from "@/components/hud/PrecisionCrosshair";
import CoordinateOverlay from "@/components/hud/CoordinateOverlay";
import CaptureZoneButton from "@/components/hud/CaptureZoneButton";
import DossierDrawer from "@/components/dossier/DossierDrawer";
import CdsDownCard from "@/components/hud/CdsDownCard";
import CdsCheckingCard from "@/components/hud/CdsCheckingCard";
import { useCdsRecovery } from "@/lib/hooks/useCdsRecovery";

function AetherScopeMainViewport({
  initialRa,
  initialDec,
  initialFov,
}: {
  initialRa?: number;
  initialDec?: number;
  initialFov?: number;
}) {
  const space = useSpace();
  const { cdsState, lastCheckedTime } = useCdsRecovery();

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-surface select-none">
      {/* 1. HeaderBar: siempre visible */}
      <HeaderBar cdsState={cdsState} />

      {/* 2. Área Central: según estado del CDS (down, ok, checking) */}
      {cdsState === "down" ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-surface p-unit-4">
          <CdsDownCard lastCheckedTime={lastCheckedTime} />
        </div>
      ) : cdsState === "ok" ? (
        <>
          {/* Visor montado únicamente cuando CDS está operativo */}
          <SpaceCanvas
            initialRa={initialRa ?? space.currentRa}
            initialDec={initialDec ?? space.currentDec}
            initialFov={initialFov ?? space.currentFov}
          />
          {/* HUD táctico: solo visible con mapa activo */}
          <PrecisionCrosshair />
          {/* Telemetría y captura: apiladas en móvil, a los extremos en escritorio */}
          <div className="pointer-events-none absolute inset-x-unit-3 bottom-unit-3 z-30 flex flex-col gap-unit-2 sm:inset-x-unit-5 sm:bottom-unit-5 sm:flex-row sm:items-end sm:justify-between">
            <CoordinateOverlay embedded />
            <CaptureZoneButton embedded />
          </div>
        </>
      ) : (
        /* Estado 'checking': pantalla de carga táctica sin montar visor */
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-surface p-unit-4">
          <CdsCheckingCard />
        </div>
      )}

      {/* 3. Scientific Astronomical Dossier & Target Selector */}
      <DossierDrawer />
    </main>
  );
}

function AetherScopeMainContent() {
  const searchParams = useSearchParams();
  const raParam = searchParams.get("ra");
  const decParam = searchParams.get("dec");
  const fovParam = searchParams.get("fov");

  const hasParams = Boolean(raParam || decParam || fovParam);
  const sanitized = hasParams ? sanitizeCoordinateParams(raParam, decParam, fovParam) : null;

  const initialRa = sanitized ? sanitized.ra : undefined;
  const initialDec = sanitized ? sanitized.dec : undefined;
  const initialFov = sanitized ? sanitized.fov : undefined;

  return (
    <SpaceProvider
      initialRa={initialRa}
      initialDec={initialDec}
      initialFov={initialFov}
    >
      <AetherScopeMainViewport
        initialRa={initialRa}
        initialDec={initialDec}
        initialFov={initialFov}
      />
    </SpaceProvider>
  );
}

export default function AetherScopePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen flex-col items-center justify-center gap-unit-4 bg-surface">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
          <p className="font-mono text-mono-sm text-on-surface-variant">
            Calibrando instrumental espacial…
          </p>
        </div>
      }
    >
      <AetherScopeMainContent />
    </Suspense>
  );
}
