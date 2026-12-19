"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getNotesRepository, type MissionNote } from "@/lib/notes";
import {
  COSMIC_TARGETS,
  type CosmicTarget,
  getTargetDecimalCoords,
} from "@/lib/astronomy/targets";
import { getConstellation } from "@/lib/astronomy/coordinates";
import { getSupabaseClient } from "@/lib/supabase/client";
import { generateRandomSeed } from "@/lib/auth/avatarGenerator";
import { getDisplayName } from "@/lib/auth/displayName";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import { Logo, Wordmark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { OperatorIdentityCard } from "@/components/profile/OperatorIdentityCard";
import { AccountSecurityCard } from "@/components/profile/AccountSecurityCard";
import { ObservedCatalog } from "@/components/profile/ObservedCatalog";
import type { ObservedObjectSummary } from "@/components/profile/types";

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

export default function ProfilePage() {
  const router = useRouter();
  const { user, signOut, loading: authLoading } = useAuth();
  const notesRepo = useMemo(() => getNotesRepository(), []);

  const [userNotes, setUserNotes] = useState<MissionNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesReloadTick, setNotesReloadTick] = useState(0);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);

  const [avatarOverride, setAvatarOverride] = useState<{ userId: string; seed: string } | null>(
    null
  );

  const avatarSeed = useMemo(() => {
    if (!user) return "OP-INIT";
    if (avatarOverride?.userId === user.id) return avatarOverride.seed;
    if (typeof window === "undefined") return "OP-INIT";
    try {
      const saved = window.localStorage.getItem(`aetherscope:avatar:${user.id}`);
      if (saved) return saved;
      const initialSeed = user.email
        ? `OP-${user.email.slice(0, 4).toUpperCase()}`
        : generateRandomSeed();
      window.localStorage.setItem(`aetherscope:avatar:${user.id}`, initialSeed);
      return initialSeed;
    } catch {
      return "OP-INIT";
    }
  }, [user, avatarOverride]);

  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.location.hash.includes("type=recovery");
  });

  // Redirige enlaces de recuperación heredados a la ruta dedicada /reset-password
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

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [authLoading, user, router]);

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
        const name =
          firstNote.objectName ||
          `Sector RA ${firstNote.raDeg.toFixed(2)}° Dec ${firstNote.decDeg.toFixed(2)}°`;
        result.push({
          id: key,
          name,
          categoryLabel: "Sector de cielo profundo",
          constellation: constell,
          distance: "Campo profundo sin catálogo",
          formation:
            "Región de cielo profundo sin objeto catalogado; líneas espectrales de referencia.",
          detectedElements: [
            "H I (21cm) ref.",
            "He II ref.",
            "Polvo interestelar",
            "Continuo estelar",
          ],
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

  const activeSelectedId =
    selectedObjectId || (observedObjects.length > 0 ? observedObjects[0].id : null);
  const selectedObject = useMemo(() => {
    return observedObjects.find((o) => o.id === activeSelectedId) || observedObjects[0] || null;
  }, [observedObjects, activeSelectedId]);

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

      <main className="scrollbar-none flex-1 overflow-y-auto p-unit-3 sm:p-unit-5">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-unit-4 lg:grid-cols-12">
          <aside className="flex flex-col gap-unit-4 lg:col-span-4">
            <OperatorIdentityCard
              email={user.email ?? ""}
              avatarSeed={avatarSeed}
              onRegenerateAvatar={handleGenerateRandomAvatar}
            />

            <AccountSecurityCard
              userId={user.id}
              userEmail={user.email ?? ""}
              isRecoveryMode={isRecoveryMode}
              onRecoveryComplete={() => setIsRecoveryMode(false)}
            />
          </aside>

          <section className="flex flex-col gap-unit-4 lg:col-span-8">
            <ObservedCatalog
              observedObjects={observedObjects}
              selectedObject={selectedObject}
              activeSelectedId={activeSelectedId}
              notesLoading={notesLoading}
              notesError={notesError}
              catalogError={catalogError}
              onSelectObject={setSelectedObjectId}
              onRetryLoad={() => {
                setNotesError(null);
                setNotesLoading(true);
                setNotesReloadTick((n) => n + 1);
              }}
              onRequestDeleteObject={requestDeleteObject}
              onRequestDeleteNote={requestDeleteNote}
            />
          </section>
        </div>
      </main>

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
