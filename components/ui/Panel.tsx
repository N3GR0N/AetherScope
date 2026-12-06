import { cn } from "@/lib/utils/cn";

interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** `glass` solo sobre el mapa; `solid` para pantallas sin mapa. */
  tone?: "glass" | "glass-strong" | "solid";
  as?: "div" | "section" | "aside" | "article" | "header" | "footer";
}

const TONE_STYLES = {
  glass: "bg-surface-container/85 backdrop-blur-md",
  "glass-strong": "bg-surface-container/92 backdrop-blur-md",
  solid: "bg-surface-container",
};

/** Panel flotante perimetral. Borde fino 1px, radio 12px, sin sombras. */
export function Panel({
  tone = "glass",
  as: Tag = "div",
  className,
  children,
  ...props
}: PanelProps) {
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
