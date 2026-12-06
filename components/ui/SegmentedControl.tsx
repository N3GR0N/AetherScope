"use client";

import { cn } from "@/lib/utils/cn";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `tablist` para navegación de vistas; `radiogroup` para selección de capa. */
  role?: "tablist" | "radiogroup";
  ariaLabel: string;
  className?: string;
  size?: "sm" | "md";
  /** Contenedor con píldora exterior. */
  shape?: "rounded" | "pill";
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  role = "tablist",
  ariaLabel,
  className,
  size = "sm",
  shape = "rounded",
}: SegmentedControlProps<T>) {
  const isTablist = role === "tablist";

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-unit-1 border border-outline-variant bg-surface-container-low p-unit-1",
        shape === "pill" ? "rounded-full" : "rounded-control",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role={isTablist ? "tab" : "radio"}
            aria-selected={isTablist ? active : undefined}
            aria-checked={!isTablist ? active : undefined}
            aria-disabled={option.disabled || undefined}
            disabled={option.disabled}
            title={option.title}
            onClick={() => !option.disabled && onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-unit-2 whitespace-nowrap font-label transition-colors duration-150 ease-out",
              shape === "pill" ? "rounded-full" : "rounded-control",
              size === "sm" ? "px-unit-3 py-unit-1 text-label-sm" : "px-unit-3 py-unit-2 text-label-md",
              active
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-on-surface",
              option.disabled && "cursor-not-allowed bg-surface-container-low line-through opacity-60",
              "disabled:cursor-not-allowed"
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
