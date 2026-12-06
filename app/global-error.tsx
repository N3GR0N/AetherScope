"use client";

import "./globals.css";
import { RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="bg-surface text-on-surface antialiased">
        <main className="flex min-h-screen w-full items-center justify-center bg-surface p-unit-4">
          <div className="flex w-full max-w-md flex-col gap-unit-5 rounded-card border border-outline-variant bg-surface-container-low p-unit-6">
            <span className="font-mono text-mono-lg text-error tabular-nums">500</span>

            <div className="flex flex-col gap-unit-2">
              <h1 className="font-headline text-headline-lg text-on-surface">
                Fallo interno del instrumento
              </h1>
              <p className="text-body-md text-on-surface-variant">
                El observatorio no pudo completar la carga. Reintentá la operación o volvé al mapa
                principal.
              </p>
            </div>

            <div className="flex flex-col gap-unit-2 sm:flex-row">
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-11 w-full items-center justify-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-6 font-label text-body-md text-on-primary transition-opacity duration-150 ease-out hover:opacity-90"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reintentar
              </button>
              {/* En global-error no hay contexto de router garantizado: navegación completa. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="inline-flex h-11 w-full items-center justify-center rounded-control border border-outline-variant bg-surface-container-high px-unit-4 font-label text-body-md text-on-surface transition-colors duration-150 ease-out hover:bg-surface-container-highest"
              >
                Volver al observatorio
              </a>
            </div>

            {error.digest && (
              <p className="font-mono text-mono-sm text-on-surface-variant">
                Referencia de error {error.digest}
              </p>
            )}
          </div>
        </main>
      </body>
    </html>
  );
}
