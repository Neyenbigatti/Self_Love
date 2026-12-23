"use client";

import { useState } from "react";
import {
  ACTIVE_APPOINTMENTS_MESSAGE,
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
  appointmentCount: number;
  /** Pending/confirmed appointments; when > 0 deletion is blocked up-front. */
  activeAppointmentCount?: number;
  onConfirm: () => Promise<void>;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export function TreatmentDeleteDialog({
  open,
  onOpenChange,
  treatmentName,
  appointmentCount,
  activeAppointmentCount = 0,
  onConfirm,
}: TreatmentDeleteDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedByServer, setBlockedByServer] = useState(false);
  const blocked = activeAppointmentCount > 0 || blockedByServer;

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      // avoid showing stale state on reopen
      setError(null);
      setBlockedByServer(false);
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
        setBlockedByServer(true);
        setError(ACTIVE_APPOINTMENTS_MESSAGE);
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
            {appointmentCount > 0 ? (
              <>
                Este tratamiento tiene <strong>{appointmentCount}</strong> turno
                {appointmentCount !== 1 ? "s" : ""} asociado
                {appointmentCount !== 1 ? "s" : ""}. Los turnos existentes no
                se modificarán, pero el tratamiento dejará de estar disponible
                para nuevas reservas.
              </>
            ) : (
              <>
                ¿Estás seguro de que querés eliminar este tratamiento? Esta
                acción no se puede deshacer.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {(error || blocked) && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive mx-6">
            {error ?? ACTIVE_APPOINTMENTS_MESSAGE}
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
            {appointmentCount > 0
              ? "Eliminar de todas formas"
              : "Eliminar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
