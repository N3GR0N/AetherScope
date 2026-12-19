"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Lock } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";

const COOLDOWN_DURATION_MS = 5 * 60 * 1000;

function formatCooldown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface AccountSecurityCardProps {
  userId: string;
  userEmail: string;
}

export function AccountSecurityCard({
  userId,
  userEmail,
}: AccountSecurityCardProps) {
  const [passwordMsg, setPasswordMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [lastResetSentAt, setLastResetSentAt] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now());

  const cooldownSeconds = useMemo(() => {
    let sentAt = lastResetSentAt;
    if (sentAt === null && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(`aetherscope:pwd_change:${userId}`);
        if (raw) {
          const parsed = parseInt(raw, 10);
          if (!Number.isNaN(parsed)) sentAt = parsed;
        }
      } catch {
        return 0;
      }
    }
    if (sentAt === null) return 0;
    const remainingMs = COOLDOWN_DURATION_MS - (currentTime - sentAt);
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  }, [userId, lastResetSentAt, currentTime]);

  const hasActiveCooldown = cooldownSeconds > 0;

  useEffect(() => {
    if (!hasActiveCooldown) return;
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [hasActiveCooldown]);

  const handleRequestPasswordReset = async () => {
    if (!userEmail || !userId) return;

    if (cooldownSeconds > 0) {
      setPasswordMsg({
        type: "error",
        text: `Restricción de seguridad activa: podrás solicitar otro correo en ${formatCooldown(cooldownSeconds)}.`,
      });
      return;
    }

    setPasswordLoading(true);
    setPasswordMsg(null);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        throw new Error("Cliente Supabase no configurado.");
      }

      const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        throw new Error(error.message);
      }

      const now = Date.now();
      try {
        window.localStorage.setItem(`aetherscope:pwd_change:${userId}`, now.toString());
      } catch {
        // Best-effort
      }
      setLastResetSentAt(now);
      setCurrentTime(now);

      setPasswordMsg({
        type: "success",
        text: `Se envió un enlace de confirmación a ${userEmail}. Revisa tu bandeja de entrada para completar el cambio.`,
      });
    } catch (err) {
      let message = err instanceof Error ? err.message : "Error al solicitar restablecimiento.";
      if (message.toLowerCase().includes("rate limit") || message.toLowerCase().includes("rate_limit")) {
        message = "Límite de envíos alcanzado en el servidor de correo. Aguarda unos minutos antes de solicitar otro.";
      }
      setPasswordMsg({ type: "error", text: message });
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <Card tone="low" className="flex flex-col gap-unit-3 p-unit-5">
      <div className="flex items-center gap-unit-2 border-b border-outline-variant pb-unit-3">
        <KeyRound className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        <h2 className="font-title text-title-md text-on-surface">Seguridad de cuenta</h2>
      </div>

      <p className="text-body-sm text-on-surface-variant">
        Las solicitudes de restablecimiento tienen un intervalo de espera de 5 minutos entre
        intentos.
      </p>

      {cooldownSeconds > 0 && (
        <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high p-unit-3 text-body-sm">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
          <div className="flex flex-col gap-unit-1">
            <span className="font-label text-label-md text-on-surface">
              Intervalo de seguridad activo
            </span>
            <span className="text-on-surface-variant">
              Próxima solicitud habilitada en{" "}
              <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                {formatCooldown(cooldownSeconds)}
              </span>
              .
            </span>
          </div>
        </div>
      )}

      {passwordMsg && (
        <div
          role={passwordMsg.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-unit-2 rounded-control border p-unit-3 text-body-sm text-on-surface",
            passwordMsg.type === "success"
              ? "border-success/40 bg-success/10"
              : "border-error/40 bg-error/10"
          )}
        >
          {passwordMsg.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          )}
          <span>{passwordMsg.text}</span>
        </div>
      )}

      <Button
        type="button"
        variant="primary"
        onClick={handleRequestPasswordReset}
        disabled={passwordLoading || cooldownSeconds > 0}
        isLoading={passwordLoading}
        className="w-full"
      >
        {!passwordLoading && <KeyRound className="h-4 w-4" aria-hidden="true" />}
        {cooldownSeconds > 0
          ? `Esperar (${formatCooldown(cooldownSeconds)})`
          : passwordLoading
          ? "Enviando correo…"
          : "Solicitar cambio por email"}
      </Button>
    </Card>
  );
}
