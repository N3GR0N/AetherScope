"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  DEFAULT_TARGET,
  type CosmicTarget,
  sexagesimalToDecimal,
} from "@/lib/astronomy/targets";
import {
  DEFAULT_PRIMARY_SURVEY,
  DEFAULT_OVERLAY_SURVEY,
  NASA_COMPOSITE_SURVEY,
  SPECTRAL_SURVEYS,
  checkSurveyHealth,
  type SpectralSurvey,
} from "@/lib/astronomy/surveys";
import {
  TELESCOPES,
  type SpaceTelescope,
} from "@/lib/astronomy/telescopes";

export type ApplicationMode = "observatory" | "dossier";

// Minimal interface for Aladin engine interaction
export interface AladinEngineBridge {
  animateToRaDec: (ra: number, dec: number, durationSec: number) => void;
  gotoRaDec: (ra: number, dec: number) => void;
  setFov: (fovDeg: number) => void;
  getRaDec: () => [number, number];
  getFov: () => [number, number] | number;
  setImageSurvey: (survey: string | object) => void;
  showCooGrid?: () => void;
  hideCooGrid?: () => void;
  setCooGrid?: (options: { enabled: boolean; color?: string; opacity?: number; thickness?: number }) => void;
}

interface SpaceContextValue {
  // Navigation & Mode
  currentMode: ApplicationMode;
  selectedTarget: CosmicTarget;
  isCatalogOpen: boolean;
  setMode: (mode: ApplicationMode) => void;
  navigateToTarget: (target: CosmicTarget) => void;
  returnToFreeFlight: () => void;
  toggleCatalog: () => void;
  setCatalogOpen: (open: boolean) => void;

  // Active Space Telescope
  activeTelescopeId: "jwst" | "hubble";
  activeTelescope: SpaceTelescope;
  setActiveTelescopeId: (id: "jwst" | "hubble") => void;

  // Live Coordinates & Zoom Telemetry
  currentRa: number;
  currentDec: number;
  currentFov: number;
  updateCoordinates: (ra: number, dec: number) => void;
  updateFov: (fov: number) => void;
  setFovPreset: (fov: number) => void;
  syncOrbitalOrientation: (deltaRaDeg: number, deltaDecDeg: number) => void;

  // Spectral Survey Controls
  primarySurvey: SpectralSurvey;
  secondarySurvey: SpectralSurvey;
  isPrimarySurveyAvailable: boolean;
  blendOpacity: number;
  isNasaComposite: boolean;
  setPrimarySurvey: (survey: SpectralSurvey) => void;
  setSecondarySurvey: (survey: SpectralSurvey) => void;
  setBlendOpacity: (opacity: number) => void;
  toggleNasaComposite: () => void;

  // HUD Overlay Controls
  showCrosshair: boolean;
  showGrid: boolean;
  toggleCrosshair: () => void;
  toggleGrid: () => void;

  // Engine Bridge
  registerAladinInstance: (instance: AladinEngineBridge | null) => void;
  getAladinInstance: () => AladinEngineBridge | null;
}

interface SpaceProviderProps {
  children: React.ReactNode;
  initialRa?: number;
  initialDec?: number;
  initialFov?: number;
}

const SpaceContext = createContext<SpaceContextValue | null>(null);

const SURVEY_STORAGE_KEYS = [
  "aetherscope_primary_survey",
  "aetherscope_secondary_survey",
  "aetherscope_blend_opacity",
  "aetherscope_active_survey",
];

export function getInitialSurveyState() {
  return {
    primarySurvey: DEFAULT_PRIMARY_SURVEY,
    secondarySurvey: DEFAULT_PRIMARY_SURVEY,
    blendOpacity: 0,
    isNasaComposite: false,
  };
}

export function clearPersistedSurveyState() {
  if (typeof window === "undefined") return;
  for (const key of SURVEY_STORAGE_KEYS) {
    try {
      window.sessionStorage?.removeItem(key);
      window.localStorage?.removeItem(key);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function SpaceProvider({
  children,
  initialRa,
  initialDec,
  initialFov,
}: SpaceProviderProps) {
  const [currentMode, setCurrentMode] = useState<ApplicationMode>("observatory");
  const [selectedTarget, setSelectedTarget] = useState<CosmicTarget>(DEFAULT_TARGET);
  const [isCatalogOpen, setIsCatalogOpen] = useState<boolean>(false);

  const [activeTelescopeId, setActiveTelescopeIdState] = useState<"jwst" | "hubble">("jwst");
  const activeTelescope = TELESCOPES[activeTelescopeId];

  // Initial decimal coordinates: explicit props > default target (deterministic SSR)
  const defaultDecimal = sexagesimalToDecimal(DEFAULT_TARGET.ra, DEFAULT_TARGET.dec);

  const [currentRa, setCurrentRa] = useState<number>(() => {
    if (initialRa !== undefined && !isNaN(initialRa)) return initialRa;
    return defaultDecimal.raDeg;
  });

  const [currentDec, setCurrentDec] = useState<number>(() => {
    if (initialDec !== undefined && !isNaN(initialDec)) return initialDec;
    return defaultDecimal.decDeg;
  });

  const [currentFov, setCurrentFov] = useState<number>(() => {
    if (initialFov !== undefined && !isNaN(initialFov)) return initialFov;
    return DEFAULT_TARGET.fov;
  });

  // Hydrate client-only persisted session storage after initial render
  useEffect(() => {
    const timer = setTimeout(() => {
      if (initialRa === undefined && initialDec === undefined) {
        try {
          const saved = sessionStorage.getItem("aetherscope_active_coords");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (
              typeof parsed.ra === "number" &&
              !isNaN(parsed.ra) &&
              typeof parsed.dec === "number" &&
              !isNaN(parsed.dec)
            ) {
              setCurrentRa(parsed.ra);
              setCurrentDec(parsed.dec);
            }
          }
        } catch (err) {
          console.warn("[AetherScope] Error leyendo coords de sessionStorage:", err);
        }
      }
      if (initialFov === undefined) {
        try {
          const savedFov = sessionStorage.getItem("aetherscope_active_fov");
          if (savedFov) {
            const parsedFov = JSON.parse(savedFov);
            if (typeof parsedFov === "number" && !isNaN(parsedFov)) {
              setCurrentFov(parsedFov);
            }
          }
        } catch (err) {
          console.warn("[AetherScope] Error leyendo fov de sessionStorage:", err);
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [initialRa, initialDec, initialFov]);

  // Survey inicial: siempre DSS2 Color (óptico) sin capas superpuestas activas
  const jwstSurvey = SPECTRAL_SURVEYS.find((s) => s.id === "jwst") || DEFAULT_OVERLAY_SURVEY;
  const initialSurveyState = getInitialSurveyState();
  const [primarySurvey, setPrimarySurveyState] = useState<SpectralSurvey>(
    initialSurveyState.primarySurvey
  );
  const [secondarySurvey, setSecondarySurvey] = useState<SpectralSurvey>(
    initialSurveyState.secondarySurvey
  );
  const [blendOpacity, setBlendOpacity] = useState<number>(initialSurveyState.blendOpacity);
  const [isNasaComposite, setIsNasaComposite] = useState<boolean>(
    initialSurveyState.isNasaComposite
  );

  useEffect(() => {
    clearPersistedSurveyState();
  }, []);

  // Health check del survey primario
  const [isPrimarySurveyAvailable, setIsPrimarySurveyAvailable] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    async function evaluatePrimarySurveyHealth() {
      const ok = await checkSurveyHealth(primarySurvey);
      if (!cancelled) {
        setIsPrimarySurveyAvailable(ok);
      }
    }

    evaluatePrimarySurveyHealth();

    return () => {
      cancelled = true;
    };
  }, [primarySurvey]);

  // HUD Toggles
  const [showCrosshair, setShowCrosshair] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(false);

  // Engine ref
  const aladinRef = useRef<AladinEngineBridge | null>(null);

  const registerAladinInstance = useCallback((instance: AladinEngineBridge | null) => {
    aladinRef.current = instance;
  }, []);

  const getAladinInstance = useCallback(() => {
    return aladinRef.current;
  }, []);

  const updateCoordinates = useCallback((ra: number, dec: number) => {
    setCurrentRa(ra);
    setCurrentDec(dec);
    try {
      sessionStorage.setItem("aetherscope_active_coords", JSON.stringify({ ra, dec }));
    } catch (err) {
      console.warn("[AetherScope] Error guardando coords en sessionStorage:", err);
    }
  }, []);

  const updateFov = useCallback((fov: number) => {
    setCurrentFov(fov);
    try {
      sessionStorage.setItem("aetherscope_active_fov", JSON.stringify(fov));
    } catch (err) {
      console.warn("[AetherScope] Error guardando fov en sessionStorage:", err);
    }
  }, []);

  const setMode = useCallback((mode: ApplicationMode) => {
    setCurrentMode(mode);
    if (mode === "observatory") {
      setIsCatalogOpen(false);
    }
  }, []);

  const returnToFreeFlight = useCallback(() => {
    setCurrentMode("observatory");
    setIsCatalogOpen(false);
  }, []);

  const setActiveTelescopeId = useCallback((id: "jwst" | "hubble") => {
    setActiveTelescopeIdState(id);
    const tel = TELESCOPES[id];
    const parts = tel.targetInitial.split(" ");
    const raStr = `${parts[0]} ${parts[1]} ${parts[2]}`;
    const decStr = `${parts[3]} ${parts[4]} ${parts[5]}`;
    const { raDeg, decDeg } = sexagesimalToDecimal(raStr, decStr);

    setCurrentRa(raDeg);
    setCurrentDec(decDeg);
    setCurrentFov(tel.fovInitial);

    if (id === "jwst") {
      setSecondarySurvey(jwstSurvey);
      setBlendOpacity(0.65);
    } else {
      setBlendOpacity(0.0);
    }

    if (aladinRef.current) {
      try {
        aladinRef.current.animateToRaDec(raDeg, decDeg, 0.5);
        aladinRef.current.setFov(tel.fovInitial);
      } catch (err) {
        console.warn("[AetherScope] Error moviendo telescopio activo:", err);
      }
    }
  }, [jwstSurvey]);

  const navigateToTarget = useCallback((target: CosmicTarget) => {
    setSelectedTarget(target);
    setCurrentMode("dossier");

    const { raDeg, decDeg } = sexagesimalToDecimal(target.ra, target.dec);
    setCurrentRa(raDeg);
    setCurrentDec(decDeg);
    setCurrentFov(target.fov);

    if (aladinRef.current) {
      try {
        aladinRef.current.animateToRaDec(raDeg, decDeg, 0.5);
        aladinRef.current.setFov(target.fov);
      } catch (err) {
        console.warn("[SpaceContext] Error en animación de cámara:", err);
      }
    }
  }, []);

  const setFovPreset = useCallback((fov: number) => {
    setCurrentFov(fov);
    if (aladinRef.current) {
      try {
        aladinRef.current.setFov(fov);
      } catch (e) {
        console.warn("[SpaceContext] Error al fijar FOV:", e);
      }
    }
  }, []);

  const syncOrbitalOrientation = useCallback((deltaRaDeg: number, deltaDecDeg: number) => {
    if (aladinRef.current) {
      try {
        const [curRa, curDec] = aladinRef.current.getRaDec();
        let newRa = (curRa + deltaRaDeg) % 360;
        if (newRa < 0) newRa += 360;
        const newDec = Math.max(-89.9, Math.min(89.9, curDec + deltaDecDeg));
        aladinRef.current.gotoRaDec(newRa, newDec);
        setCurrentRa(newRa);
        setCurrentDec(newDec);
      } catch (err) {
        console.warn("[AetherScope] Error sincronizando orientación orbital:", err);
      }
    }
  }, []);

  const toggleCatalog = useCallback(() => {
    setIsCatalogOpen((prev) => !prev);
  }, []);

  const setCatalogOpen = useCallback((open: boolean) => {
    setIsCatalogOpen(open);
  }, []);

  const toggleNasaComposite = useCallback(() => {
    setIsNasaComposite((prev) => {
      const next = !prev;
      if (next) {
        setPrimarySurveyState(NASA_COMPOSITE_SURVEY);
        setBlendOpacity(0.7);
      } else {
        setPrimarySurveyState(DEFAULT_PRIMARY_SURVEY);
        setBlendOpacity(0.0);
      }
      return next;
    });
  }, []);

  const setPrimarySurvey = useCallback((survey: SpectralSurvey) => {
    setPrimarySurveyState(survey);
  }, []);

  const toggleCrosshair = useCallback(() => {
    setShowCrosshair((v) => !v);
  }, []);

  const toggleGrid = useCallback(() => {
    setShowGrid((v) => {
      const next = !v;
      if (aladinRef.current) {
        try {
          if (typeof aladinRef.current.setCooGrid === "function") {
            aladinRef.current.setCooGrid({
              enabled: next,
              color: "#ffffff",
              opacity: 0.15,
              thickness: 1,
            });
          } else if (!next && typeof aladinRef.current.hideCooGrid === "function") {
            aladinRef.current.hideCooGrid();
          } else if (next && typeof aladinRef.current.showCooGrid === "function") {
            aladinRef.current.showCooGrid();
          }
        } catch (err) {
          console.warn("[AetherScope] Error alternando rejilla en Aladin:", err);
        }
      }
      return next;
    });
  }, []);

  const value: SpaceContextValue = {
    currentMode,
    selectedTarget,
    isCatalogOpen,
    setMode,
    navigateToTarget,
    returnToFreeFlight,
    toggleCatalog,
    setCatalogOpen,
    activeTelescopeId,
    activeTelescope,
    setActiveTelescopeId,
    currentRa,
    currentDec,
    currentFov,
    updateCoordinates,
    updateFov,
    setFovPreset,
    syncOrbitalOrientation,
    primarySurvey,
    secondarySurvey,
    isPrimarySurveyAvailable,
    blendOpacity,
    isNasaComposite,
    setPrimarySurvey,
    setSecondarySurvey,
    setBlendOpacity,
    toggleNasaComposite,
    showCrosshair,
    showGrid,
    toggleCrosshair,
    toggleGrid,
    registerAladinInstance,
    getAladinInstance,
  };

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace() {
  const context = useContext(SpaceContext);
  if (!context) {
    throw new Error("useSpace must be used within a SpaceProvider");
  }
  return context;
}
