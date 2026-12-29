"use client";

import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";

interface PatientDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  /** Called after the API confirmed the deletion. */
  onDeleted: () => void;
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.error === "string") return data.error;
  } catch {
    /* fall through */
  }
  return "Algo salió mal";
}

export function PatientDeleteDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  onDeleted,
}: PatientDeleteDialogProps) {
  const [typedName, setTypedName] = useState("");
  const [appointmentCount, setAppointmentCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load how many appointments will be deleted each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/patients/${patientId}/delete-preview`);
        if (!res.ok) throw new Error(await readError(res));
        const data = await res.json();
        if (!cancelled) setAppointmentCount(data.appointmentCount ?? 0);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Algo salió mal");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, patientId]);

  const handleOpenChange = (next: boolean) => {
    if (loading) return;
    if (!next) {
      setTypedName("");
      setError(null);
      setAppointmentCount(null);
    }
    onOpenChange(next);
  };

  const nameMatches = typedName.trim() === patientName.trim();

  const handleConfirm = async (event: React.MouseEvent<HTMLButtonElement>) => {
    // Radix closes the dialog on click; keep it open until the delete succeeds
    event.preventDefault();
    if (!nameMatches || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/patients/${patientId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readError(res));
      setTypedName("");
      onOpenChange(false);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Eliminar paciente &ldquo;{patientName}&rdquo;
          </AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer.{" "}
            {appointmentCount === null
              ? "Calculando turnos…"
              : appointmentCount === 0
                ? "La paciente no tiene turnos."
                : `Se eliminarán ${appointmentCount} ${appointmentCount === 1 ? "turno" : "turnos"} (pendientes, confirmados, completados y cancelados) y el horario volverá a quedar libre.`}{" "}
            Solo se pueden eliminar pacientes sin historia clínica.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form
          noValidate
          onSubmit={(e) => e.preventDefault()}
          className="mx-6 space-y-2"
        >
          <label htmlFor="delete-patient-name" className="text-sm font-medium">
            Escribí el nombre de la paciente para confirmar:{" "}
            <span className="font-semibold">{patientName}</span>
          </label>
          <Input
            id="delete-patient-name"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            autoComplete="off"
            disabled={loading}
          />
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive mx-6"
          >
            {error}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={loading || !nameMatches}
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
