"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCdsRecovery, notifyHipsLoadError } from "@/lib/hooks/useCdsRecovery";
import {
  DEFAULT_PRIMARY_SURVEY,
  NON_CDS_FALLBACK_SURVEY_URL,
  type SpectralSurvey,
} from "@/lib/astronomy/surveys";
import { sexagesimalToDecimal, type CosmicTarget } from "@/lib/astronomy/targets";
import { useSpace } from "@/context/SpaceContext";
import { Button } from "@/components/ui/Button";
import { Loader2, WifiOff } from "lucide-react";

interface SpaceCanvasProps {
  containerId?: string;
  initialRa?: number;
  initialDec?: number;
  initialFov?: number;
  primarySurvey?: SpectralSurvey;
  secondarySurvey?: SpectralSurvey;
  blendOpacity?: number;
  activeTarget?: CosmicTarget;
  showGrid?: boolean;
  interactive?: boolean;
  onCoordinatesChange?: (ra: number, dec: number) => void;
  onFovChange?: (fov: number) => void;
  onAladinReady?: (aladin: AladinInstance) => void;
}

// Aladin Lite instance typing interface
export interface AladinInstance {
  setImageSurvey: (survey: string | object) => void;
  createImageSurvey: (
    id: string,
    name: string,
    rootUrl: string,
    cooFrame?: string,
    maxOrder?: number,
    options?: object
  ) => object;
  setOverlayImageLayer: (layer: object | string) => void;
  getOverlayImageLayer: () => { setAlpha: (alpha: number) => void; survey?: { id?: string } } | null;
  getBaseImageLayer: () => object | null;
  animateToRaDec: (ra: number, dec: number, durationSec: number) => void;
  gotoRaDec: (ra: number, dec: number) => void;
  setFov: (fovDeg: number) => void;
  setFoVRange?: (minFov: number, maxFov: number) => void;
  getRaDec: () => [number, number];
  getFov: () => [number, number] | number;
  showCooGrid: () => void;
  hideCooGrid?: () => void;
  setCooGrid: (options: { enabled: boolean; color?: string; opacity?: number; thickness?: number }) => void;
  on: (event: string, callback: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    A?: {
      init: Promise<void>;
      aladin: (containerId: string, options: object) => AladinInstance;
    };
  }
}

/**
 * Predicado acotado a errores de carga de HiPS generados por Aladin Lite.
 * Mensajes que empiezan con "HiPS" y contienen "not found" o "error".
 */
export function isHipsLoadErrorMessage(msg: string): boolean {
  if (!msg) return false;
  const trimmed = msg.trim();
  return trimmed.startsWith("HiPS") && (trimmed.includes("not found") || trimmed.includes("error"));
}

function getGlobalEventTarget(): (Window & typeof globalThis) | null {
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    return window;
  }
  return null;
}

let hasRegisteredGlobalHipsInterceptor = false;
let activeMountCount = 0;
let activeRejectionHandler: ((event: PromiseRejectionEvent) => void) | null = null;
let activeErrorHandler: ((event: ErrorEvent) => void) | null = null;

export function registerHipsInterceptor(): () => void {
  activeMountCount++;
  const target = getGlobalEventTarget();

  if (!hasRegisteredGlobalHipsInterceptor && target) {
    activeRejectionHandler = (event: PromiseRejectionEvent) => {
      const reasonStr = String(
        event?.reason?.message ||
        (typeof event?.reason === "string" ? event.reason : "") ||
        event?.reason ||
        ""
      );
      if (isHipsLoadErrorMessage(reasonStr)) {
        event.preventDefault();
        console.warn("[AetherScope] Error de carga HiPS interceptado:", reasonStr);
        void notifyHipsLoadError();
      }
    };

    activeErrorHandler = (event: ErrorEvent) => {
      const msg = String(event?.message || "");
      if (isHipsLoadErrorMessage(msg)) {
        event.preventDefault();
        console.warn("[AetherScope] Error global HiPS interceptado:", msg);
        void notifyHipsLoadError();
      }
    };

    target.addEventListener("unhandledrejection", activeRejectionHandler as EventListener);
    target.addEventListener("error", activeErrorHandler as EventListener);
    hasRegisteredGlobalHipsInterceptor = true;
  }

  return () => {
    activeMountCount = Math.max(0, activeMountCount - 1);
    const target = getGlobalEventTarget();
    if (activeMountCount === 0 && hasRegisteredGlobalHipsInterceptor && target) {
      if (activeRejectionHandler) {
        target.removeEventListener("unhandledrejection", activeRejectionHandler as EventListener);
        activeRejectionHandler = null;
      }
      if (activeErrorHandler) {
        target.removeEventListener("error", activeErrorHandler as EventListener);
        activeErrorHandler = null;
      }
      hasRegisteredGlobalHipsInterceptor = false;
    }
  };
}

export function _getHipsInterceptorStateForTests() {
  return {
    isRegistered: hasRegisteredGlobalHipsInterceptor,
    activeMountCount,
  };
}

export function _resetHipsInterceptorForTests() {
  const target = getGlobalEventTarget();
  if (target) {
    if (activeRejectionHandler) {
      target.removeEventListener("unhandledrejection", activeRejectionHandler as EventListener);
      activeRejectionHandler = null;
    }
    if (activeErrorHandler) {
      target.removeEventListener("error", activeErrorHandler as EventListener);
      activeErrorHandler = null;
    }
  }
  hasRegisteredGlobalHipsInterceptor = false;
  activeMountCount = 0;
}

export default function SpaceCanvas(props: SpaceCanvasProps = {}) {
  // Contexto opcional/degradable
  let spaceContext: ReturnType<typeof useSpace> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    spaceContext = useSpace();
  } catch {
    spaceContext = null;
  }

  const containerId = props.containerId || "aladin-lite-div";
  const primarySurvey = useMemo(() => {
    return props.primarySurvey ?? spaceContext?.primarySurvey ?? DEFAULT_PRIMARY_SURVEY;
  }, [props.primarySurvey, spaceContext?.primarySurvey]);
  const secondarySurvey = props.secondarySurvey ?? spaceContext?.secondarySurvey;
  const blendOpacity = props.blendOpacity ?? spaceContext?.blendOpacity ?? 0;
  const activeTarget = props.activeTarget ?? spaceContext?.selectedTarget;
  const showGrid = props.showGrid ?? spaceContext?.showGrid ?? false;
  const interactive = props.interactive ?? true;
  const onCoordinatesChange = props.onCoordinatesChange ?? spaceContext?.updateCoordinates;
  const onFovChange = props.onFovChange ?? spaceContext?.updateFov;
  const registerAladinInstance = spaceContext?.registerAladinInstance;
  const onAladinReady = props.onAladinReady;

  const aladinInstanceRef = useRef<AladinInstance | null>(null);
  const [loadingState, setLoadingState] = useState<"loading" | "ready" | "fallback">("loading");
  const [statusMessage, setStatusMessage] = useState("Iniciando lienzo WebGL2...");
  const [retryCount, setRetryCount] = useState(0);
  const currentTargetIdRef = useRef<string | undefined>(activeTarget?.id);

  // Stable callback refs
  const onCoordsRef = useRef(onCoordinatesChange);
  const onFovRef = useRef(onFovChange);
  const registerRef = useRef(registerAladinInstance);
  const onReadyRef = useRef(onAladinReady);

  useEffect(() => {
    onCoordsRef.current = onCoordinatesChange;
    onFovRef.current = onFovChange;
    registerRef.current = registerAladinInstance;
    onReadyRef.current = onAladinReady;
  });

  // Intercept unhandled HiPS rejections & errors to avoid Turbopack / Next.js red overlay
  // y forzar inmediatamente el estado down ante caída de tiles del CDS.
  useEffect(() => {
    return registerHipsInterceptor();
  }, []);

  // Strict Client-Only Mount: load Aladin Lite v3 from official CDN
  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;

    const initAladin = async () => {
      try {
        if (!window.A) {
          setStatusMessage("Cargando motor astronómico Aladin Lite (local)...");
          try {
            const aladinModule = await import("aladin-lite");
            const A = (aladinModule.default || aladinModule) as unknown as NonNullable<typeof window.A>;
            window.A = A;
          } catch (localErr) {
            console.warn("[AetherScope] Error al cargar paquete local aladin-lite, intentando fallback de CDN:", localErr);
            await new Promise<void>((resolve, reject) => {
              const existingScript = document.querySelector('script[src*="aladin.js"]');
              if (existingScript && window.A) {
                return resolve();
              }

              const script = document.createElement("script");
              script.src = "https://aladin.cds.unistra.fr/AladinLite/api/v3/3.9.2-beta/aladin.js";
              script.crossOrigin = "anonymous";
              script.async = true;
              script.charset = "utf-8";
              script.onload = () => resolve();
              script.onerror = () => {
                // Fallback to latest CDN if beta version pin changes
                const fallbackScript = document.createElement("script");
                fallbackScript.src = "https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js";
                fallbackScript.crossOrigin = "anonymous";
                fallbackScript.async = true;
                fallbackScript.onload = () => resolve();
                fallbackScript.onerror = () => reject(new Error("No se pudo cargar el script de Aladin Lite"));
                document.head.appendChild(fallbackScript);
              };
              document.head.appendChild(script);
            });
          }
        }

        if (cancelled) return;
        if (!window.A) {
          throw new Error("window.A no está definido tras la carga del script");
        }

        setStatusMessage("Compilando shaders astronómicos...");
        await window.A.init;

        if (cancelled) return;

        const container = document.getElementById(containerId);
        if (!container) {
          console.warn(`[AetherScope] Contenedor #${containerId} no encontrado en DOM.`);
          return;
        }

        container.innerHTML = "";
        setStatusMessage("Montando lienzo celeste en espacio profundo...");

        const startRa = props.initialRa ?? spaceContext?.currentRa ?? 274.7;
        const startDec = props.initialDec ?? spaceContext?.currentDec ?? -13.8;
        const startFov = props.initialFov ?? spaceContext?.currentFov ?? 0.25;
        const baseSurveyUrl = primarySurvey.hipsUrl || NON_CDS_FALLBACK_SURVEY_URL;

        let aladin: AladinInstance;
        try {
          aladin = window.A.aladin(`#${containerId}`, {
            survey: baseSurveyUrl,
            fov: startFov,
            target: `${startRa} ${startDec}`,
            showReticle: false,
            showZoomControl: false,
            showFullscreenControl: false,
            showLayersControl: false,
            showGotoControl: false,
            showFrame: false,
            showCooGrid: showGrid,
            gridColor: "#ffffff",
            gridOpacity: 0.15,
            gridOptions: {
              enabled: showGrid,
              color: "#ffffff",
              opacity: 0.15,
              showLabels: true,
              thickness: 1,
              labelSize: 11,
            },
            showProjectionControl: false,
            showSimbadPointerControl: false,
            showCooGridControl: false,
            showCooLocation: false,
            showLocation: false,
            showFov: false,
            showStatusBar: false,
            showShareControl: false,
            showSettingsControl: false,
          });
        } catch (aladinInitErr) {
          console.warn("[AetherScope] Error instanciando Aladin Lite:", aladinInitErr);
          setLoadingState("fallback");
          return;
        }

        if (cancelled) return;
        aladinInstanceRef.current = aladin;
        if (!interactive && typeof aladin.setFoVRange === "function") {
          try {
            aladin.setFoVRange(startFov, startFov);
          } catch (err) {
            console.warn("[AetherScope] Error bloqueando rango FOV en Aladin:", err);
          }
        }
        if (registerRef.current) {
          registerRef.current(aladin);
        }
        if (onReadyRef.current) {
          onReadyRef.current(aladin);
        }

        // Overlay inicial seguro (JWST / filtros secundarios)
        if (blendOpacity > 0.02 && secondarySurvey?.hipsUrl) {
          setTimeout(() => {
            if (cancelled) return;
            try {
              const targetSecUrl = secondarySurvey.hipsUrl;
              try {
                const layerObj = aladin.createImageSurvey(
                  secondarySurvey.hipsId,
                  secondarySurvey.name,
                  targetSecUrl,
                  "equatorial",
                  9,
                  { imgFormat: "png", errorCallback: () => {} }
                );
                aladin.setOverlayImageLayer(layerObj);
              } catch {
                try {
                  aladin.setOverlayImageLayer(targetSecUrl);
                } catch (e) {
                  console.warn("[AetherScope] Error aplicando overlay layer inicial:", e);
                }
              }

              const overlay = aladin.getOverlayImageLayer();
              if (overlay && typeof overlay.setAlpha === "function") {
                overlay.setAlpha(blendOpacity);
              }
            } catch (err) {
              console.warn("[AetherScope] Error montando overlay inicial:", err);
            }
          }, 250);
        }

        // Event listeners de telemetría
        aladin.on("positionChanged", (coords) => {
          if (Array.isArray(coords)) {
            onCoordsRef.current?.(coords[0], coords[1]);
          } else if (coords && typeof coords === "object" && "ra" in coords && "dec" in coords) {
            const c = coords as { ra: number; dec: number };
            onCoordsRef.current?.(c.ra, c.dec);
          } else {
            const [ra, dec] = aladin.getRaDec();
            onCoordsRef.current?.(ra, dec);
          }
        });

        aladin.on("zoomChanged", (newFov) => {
          if (typeof newFov === "number") {
            onFovRef.current?.(newFov);
          } else if (Array.isArray(newFov)) {
            onFovRef.current?.(newFov[0]);
          } else {
            const f = aladin.getFov();
            onFovRef.current?.(Array.isArray(f) ? f[0] : f);
          }
        });

        // Telemetría inicial
        try {
          const [initRa, initDec] = aladin.getRaDec();
          onCoordsRef.current?.(initRa, initDec);
          const initF = aladin.getFov();
          onFovRef.current?.(Array.isArray(initF) ? initF[0] : initF);
        } catch (err) {
          console.warn("[AetherScope] Error leyendo telemetría inicial de Aladin:", err);
        }

        setLoadingState("ready");
      } catch (err) {
        console.warn("[AetherScope] Advertencia durante inicio WebGL:", err);
        if (!cancelled) {
          setLoadingState("fallback");
        }
      }
    };

    const timer = setTimeout(() => {
      void initAladin();
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (registerRef.current) {
        registerRef.current(null);
      }
      aladinInstanceRef.current = null;
      const container = document.getElementById(containerId);
      if (container) {
        container.innerHTML = "";
      }
    };
    // Inicialización única de la instancia WebGL por retryCount/containerId;
    // las actualizaciones dinámicas (surveys, blend, grid) tienen sus propios useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryCount, containerId]);

  // Synchronize primary survey changes dynamically
  useEffect(() => {
    const aladin = aladinInstanceRef.current;
    if (!aladin || loadingState !== "ready") return;

    try {
      aladin.setImageSurvey(primarySurvey.hipsUrl || primarySurvey.hipsId);

      setTimeout(() => {
        try {
          const layer = aladin.getBaseImageLayer() as {
            setColormap?: (cmap: string | null, opts?: object) => void;
          } | null;
          if (layer && typeof layer.setColormap === "function") {
            if (primarySurvey.id === "nasa-composite" || primarySurvey.id === "jwst") {
              layer.setColormap("magma", { stretch: "asinh" });
            } else {
              layer.setColormap("native");
            }
          }
        } catch (err) {
          console.warn("[AetherScope] Error aplicando colormap LUT:", err);
        }
      }, 80);
    } catch (err1) {
      console.warn(`[AetherScope] Error cambiando capa base a ${primarySurvey.name}:`, err1);
    }
  }, [primarySurvey, loadingState]);

  // Al recuperarse el CDS, reasignar el survey base actual
  useCdsRecovery({
    onRecovered: () => {
      const aladin = aladinInstanceRef.current;
      if (!aladin || loadingState !== "ready") return;
      console.info("[AetherScope] CDS recuperado. Reasignando survey base actual:", primarySurvey.name);
      try {
        aladin.setImageSurvey(primarySurvey.hipsUrl || primarySurvey.hipsId);
      } catch (err) {
        console.warn("[AetherScope] Error reasignando survey base tras recuperación:", err);
      }
    },
  });

  // Synchronize secondary overlay layer and blend opacity
  useEffect(() => {
    const aladin = aladinInstanceRef.current;
    if (!aladin || loadingState !== "ready") return;

    try {
      if (blendOpacity > 0.02 && secondarySurvey?.hipsUrl) {
        const targetSecUrl = secondarySurvey.hipsUrl;
        try {
          const layerObj = aladin.createImageSurvey(
            secondarySurvey.hipsId,
            secondarySurvey.name,
            targetSecUrl,
            "equatorial",
            9,
            { imgFormat: "png", errorCallback: () => {} }
          );
          aladin.setOverlayImageLayer(layerObj);
        } catch {
          try {
            aladin.setOverlayImageLayer(targetSecUrl);
          } catch (e) {
            console.warn(`[AetherScope] Falló capa superpuesta ${secondarySurvey.name}:`, e);
          }
        }

        const overlay = aladin.getOverlayImageLayer();
        if (overlay && typeof overlay.setAlpha === "function") {
          overlay.setAlpha(blendOpacity);
        }
      } else {
        const overlay = aladin.getOverlayImageLayer();
        if (overlay && typeof overlay.setAlpha === "function") {
          overlay.setAlpha(0);
        }
      }
    } catch (e) {
      console.warn("[AetherScope] Error al sincronizar superposición:", e);
    }
  }, [secondarySurvey, blendOpacity, loadingState]);

  // Handle cinematic target transitions
  useEffect(() => {
    const aladin = aladinInstanceRef.current;
    if (!aladin || loadingState !== "ready" || !activeTarget) return;

    if (currentTargetIdRef.current !== activeTarget.id) {
      currentTargetIdRef.current = activeTarget.id;
      try {
        const { raDeg, decDeg } = sexagesimalToDecimal(activeTarget.ra, activeTarget.dec);
        aladin.animateToRaDec(raDeg, decDeg, 0.5);
        aladin.setFov(activeTarget.fov);
      } catch (e) {
        console.warn("[AetherScope] Falló animación de objetivo:", e);
      }
    }
  }, [activeTarget, loadingState]);

  // Keep locked viewport centered on captured coordinates when non-interactive
  useEffect(() => {
    const aladin = aladinInstanceRef.current;
    if (!aladin || loadingState !== "ready" || interactive) return;

    if (
      typeof props.initialRa === "number" &&
      typeof props.initialDec === "number" &&
      typeof props.initialFov === "number"
    ) {
      try {
        aladin.gotoRaDec(props.initialRa, props.initialDec);
        aladin.setFov(props.initialFov);
        if (typeof aladin.setFoVRange === "function") {
          aladin.setFoVRange(props.initialFov, props.initialFov);
        }
      } catch (err) {
        console.warn("[AetherScope] Error fijando sector en visor bloqueado:", err);
      }
    }
  }, [interactive, props.initialRa, props.initialDec, props.initialFov, loadingState]);

  // Handle celestial coordinate grid toggle
  useEffect(() => {
    const aladin = aladinInstanceRef.current;
    if (!aladin || loadingState !== "ready") return;

    try {
      if (showGrid) {
        aladin.setCooGrid({
          enabled: true,
          color: "#ffffff",
          opacity: 0.15,
          thickness: 1,
        });
      } else {
        aladin.setCooGrid({ enabled: false });
        if (typeof aladin.hideCooGrid === "function") {
          aladin.hideCooGrid();
        }
      }
    } catch (e) {
      console.warn("[AetherScope] Error alternando rejilla:", e);
    }
  }, [showGrid, loadingState]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* Aladin Lite WebGL Canvas Mount Container */}
      <div
        id={containerId}
        tabIndex={interactive ? undefined : -1}
        aria-readonly={interactive ? undefined : true}
        className={`w-full h-full ${
          interactive
            ? "cursor-grab active:cursor-grabbing"
            : "pointer-events-none touch-none select-none cursor-default"
        }`}
      />

      {/* Indicador de carga del motor */}
      {loadingState === "loading" && (
        <div className="absolute inset-0 z-30 flex select-none flex-col items-center justify-center gap-unit-4 bg-surface/90">
          <Loader2
            className="h-7 w-7 animate-spin text-on-surface-variant motion-reduce:animate-none"
            aria-hidden="true"
          />

          <div className="flex flex-col items-center gap-unit-1 text-center">
            <span className="font-label text-label-md text-on-surface">AetherScope Engine</span>
            <p className="font-mono text-mono-sm text-on-surface-variant">{statusMessage}</p>
          </div>
        </div>
      )}

      {/* Fallback si WebGL falla o el CDS no responde */}
      {loadingState === "fallback" && (
        <div className="absolute inset-0 z-20 flex select-none items-center justify-center bg-surface p-unit-4">
          <div className="flex w-full max-w-sm flex-col items-center gap-unit-4 rounded-card border border-outline-variant bg-surface-container-low p-unit-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-control border border-outline-variant bg-surface-container-high text-on-surface-variant">
              <WifiOff className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="flex flex-col gap-unit-2">
              <h3 className="font-headline text-headline-md text-on-surface">
                Modo telemetría espectral
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                El enlace con los servidores de Estrasburgo demoró en responder. Se muestra la
                telemetría y las coordenadas calculadas en memoria local.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={() => {
                setLoadingState("loading");
                setRetryCount((c) => c + 1);
              }}
            >
              Reintentar conexión HiPS
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
