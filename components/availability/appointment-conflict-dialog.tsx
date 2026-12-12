"use client";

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

// ─── Props ──────────────────────────────────────────────────────────────────────

interface AppointmentConflictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentCount: number;
  onConfirm: () => void;
  /** Optional copy overrides (defaults keep the rule-deletion wording) */
  title?: string;
  description?: string;
  confirmLabel?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────────

export function AppointmentConflictDialog({
  open,
  onOpenChange,
  appointmentCount,
  onConfirm,
  title = "Eliminar Horario",
  description,
  confirmLabel = "Eliminar de todas formas",
}: AppointmentConflictDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description ??
              `Esta regla afecta a ${appointmentCount} turno${appointmentCount !== 1 ? "s" : ""}. Los turnos existentes no se modificarán, pero no se generarán nuevos turnos en estas fechas.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
