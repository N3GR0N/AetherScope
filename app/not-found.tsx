import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-surface p-unit-4 text-on-surface">
      <div className="surface-enter flex w-full max-w-md flex-col gap-unit-5 rounded-card border border-outline-variant bg-surface-container-low p-unit-6">
        <span className="font-mono text-mono-lg text-on-surface-variant tabular-nums">404</span>

        <div className="flex flex-col gap-unit-2">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Sector o ruta no encontrada
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Las coordenadas o la ruta solicitada no corresponden a una vista válida del
            observatorio.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex h-11 w-full items-center justify-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-6 font-label text-body-md text-on-primary transition-opacity duration-150 ease-out hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver al observatorio
        </Link>
      </div>
    </main>
  );
}
