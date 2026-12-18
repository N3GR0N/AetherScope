"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { getNotesRepository, type MissionNote } from "@/lib/notes";
import { COSMIC_TARGETS, type CosmicTarget, getTargetDecimalCoords } from "@/lib/astronomy/targets";
import { formatCoordinates, getConstellation } from "@/lib/astronomy/coordinates";
import { getSupabaseClient } from "@/lib/supabase/client";
import { CelestialAvatar, generateRandomSeed } from "@/lib/auth/avatarGenerator";
import { validatePasswordSecurity } from "@/lib/auth/supabaseAuthService";
import { getDisplayName } from "@/lib/auth/displayName";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { Logo, Wordmark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge, DataChip } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";
import {
  ArrowLeft,
  RefreshCw,
  User,
  KeyRound,
  ShieldCheck,
  Telescope,
  Atom,
  Compass,
  FileText,
  Clock,
  ExternalLink,
  Lock,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Layers,
  Trash2,
} from "lucide-react";

interface ObservedObjectSummary {
  id: string;
  name: string;
  categoryLabel: string;
  constellation: string;
  distance: string;
  formation: string;
  detectedElements: string[];
  sizeDisplay: string;
  raDeg: number;
  decDeg: number;
  fovDeg: number;
  notes: MissionNote[];
}

function formatCooldown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const PRIMARY_LINK_CLASS =
  "inline-flex h-8 max-sm:h-11 items-center justify-center gap-unit-2 rounded-control border border-primary bg-primary px-unit-3 font-label text-label-sm text-on-primary transition-opacity duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function ProfilePage() {
  const router = useRouter();
  const { user, signOut, loading: authLoading } = useAuth();
  const notesRepo = useMemo(() => getNotesRepository(), []);

  // 1. Estado de notas y objetos observados
  const [userNotes, setUserNotes] = useState<MissionNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesReloadTick, setNotesReloadTick] = useState(0);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);

  // 2. Estado de avatar generativo derivado del usuario activo
  const [avatarOverride, setAvatarOverride] = useState<{ userId: string; seed: string } | null>(null);

  const avatarSeed = useMemo(() => {
    if (!user) return "OP-INIT";
    if (avatarOverride?.userId === user.id) return avatarOverride.seed;
    if (typeof window === "undefined") return "OP-INIT";
    try {
      const saved = window.localStorage.getItem(`aetherscope:avatar:${user.id}`);
      if (saved) return saved;
      const initialSeed = user.email ? `OP-${user.email.slice(0, 4).toUpperCase()}` : generateRandomSeed();
      window.localStorage.setItem(`aetherscope:avatar:${user.id}`, initialSeed);
      return initialSeed;
    } catch {
      return "OP-INIT";
    }
  }, [user, avatarOverride]);

  // 3. Estado de cambio de contraseña con intervalo de 5 minutos por usuario
  const [passwordMsg, setPasswordMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now());

  // Reloj de actualización cada segundo para derivar el temporizador sin desincronizaciones
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Cálculo derivado puro del tiempo de espera para el usuario activo (evita bloqueos cruzados)
  const cooldownSeconds = useMemo(() => {
    if (typeof window === "undefined" || !user?.id) return 0;
    try {
      const raw = window.localStorage.getItem(`aetherscope:pwd_change:${user.id}`);
      if (!raw) return 0;
      const elapsedMs = currentTime - parseInt(raw, 10);
      const remainingMs = 5 * 60 * 1000 - elapsedMs; // 5 minutos exactos
      return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
    } catch {
      return 0;
    }
  }, [user, currentTime]);

  // 4. Estado para definir nueva contraseña en modo recuperación / confirmación
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.location.hash.includes("type=recovery");
  });
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const recoveryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (recoveryTimeoutRef.current) {
        clearTimeout(recoveryTimeoutRef.current);
      }
    };
  }, []);

  // Si se ingresó a /profile con tokens o código de recuperación (ej. enlaces de correos anteriores),
  // redirigir inmediatamente a la interfaz dedicada /reset-password preservando parámetros
  useEffect(() => {
    if (typeof window === "undefined") return;
    const search = window.location.search;
    const hash = window.location.hash;
    const hasRecovery =
      search.includes("code=") ||
      search.includes("recovery=true") ||
      search.includes("mode=recovery") ||
      hash.includes("type=recovery") ||
      hash.includes("access_token=");

    if (hasRecovery) {
      router.replace(`/reset-password${search}${hash}`);
    }
  }, [router]);

  // 5. Estado de confirmación para modal estilizado de eliminación
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    type: "note" | "object";
    title: string;
    description: string;
    targetName?: string;
    noteId?: string;
    objectSummary?: ObservedObjectSummary;
    isProcessing?: boolean;
  }>({
    isOpen: false,
    type: "note",
    title: "",
    description: "",
  });

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Redirigir a inicio si no está autenticado tras cargar
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [authLoading, user, router]);

  // Cargar notas del usuario
  useEffect(() => {
    let active = true;
    if (!user) return;

    notesRepo
      .list()
      .then((notes) => {
        if (active) {
          setUserNotes(notes);
          setNotesError(null);
          setNotesLoading(false);
        }
      })
      .catch((err) => {
        console.warn("[AetherScope] Error cargando notas del perfil:", err);
        if (active) {
          const message =
            err instanceof Error
              ? err.message
              : "No se pudo leer la bitácora de observaciones.";
          setNotesError(message);
          setNotesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [notesRepo, user, notesReloadTick]);

  // Agrupar las notas por objeto observado y construir fichas técnicas
  const observedObjects: ObservedObjectSummary[] = useMemo(() => {
    if (!userNotes.length) return [];

    const map = new Map<string, MissionNote[]>();

    userNotes.forEach((note) => {
      const key = note.objectId || `${note.raDeg.toFixed(2)},${note.decDeg.toFixed(2)}`;
      const existing = map.get(key) || [];
      existing.push(note);
      map.set(key, existing);
    });

    const result: ObservedObjectSummary[] = [];

    map.forEach((notesForObj, key) => {
      const firstNote = notesForObj[0];
      const matchedTarget = COSMIC_TARGETS.find(
        (t) => t.id === firstNote.objectId || t.id === key
      );

      if (matchedTarget) {
        const coords = getTargetDecimalCoords(matchedTarget);
        result.push({
          id: matchedTarget.id,
          name: matchedTarget.name,
          categoryLabel: getCategoryLabel(matchedTarget.category),
          constellation: matchedTarget.constellation,
          distance: matchedTarget.distance,
          formation: matchedTarget.description,
          detectedElements: matchedTarget.spectroscopy.detectedElements,
          sizeDisplay: matchedTarget.majorDiameterArcmin
            ? `${matchedTarget.majorDiameterArcmin}′ × ${matchedTarget.minorDiameterArcmin || matchedTarget.majorDiameterArcmin}′`
            : "Extensión difusa",
          raDeg: coords.raDeg,
          decDeg: coords.decDeg,
          fovDeg: matchedTarget.fov,
          notes: notesForObj,
        });
      } else {
        const constell = getConstellation(firstNote.raDeg, firstNote.decDeg);
        const name = firstNote.objectName || `Sector RA ${firstNote.raDeg.toFixed(2)}° Dec ${firstNote.decDeg.toFixed(2)}°`;
        result.push({
          id: key,
          name,
          categoryLabel: "Sector de cielo profundo",
          constellation: constell,
          distance: "Campo profundo sin catálogo",
          formation:
            "Región de cielo profundo sin objeto catalogado; líneas espectrales de referencia.",
          detectedElements: ["H I (21cm) ref.", "He II ref.", "Polvo interestelar", "Continuo estelar"],
          sizeDisplay: `${(firstNote.radiusDeg * 120).toFixed(1)}′ (FOV de captura)`,
          raDeg: firstNote.raDeg,
          decDeg: firstNote.decDeg,
          fovDeg: firstNote.radiusDeg * 2,
          notes: notesForObj,
        });
      }
    });

    return result;
  }, [userNotes]);

  // Selección activa derivada
  const activeSelectedId = selectedObjectId || (observedObjects.length > 0 ? observedObjects[0].id : null);
  const selectedObject = useMemo(() => {
    return observedObjects.find((o) => o.id === activeSelectedId) || observedObjects[0] || null;
  }, [observedObjects, activeSelectedId]);

  // Generar nuevo avatar aleatorio
  const handleGenerateRandomAvatar = () => {
    if (!user) return;
    const newSeed = generateRandomSeed();
    setAvatarOverride({ userId: user.id, seed: newSeed });
    try {
      window.localStorage.setItem(`aetherscope:avatar:${user.id}`, newSeed);
    } catch {
      // Best-effort
    }
  };

  // Solicitar cambio de contraseña por correo con intervalo de 5 minutos
  const handleRequestPasswordReset = async () => {
    if (!user?.email || !user?.id) return;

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

      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        throw new Error(error.message);
      }

      const now = Date.now();
      try {
        window.localStorage.setItem(`aetherscope:pwd_change:${user.id}`, now.toString());
      } catch {
        // Best-effort
      }
      setCurrentTime(now);

      setPasswordMsg({
        type: "success",
        text: `Se envió un enlace de confirmación a ${user.email}. Revisa tu bandeja de entrada para completar el cambio.`,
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

  // Guardar nueva contraseña confirmada
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdateMsg(null);

    const validation = validatePasswordSecurity(newPassword);
    if (!validation.valid) {
      setUpdateMsg({ type: "error", text: validation.reason || "Contraseña no válida." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setUpdateMsg({ type: "error", text: "Las contraseñas no coinciden." });
      return;
    }

    setUpdatingPassword(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Cliente Supabase no configurado.");

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);

      setUpdateMsg({
        type: "success",
        text: "Contraseña actualizada. Credencial de acceso renovada.",
      });
      setNewPassword("");
      setConfirmPassword("");
      if (recoveryTimeoutRef.current) {
        clearTimeout(recoveryTimeoutRef.current);
      }
      recoveryTimeoutRef.current = setTimeout(() => {
        setIsRecoveryMode(false);
        recoveryTimeoutRef.current = null;
      }, 2500);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error al actualizar la contraseña.";
      setUpdateMsg({ type: "error", text: message });
    } finally {
      setUpdatingPassword(false);
    }
  };

  // 6. Solicitud y confirmación de eliminación con modal técnico estilizado
  const requestDeleteNote = (note: MissionNote) => {
    const snippet = note.body.length > 55 ? `${note.body.slice(0, 55)}...` : note.body;
    setDeleteModalState({
      isOpen: true,
      type: "note",
      title: "Eliminar observación",
      description: "¿Deseas eliminar esta observación de tu bitácora de misión?",
      targetName: `"${snippet}"`,
      noteId: note.id,
      isProcessing: false,
    });
  };

  const requestDeleteObject = (objectSummary: ObservedObjectSummary) => {
    const count = objectSummary.notes.length;
    setDeleteModalState({
      isOpen: true,
      type: "object",
      title: "Eliminar objeto",
      description: `¿Confirmas la eliminación de este objeto del catálogo? Se borrarán ${count} ${
        count === 1 ? "observación registrada" : "observaciones registradas"
      }.`,
      targetName: objectSummary.name,
      objectSummary,
      isProcessing: false,
    });
  };

  const handleConfirmDelete = async () => {
    setCatalogError(null);
    if (deleteModalState.type === "note" && deleteModalState.noteId) {
      setDeleteModalState((s) => ({ ...s, isProcessing: true }));
      try {
        await notesRepo.remove(deleteModalState.noteId);
        setUserNotes((prev) => prev.filter((n) => n.id !== deleteModalState.noteId));
        setDeleteModalState((s) => ({ ...s, isOpen: false, isProcessing: false }));
      } catch (err: unknown) {
        console.warn("[AetherScope] Error eliminando nota:", err);
        const message =
          err instanceof Error ? err.message : "No se pudo eliminar la observación.";
        setCatalogError(message);
        setDeleteModalState((s) => ({ ...s, isOpen: false, isProcessing: false }));
      }
    } else if (deleteModalState.type === "object" && deleteModalState.objectSummary) {
      setDeleteModalState((s) => ({ ...s, isProcessing: true }));
      try {
        const noteIds = deleteModalState.objectSummary.notes.map((n) => n.id);
        await notesRepo.removeMany(noteIds);
        setUserNotes((prev) => prev.filter((n) => !noteIds.includes(n.id)));
        if (selectedObjectId === deleteModalState.objectSummary.id) {
          setSelectedObjectId(null);
        }
        setDeleteModalState((s) => ({ ...s, isOpen: false, isProcessing: false }));
      } catch (err: unknown) {
        console.warn("[AetherScope] Error eliminando elemento:", err);
        const message =
          err instanceof Error ? err.message : "No se pudo eliminar el objeto del catálogo.";
        setCatalogError(message);
        setDeleteModalState((s) => ({ ...s, isOpen: false, isProcessing: false }));
      }
    }
  };

  function getCategoryLabel(category: CosmicTarget["category"]): string {
    switch (category) {
      case "nebula":
        return "Nebulosa de emisión / H II";
      case "galaxy":
        return "Galaxia espiral";
      case "deep-field":
        return "Campo profundo / lente";
      case "black-hole":
        return "Objeto compacto / agujero negro";
      default:
        return "Objeto cósmico";
    }
  }

  if (authLoading || !user) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-surface text-on-surface">
        <div className="flex flex-col items-center gap-unit-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
          <span className="font-mono text-mono-sm text-on-surface-variant">
            Verificando identidad de operador…
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-surface text-on-surface">
      {/* ─── Cabecera ─── */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-unit-3 border-b border-outline-variant px-unit-3 sm:px-unit-5">
        <div className="flex min-w-0 items-center gap-unit-2 sm:gap-unit-3">
          <Link
            href="/"
            title="Regresar al Observatorio"
            className="inline-flex h-9 max-sm:h-11 shrink-0 items-center gap-unit-2 rounded-control border border-outline-variant px-unit-3 font-label text-label-md text-on-surface transition-colors duration-150 ease-out hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
            <span className="hidden sm:inline">Observatorio</span>
          </Link>

          <Link
            href="/"
            className="hidden items-center gap-unit-2 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
          >
            <Logo size={18} />
            <Wordmark />
          </Link>

          <span className="truncate font-mono text-mono-sm text-on-surface-variant">
            Perfil de operador
          </span>

          <span className="hidden truncate font-label text-label-md text-on-surface sm:inline">
            {getDisplayName(user)}
          </span>
        </div>

        <Button variant="ghost" size="sm" onClick={() => signOut()} title="Cerrar sesión">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Cerrar sesión</span>
        </Button>
      </header>

      {/* ─── Contenido ─── */}
      <main className="scrollbar-none flex-1 overflow-y-auto p-unit-3 sm:p-unit-5">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-unit-4 lg:grid-cols-12">
          {/* Columna izquierda: identidad y seguridad */}
          <aside className="flex flex-col gap-unit-4 lg:col-span-4">
            <Card tone="low" className="flex flex-col items-center gap-unit-4 p-unit-5">
              <div className="flex h-32 w-32 items-center justify-center rounded-card border border-outline-variant bg-surface-dim">
                <CelestialAvatar seed={avatarSeed} size={112} />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleGenerateRandomAvatar}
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
                  <span className="break-all font-mono text-mono-md text-on-surface">{user.email}</span>
                </div>

                <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high p-unit-3 text-body-sm text-on-surface">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                  <span>
                    Sesión cifrada: tus observaciones solo son accesibles con tu cuenta.
                  </span>
                </div>
              </div>
            </Card>

            {/* Seguridad y cambio de contraseña */}
            <Card tone="low" className="flex flex-col gap-unit-3 p-unit-5">
              <div className="flex items-center gap-unit-2 border-b border-outline-variant pb-unit-3">
                <KeyRound className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                <h2 className="font-title text-title-md text-on-surface">Seguridad de cuenta</h2>
              </div>

              {isRecoveryMode ? (
                <form onSubmit={handleUpdatePassword} className="flex flex-col gap-unit-3">
                  <div className="flex items-start gap-unit-2 rounded-control border border-outline-variant bg-surface-container-high p-unit-3 text-body-sm text-on-surface">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                    <span>Enlace de recuperación verificado. Define una nueva contraseña de acceso.</span>
                  </div>

                  <Input
                    type="password"
                    label="Nueva contraseña"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres, 1 mayúscula"
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />

                  <Input
                    type="password"
                    label="Confirmar contraseña"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />

                  {updateMsg && (
                    <div
                      role={updateMsg.type === "error" ? "alert" : "status"}
                      className={cn(
                        "flex items-start gap-unit-2 rounded-control border p-unit-3 text-body-sm text-on-surface",
                        updateMsg.type === "success"
                          ? "border-success/40 bg-success/10"
                          : "border-error/40 bg-error/10"
                      )}
                    >
                      {updateMsg.type === "success" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                      )}
                      <span>{updateMsg.text}</span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={updatingPassword}
                    isLoading={updatingPassword}
                    className="w-full"
                  >
                    {!updatingPassword && <Lock className="h-4 w-4" aria-hidden="true" />}
                    {updatingPassword ? "Actualizando…" : "Guardar nueva contraseña"}
                  </Button>
                </form>
              ) : (
                <>
                  <p className="text-body-sm text-on-surface-variant">
                    Las solicitudes de restablecimiento tienen un intervalo de espera de 5 minutos
                    entre intentos.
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
                </>
              )}
            </Card>
          </aside>

          {/* Columna derecha: catálogo personal */}
          <section className="flex flex-col gap-unit-4 lg:col-span-8">
            <Card tone="low" className="flex flex-1 flex-col gap-unit-4 p-unit-4 sm:p-unit-5">
              <div className="flex flex-wrap items-center justify-between gap-unit-2 border-b border-outline-variant pb-unit-3">
                <div className="flex items-center gap-unit-2">
                  <Telescope className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                  <h2 className="font-title text-title-md text-on-surface">
                    Catálogo personal de observaciones
                  </h2>
                </div>
                <Badge variant="outline">
                  {observedObjects.length}{" "}
                  {observedObjects.length === 1 ? "objeto" : "objetos"}
                </Badge>
              </div>

              {catalogError && (
                <div
                  role="alert"
                  className="flex items-start gap-unit-2 rounded-control border border-error/40 bg-error/10 p-unit-3 text-body-sm text-on-surface"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <span>{catalogError}</span>
                </div>
              )}

              {notesLoading ? (
                <div className="py-unit-12 text-center font-mono text-mono-sm text-on-surface-variant">
                  Cargando bitácora de observaciones…
                </div>
              ) : notesError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center gap-unit-3 py-unit-12 text-center"
                >
                  <AlertCircle className="h-8 w-8 text-error" aria-hidden="true" />
                  <div className="flex max-w-sm flex-col gap-unit-1">
                    <h3 className="font-headline text-headline-md text-on-surface">
                      Error al leer la bitácora
                    </h3>
                    <p className="text-body-sm text-on-surface-variant">{notesError}</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setNotesError(null);
                      setNotesLoading(true);
                      setNotesReloadTick((n) => n + 1);
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reintentar
                  </Button>
                </div>
              ) : observedObjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-unit-4 py-unit-12 text-center">
                  <FileText className="h-8 w-8 text-on-surface-variant" aria-hidden="true" />
                  <div className="flex max-w-sm flex-col gap-unit-1">
                    <h3 className="font-headline text-headline-md text-on-surface">
                      Sin objetos catalogados
                    </h3>
                    <p className="text-body-md text-on-surface-variant">
                      Apunta el instrumental hacia un sector de interés en el Observatorio para
                      iniciar tu bitácora.
                    </p>
                  </div>
                  <Link href="/" className={PRIMARY_LINK_CLASS}>
                    <Telescope className="h-3.5 w-3.5" aria-hidden="true" />
                    Ir al Observatorio
                  </Link>
                </div>
              ) : (
                <div className="grid flex-1 grid-cols-1 gap-unit-4 md:grid-cols-12">
                  {/* Lista de objetos */}
                  <div className="flex max-h-[320px] flex-col gap-unit-2 overflow-y-auto pr-unit-1 md:col-span-4 md:max-h-[640px]">
                    {observedObjects.map((obj) => {
                      const isSelected = obj.id === activeSelectedId;
                      const objCoords = formatCoordinates(obj.raDeg, obj.decDeg);
                      return (
                        <div
                          key={obj.id}
                          className={cn(
                            "flex items-start gap-unit-1 rounded-control border p-unit-1 transition-colors duration-150 ease-out",
                            isSelected
                              ? "border-outline bg-surface-container-high"
                              : "border-outline-variant bg-surface-container hover:bg-surface-container-high"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedObjectId(obj.id)}
                            aria-pressed={isSelected}
                            className="flex min-w-0 max-sm:min-h-11 flex-1 flex-col gap-unit-1 rounded-[6px] p-unit-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <span className="flex items-center justify-between gap-unit-2">
                              <span className="truncate font-label text-label-md text-on-surface">
                                {obj.name}
                              </span>
                              <span className="shrink-0 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                                {obj.notes.length}
                              </span>
                            </span>
                            <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
                              {obj.constellation} · {objCoords.raHms} {objCoords.decDms}
                            </span>
                          </button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => requestDeleteObject(obj)}
                            aria-label={`Eliminar ${obj.name} y todas sus notas`}
                            title={`Eliminar "${obj.name}" y todas sus notas`}
                            className="shrink-0"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Ficha comparativa y notas del objeto */}
                  {selectedObject && (
                    <div className="flex flex-col gap-unit-4 border-t border-outline-variant pt-unit-4 md:col-span-8 md:border-t-0 md:border-l md:pl-unit-5 md:pt-0">
                      <div className="flex flex-col justify-between gap-unit-3 border-b border-outline-variant pb-unit-3 sm:flex-row sm:items-start">
                        <div className="flex min-w-0 flex-1 flex-col gap-unit-1">
                          <span className="truncate font-mono text-mono-sm text-on-surface-variant">
                            {selectedObject.categoryLabel}
                          </span>
                          <h3 className="break-words font-headline text-headline-md text-on-surface">
                            {selectedObject.name}
                          </h3>
                          <span className="truncate font-mono text-mono-sm text-on-surface-variant tabular-nums">
                            {selectedObject.constellation} · {selectedObject.distance}
                          </span>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-unit-2 self-start">
                          <Link
                            href={`/analyze?ra=${selectedObject.raDeg.toFixed(5)}&dec=${selectedObject.decDeg.toFixed(5)}&fov=${selectedObject.fovDeg.toFixed(3)}`}
                            title="Abrir este sector en el laboratorio espectroscópico"
                            className={PRIMARY_LINK_CLASS}
                          >
                            <Telescope className="h-3.5 w-3.5" aria-hidden="true" />
                            Analizar
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>

                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => requestDeleteObject(selectedObject)}
                            title={`Eliminar "${selectedObject.name}" y todas sus notas`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Eliminar objeto
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-unit-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-unit-1">
                          <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                            Tipo de formación
                          </span>
                          <p className="text-body-sm leading-relaxed text-on-surface">
                            {selectedObject.formation}
                          </p>
                        </div>

                        <div className="flex flex-col gap-unit-1">
                          <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                            Dimensión y tamaño
                          </span>
                          <p className="font-mono text-mono-md text-on-surface tabular-nums">
                            {selectedObject.sizeDisplay}
                          </p>
                          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                            {selectedObject.raDeg.toFixed(3)}°, {selectedObject.decDeg.toFixed(3)}°
                          </span>
                        </div>

                        <div className="flex flex-col gap-unit-2 border-t border-outline-variant pt-unit-3 sm:col-span-2">
                          <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                            <Atom className="h-3.5 w-3.5" aria-hidden="true" />
                            Composición química y líneas espectrales
                          </span>
                          <div className="flex flex-wrap gap-unit-1">
                            {selectedObject.detectedElements.map((el) => (
                              <DataChip key={el}>{el}</DataChip>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-unit-2 border-t border-outline-variant pt-unit-3">
                        <div className="flex items-center justify-between gap-unit-2">
                          <span className="flex items-center gap-unit-2 text-body-sm text-on-surface-variant">
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            Notas registradas
                          </span>
                          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                            {selectedObject.notes.length}
                          </span>
                        </div>

                        <div className="flex max-h-56 flex-col divide-y divide-outline-variant overflow-y-auto pr-unit-1">
                          {selectedObject.notes.map((note) => (
                            <div
                              key={note.id}
                              className="flex items-start justify-between gap-unit-3 py-unit-3 first:pt-unit-1 last:pb-unit-1"
                            >
                              <div className="flex min-w-0 flex-1 flex-col gap-unit-1">
                                <span className="flex items-center gap-unit-2 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {new Date(note.createdAt).toLocaleDateString()} ·{" "}
                                  {new Date(note.createdAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                                <p className="break-words text-body-sm text-on-surface">{note.body}</p>
                              </div>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => requestDeleteNote(note)}
                                aria-label="Eliminar esta observación"
                                title="Eliminar esta observación"
                                className="shrink-0"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </section>
        </div>
      </main>

      {/* Modal de confirmación de eliminación */}
      <ConfirmDeleteModal
        isOpen={deleteModalState.isOpen}
        title={deleteModalState.title}
        description={deleteModalState.description}
        targetName={deleteModalState.targetName}
        isProcessing={deleteModalState.isProcessing}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteModalState((s) => ({ ...s, isOpen: false }))}
      />
    </div>
  );
}
