"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 8px por defecto; `pill` solo para navegación o estado. */
  shape?: "rounded" | "pill";
  isLoading?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary border border-primary hover:opacity-90 active:opacity-80",
  secondary:
    "bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest",
  outline:
    "bg-transparent text-on-surface border border-outline-variant hover:bg-surface-container-high",
  ghost:
    "bg-transparent text-on-surface-variant border border-transparent hover:text-on-surface hover:bg-surface-container-high",
  danger:
    "bg-surface-container-high text-error border border-outline-variant hover:bg-error hover:text-on-error hover:border-error",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "h-8 max-sm:h-11 px-unit-3 text-label-sm gap-unit-2",
  md: "h-9 max-sm:h-11 px-unit-4 text-label-md gap-unit-2",
  lg: "h-11 px-unit-6 text-body-md gap-unit-2",
  icon: "h-9 w-9 max-sm:h-11 max-sm:w-11 p-0 text-label-md gap-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "secondary",
    size = "md",
    shape = "rounded",
    isLoading = false,
    disabled,
    className,
    children,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap font-label select-none",
        "transition-[color,background-color,border-color,opacity] duration-150 ease-out",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        shape === "pill" ? "rounded-full" : "rounded-control",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className
      )}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});
