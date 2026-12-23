import Image from "next/image";

interface LogoProps {
  size?: number;
  className?: string;
  title?: string;
}

/** Marca AetherScope: logo vectorial de marca. */
export function Logo({ size = 20, className = "", title }: LogoProps) {
  return (
    <Image
      src="/brand/logo.svg"
      width={size}
      height={size}
      alt={title ?? ""}
      unoptimized
      className={`shrink-0 ${className}`.trim()}
      aria-hidden={title ? undefined : true}
    />
  );
}

/** Wordmark: el único lugar con tracking amplio del sistema. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`text-wordmark font-medium text-on-surface ${className}`}>
      AETHERSCOPE
    </span>
  );
}

/** Lockup completo: usado en cabeceras y pantallas sin mapa. */
export function LogoLockup({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-unit-3 ${className}`}>
      <Logo size={20} />
      <Wordmark />
    </span>
  );
}
