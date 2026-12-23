"use client";

import { RefreshCw, ShieldCheck, User } from "lucide-react";
import { CelestialAvatar } from "@/lib/auth/avatarGenerator";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface OperatorIdentityCardProps {
  email: string;
  avatarSeed: string;
  onRegenerateAvatar: () => void;
}

export function OperatorIdentityCard({
  email,
  avatarSeed,
  onRegenerateAvatar,
}: OperatorIdentityCardProps) {
  return (
    <Card tone="low" className="flex flex-col items-center gap-unit-4 p-unit-5">
      <div className="flex h-32 w-32 items-center justify-center rounded-full border border-outline-variant bg-surface-dim">
        <CelestialAvatar seed={avatarSeed} size={112} animated />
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

      <div className="flex w-full flex-col gap-unit-3 border-t border-outline-variant pt-unit-4">
        <div className="flex flex-col gap-unit-1">
          <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
            <User className="h-4 w-4" aria-hidden="true" />
            Operador
          </span>
          <span className="break-all font-mono text-mono-md text-on-surface">{email}</span>
        </div>

        <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high p-unit-3 text-body-sm text-on-surface">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
          <span>
            Sesión cifrada: tus observaciones solo son accesibles con tu cuenta.
          </span>
        </div>
      </div>
    </Card>
  );
}
