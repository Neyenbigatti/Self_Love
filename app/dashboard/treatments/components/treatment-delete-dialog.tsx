"use client";

import { useState } from "react";
import {
  deleteBlockMessage,
  isActiveAppointmentsError,
} from "@/lib/treatments/delete-block";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface TreatmentDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treatmentName: string;
  /** Pending/confirmed appointments only; when > 0 deletion is blocked up-front. */
  activeAppointmentCount?: number;
  onConfirm: () => Promise<void>;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export function TreatmentDeleteDialog({
  open,
  onOpenChange,
  treatmentName,
  activeAppointmentCount = 0,
  onConfirm,
}: TreatmentDeleteDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverBlockMessage, setServerBlockMessage] = useState<string | null>(null);
  const blockMessage = deleteBlockMessage(activeAppointmentCount, serverBlockMessage);
  const blocked = blockMessage !== null;

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      // avoid showing stale state on reopen
      setError(null);
      setServerBlockMessage(null);
    }
    onOpenChange(next);
  };

  const handleConfirm = async (event: React.MouseEvent<HTMLButtonElement>) => {
    // Radix closes the dialog on click; keep it open until the delete succeeds
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await onConfirm();
      handleOpenChange(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Algo salió mal";
      // Catch 409 "active appointments" errors
      if (isActiveAppointmentsError(message)) {
        setServerBlockMessage(message);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Eliminar &ldquo;{treatmentName}&rdquo;
          </AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? "Los turnos activos deben completarse o cancelarse antes de eliminar el tratamiento."
              : "¿Estás seguro de que querés eliminar este tratamiento? Esta acción no se puede deshacer."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {(blockMessage ?? error) && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive mx-6">
            {blockMessage ?? error}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={loading || blocked}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
