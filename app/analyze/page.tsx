"use client";

import { Suspense, useState, useMemo, useEffect, useTransition, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import SpaceCanvas from "@/components/space-canvas/SpaceCanvas.client";
import { SpaceProvider } from "@/context/SpaceContext";
import PrecisionCrosshair from "@/components/hud/PrecisionCrosshair";
import {
  identifyCelestialCapture,
  matchLocalDossierCapture,
  clearCrossMatchCache,
  type CaptureMatch,
  type Candidate,
  type MatchedCelestialObject,
} from "@/lib/astronomy/crossmatch";
import { useCdsRecovery } from "@/lib/hooks/useCdsRecovery";
import type { Capture } from "@/lib/astronomy/footprint";
import {
  LABORATORY_SPECTRAL_FILTERS,
  spectralFilterToSurvey,
  runAstrophysicalAnalysis,
  type SpectralFilterOption,
} from "@/lib/astronomy/analysis";
import Link from "next/link";
import { formatCoordinates, formatFov, getConstellation, sanitizeCoordinateParams } from "@/lib/astronomy/coordinates";
import { getNotesRepository, type MissionNote } from "@/lib/notes";
import { useAuth } from "@/components/auth/AuthProvider";
import { getDisplayName } from "@/lib/auth/displayName";
import AuthModal from "@/components/auth/AuthModal";
import CdsDownCard from "@/components/hud/CdsDownCard";
import CdsCheckingCard from "@/components/hud/CdsCheckingCard";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { useIsMounted } from "@/lib/hooks/useIsMounted";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils/cn";
import {
  ArrowLeft,
  Bookmark,
  Loader2,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  User,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";

/** Etiquetas cortas de presentación para el selector de capas. */
const FILTER_SHORT_LABELS: Record<string, string> = {
  dss2: "Óptico DSS2",
  jwst: "JWST NIRCam",
  allwise: "AllWISE",
  chandra: "Chandra",
  gaia: "Gaia DR3",
};

function LaboratoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Read angular coordinates and field of view with high precision
  const rawRa = searchParams.get("ra");
  const rawDec = searchParams.get("dec");
  const rawFov = searchParams.get("fov");

  const { ra: raParam, dec: decParam, fov: fovParam } = sanitizeCoordinateParams(
    rawRa,
    rawDec,
    rawFov
  );

  // Clave única del objeto/sector observado
  const currentCoordKey = `${raParam.toFixed(5)},${decParam.toFixed(5)}`;

  // Captura geométrica actual
  const currentCapture: Capture = useMemo(
    () => ({
      raDeg: raParam,
      decDeg: decParam,
      radiusDeg: fovParam / 2,
    }),
    [raParam, decParam, fovParam]
  );

  // Hook canónico de montaje de cliente para evitar discrepancias de hidratación SSR
  const isMounted = useIsMounted();

  // Estado del panel lateral (abierto por defecto en escritorio)
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Estado del detalle químico extendido (cerrado por defecto para progressive disclosure)
  const [showFullChemistry, setShowFullChemistry] = useState<boolean>(false);

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem("aetherscope_lab_panel_open", JSON.stringify(next));
      } catch (err) {
        console.warn("[AetherScope] Error guardando estado de panel:", err);
      }
      return next;
    });
  };

  // Progressive Disclosure: "Ver más detalles astrométricos" de la ficha general
  const [showFullDossier, setShowFullDossier] = useState(false);

  const toggleChemistry = () => {
    setShowFullChemistry((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(`aetherscope_chem_open_${currentCoordKey}`, JSON.stringify(next));
      } catch (err) {
        console.warn("[AetherScope] Error guardando estado de detalle químico:", err);
      }
      return next;
    });
  };

  // Single-select spectral filter state
  const [activeFilter, setActiveFilter] = useState<SpectralFilterOption>(
    LABORATORY_SPECTRAL_FILTERS[0] // DSS2 Optical visible
  );

  // Filter processing feedback states
  const [, startTransition] = useTransition();
  const [processingFilterId, setProcessingFilterId] = useState<string | null>(null);
  const [isProcessingFilter, setIsProcessingFilter] = useState<boolean>(false);

  // Target identification state mediante motor de Footprint (A3 / A4)
  const [matchState, setMatchState] = useState<{
    match: CaptureMatch | null;
    loading: boolean;
    queryKey: string;
  }>(() => {
    const local = matchLocalDossierCapture({
      raDeg: raParam,
      decDeg: decParam,
      radiusDeg: fovParam / 2,
    });
    if (local.state !== "none") {
      return {
        match: local,
        loading: false,
        queryKey: currentCoordKey,
      };
    }
    return {
      match: null,
      loading: true,
      queryKey: currentCoordKey,
    };
  });

  // Selección manual de candidato desde el cono cuando state es 'none'
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [prevCoordKey, setPrevCoordKey] = useState(currentCoordKey);
  const [crossMatchVersion, setCrossMatchVersion] = useState<number>(0);

  // Al recuperarse el CDS, limpiar caché y relanzar crossmatch automáticamente
  const { cdsState, lastCheckedTime } = useCdsRecovery({
    onRecovered: () => {
      console.info("[AetherScope] CDS recuperado. Relanzando crossmatch en /analyze...");
      clearCrossMatchCache();
      setCrossMatchVersion((v) => v + 1);
    },
  });

  // Resetear candidato manual si cambian las coordenadas (patrón oficial de React sin efecto)
  if (prevCoordKey !== currentCoordKey) {
    setPrevCoordKey(currentCoordKey);
    setSelectedCandidate(null);
  }

  // Ejecutar cross-match híbrido con clasificación por extensión angular
  useEffect(() => {
    let cancelled = false;

    const runCrossMatch = async () => {
      try {
        const result = await identifyCelestialCapture(currentCapture);
        if (!cancelled) {
          setMatchState({
            match: result,
            loading: false,
            queryKey: currentCoordKey,
          });
        }
      } catch (err) {
        console.warn("[AetherScope] Error en cross-match híbrido:", err);
        if (!cancelled) {
          setMatchState({
            match: {
              state: "none",
              separationDeg: Infinity,
              normalizedRadius: Infinity,
              partial: false,
              candidates: [],
              source: "none",
            },
            loading: false,
            queryKey: currentCoordKey,
          });
        }
      }
    };

    void runCrossMatch();

    return () => {
      cancelled = true;
    };
  }, [currentCapture, currentCoordKey, crossMatchVersion]);

  const isIdentifying = matchState.loading || matchState.queryKey !== currentCoordKey;
  const currentMatch = matchState.match;

  // Estado activo de correspondencia espacial ('inside' | 'edge' | 'none')
  const activeState = selectedCandidate ? "inside" : (currentMatch?.state ?? "none");
  const isPartial = activeState === "edge" || (currentMatch?.partial ?? false);

  // Objeto resuelto
  const identifiedTarget: MatchedCelestialObject | null = useMemo(() => {
    if (selectedCandidate) {
      return {
        id: selectedCandidate.id,
        name: selectedCandidate.name,
        designation: selectedCandidate.designation,
        objectType: selectedCandidate.objectType,
        ra: selectedCandidate.raDeg,
        dec: selectedCandidate.decDeg,
        distanceLy: selectedCandidate.distanceLy,
        constellation: getConstellation(selectedCandidate.raDeg, selectedCandidate.decDeg),
        description:
          selectedCandidate.description ||
          "Objeto seleccionado manualmente desde los candidatos del cono de búsqueda.",
        spectralFeatures: ["Selección manual de candidato en cono", "Astrometría ICRS"],
        majorDiameterArcmin: selectedCandidate.majorDiameterArcmin,
        minorDiameterArcmin: selectedCandidate.minorDiameterArcmin,
        positionAngleDeg: selectedCandidate.positionAngleDeg,
        sizeSource: selectedCandidate.sizeSource,
        source: selectedCandidate.source === "dossier" ? "local_dossier" : "simbad_api",
      };
    }
    if (currentMatch?.object && (currentMatch.state === "inside" || currentMatch.state === "edge")) {
      return currentMatch.object;
    }
    return null;
  }, [selectedCandidate, currentMatch]);

  // Si state es 'none', NO ejecutar la inferencia atribuida a un objeto (pasa null)
  const targetForAnalysis = activeState === "none" ? null : identifiedTarget;

  // Run dynamic chemical/physical analysis based on active filter & identified target
  const activeFilterIds = useMemo(() => [activeFilter.id], [activeFilter]);

  const analysis = useMemo(
    () => runAstrophysicalAnalysis(activeFilterIds, targetForAnalysis, 1),
    [activeFilterIds, targetForAnalysis]
  );

  const coords = formatCoordinates(raParam, decParam);
  const fovInfo = formatFov(fovParam);
  const constellation = identifiedTarget?.constellation || getConstellation(raParam, decParam);

  // Return to free explorer preserving exact coordinates
  const handleReturnToExplorer = () => {
    router.push(`/?ra=${raParam.toFixed(5)}&dec=${decParam.toFixed(5)}&fov=${fovParam.toFixed(4)}`);
  };

  const handleApplyFilter = (filter: SpectralFilterOption) => {
    if (processingFilterId || activeFilter.id === filter.id) return;

    setProcessingFilterId(filter.id);
    setIsProcessingFilter(true);

    startTransition(() => {
      setActiveFilter(filter);

      setTimeout(() => {
        setIsProcessingFilter(false);
        setTimeout(() => {
          setProcessingFilterId(null);
        }, 300);
      }, 200);
    });
  };

  // Partial-coverage surveys (JWST, Chandra) keep full-sky DSS2 underneath internally
  const isPartialCoverageFilter = activeFilter.id === "jwst" || activeFilter.id === "chandra";

  const primarySurveyProp = useMemo(
    () =>
      spectralFilterToSurvey(
        isPartialCoverageFilter ? LABORATORY_SPECTRAL_FILTERS[0] : activeFilter
      ),
    [activeFilter, isPartialCoverageFilter]
  );

  const secondarySurveyProp = useMemo(
    () => (isPartialCoverageFilter ? spectralFilterToSurvey(activeFilter) : undefined),
    [activeFilter, isPartialCoverageFilter]
  );

  const overlayBlendOpacity = isPartialCoverageFilter ? 1 : 0;

  // ─── PARTE B: BITÁCORA DE MISIÓN DESACOPLADA ───
  const { user } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const isSupabaseBackend = process.env.NEXT_PUBLIC_NOTES_BACKEND === "supabase";
  const notesRepo = useMemo(() => getNotesRepository(), []);
  const [missionNotes, setMissionNotes] = useState<MissionNote[]>([]);
  const [notesRefreshKey, setNotesRefreshKey] = useState(0);
  const [newNoteBody, setNewNoteBody] = useState<string>("");
  const [noteSaved, setNoteSaved] = useState<boolean>(false);
  const [noteSaving, setNoteSaving] = useState<boolean>(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  // Carga reactiva de notas para la captura actual
  useEffect(() => {
    let active = true;
    if (!currentMatch) return;

    notesRepo
      .listForCapture(currentCapture, currentMatch)
      .then((list) => {
        if (active) {
          setMissionNotes(list);
        }
      })
      .catch((err: unknown) => {
        console.warn("[AetherScope] Error cargando notas de bitácora:", err);
      });

    // Sincronización entre pestañas en tiempo real mediante evento "storage"
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "aetherscope:notes:v1") {
        setNotesRefreshKey((k) => k + 1);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      active = false;
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [notesRepo, currentCapture, currentMatch, notesRefreshKey, user]);

  const handleSaveNote = async () => {
    if (!newNoteBody.trim() || noteSaving) return;
    setNotesError(null);

    if (isSupabaseBackend && !user) {
      setNotesError("DEBES INICIAR SESIÓN CON TU CUENTA DE OPERADOR PARA GUARDAR NOTAS EN LA BASE DE DATOS.");
      setAuthModalOpen(true);
      return;
    }

    setNoteSaving(true);
    try {
      await notesRepo.create({
        objectId: identifiedTarget?.id || null,
        objectName:
          identifiedTarget?.name || (activeState === "none" ? "Sector de Cielo Profundo" : null),
        raDeg: raParam,
        decDeg: decParam,
        radiusDeg: fovParam / 2,
        body: newNoteBody,
      });

      setNewNoteBody("");
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2500);
      setNotesRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error guardando observación";
      setNotesError(message);
    } finally {
      setNoteSaving(false);
    }
  };

  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    type: "note" | "all";
    title: string;
    description: string;
    targetName?: string;
    noteId?: string;
    isProcessing?: boolean;
  }>({
    isOpen: false,
    type: "note",
    title: "",
    description: "",
  });

  const requestDeleteNote = (note: MissionNote) => {
    const snippet = note.body.length > 55 ? `${note.body.slice(0, 55)}...` : note.body;
    setDeleteModalState({
      isOpen: true,
      type: "note",
      title: "Eliminar observación",
      description: "¿Deseas eliminar permanentemente esta observación de tu bitácora?",
      targetName: `"${snippet}"`,
      noteId: note.id,
      isProcessing: false,
    });
  };

  const requestDeleteAllCaptureNotes = () => {
    if (!missionNotes.length) return;
    const name = currentMatch?.object?.name || "este sector astronómico";
    setDeleteModalState({
      isOpen: true,
      type: "all",
      title: "Eliminar observaciones del sector",
      description: `¿Confirmas la eliminación definitiva de las ${missionNotes.length} observaciones registradas en ${name}?`,
      targetName: name,
      isProcessing: false,
    });
  };

  const handleConfirmDelete = async () => {
    setDeleteModalState((s) => ({ ...s, isProcessing: true }));
    try {
      if (deleteModalState.type === "note" && deleteModalState.noteId) {
        await notesRepo.remove(deleteModalState.noteId);
      } else if (deleteModalState.type === "all" && missionNotes.length) {
        await notesRepo.removeMany(missionNotes.map((n) => n.id));
      }
      setNotesRefreshKey((k) => k + 1);
      setDeleteModalState((s) => ({ ...s, isOpen: false, isProcessing: false }));
    } catch (err: unknown) {
      console.warn("[AetherScope] Error eliminando notas:", err);
      setDeleteModalState((s) => ({ ...s, isProcessing: false }));
    }
  };

  const handleExportNotes = async () => {
    try {
      const json = await notesRepo.exportAll();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aetherscope-bitacora-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn("[AetherScope] Error exportando bitácora:", err);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotesError(null);

    try {
      const text = await file.text();
      const result = await notesRepo.importAll(text);
      setNotesRefreshKey((k) => k + 1);
      alert(`Importación completada: ${result.importedCount} notas importadas, ${result.skippedCount} omitidas/existentes.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error importando notas";
      setNotesError(message);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Temperature extraction
  const tempNumbers = analysis.estimatedTemperature.match(/\d+[\.,]?\d*/g) || ["3.000", "8.500"];
  const minTemp = tempNumbers[0] || "3.000";
  const maxTemp = tempNumbers[1] || "8.500";

  // Average confidence calculation for circular gauge
  const averageConfidence = Math.round(
    analysis.detectedElements.reduce((acc, el) => acc + el.confidencePct, 0) /
      (analysis.detectedElements.length || 1)
  );

  // Formateo y extracción científica de distancia
  const distanceInfo = useMemo(() => {
    // 1. Campo sin objeto identificado (fondo cósmico verdadero)
    if (!identifiedTarget) {
      return {
        value: "FONDO",
        unit: "/ CÓSMICO PROFUNDO",
        isKnown: false,
        isUnreliable: false,
        fullText: "FONDO CÓSMICO",
      };
    }

    // 2. Objeto identificado pero sin medición de paralaje o distancia en CDS
    if (!identifiedTarget.distanceLy) {
      return {
        value: "NO CALCULABLE",
        unit: "/ MEDICIÓN NO ACOTADA",
        isKnown: false,
        isUnreliable: true,
        fullText: "NO CALCULABLE DE FORMA FIABLE",
      };
    }

    // 3. Objeto con distancia conocida o calculada por paralaje trigonométrico
    const raw = identifiedTarget.distanceLy;
    const isMillions = raw.toLowerCase().includes("millon") || raw.toLowerCase().includes("millón");
    const numMatch = raw.match(/[\d]+([.,][\d]+)?/);
    const num = numMatch ? numMatch[0] : "";

    if (!num) {
      return {
        value: "NO CALCULABLE",
        unit: "/ MEDICIÓN NO ACOTADA",
        isKnown: false,
        isUnreliable: true,
        fullText: raw || "NO CALCULABLE DE FORMA FIABLE",
      };
    }

    return {
      value: num,
      unit: isMillions ? "/ MILLONES A.L." : "/ AÑOS LUZ",
      isKnown: true,
      isUnreliable: false,
      fullText: raw,
    };
  }, [identifiedTarget]);

  // ─── Etiquetas de estado derivadas (solo presentación) ───
  const stateLabel =
    activeState === "unavailable"
      ? "Sin datos SIMBAD"
      : activeState === "edge"
      ? `Borde de ${identifiedTarget?.name ?? "objeto"}`
      : activeState === "inside"
      ? "Objeto registrado"
      : "Campo sin objeto";

  const stateStatus: "success" | "error" | "neutral" =
    activeState === "inside" ? "success" : activeState === "unavailable" ? "error" : "neutral";

  const headingName =
    activeState === "unavailable"
      ? "SIMBAD no disponible"
      : activeState === "none"
      ? "Campo sin objeto catalogado"
      : identifiedTarget?.name || "Sector cósmico";

  const headingDescription =
    identifiedTarget?.description ||
    (activeState === "none"
      ? "Sector de cielo profundo sin singularidad catalogada dentro de su extensión angular. El campo corresponde a radiación difusa y estrellas no resueltas."
      : null);

  const catalogSourceLabel =
    identifiedTarget?.source === "local_dossier"
      ? "Dossier local"
      : identifiedTarget?.source === "simbad_api"
      ? "SIMBAD · CDS"
      : "Campo abierto";

  const radiationActiveCount =
    analysis.radiationFieldIntensity === "Extrema"
      ? 5
      : analysis.radiationFieldIntensity === "Alta"
      ? 4
      : analysis.radiationFieldIntensity === "Moderada"
      ? 3
      : 1;

  const visibleElements = showFullChemistry
    ? analysis.detectedElements
    : analysis.detectedElements.slice(0, 4);

  const identityChip =
    isMounted && user ? (
      <Link
        href="/profile"
        title={`Operador: ${user.email} (Ir a tu perfil)`}
        className="inline-flex h-9 max-sm:h-11 min-w-0 items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container/85 px-unit-3 text-on-surface backdrop-blur-md transition-colors duration-150 ease-out hover:bg-surface-container-high"
      >
        <User className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
        <span className="max-w-[80px] truncate font-label text-label-md sm:max-w-[120px]">
          {getDisplayName(user)}
        </span>
      </Link>
    ) : (
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setAuthModalOpen(true)}
        title="Iniciar sesión o registrarse"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-on-surface-variant" aria-hidden="true" />
        Acceso
      </Button>
    );

  return (
    <main className="relative h-screen w-screen select-none overflow-hidden bg-surface text-on-surface">
      {/* ─── Visor: mapa fijo sobre las coordenadas capturadas ─── */}
      <div className="absolute inset-0">
        {cdsState === "down" ? (
          <div className="flex h-full items-center justify-center bg-surface p-unit-4">
            <CdsDownCard lastCheckedTime={lastCheckedTime} />
          </div>
        ) : cdsState === "checking" ? (
          <div className="flex h-full items-center justify-center bg-surface p-unit-4">
            <CdsCheckingCard />
          </div>
        ) : (
          <>
            <SpaceCanvas
              containerId="aladin-analyze-div"
              initialRa={raParam}
              initialDec={decParam}
              initialFov={fovParam}
              primarySurvey={primarySurveyProp}
              secondarySurvey={secondarySurveyProp}
              blendOpacity={overlayBlendOpacity}
              interactive={false}
            />
            <PrecisionCrosshair visible={true} fov={fovParam} variant="compact" label="Centro de captura" />
          </>
        )}
      </div>

      {/* ─── Cabecera flotante ─── */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-unit-3 p-unit-3 sm:p-unit-5">
        <div className="pointer-events-auto flex min-w-0 items-center gap-unit-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleReturnToExplorer}
            title="Volver al lienzo de exploración libre preservando las coordenadas"
            className="bg-surface-container/85 backdrop-blur-md"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Observatorio
          </Button>

          <div className="hidden items-center gap-unit-3 rounded-control border border-outline-variant bg-surface-container/85 px-unit-4 py-unit-2 backdrop-blur-md md:flex">
            <span className="font-mono text-mono-sm text-on-surface-variant">/analyze</span>
            <span className="font-label text-label-md text-on-surface">Laboratorio espectroscópico</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-unit-2">
          {identityChip}
          {!isSidebarOpen && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={toggleSidebar}
              aria-expanded={isSidebarOpen}
              aria-controls="laboratory-analysis-panel"
              title="Mostrar panel de análisis"
              className="bg-surface-container/85 backdrop-blur-md"
            >
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Mostrar panel</span>
            </Button>
          )}
        </div>
      </header>

      {/* ─── Selector de capas espectrales ─── */}
      {cdsState === "ok" && (
        <section
          aria-label="Selector de banda espectral"
          className="pointer-events-none absolute inset-x-unit-3 bottom-unit-3 z-30 flex flex-col items-start gap-unit-2 sm:inset-x-auto sm:bottom-unit-5 sm:left-unit-5 sm:max-w-[560px]"
        >
          <div
            role="radiogroup"
            aria-label="Capas espectrales"
            className="pointer-events-auto inline-flex max-w-full flex-wrap items-center gap-unit-1 rounded-control border border-outline-variant bg-surface-container/90 p-unit-1 backdrop-blur-md"
          >
            {LABORATORY_SPECTRAL_FILTERS.map((filter) => {
              const isActive = activeFilter.id === filter.id;
              const isBeingProcessed = processingFilterId === filter.id;

              return (
                <button
                  key={filter.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  disabled={isProcessingFilter}
                  onClick={() => handleApplyFilter(filter)}
                  className={cn(
                    "rounded-[6px] px-unit-3 py-unit-1 font-label text-label-sm whitespace-nowrap transition-colors duration-150 ease-out",
                    isActive
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface",
                    isBeingProcessed && "bg-surface-container-highest text-on-surface opacity-70",
                    "disabled:cursor-not-allowed"
                  )}
                >
                  {FILTER_SHORT_LABELS[filter.id] ?? filter.shortLabel}
                </button>
              );
            })}
          </div>

          <span className="pointer-events-auto self-start rounded-control border border-outline-variant bg-surface-container/80 px-unit-2 py-unit-1 font-mono text-mono-sm text-on-surface-variant backdrop-blur-md tabular-nums">
            Sector fijo · AR {coords.raHms} · Dec {coords.decDms} · {fovInfo.rawText}
          </span>
        </section>
      )}

      {/* ─── Panel lateral de análisis ─── */}
      <aside
        id="laboratory-analysis-panel"
        aria-label="Panel de análisis espectroscópico"
        aria-hidden={!isSidebarOpen}
        className={cn(
          "fixed inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-surface",
          "md:absolute md:inset-auto md:bottom-unit-5 md:right-unit-5 md:top-[76px] md:z-30 md:h-auto md:w-[520px]",
          "md:rounded-card md:border md:border-outline-variant md:bg-surface-container/90 md:backdrop-blur-md",
          isSidebarOpen ? "surface-enter" : "hidden"
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-unit-3 border-b border-outline-variant p-unit-3 sm:p-unit-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            aria-expanded={isSidebarOpen}
            aria-controls="laboratory-analysis-panel"
            className="md:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al visor
          </Button>

          <span className="hidden font-mono text-mono-sm text-on-surface-variant md:inline">
            Panel de análisis
          </span>

          <div className="flex items-center gap-unit-2">
            <span className="md:hidden">{identityChip}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={toggleSidebar}
              aria-expanded={isSidebarOpen}
              aria-controls="laboratory-analysis-panel"
              title="Ocultar panel"
              className="hidden md:inline-flex"
            >
              <PanelRightClose className="h-4 w-4" aria-hidden="true" />
              Ocultar panel
            </Button>
          </div>
        </header>

        <div className="scrollbar-none flex-1 overflow-y-auto p-unit-3 sm:p-unit-4">
          <div className="flex flex-col gap-unit-3">
            {/* ── Identificación celeste ── */}
            <Card tone="low" className="flex flex-col gap-unit-3 p-unit-4">
              <div className="flex items-center justify-between gap-unit-3">
                {isIdentifying ? (
                  <Badge status="neutral">Identificando</Badge>
                ) : (
                  <Badge status={stateStatus}>{stateLabel}</Badge>
                )}
                <span className="truncate font-mono text-mono-sm text-on-surface-variant">
                  {constellation}
                </span>
              </div>

              {isIdentifying ? (
                <div className="flex items-center gap-unit-2 py-unit-4 text-body-sm text-on-surface-variant">
                  <Loader2 className="h-4 w-4 animate-spin text-on-surface" aria-hidden="true" />
                  <span>Clasificando extensión angular…</span>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-unit-1">
                    <h1 className="font-headline text-headline-lg text-on-surface">{headingName}</h1>
                    {identifiedTarget?.objectType && (
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {identifiedTarget.objectType}
                      </span>
                    )}
                    {headingDescription && (
                      <p className="mt-unit-1 text-body-sm text-on-surface-variant">
                        {headingDescription}
                      </p>
                    )}
                  </div>

                  {currentMatch?.simbadUnavailable && (
                    <div className="flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high px-unit-3 py-unit-2 text-body-sm text-on-surface">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-error" aria-hidden="true" />
                      <span>SIMBAD no disponible: mostrando solo el catálogo local.</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-unit-3 border-t border-outline-variant pt-unit-3">
                    <div className="flex min-w-0 flex-col gap-unit-1">
                      <span className="text-body-sm text-on-surface-variant">Distancia</span>
                      <span
                        className="truncate font-mono text-mono-md text-on-surface tabular-nums"
                        title={distanceInfo.fullText}
                      >
                        {distanceInfo.fullText}
                      </span>
                    </div>
                    <div className="flex flex-col gap-unit-1">
                      <span className="text-body-sm text-on-surface-variant">Confianza promedio</span>
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
                        {averageConfidence}%
                      </span>
                    </div>
                  </div>

                  {distanceInfo.isUnreliable && (
                    <p className="text-body-sm text-on-surface-variant">
                      Sin paralaje trigonométrico suficiente en CDS / Gaia para acotar la distancia de
                      forma fiable.
                    </p>
                  )}

                  {/* Candidatos cercanos cuando el campo está sin objeto */}
                  {activeState === "none" &&
                    currentMatch?.candidates &&
                    currentMatch.candidates.length > 0 && (
                      <div className="flex flex-col gap-unit-2 border-t border-outline-variant pt-unit-3">
                        <span className="text-body-sm text-on-surface-variant">
                          Candidatos cercanos en el cono
                        </span>
                        <div className="flex flex-col gap-unit-2">
                          {currentMatch.candidates.slice(0, 5).map((cand) => (
                            <button
                              key={cand.id || cand.name}
                              type="button"
                              onClick={() => setSelectedCandidate(cand)}
                              className="flex w-full items-center justify-between gap-unit-3 rounded-control border border-outline-variant bg-surface-container px-unit-3 py-unit-2 text-left transition-colors duration-150 ease-out hover:bg-surface-container-high"
                            >
                              <span className="flex min-w-0 flex-col">
                                <span className="truncate font-title text-title-md text-on-surface">
                                  {cand.name}
                                </span>
                                <span className="truncate text-body-sm text-on-surface-variant">
                                  {cand.objectType}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                                {(cand.separationDeg * 60).toFixed(1)}&apos;
                              </span>
                            </button>
                          ))}
                        </div>
                        {selectedCandidate && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedCandidate(null)}
                            className="self-start"
                          >
                            Restablecer a detección automática
                          </Button>
                        )}
                      </div>
                    )}

                  {/* Detalles astrométricos (progressive disclosure) */}
                  <div className="border-t border-outline-variant pt-unit-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowFullDossier((v) => !v)}
                      aria-expanded={showFullDossier}
                      className="w-full justify-between"
                    >
                      Detalles astrométricos
                      {showFullDossier ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>

                    {showFullDossier && (
                      <div className="flex flex-col gap-unit-2 pt-unit-2">
                        <div className="grid grid-cols-2 gap-unit-2">
                          <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container p-unit-2">
                            <span className="text-body-sm text-on-surface-variant">RA J2000</span>
                            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                              {coords.raHms}
                            </span>
                          </div>
                          <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container p-unit-2">
                            <span className="text-body-sm text-on-surface-variant">Dec J2000</span>
                            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                              {coords.decDms}
                            </span>
                          </div>
                        </div>

                        {identifiedTarget?.majorDiameterArcmin && (
                          <div className="flex flex-col gap-unit-1 rounded-control border border-outline-variant bg-surface-container p-unit-2">
                            <span className="text-body-sm text-on-surface-variant">
                              Dimensiones angulares
                            </span>
                            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                              {identifiedTarget.majorDiameterArcmin.toFixed(1)}&apos; ×{" "}
                              {(identifiedTarget.minorDiameterArcmin ??
                                identifiedTarget.majorDiameterArcmin
                              ).toFixed(1)}
                              &apos;
                              {identifiedTarget.positionAngleDeg
                                ? ` (PA ${identifiedTarget.positionAngleDeg}°)`
                                : ""}
                            </span>
                            {identifiedTarget.sizeSource && (
                              <span className="text-body-sm text-on-surface-variant">
                                Tamaño: {identifiedTarget.sizeSource}
                              </span>
                            )}
                          </div>
                        )}

                        {identifiedTarget?.spectralFeatures &&
                          identifiedTarget.spectralFeatures.length > 0 && (
                            <div className="flex flex-col gap-unit-2 rounded-control border border-outline-variant bg-surface-container p-unit-2">
                              <span className="text-body-sm text-on-surface-variant">
                                Firmas catalogadas
                              </span>
                              <ul className="flex flex-col gap-unit-1">
                                {identifiedTarget.spectralFeatures.map((feat, idx) => (
                                  <li
                                    key={idx}
                                    className="font-mono text-mono-sm text-on-surface"
                                  >
                                    {feat}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </Card>

            {/* ── Composición elemental ── */}
            <Card tone="low" className="flex flex-col gap-unit-4 p-unit-4">
              <header className="flex items-baseline justify-between gap-unit-3">
                <h2 className="font-title text-title-md text-on-surface">
                  {activeState === "none" ? "Composición elemental (campo difuso)" : "Composición elemental"}
                </h2>
                <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant">
                  {analysis.detectedElements.length} firmas
                </span>
              </header>

              {isPartial && (
                <div className="flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high px-unit-3 py-unit-2 text-body-sm text-on-surface">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-on-surface-variant" aria-hidden="true" />
                  <span>Análisis parcial: periferia de la huella angular, no atribuido al 100%.</span>
                </div>
              )}

              <div className="flex flex-col gap-unit-3">
                {visibleElements.map((el) => {
                  const width = Math.min(100, Math.max(0, el.abundancePct));
                  return (
                    <div key={el.formula} className="flex flex-col gap-unit-1">
                      <div className="flex items-baseline justify-between gap-unit-3">
                        <span className="truncate font-mono text-mono-sm text-on-surface">
                          {el.formula}
                        </span>
                        <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {el.abundancePct}% · conf. {el.confidencePct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-highest">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <span className="truncate text-body-sm text-on-surface-variant">{el.name}</span>
                    </div>
                  );
                })}
              </div>

              {analysis.detectedElements.length > 4 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={toggleChemistry}
                  aria-expanded={showFullChemistry}
                  className="w-full justify-between border-t border-outline-variant pt-unit-3"
                >
                  {showFullChemistry ? "Ocultar detalle químico" : "Ver detalle químico y bandas"}
                  {showFullChemistry ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              )}
            </Card>

            {/* ── Régimen térmico y radiativo ── */}
            <Card tone="low" className="grid grid-cols-2 gap-unit-3 p-unit-4">
              <div className="flex flex-col gap-unit-1">
                <span className="text-body-sm text-on-surface-variant">Régimen térmico</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {minTemp}–{maxTemp} K
                </span>
              </div>

              <div className="flex flex-col gap-unit-1">
                <span className="text-body-sm text-on-surface-variant">Campo radiativo</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {analysis.radiationFieldIntensity}
                </span>
                <div className="mt-unit-1 grid grid-cols-5 gap-unit-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((seg) => (
                    <div
                      key={seg}
                      className={cn(
                        "h-1.5 rounded-full",
                        seg <= radiationActiveCount ? "bg-primary" : "bg-surface-container-highest"
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="col-span-2 flex flex-col gap-unit-1 border-t border-outline-variant pt-unit-3">
                <span className="text-body-sm text-on-surface-variant">Fenómeno dominante</span>
                <span className="text-body-md text-on-surface">{analysis.dominantPhenomenon}</span>
              </div>
            </Card>

            {/* ── Metadatos de espectro ── */}
            <Card tone="low" className="flex flex-col gap-unit-2 p-unit-4">
              <header className="flex items-baseline justify-between gap-unit-3 pb-unit-1">
                <h2 className="font-title text-title-md text-on-surface">Metadatos de espectro</h2>
                <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant">
                  Confianza
                </span>
              </header>

              <div className="flex flex-col">
                {analysis.detectedElements.slice(0, 3).map((el, idx) => (
                  <div
                    key={`${el.formula}-${idx}`}
                    className="flex items-center justify-between gap-unit-3 border-t border-outline-variant py-unit-2 first:border-t-0"
                  >
                    <div className="flex min-w-0 items-baseline gap-unit-3">
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        0{idx + 1}
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-mono text-mono-md text-on-surface">
                          {el.formula}
                        </span>
                        <span className="truncate text-body-sm text-on-surface-variant">
                          {el.detectionBand}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-mono-md text-on-surface tabular-nums">
                      {el.confidencePct}%
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-unit-3 border-t border-outline-variant pt-unit-3">
                <span className="text-body-sm text-on-surface-variant">Metadatos de catálogo</span>
                <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {catalogSourceLabel} · J2000.0
                </span>
              </div>
            </Card>

            {/* ── Bitácora de misión ── */}
            <Card tone="low" className="flex flex-col gap-unit-3 p-unit-4">
              <header className="flex flex-wrap items-center justify-between gap-unit-2">
                <div className="flex items-center gap-unit-2">
                  <h2 className="font-title text-title-md text-on-surface">Bitácora de misión</h2>
                  {noteSaved && (
                    <span role="status" className="text-label-sm text-success">
                      Registro guardado
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-unit-1">
                  <Button type="button" variant="ghost" size="sm" onClick={handleExportNotes} title="Exportar todas las notas en formato JSON">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Exportar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    title="Importar notas desde un archivo JSON"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Importar
                  </Button>
                  {missionNotes.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={requestDeleteAllCaptureNotes}
                      title="Eliminar todas las notas registradas en este sector"
                      className="text-error hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Vaciar
                    </Button>
                  )}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImportFile}
                    accept=".json"
                    className="hidden"
                  />
                </div>
              </header>

              <p className="border-b border-outline-variant pb-unit-2 font-mono text-mono-sm text-on-surface-variant">
                Modo local · las notas viven solo en este navegador
              </p>

              {notesError && (
                <div
                  role="alert"
                  className="flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high px-unit-3 py-unit-2 text-body-sm text-on-surface"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <span>{notesError}</span>
                </div>
              )}

              <div className="scrollbar-none flex max-h-56 flex-col gap-unit-2 overflow-y-auto">
                {missionNotes.length === 0 ? (
                  <p className="py-unit-2 text-center text-body-sm text-on-surface-variant">
                    No hay observaciones registradas para este sector.
                  </p>
                ) : (
                  missionNotes.map((note) => (
                    <div
                      key={note.id}
                      className="flex items-start justify-between gap-unit-3 rounded-control border border-outline-variant bg-surface-container p-unit-3"
                    >
                      <div className="flex min-w-0 flex-col gap-unit-1">
                        <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {new Date(note.createdAt).toLocaleDateString()} ·{" "}
                          {new Date(note.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {note.objectName ? ` · ${note.objectName}` : ""}
                        </span>
                        <p className="break-words text-body-sm text-on-surface">{note.body}</p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => requestDeleteNote(note)}
                        aria-label="Eliminar observación"
                        title="Eliminar observación"
                        className="shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-col gap-unit-2 border-t border-outline-variant pt-unit-3">
                <label htmlFor="note-body" className="sr-only">
                  Observación técnica del sector
                </label>
                <textarea
                  id="note-body"
                  value={newNoteBody}
                  onChange={(e) => setNewNoteBody(e.target.value)}
                  disabled={noteSaving}
                  placeholder="Anotar hipótesis u observaciones espectrales…"
                  className="h-16 w-full resize-none rounded-control border border-outline-variant bg-surface-container p-unit-3 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none disabled:opacity-50"
                />

                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={handleSaveNote}
                  disabled={noteSaving || !newNoteBody.trim()}
                  isLoading={noteSaving}
                  className="w-full"
                >
                  {!noteSaving && <Bookmark className="h-4 w-4" aria-hidden="true" />}
                  {noteSaving ? "Guardando…" : "Registrar observación"}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </aside>

      {/* Operator Authentication Modal */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      {/* Technical Protocol Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title={deleteModalState.title}
        description={deleteModalState.description}
        targetName={deleteModalState.targetName}
        isProcessing={deleteModalState.isProcessing}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteModalState((s) => ({ ...s, isOpen: false }))}
      />
    </main>
  );
}

export default function AnalyzePage() {
  return (
    <SpaceProvider>
      <Suspense
        fallback={
          <div className="flex h-screen w-screen flex-col items-center justify-center gap-unit-4 bg-surface text-on-surface">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
            <p className="font-mono text-mono-sm text-on-surface-variant">
              Iniciando laboratorio astrofísico…
            </p>
          </div>
        }
      >
        <LaboratoryContent />
      </Suspense>
    </SpaceProvider>
  );
}
