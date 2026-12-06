"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AetherScope] Error de interfaz:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-surface p-unit-4 text-on-surface">
      <div className="surface-enter flex w-full max-w-md flex-col gap-unit-5 rounded-card border border-outline-variant bg-surface-container-low p-unit-6">
        <span className="font-mono text-mono-lg text-error tabular-nums">500</span>

        <div className="flex flex-col gap-unit-2">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Fallo interno del instrumento
          </h1>
          <p className="text-body-md text-on-surface-variant">
            El módulo de procesamiento encontró un error inesperado al resolver la solicitud.
          </p>
        </div>

        <div className="flex flex-col gap-unit-2 sm:flex-row">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={reset}
            className="w-full sm:flex-1"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reintentar
          </Button>
          <Link
            href="/"
            className="inline-flex h-11 w-full items-center justify-center rounded-control border border-outline-variant bg-surface-container-high px-unit-4 font-label text-body-md text-on-surface transition-colors duration-150 ease-out hover:bg-surface-container-highest sm:flex-1"
          >
            Volver al observatorio
          </Link>
        </div>
      </div>
    </main>
  );
}
