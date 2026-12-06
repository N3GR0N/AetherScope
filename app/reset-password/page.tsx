"use client";

import { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";
import { validatePasswordSecurity, validateEmailSecurity } from "@/lib/auth/supabaseAuthService";
import { Logo, Wordmark } from "@/components/brand/Logo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Lock,
  Loader2,
  User,
  Mail,
  Send,
  Circle,
} from "lucide-react";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Formulario 1: Nueva contraseña
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  // Formulario 2: Solicitar correo (si entra sin token)
  const [requestEmail, setRequestEmail] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Reglas de validación visual
  const hasMinLength = newPassword.length >= 6;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isFormValid = hasMinLength && hasUppercase && passwordsMatch;

  // Derivación segura de estado inicial a partir de parámetros de URL
  const initialMode = useMemo<"verifying" | "enter-new-password" | "request-reset-email">(() => {
    if (typeof window === "undefined") return "verifying";
    const errorParam = searchParams.get("error") || searchParams.get("error_description");
    if (errorParam || window.location.hash.includes("error=")) {
      return "request-reset-email";
    }
    const hasCode = searchParams.get("code");
    const hasHashTokens =
      window.location.hash.includes("access_token=") ||
      window.location.hash.includes("type=recovery");
    if (hasCode || hasHashTokens) {
      return "enter-new-password";
    }
    return "verifying";
  }, [searchParams]);

  const initialStatusMessage = useMemo(() => {
    const errorDesc = searchParams.get("error_description");
    const errorParam = searchParams.get("error");
    if (errorDesc || errorParam) {
      return {
        type: "error" as const,
        text: errorDesc || "El enlace de recuperación ha expirado o ya fue utilizado. Puedes solicitar uno nuevo a continuación.",
      };
    }
    if (typeof window !== "undefined" && window.location.hash.includes("error=")) {
      return {
        type: "error" as const,
        text: "El enlace de recuperación ha expirado o no es válido. Puedes solicitar uno nuevo a continuación.",
      };
    }
    return null;
  }, [searchParams]);

  const [viewMode, setViewMode] = useState<"verifying" | "enter-new-password" | "request-reset-email">(initialMode);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(initialStatusMessage);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let isMounted = true;

    if (!supabase) {
      const timer = setTimeout(() => {
        if (isMounted) {
          setViewMode("request-reset-email");
          setStatusMessage({ type: "error", text: "Servicio de autenticación no disponible." });
        }
      }, 0);
      return () => clearTimeout(timer);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setViewMode("enter-new-password");
        if (session?.user?.email) setUserEmail(session.user.email);
      }
    });

    const initAuth = async () => {
      const code = searchParams.get("code");
      if (code) {
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!isMounted) return;
          if (error) {
            setViewMode("request-reset-email");
            setStatusMessage({
              type: "error",
              text: "El enlace de recuperación es inválido o ha expirado. Solicita un nuevo correo.",
            });
          } else {
            setViewMode("enter-new-password");
            if (data?.user?.email) setUserEmail(data.user.email);
          }
        } catch {
          if (isMounted) {
            setViewMode("request-reset-email");
            setStatusMessage({
              type: "error",
              text: "Error al validar el código de seguridad. Solicita un nuevo enlace.",
            });
          }
        }
        return;
      }

      const hasHashTokens =
        typeof window !== "undefined" &&
        (window.location.hash.includes("access_token=") || window.location.hash.includes("type=recovery"));

      if (hasHashTokens) {
        if (isMounted) setViewMode("enter-new-password");
      }

      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (!isMounted) return;
        if (user && !error) {
          setViewMode("enter-new-password");
          setUserEmail(user.email || null);
        } else if (!hasHashTokens && !code) {
          setViewMode("request-reset-email");
        }
      } catch {
        if (isMounted && !hasHashTokens && !code) {
          setViewMode("request-reset-email");
        }
      }
    };

    void initAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [searchParams]);

  // Manejo de guardado de nueva contraseña
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const validation = validatePasswordSecurity(newPassword);
    if (!validation.valid) {
      setStatusMessage({ type: "error", text: validation.reason || "Contraseña inválida." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatusMessage({ type: "error", text: "Las contraseñas no coinciden." });
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Cliente de autenticación no configurado.");

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);

      setPasswordUpdated(true);
      setTimeout(() => {
        router.push("/profile");
      }, 2500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al actualizar la contraseña.";
      setStatusMessage({ type: "error", text: msg });
      setIsSubmitting(false);
    }
  };

  // Manejo de envío de correo de restablecimiento (si entra sin token)
  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const emailVal = validateEmailSecurity(requestEmail);
    if (!emailVal.valid) {
      setStatusMessage({ type: "error", text: emailVal.reason || "Correo no válido." });
      return;
    }

    setIsSendingEmail(true);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Cliente de autenticación no configurado.");

      const { error } = await supabase.auth.resetPasswordForEmail(requestEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw new Error(error.message);

      setEmailSent(true);
      setStatusMessage({
        type: "success",
        text: `Enlace de restablecimiento enviado a ${requestEmail.trim()}. Revisa tu bandeja de entrada o spam.`,
      });
    } catch (err) {
      let msg = err instanceof Error ? err.message : "Error al enviar correo de recuperación.";
      if (msg.toLowerCase().includes("rate limit") || msg.toLowerCase().includes("rate_limit")) {
        msg = "Límite de envíos alcanzado en el servidor de correo. Aguarda unos minutos antes de solicitar otro.";
      }
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const statusAlert = statusMessage ? (
    <div
      role={statusMessage.type === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-unit-2 rounded-control border p-unit-3 text-body-sm text-on-surface",
        statusMessage.type === "success"
          ? "border-success/40 bg-success/10"
          : "border-error/40 bg-error/10"
      )}
    >
      {statusMessage.type === "success" ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
      )}
      <span>{statusMessage.text}</span>
    </div>
  ) : null;

  const requirementRow = (met: boolean, label: string, fullWidth = false) => (
    <li
      className={cn(
        "flex items-center gap-unit-2 text-body-sm",
        fullWidth && "sm:col-span-2",
        met ? "text-success" : "text-on-surface-variant"
      )}
    >
      {met ? (
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {label}
    </li>
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-on-surface">
      <header className="flex h-14 shrink-0 items-center justify-between gap-unit-3 border-b border-outline-variant px-unit-4 sm:px-unit-6">
        <Link href="/" className="inline-flex items-center gap-unit-2" aria-label="AetherScope">
          <Logo size={20} />
          <Wordmark />
        </Link>

        <Link
          href="/"
          className="inline-flex h-9 max-sm:h-11 items-center gap-unit-2 rounded-control border border-outline-variant px-unit-3 font-label text-label-md text-on-surface transition-colors duration-150 ease-out hover:bg-surface-container-high"
        >
          <ArrowLeft className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          Ir al mapa
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center p-unit-4">
        <Card tone="container" className="flex w-full max-w-md flex-col gap-unit-5 p-unit-5 sm:p-unit-6">
          {/* Encabezado de la tarjeta */}
          <div className="flex items-center gap-unit-2 border-b border-outline-variant pb-unit-3">
            <Lock className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
            <span className="font-mono text-mono-sm text-on-surface-variant">
              {viewMode === "enter-new-password" ? "Nueva clave de acceso" : "Recuperación de acceso"}
            </span>
          </div>

          {/* 1. Verificando */}
          {viewMode === "verifying" && (
            <div className="flex flex-col items-center justify-center gap-unit-3 py-unit-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-on-surface-variant" aria-hidden="true" />
              <div className="flex flex-col gap-unit-1">
                <p className="font-label text-label-md text-on-surface">
                  Verificando enlace de recuperación…
                </p>
                <p className="text-body-sm text-on-surface-variant">
                  Validando el token con el centro de autenticación.
                </p>
              </div>
            </div>
          )}

          {/* 2. Formulario: Establecer nueva contraseña */}
          {viewMode === "enter-new-password" && !passwordUpdated && (
            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-unit-4">
              <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-low p-unit-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                <div className="flex flex-col gap-unit-1">
                  <span className="font-label text-label-md text-on-surface">Enlace autenticado</span>
                  <span className="text-body-sm text-on-surface-variant">
                    {userEmail ? (
                      <>
                        Estableciendo nueva credencial para{" "}
                        <span className="font-mono text-mono-sm text-on-surface">{userEmail}</span>.
                      </>
                    ) : (
                      "Ingresa tu nueva contraseña para actualizar tu cuenta."
                    )}
                  </span>
                </div>
              </div>

              <Input
                type="password"
                label="Nueva contraseña"
                icon={<Lock className="h-4 w-4" />}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres, 1 mayúscula"
                maxLength={128}
                autoComplete="new-password"
                disabled={isSubmitting}
                required
              />

              <Input
                type="password"
                label="Confirmar nueva contraseña"
                icon={<Lock className="h-4 w-4" />}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la contraseña exactamente"
                maxLength={128}
                autoComplete="new-password"
                disabled={isSubmitting}
                required
              />

              <ul
                aria-label="Requisitos de contraseña"
                className="grid grid-cols-1 gap-unit-2 rounded-control border border-outline-variant bg-surface-container-low p-unit-3 sm:grid-cols-2"
              >
                {requirementRow(hasMinLength, "Mínimo 6 caracteres")}
                {requirementRow(hasUppercase, "Al menos una mayúscula (A-Z)")}
                {requirementRow(passwordsMatch, "Las contraseñas coinciden", true)}
              </ul>

              {statusAlert}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={!isFormValid || isSubmitting}
                isLoading={isSubmitting}
                className="w-full"
              >
                {isSubmitting ? "Guardando contraseña…" : "Guardar nueva contraseña"}
              </Button>
            </form>
          )}

          {/* 3. Éxito al actualizar */}
          {viewMode === "enter-new-password" && passwordUpdated && (
            <div className="flex flex-col items-center gap-unit-4 py-unit-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-success/40 bg-success/10 text-success">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-unit-1">
                <p className="font-headline text-headline-md text-on-surface">
                  Contraseña actualizada
                </p>
                <p className="max-w-xs text-body-sm text-on-surface-variant">
                  Tus nuevas credenciales fueron guardadas. Redirigiendo a tu perfil de operador…
                </p>
              </div>

              <Link
                href="/profile"
                className="inline-flex h-9 max-sm:h-11 items-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-4 font-label text-label-md text-on-primary transition-opacity duration-150 ease-out hover:opacity-90"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                Ir a mi perfil
              </Link>
            </div>
          )}

          {/* 4. Formulario: Solicitar enlace */}
          {viewMode === "request-reset-email" && (
            <div className="flex flex-col gap-unit-4">
              <p className="text-body-sm text-on-surface-variant">
                Ingresa el correo electrónico asociado a tu cuenta de operador. Te enviaremos un
                enlace cifrado para definir tu nueva contraseña.
              </p>

              {statusAlert}

              {!emailSent ? (
                <form onSubmit={handleSendResetEmail} className="flex flex-col gap-unit-4">
                  <Input
                    type="email"
                    label="Correo electrónico"
                    icon={<Mail className="h-4 w-4" />}
                    value={requestEmail}
                    onChange={(e) => setRequestEmail(e.target.value)}
                    placeholder="nombre@dominio.org"
                    maxLength={254}
                    autoComplete="email"
                    disabled={isSendingEmail}
                    required
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={isSendingEmail || !requestEmail.trim()}
                    isLoading={isSendingEmail}
                    className="w-full"
                  >
                    {isSendingEmail ? (
                      "Enviando enlace…"
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Enviar enlace de recuperación
                      </>
                    )}
                  </Button>
                </form>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEmailSent(false);
                    setRequestEmail("");
                  }}
                  className="w-full"
                >
                  Enviar a otro correo
                </Button>
              )}

              <div className="flex items-center justify-between gap-unit-3 border-t border-outline-variant pt-unit-3 text-body-sm">
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-unit-1 text-on-surface-variant transition-colors duration-150 ease-out hover:text-on-surface"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Volver a mi perfil
                </Link>
                <Link
                  href="/"
                  className="text-on-surface-variant transition-colors duration-150 ease-out hover:text-on-surface"
                >
                  Volver al mapa
                </Link>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full flex-col items-center justify-center gap-unit-3 bg-surface text-on-surface">
          <Loader2 className="h-6 w-6 animate-spin text-on-surface-variant" aria-hidden="true" />
          <span className="font-mono text-mono-sm text-on-surface-variant">
            Iniciando protocolo de recuperación…
          </span>
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
