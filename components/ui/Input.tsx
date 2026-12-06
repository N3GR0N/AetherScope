"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  /** Icono decorativo a la izquierda. */
  icon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, success, icon, id, className, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error ? `${inputId}-error` : success ? `${inputId}-success` : undefined;

  return (
    <div className="flex flex-col gap-unit-2">
      {label && (
        <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {icon && (
          <span className="pointer-events-none absolute left-unit-3 flex text-on-surface-variant" aria-hidden="true">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full rounded-control border bg-surface-container-low px-unit-3 py-unit-2 text-body-md text-on-surface",
            "placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-0",
            "disabled:opacity-40 disabled:cursor-not-allowed",
            icon ? "pl-unit-10" : "",
            error
              ? "border-error"
              : success
              ? "border-success"
              : "border-outline-variant",
            className
          )}
          {...props}
        />
      </div>

      {error && (
        <p id={`${inputId}-error`} className="text-body-sm text-error" role="alert">
          {error}
        </p>
      )}
      {!error && success && (
        <p id={`${inputId}-success`} className="text-body-sm text-success">
          {success}
        </p>
      )}
      {!error && !success && hint && (
        <p className="text-body-sm text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
});
