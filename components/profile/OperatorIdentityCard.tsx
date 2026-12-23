"use client";

import { RefreshCw, ShieldCheck } from "lucide-react";
import { CelestialAvatar } from "@/lib/auth/avatarGenerator";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface OperatorIdentityCardProps {
  email: string;
  displayName?: string | null;
  avatarSeed: string;
  onRegenerateAvatar: () => void;
}

export function OperatorIdentityCard({
  email,
  displayName,
  avatarSeed,
  onRegenerateAvatar,
}: OperatorIdentityCardProps) {
  const explicitName = displayName?.trim() || null;
  const trimmedEmail = email.trim();
  const primaryIdentity = explicitName || trimmedEmail || "Operador";
  const showEmailSecondary = Boolean(explicitName && trimmedEmail);

  return (
    <Card tone="low" className="flex flex-col items-center gap-unit-4 p-unit-5">
      <div className="flex h-32 w-32 items-center justify-center rounded-full border border-outline-variant bg-surface-dim">
        <CelestialAvatar seed={avatarSeed} size={112} animated />
      </div>

      <div className="flex w-full min-w-0 flex-col items-center gap-unit-1 text-center">
        <h1 className="max-w-full break-all font-title text-title-md text-on-surface">
          {primaryIdentity}
        </h1>
        {showEmailSecondary && (
          <p className="max-w-full break-all text-body-sm text-on-surface-variant">
            {trimmedEmail}
          </p>
        )}
      </div>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={onRegenerateAvatar}
        title="Generar nueva firma astronómica procedural"
        className="w-full"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Regenerar constelación
      </Button>

      <p className="flex w-full items-start gap-unit-2 text-left text-body-sm text-on-surface-variant">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Sesión cifrada: tus observaciones solo son accesibles con tu cuenta.
        </span>
      </p>
    </Card>
  );
}
