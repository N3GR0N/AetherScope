interface LogoProps {
  size?: number;
  className?: string;
  title?: string;
}

/** Marca AetherScope: círculo, cuatro marcas cardinales y núcleo. */
export function Logo({ size = 20, className = "", title }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 2V6M12 18V22M2 12H6M18 12H22" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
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
