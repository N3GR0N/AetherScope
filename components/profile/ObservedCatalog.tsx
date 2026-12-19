"use client";

import Link from "next/link";
import {
  AlertCircle,
  Atom,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Layers,
  RefreshCw,
  Telescope,
  Trash2,
} from "lucide-react";
import { formatCoordinates } from "@/lib/astronomy/coordinates";
import type { MissionNote } from "@/lib/notes";
import { Badge, DataChip } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";
import type { ObservedObjectSummary } from "./types";

const PRIMARY_LINK_CLASS =
  "inline-flex h-8 max-sm:h-11 items-center justify-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-3 font-label text-label-sm text-on-primary transition-opacity duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

interface ObservedCatalogProps {
  observedObjects: ObservedObjectSummary[];
  selectedObject: ObservedObjectSummary | null;
  activeSelectedId: string | null;
  notesLoading: boolean;
  notesError: string | null;
  catalogError: string | null;
  onSelectObject: (id: string) => void;
  onRetryLoad: () => void;
  onRequestDeleteObject: (obj: ObservedObjectSummary) => void;
  onRequestDeleteNote: (note: MissionNote) => void;
}

export function ObservedCatalog({
  observedObjects,
  selectedObject,
  activeSelectedId,
  notesLoading,
  notesError,
  catalogError,
  onSelectObject,
  onRetryLoad,
  onRequestDeleteObject,
  onRequestDeleteNote,
}: ObservedCatalogProps) {
  return (
    <Card tone="low" className="flex flex-1 flex-col gap-unit-4 p-unit-4 sm:p-unit-5">
      <div className="flex flex-wrap items-center justify-between gap-unit-2 border-b border-outline-variant pb-unit-3">
        <div className="flex items-center gap-unit-2">
          <Telescope className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          <h2 className="font-title text-title-md text-on-surface">
            Catálogo personal de observaciones
          </h2>
        </div>
        <Badge variant="outline">
          {observedObjects.length} {observedObjects.length === 1 ? "objeto" : "objetos"}
        </Badge>
      </div>

      {catalogError && (
        <div
          role="alert"
          className="flex items-start gap-unit-2 rounded-control border border-error/40 bg-error/10 p-unit-3 text-body-sm text-on-surface"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{catalogError}</span>
        </div>
      )}

      {notesLoading ? (
        <div className="py-unit-12 text-center font-mono text-mono-sm text-on-surface-variant">
          Cargando bitácora de observaciones…
        </div>
      ) : notesError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-unit-3 py-unit-12 text-center"
        >
          <AlertCircle className="h-8 w-8 text-error" aria-hidden="true" />
          <div className="flex max-w-sm flex-col gap-unit-1">
            <h3 className="font-headline text-headline-md text-on-surface">
              Error al leer la bitácora
            </h3>
            <p className="text-body-sm text-on-surface-variant">{notesError}</p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={onRetryLoad}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reintentar
          </Button>
        </div>
      ) : observedObjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-unit-4 py-unit-12 text-center">
          <FileText className="h-8 w-8 text-on-surface-variant" aria-hidden="true" />
          <div className="flex max-w-sm flex-col gap-unit-1">
            <h3 className="font-headline text-headline-md text-on-surface">
              Sin objetos catalogados
            </h3>
            <p className="text-body-md text-on-surface-variant">
              Apunta el instrumental hacia un sector de interés en el Observatorio para iniciar tu
              bitácora.
            </p>
          </div>
          <Link href="/" className={PRIMARY_LINK_CLASS}>
            <Telescope className="h-3.5 w-3.5" aria-hidden="true" />
            Ir al Observatorio
          </Link>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-unit-4 md:grid-cols-12">
          <div className="flex max-h-[320px] flex-col gap-unit-2 overflow-y-auto pr-unit-1 md:col-span-4 md:max-h-[640px]">
            {observedObjects.map((obj) => {
              const isSelected = obj.id === activeSelectedId;
              const objCoords = formatCoordinates(obj.raDeg, obj.decDeg);
              return (
                <div
                  key={obj.id}
                  className={cn(
                    "flex items-start gap-unit-1 rounded-control border p-unit-1 transition-colors duration-150 ease-out",
                    isSelected
                      ? "border-outline bg-surface-container-high"
                      : "border-outline-variant bg-surface-container hover:bg-surface-container-high"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectObject(obj.id)}
                    aria-pressed={isSelected}
                    className="flex min-w-0 max-sm:min-h-11 flex-1 flex-col gap-unit-1 rounded-[6px] p-unit-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="flex items-center justify-between gap-unit-2">
                      <span className="truncate font-label text-label-md text-on-surface">
                        {obj.name}
                      </span>
                      <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {obj.notes.length}
                      </span>
                    </span>
                    <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {obj.constellation} · {objCoords.raHms} {objCoords.decDms}
                    </span>
                  </button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => onRequestDeleteObject(obj)}
                    aria-label={`Eliminar ${obj.name} y todas sus notas`}
                    title={`Eliminar "${obj.name}" y todas sus notas`}
                    className="shrink-0"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              );
            })}
          </div>

          {selectedObject && (
            <div className="flex flex-col gap-unit-4 border-t border-outline-variant pt-unit-4 md:col-span-8 md:border-t-0 md:border-l md:pl-unit-5 md:pt-0">
              <div className="flex flex-col justify-between gap-unit-3 border-b border-outline-variant pb-unit-3 sm:flex-row sm:items-start">
                <div className="flex min-w-0 flex-1 flex-col gap-unit-1">
                  <span className="truncate font-mono text-mono-sm text-on-surface-variant">
                    {selectedObject.categoryLabel}
                  </span>
                  <h3 className="break-words font-headline text-headline-md text-on-surface">
                    {selectedObject.name}
                  </h3>
                  <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {selectedObject.constellation} · {selectedObject.distance}
                  </span>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-unit-2 self-start">
                  <Link
                    href={`/analyze?ra=${selectedObject.raDeg.toFixed(5)}&dec=${selectedObject.decDeg.toFixed(5)}&fov=${selectedObject.fovDeg.toFixed(3)}`}
                    title="Abrir este sector en el laboratorio espectroscópico"
                    className={PRIMARY_LINK_CLASS}
                  >
                    <Telescope className="h-3.5 w-3.5" aria-hidden="true" />
                    Analizar
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>

                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => onRequestDeleteObject(selectedObject)}
                    title={`Eliminar "${selectedObject.name}" y todas sus notas`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Eliminar objeto
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-unit-4 sm:grid-cols-2">
                <div className="flex flex-col gap-unit-1">
                  <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    Tipo de formación
                  </span>
                  <p className="text-body-sm leading-relaxed text-on-surface">
                    {selectedObject.formation}
                  </p>
                </div>

                <div className="flex flex-col gap-unit-1">
                  <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    Dimensión y tamaño
                  </span>
                  <p className="font-mono text-mono-md text-on-surface tabular-nums">
                    {selectedObject.sizeDisplay}
                  </p>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {selectedObject.raDeg.toFixed(3)}°, {selectedObject.decDeg.toFixed(3)}°
                  </span>
                </div>

                <div className="flex flex-col gap-unit-2 border-t border-outline-variant pt-unit-3 sm:col-span-2">
                  <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                    <Atom className="h-3.5 w-3.5" aria-hidden="true" />
                    Composición química y líneas espectrales
                  </span>
                  <div className="flex flex-wrap gap-unit-1">
                    {selectedObject.detectedElements.map((el) => (
                      <DataChip key={el}>{el}</DataChip>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-unit-2 border-t border-outline-variant pt-unit-3">
                <div className="flex items-center justify-between gap-unit-2">
                  <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Notas registradas
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {selectedObject.notes.length}
                  </span>
                </div>

                <div className="flex max-h-56 flex-col divide-y divide-outline-variant overflow-y-auto pr-unit-1">
                  {selectedObject.notes.map((note) => (
                    <div
                      key={note.id}
                      className="flex items-start justify-between gap-unit-3 py-unit-3 first:pt-unit-1 last:pb-unit-1"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-unit-1">
                        <span className="flex items-center gap-unit-2 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {new Date(note.createdAt).toLocaleDateString()} ·{" "}
                          {new Date(note.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <p className="break-words text-body-sm text-on-surface">{note.body}</p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => onRequestDeleteNote(note)}
                        aria-label="Eliminar esta observación"
                        title="Eliminar esta observación"
                        className="shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
