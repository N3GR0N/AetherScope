"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSpace } from "@/context/SpaceContext";
import { useAuth } from "@/components/auth/AuthProvider";
import { getDisplayName } from "@/lib/auth/displayName";
import AuthModal from "@/components/auth/AuthModal";
import DataSourceIndicator from "@/components/hud/DataSourceIndicator";
import ReducedVisionBanner from "@/components/hud/ReducedVisionBanner";
import { Logo, Wordmark } from "@/components/brand/Logo";
import { useIsMounted } from "@/lib/hooks/useIsMounted";
import type { CdsState } from "@/lib/hooks/useCdsRecovery";
import { Maximize2, Minimize2, User as UserIcon, Crosshair, Grid, Compass } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface HeaderBarProps {
  cdsState?: CdsState;
  showCrosshair?: boolean;
  onToggleCrosshair?: () => void;
  showGrid?: boolean;
  onToggleGrid?: () => void;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
}

interface ToolButtonProps {
  active: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
}

function ToolButton({ active, label, onClick, icon, title }: ToolButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={cn(
        "inline-flex items-center justify-center gap-unit-2 whitespace-nowrap rounded-full px-unit-3 py-unit-1 max-md:min-h-11 font-label text-label-sm transition-colors duration-150 ease-out",
        active
          ? "bg-primary text-on-primary"
          : "text-on-surface-variant hover:text-on-surface"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default function HeaderBar(props: HeaderBarProps = {}) {
  const isMounted = useIsMounted();
  const space = useSpace();
  const { user } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const showCrosshair = props.showCrosshair ?? space.showCrosshair;
  const onToggleCrosshair = props.onToggleCrosshair ?? space.toggleCrosshair;
  const showGrid = props.showGrid ?? space.showGrid;
  const onToggleGrid = props.onToggleGrid ?? space.toggleGrid;
  const inspectorOpen = props.inspectorOpen ?? space.isCatalogOpen;
  const onToggleInspector = props.onToggleInspector ?? space.toggleCatalog;
  const cdsState = props.cdsState ?? "ok";

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const identity = isMounted && user ? (
    <Link
      href="/profile"
      title={`Operador: ${user.email} (Ir a tu perfil)`}
      className="inline-flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container/85 px-unit-3 py-unit-2 text-on-surface backdrop-blur-md transition-colors duration-150 ease-out hover:bg-surface-container-high"
    >
      <UserIcon className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
      <span className="max-w-[80px] max-sm:max-w-[56px] truncate font-label text-label-md sm:max-w-[120px]">
        {getDisplayName(user)}
      </span>
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => setAuthModalOpen(true)}
      title="Iniciar sesión o registrarse"
      className="inline-flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container/85 px-unit-3 py-unit-2 text-on-surface backdrop-blur-md transition-colors duration-150 ease-out hover:bg-surface-container-high"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-on-surface-variant" aria-hidden="true" />
      <span className="font-label text-label-md">Acceso</span>
    </button>
  );

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col gap-unit-3 p-unit-3 sm:p-unit-5">
        <div className="flex items-center justify-between gap-unit-3">
          {/* Marca */}
          <div className="pointer-events-auto inline-flex items-center gap-unit-3 rounded-control border border-outline-variant bg-surface-container/85 px-unit-4 py-unit-2 backdrop-blur-md">
            <Logo size={20} />
            <Wordmark />
          </div>

          {/* Navegación de escritorio */}
          <nav
            aria-label="Herramientas del observatorio"
            className="pointer-events-auto hidden items-center gap-unit-1 rounded-full border border-outline-variant bg-surface-container/85 p-unit-1 backdrop-blur-md md:flex"
          >
            <ToolButton
              active={showCrosshair}
              label="Retícula"
              onClick={onToggleCrosshair}
              title="Alternar retícula central de inspección"
              icon={<Crosshair className="h-4 w-4" aria-hidden="true" />}
            />
            <ToolButton
              active={showGrid}
              label="Rejilla"
              onClick={onToggleGrid}
              title="Alternar rejilla de coordenadas celestes"
              icon={<Grid className="h-4 w-4" aria-hidden="true" />}
            />
            <ToolButton
              active={inspectorOpen}
              label="Catálogo"
              onClick={onToggleInspector}
              title="Abrir catálogo curado de objetos astronómicos"
              icon={<Compass className="h-4 w-4" aria-hidden="true" />}
            />
          </nav>

          {/* Fuente de datos, identidad y pantalla completa */}
          <div className="pointer-events-auto flex items-center gap-unit-2">
            <span className="hidden sm:inline-flex">
              <DataSourceIndicator cdsState={cdsState} />
            </span>
            {identity}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
              title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-outline-variant bg-surface-container/85 text-on-surface-variant backdrop-blur-md transition-colors duration-150 ease-out hover:text-on-surface hover:bg-surface-container-high max-sm:hidden"
            >
              {isFullscreen ? (
                <Minimize2 className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Navegación compacta móvil */}
        <nav
          aria-label="Herramientas del observatorio"
          className="pointer-events-auto grid grid-cols-3 gap-unit-1 rounded-control border border-outline-variant bg-surface-container/85 p-unit-1 backdrop-blur-md md:hidden"
        >
          <ToolButton
            active={showCrosshair}
            label="Retícula"
            onClick={onToggleCrosshair}
            title="Alternar retícula central de inspección"
            icon={<Crosshair className="h-4 w-4" aria-hidden="true" />}
          />
          <ToolButton
            active={showGrid}
            label="Rejilla"
            onClick={onToggleGrid}
            title="Alternar rejilla de coordenadas celestes"
            icon={<Grid className="h-4 w-4" aria-hidden="true" />}
          />
          <ToolButton
            active={inspectorOpen}
            label="Catálogo"
            onClick={onToggleInspector}
            title="Abrir catálogo curado de objetos astronómicos"
            icon={<Compass className="h-4 w-4" aria-hidden="true" />}
          />
        </nav>

        <ReducedVisionBanner visible={cdsState === "down"} />
      </header>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
