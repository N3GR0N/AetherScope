import { cn } from "@/lib/utils/cn";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Punto de estado previo al texto (verde éxito / rojo error). */
  status?: "success" | "error" | "neutral";
  /** Estilo de píldora con borde. */
  variant?: "outline" | "filled";
}

const STATUS_DOT = {
  success: "bg-success",
  error: "bg-error",
  neutral: "bg-on-surface-variant",
};

export function Badge({
  status,
  variant = "outline",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-unit-2 rounded-full px-unit-2 py-unit-1 font-label text-label-sm",
        variant === "outline"
          ? "border border-outline-variant bg-surface-container-high text-on-surface"
          : "bg-surface-container-high text-on-surface",
        className
      )}
      {...props}
    >
      {status && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

interface DataChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Presente solo para documentar la forma del chip. */
  children?: React.ReactNode;
}

/** Chip cuadrado (4px) para firmas espectroscópicas y valores de catálogo. */
export function DataChip({ className, children, ...props }: DataChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border border-outline-variant bg-surface-container-high px-unit-2 py-unit-1 font-mono text-mono-sm text-on-surface-variant tabular-nums",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
