"use client";

import { useSpace } from "@/context/SpaceContext";
import { COSMIC_TARGETS, type CosmicTarget } from "@/lib/astronomy/targets";
import {
  X,
  Compass,
  Atom,
  ArrowRight,
  Crosshair,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge, DataChip } from "@/components/ui/Badge";

const CATEGORY_LABELS: Record<CosmicTarget["category"], { title: string }> = {
  nebula: { title: "Nebulosa de emisión" },
  galaxy: { title: "Galaxia espiral" },
  "deep-field": { title: "Campo profundo / lente" },
  "black-hole": { title: "Núcleo galáctico" },
};

export default function DossierDrawer() {
  const {
    currentMode,
    selectedTarget,
    isCatalogOpen,
    navigateToTarget,
    returnToFreeFlight,
    setCatalogOpen,
  } = useSpace();

  if (currentMode === "observatory" && !isCatalogOpen) {
    return null;
  }

  return (
    <>
      {/* ─── 1. Catálogo curado de objetos ─── */}
      <Modal
        isOpen={isCatalogOpen}
        onClose={() => setCatalogOpen(false)}
        title="Catálogo de objetos curados"
        eyebrow={`${COSMIC_TARGETS.length} regiones de referencia`}
        size="xl"
        ariaLabel="Catálogo de objetos curados"
        headerAccessory={
          <Badge variant="outline" className="hidden sm:inline-flex">
            Aladin Lite v3
          </Badge>
        }
      >
        <p className="mb-unit-4 text-body-md text-on-surface-variant">
          Regiones calibradas para inspección multiespectral inmediata.
        </p>

        <div className="grid grid-cols-1 gap-unit-4 md:grid-cols-2 lg:grid-cols-3">
          {COSMIC_TARGETS.map((target) => {
            const isSelected = selectedTarget?.id === target.id;
            const cat = CATEGORY_LABELS[target.category];

            return (
              <Card
                key={target.id}
                tone="low"
                className="flex flex-col justify-between gap-unit-4 p-unit-4"
              >
                <div className="flex flex-col gap-unit-3">
                  <div>
                    <h3 className="font-title text-title-md text-on-surface">
                      {target.name}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant">
                      {cat.title} · {target.constellation}
                    </p>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-outline-variant pt-unit-2">
                    <span className="text-body-sm text-on-surface-variant">Distancia</span>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {target.distance}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-unit-1">
                    {target.spectroscopy.detectedElements.slice(0, 4).map((elem) => (
                      <DataChip key={elem}>{elem}</DataChip>
                    ))}
                  </div>
                </div>

                <Button
                  type="button"
                  variant={isSelected ? "secondary" : "primary"}
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    navigateToTarget(target);
                    setCatalogOpen(false);
                  }}
                >
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                  {isSelected ? "Objetivo fijado" : "Fijar objetivo"}
                </Button>
              </Card>
            );
          })}
        </div>
      </Modal>

      {/* ─── 2. Dossier de objetivo cósmico ─── */}
      {currentMode === "dossier" && selectedTarget && !isCatalogOpen && (
        <aside
          aria-labelledby="dossier-title"
          className="fixed inset-x-0 bottom-0 z-40 flex max-h-[85vh] w-full flex-col gap-unit-5 overflow-hidden rounded-t-dialog border border-outline-variant bg-surface-container/90 p-unit-5 backdrop-blur-md sm:inset-x-auto sm:bottom-auto sm:right-unit-5 sm:top-unit-5 sm:max-h-[calc(100vh-40px)] sm:w-[420px] sm:rounded-card"
        >
          <header className="flex items-start justify-between gap-unit-4 border-b border-outline-variant pb-unit-4">
            <div className="flex flex-col gap-unit-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">
                {CATEGORY_LABELS[selectedTarget.category].title} · {selectedTarget.constellation}
              </span>
              <h2 id="dossier-title" className="font-headline text-headline-lg text-on-surface">
                {selectedTarget.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={returnToFreeFlight}
              aria-label="Cerrar dossier"
              className="inline-flex h-8 w-8 max-sm:h-11 max-sm:w-11 shrink-0 items-center justify-center rounded-control border border-outline-variant bg-surface-container-high text-on-surface-variant transition-colors duration-150 ease-out hover:text-on-surface"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </header>

          <div className="flex flex-col gap-unit-5 overflow-y-auto">
            {/* Métricas clave */}
            <div className="grid grid-cols-3 gap-unit-3">
              <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container-low p-unit-3">
                <span className="text-body-sm text-on-surface-variant">Distancia</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {selectedTarget.distance}
                </span>
              </div>
              <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container-low p-unit-3">
                <span className="text-body-sm text-on-surface-variant">Redshift</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {selectedTarget.redshift || "z = 0.000"}
                </span>
              </div>
              <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container-low p-unit-3">
                <span className="text-body-sm text-on-surface-variant">Sensor líder</span>
                <span className="font-mono text-mono-md text-on-surface">
                  {selectedTarget.spectroscopy.primarySensor}
                </span>
              </div>
            </div>

            {/* Descripción científica */}
            <section className="flex flex-col gap-unit-2">
              <h3 className="font-title text-title-md text-on-surface">Descripción científica</h3>
              <p className="text-body-md text-pretty text-on-surface-variant">
                {selectedTarget.description}
              </p>
            </section>

            {/* Firmas espectroscópicas */}
            <section className="flex flex-col gap-unit-3">
              <h3 className="flex items-center gap-unit-2 font-title text-title-md text-on-surface">
                <Atom className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                Firmas espectroscópicas
              </h3>
              <div className="flex flex-col gap-unit-2">
                {selectedTarget.spectroscopy.detectedElements.map((elem) => (
                  <div
                    key={elem}
                    className="flex items-center justify-between gap-unit-3 rounded-control border border-outline-variant bg-surface-container-low px-unit-3 py-unit-2"
                  >
                    <span className="font-mono text-mono-md text-on-surface">{elem}</span>
                    <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant">
                      Detectada
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <footer className="flex flex-col gap-unit-2 border-t border-outline-variant pt-unit-4">
            <Button
              type="button"
              variant="primary"
              onClick={() => setCatalogOpen(true)}
              className="w-full"
            >
              <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
              Explorar otros objetos
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={returnToFreeFlight}
              className="w-full"
            >
              <ArrowRight className="h-[18px] w-[18px] rotate-180" aria-hidden="true" />
              Volver al observatorio
            </Button>
          </footer>
        </aside>
      )}
    </>
  );
}
