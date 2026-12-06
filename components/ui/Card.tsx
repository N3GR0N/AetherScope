import { cn } from "@/lib/utils/cn";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Superficie: tarjetas sobre fondo (`high`) o dentro de paneles (`low`). */
  tone?: "low" | "container" | "high";
  as?: "div" | "section" | "article" | "aside";
}

const TONE_STYLES = {
  low: "bg-surface-container-low",
  container: "bg-surface-container",
  high: "bg-surface-container-high",
};

export function Card({
  tone = "low",
  as: Tag = "div",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={cn(
        "rounded-card border border-outline-variant",
        TONE_STYLES[tone],
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
