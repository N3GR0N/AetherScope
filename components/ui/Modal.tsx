"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Título visible en la cabecera. */
  title?: string;
  /** Subtítulo o etiqueta superior en mono. */
  eyebrow?: string;
  /** Nombre accesible si no hay título visible. */
  ariaLabel?: string;
  /** Ancho máximo; por defecto 28rem. */
  size?: "sm" | "md" | "lg" | "xl";
  /** `dialog` (centrado) o `drawer` (hoja inferior en móvil). */
  variant?: "dialog" | "drawer";
  /** Contenido de la cabecera a la derecha del título. */
  headerAccessory?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  closeDisabled?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export function Modal({
  isOpen,
  onClose,
  title,
  eyebrow,
  ariaLabel,
  size = "md",
  variant = "dialog",
  headerAccessory,
  children,
  footer,
  bodyClassName,
  closeDisabled = false,
  className,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !closeDisabled) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeDisabled, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex",
        variant === "dialog"
          ? "items-center justify-center p-unit-3 sm:p-unit-4"
          : "items-end justify-center sm:items-center p-0 sm:p-unit-4"
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar"
        disabled={closeDisabled}
        onClick={() => {
          if (!closeDisabled) onClose();
        }}
        className="fixed inset-0 bg-surface-dim/90"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
        className={cn(
          "relative z-10 flex w-full flex-col overflow-hidden border border-outline-variant bg-surface-container",
          variant === "dialog"
            ? "rounded-dialog"
            : "rounded-t-dialog sm:rounded-dialog max-h-[92vh]",
          SIZE_STYLES[size],
          className
        )}
      >
        {(title || headerAccessory) && (
          <header className="flex shrink-0 items-start justify-between gap-unit-4 border-b border-outline-variant px-unit-4 py-unit-3 sm:px-unit-5 sm:py-unit-4">
            <div className="flex flex-col gap-unit-1">
              {eyebrow && (
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  {eyebrow}
                </span>
              )}
              {title && (
                <h2 className="font-headline text-headline-md text-on-surface">
                  {title}
                </h2>
              )}
            </div>
            <div className="flex items-center gap-unit-2">
              {headerAccessory}
              <button
                type="button"
                onClick={onClose}
                disabled={closeDisabled}
                aria-label="Cerrar modal"
                className="inline-flex h-8 w-8 max-sm:h-11 max-sm:w-11 items-center justify-center rounded-control border border-outline-variant bg-surface-container-high text-on-surface-variant transition-colors duration-150 ease-out hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>
        )}

        <div className={cn("overflow-y-auto px-unit-4 py-unit-4 sm:px-unit-5", bodyClassName)}>
          {children}
        </div>

        {footer && (
          <footer className="shrink-0 border-t border-outline-variant px-unit-4 py-unit-3 sm:px-unit-5">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
