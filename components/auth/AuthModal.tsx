"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";
import {
  User,
  KeyRound,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Clock,
  Circle,
} from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MAX_FAILED_ATTEMPTS = 4;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutos de bloqueo tras 4 fallos
const STORAGE_LOCKOUT_KEY = "aetherscope:auth:lockout";

interface LockoutState {
  attempts: number;
  lockedUntil: number | null;
}

function getStoredLockout(): LockoutState {
  if (typeof window === "undefined") {
    return { attempts: 0, lockedUntil: null };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_LOCKOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LockoutState;
      if (parsed.lockedUntil && parsed.lockedUntil > new Date().getTime()) {
        return parsed;
      }
      window.localStorage.removeItem(STORAGE_LOCKOUT_KEY);
    }
  } catch {
    // Fallback defensivo
  }
  return { attempts: 0, lockedUntil: null };
}

function persistLockout(state: LockoutState): void {
  if (typeof window === "undefined") return;
  try {
    if (state.attempts === 0 && !state.lockedUntil) {
      window.localStorage.removeItem(STORAGE_LOCKOUT_KEY);
    } else {
      window.localStorage.setItem(STORAGE_LOCKOUT_KEY, JSON.stringify(state));
    }
  } catch {
    // Fallback defensivo
  }
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { user, signIn, signUp, signOut } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Estado de bloqueo por intentos fallidos
  const [lockout, setLockout] = useState<LockoutState>(getStoredLockout);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    const initial = getStoredLockout();
    if (initial.lockedUntil) {
      return Math.max(0, Math.ceil((initial.lockedUntil - new Date().getTime()) / 1000));
    }
    return 0;
  });

  // Reloj de cuenta regresiva cuando hay bloqueo activo
  useEffect(() => {
    if (!lockout.lockedUntil) return;

    const interval = setInterval(() => {
      const currentTime = new Date().getTime();
      const diff = Math.ceil((lockout.lockedUntil! - currentTime) / 1000);
      if (diff <= 0) {
        setSecondsRemaining(0);
        const resetState = { attempts: 0, lockedUntil: null };
        setLockout(resetState);
        persistLockout(resetState);
        setErrorMsg(null);
      } else {
        setSecondsRemaining(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockout.lockedUntil]);

  const isLockedOut = Boolean(lockout.lockedUntil && secondsRemaining > 0);

  // Reglas de validación de contraseña
  const hasMinLength = password.length >= 6;
  const hasUppercase = /[A-Z]/.test(password);
  const isPasswordValid = hasMinLength && hasUppercase;

  const remainingAttempts = useMemo(() => {
    return Math.max(0, MAX_FAILED_ATTEMPTS - lockout.attempts);
  }, [lockout.attempts]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isLockedOut) {
      setErrorMsg(`Acceso bloqueado. Espera ${formatSeconds(secondsRemaining)} antes de reintentar.`);
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg("Completa todos los campos requeridos.");
      return;
    }

    // Validación de contraseña en registro y login
    if (!isPasswordValid) {
      setErrorMsg("La contraseña debe tener al menos 6 caracteres y al menos una letra mayúscula (A-Z).");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        await signIn({ email: email.trim(), password });
        // Inicio exitoso: resetear contador de intentos fallidos
        const clearedState = { attempts: 0, lockedUntil: null };
        setLockout(clearedState);
        persistLockout(clearedState);
        setSuccessMsg("Operador autenticado. Cargando sesión…");
        setTimeout(() => {
          onClose();
        }, 800);
      } else {
        await signUp({ email: email.trim(), password });
        setSuccessMsg("Cuenta de operador creada.");
        setTimeout(() => {
          onClose();
        }, 1200);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error durante la autenticación.";

      if (mode === "signin") {
        const nextAttempts = lockout.attempts + 1;
        if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
          const lockedUntilTimestamp = new Date().getTime() + LOCKOUT_DURATION_MS;
          const remainingSec = Math.ceil(LOCKOUT_DURATION_MS / 1000);
          const lockedState = { attempts: nextAttempts, lockedUntil: lockedUntilTimestamp };
          setLockout(lockedState);
          persistLockout(lockedState);
          setSecondsRemaining(remainingSec);
          setErrorMsg(
            "Bloqueo de seguridad activado: superaste los 4 intentos permitidos. Espera 5 minutos para volver a intentar."
          );
        } else {
          const nextState = { attempts: nextAttempts, lockedUntil: null };
          setLockout(nextState);
          persistLockout(nextState);
          const left = MAX_FAILED_ATTEMPTS - nextAttempts;
          setErrorMsg(
            `${msg} Te quedan ${left} ${left === 1 ? "intento" : "intentos"} antes del bloqueo temporal.`
          );
        }
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al cerrar sesión.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  function formatSeconds(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      eyebrow="AetherScope · control de acceso"
      title={user ? "Sesión de operador" : "Acceso de operador"}
      className="max-h-[92vh]"
      bodyClassName="min-h-0"
    >
      {user ? (
        /* Usuario autenticado */
        <div className="flex flex-col gap-unit-5">
          <div className="flex flex-col gap-unit-2 rounded-control border border-outline-variant bg-surface-container-low p-unit-4">
            <div className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              <span>Operador identificado</span>
            </div>
            <span className="break-all font-mono text-mono-md text-on-surface">{user.email}</span>
          </div>

          <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high p-unit-3 text-body-sm text-on-surface">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            <span>
              Protección RLS activa: las notas de cada coordenada solo son visibles para este UID de
              operador.
            </span>
          </div>

          <Link
            href="/profile"
            onClick={onClose}
            className="inline-flex h-9 max-sm:h-11 w-full items-center justify-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-4 font-label text-label-md text-on-primary transition-opacity duration-150 ease-out hover:opacity-90"
          >
            <User className="h-4 w-4" aria-hidden="true" />
            Ir a mi perfil y bitácora
          </Link>

          <Button
            type="button"
            variant="danger"
            onClick={handleSignOut}
            disabled={loading}
            isLoading={loading}
            className="w-full"
          >
            {!loading && <LogOut className="h-4 w-4" aria-hidden="true" />}
            Desconectar sesión
          </Button>
        </div>
      ) : (
        /* Formulario de Login / Registro */
        <>
          {/* Selector de modo */}
          <div
            role="tablist"
            aria-label="Modo de acceso"
            className="grid grid-cols-2 gap-unit-1 rounded-control border border-outline-variant bg-surface-container-low p-unit-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={cn(
                "rounded-[6px] py-unit-2 font-label text-label-md transition-colors duration-150 ease-out",
                mode === "signin"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={cn(
                "rounded-[6px] py-unit-2 font-label text-label-md transition-colors duration-150 ease-out",
                mode === "signup"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              Registrarse
            </button>
          </div>

          {/* Bloqueo por fuerza bruta */}
          {isLockedOut ? (
            <div
              role="alert"
              className="flex items-start gap-unit-3 rounded-control border border-error/40 bg-error/10 p-unit-3"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
              <div className="flex flex-col gap-unit-1">
                <span className="font-label text-label-md text-on-surface">Terminal bloqueada</span>
                <span className="text-body-sm text-on-surface-variant">
                  Se excedió el límite de 4 intentos incorrectos. El acceso está suspendido
                  temporalmente.
                </span>
                <span className="flex items-center gap-unit-2 font-mono text-mono-sm text-on-surface tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-error" aria-hidden="true" />
                  Reintento habilitado en {formatSeconds(secondsRemaining)}
                </span>
              </div>
            </div>
          ) : (
            mode === "signin" &&
            lockout.attempts > 0 && (
              <div className="flex items-center justify-between gap-unit-3 rounded-control border border-outline-variant bg-surface-container-high px-unit-3 py-unit-2 text-body-sm">
                <span className="text-on-surface-variant">Intentos restantes</span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {remainingAttempts} / {MAX_FAILED_ATTEMPTS}
                </span>
              </div>
            )
          )}

          {/* Mensajes de error o éxito */}
          {errorMsg && !isLockedOut && (
            <div
              role="alert"
              className="flex items-start gap-unit-2 rounded-control border border-error/40 bg-error/10 p-unit-3 text-body-sm text-on-surface"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-unit-2 rounded-control border border-success/40 bg-success/10 p-unit-3 text-body-sm text-on-surface"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-unit-4">
            <Input
              type="email"
              label="Correo electrónico"
              icon={<User className="h-4 w-4" />}
              required
              maxLength={254}
              autoComplete="email"
              disabled={isLockedOut || loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombre@dominio.org"
            />

            <Input
              type="password"
              label="Contraseña"
              icon={<KeyRound className="h-4 w-4" />}
              required
              maxLength={128}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              disabled={isLockedOut || loading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />

            {mode === "signin" && (
              <div className="flex justify-end">
                <Link
                  href="/reset-password"
                  onClick={onClose}
                  className="text-body-sm text-on-surface-variant underline decoration-outline-variant underline-offset-2 transition-colors duration-150 ease-out hover:text-on-surface"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            )}

            {/* Requisitos de contraseña */}
            <ul
              aria-label="Requisitos de contraseña"
              className="flex flex-col gap-unit-2 rounded-control border border-outline-variant bg-surface-container-low p-unit-3"
            >
              <li
                className={cn(
                  "flex items-center gap-unit-2 text-body-sm",
                  hasMinLength ? "text-success" : "text-on-surface-variant"
                )}
              >
                {hasMinLength ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                Mínimo 6 caracteres
              </li>
              <li
                className={cn(
                  "flex items-center gap-unit-2 text-body-sm",
                  hasUppercase ? "text-success" : "text-on-surface-variant"
                )}
              >
                {hasUppercase ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                Al menos una letra mayúscula (A-Z)
              </li>
            </ul>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isLockedOut || loading || (mode === "signup" && !isPasswordValid)}
              isLoading={loading}
              className="w-full"
            >
              {isLockedOut
                ? `Bloqueado (${formatSeconds(secondsRemaining)})`
                : mode === "signin"
                ? "Iniciar sesión"
                : "Crear cuenta"}
            </Button>
          </form>

          <p className="border-t border-outline-variant pt-unit-3 text-center text-body-sm text-on-surface-variant">
            Máximo 4 intentos fallidos antes de un bloqueo preventivo de 5 minutos.
          </p>
        </>
      )}
    </Modal>
  );
}
