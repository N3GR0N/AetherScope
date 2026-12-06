"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  targetName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isProcessing?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export default function ConfirmDeleteModal({
  isOpen,
  title,
  description,
  targetName,
  confirmLabel = "Eliminar",
  cancelLabel = "Cancelar",
  isProcessing = false,
  onConfirm,
  onClose,
}: ConfirmDeleteModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      closeDisabled={isProcessing}
      size="md"
      ariaLabel={title}
      title={title}
      eyebrow="Confirmación"
      footer={
        <div className="flex flex-col-reverse gap-unit-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isProcessing}
            className="w-full sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void onConfirm()}
            disabled={isProcessing}
            isLoading={isProcessing}
            className="w-full sm:w-auto"
          >
            {!isProcessing && <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {isProcessing ? "Procesando…" : confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-unit-4">
        <p className="text-body-md text-on-surface-variant">{description}</p>

        {targetName && (
          <div className="flex items-center gap-unit-2 rounded-control border border-outline-variant bg-surface-container-low px-unit-3 py-unit-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-error" aria-hidden="true" />
            <span className="truncate font-mono text-mono-sm text-on-surface">{targetName}</span>
          </div>
        )}

        <div className="flex items-start gap-unit-2 rounded-control border border-error/40 bg-error/10 p-unit-3 text-body-sm text-on-surface">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>
            Esta operación es irreversible. Los registros seleccionados se eliminarán
            permanentemente.
          </span>
        </div>
      </div>
    </Modal>
  );
}
