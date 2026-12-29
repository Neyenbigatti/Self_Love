"use client";

import { TIME_INPUT_CLASS } from "./time-input-class";
import { useEffect, useState } from "react";
import { Ban, Coffee, Loader2, Plus, Trash2 } from "lucide-react";
import type { AvailabilityRule } from "@/app/dashboard/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  validateDayIntervals,
  type DayIntervalDraft,
} from "@/lib/availability/group";
import { AppointmentConflictDialog } from "@/components/availability/appointment-conflict-dialog";
import { DAY_NAMES } from "@/components/availability/availability-day-card";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Draft {
  uid: number;
  startTime: string;
  endTime: string;
  type: "regular" | "break" | "blocked";
  label: string;
}

interface AvailabilityDayEditorProps {
  /** Day being edited (0=Sunday), or null when closed */
  dayOfWeek: number | null;
  /** Current intervals of that day, already sorted */
  intervals: AvailabilityRule[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  /**
   * Returns how many upcoming appointments would fall outside the day's
   * availability after saving these intervals. > 0 asks for confirmation.
   */
  countConflicts?: (
    dayOfWeek: number,
    intervals: DayIntervalDraft[],
  ) => Promise<number>;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AvailabilityDayEditor({
  dayOfWeek,
  intervals,
  onOpenChange,
  onSaved,
  countConflicts,
}: AvailabilityDayEditorProps) {
  const open = dayOfWeek !== null;
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [nextUid, setNextUid] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<{
    count: number;
    payload: DayIntervalDraft[];
  } | null>(null);

  // Re-seed drafts whenever the editor opens for a day
  useEffect(() => {
    if (dayOfWeek === null) return;
    setDrafts(
      intervals.map((i, index) => ({
        uid: index,
        startTime: i.startTime,
        endTime: i.endTime,
        type: i.type,
        label: i.label ?? "",
      })),
    );
    setNextUid(intervals.length);
    setError(null);
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayOfWeek]);

  const update = (uid: number, patch: Partial<Draft>) => {
    setDrafts((prev) =>
      prev.map((d) => (d.uid === uid ? { ...d, ...patch } : d)),
    );
    setError(null);
  };

  const remove = (uid: number) => {
    setDrafts((prev) => prev.filter((d) => d.uid !== uid));
    setError(null);
  };

  const add = (type: Draft["type"]) => {
    setDrafts((prev) => [
      ...prev,
      {
        uid: nextUid,
        startTime: type === "regular" ? "09:00" : "13:00",
        endTime: type === "regular" ? "17:00" : "14:00",
        type,
        label: "",
      },
    ]);
    setNextUid((n) => n + 1);
    setError(null);
  };

  const handleSave = async () => {
    if (dayOfWeek === null) return;

    const payload: DayIntervalDraft[] = drafts.map((d) => ({
      startTime: d.startTime,
      endTime: d.endTime,
      type: d.type,
      ...(d.label.trim() ? { label: d.label.trim() } : {}),
    }));

    const validationError = validateDayIntervals(payload);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (countConflicts) {
      setSaving(true);
      let count = 0;
      try {
        count = await countConflicts(dayOfWeek, payload);
      } finally {
        setSaving(false);
      }
      if (count > 0) {
        setConflict({ count, payload });
        return;
      }
    }

    await persist(dayOfWeek, payload);
  };

  const persist = async (day: number, payload: DayIntervalDraft[]) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/availability/day", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayOfWeek: day, intervals: payload }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudieron guardar los cambios del día");
        return;
      }
      onSaved();
      onOpenChange(false);
    } catch {
      setError("No se pudieron guardar los cambios del día");
    } finally {
      setSaving(false);
    }
  };

  const dayName = dayOfWeek !== null ? DAY_NAMES[dayOfWeek] : "";

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">
            Horarios del {dayName}
          </DialogTitle>
          <DialogDescription>
            Agregá, modificá o quitá los intervalos del día y guardá todo
            junto.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {drafts.length === 0 && (
            <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
              Este día no tiene horarios. Agregá un intervalo para empezar.
            </p>
          )}

          {drafts.map((d) => {
            const isBreak = d.type === "break";
            const isBlocked = d.type === "blocked";
            return (
              <div
                key={d.uid}
                className={`rounded-lg border border-l-4 bg-card p-3 ${
                  isBlocked
                    ? "border-l-rose-500"
                    : isBreak
                      ? "border-l-amber-500"
                      : "border-l-accent"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm lg:text-xs font-medium ${
                      isBlocked
                        ? "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                        : isBreak
                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                          : "bg-accent/10 text-accent-foreground"
                    }`}
                  >
                    {isBreak && <Coffee className="size-3" />}
                    {isBlocked && <Ban className="size-3" />}
                    {isBlocked
                      ? "Bloqueado"
                      : isBreak
                        ? "Descanso"
                        : "Disponible"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(d.uid)}
                    title="Quitar intervalo"
                    aria-label="Quitar intervalo"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="time"
 className={TIME_INPUT_CLASS}
                    value={d.startTime}
                    onChange={(e) =>
                      update(d.uid, { startTime: e.target.value })
                    }
                    aria-label="Hora de inicio"
                  />
                  <Input
                    type="time"
 className={TIME_INPUT_CLASS}
                    value={d.endTime}
                    onChange={(e) => update(d.uid, { endTime: e.target.value })}
                    aria-label="Hora de fin"
                  />
                  <Input
                    className="col-span-2"
                    value={d.label}
                    maxLength={100}
                    onChange={(e) => update(d.uid, { label: e.target.value })}
                    placeholder={
                      isBreak
                        ? "Etiqueta (ej: Almuerzo)"
                        : "Etiqueta (opcional)"
                    }
                    aria-label="Etiqueta"
                  />
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => add("regular")}
            >
              <Plus className="mr-1 size-4" />
              Agregar disponibilidad
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => add("break")}
            >
              <Coffee className="mr-1 size-4" />
              Agregar descanso
            </Button>
          </div>
        </div>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Guardar todos los cambios del día
          </Button>
        </DialogFooter>
      </DialogContent>

      <AppointmentConflictDialog
        open={conflict !== null}
        onOpenChange={(o) => {
          if (!o) setConflict(null);
        }}
        appointmentCount={conflict?.count ?? 0}
        title="Guardar cambios del día"
        description={`Estos cambios dejan ${conflict?.count ?? 0} turno${conflict?.count === 1 ? "" : "s"} próximo${conflict?.count === 1 ? "" : "s"} fuera de tu horario. Los turnos existentes no se modificarán, pero no se generarán nuevos turnos en esos horarios.`}
        confirmLabel="Guardar de todas formas"
        onConfirm={async () => {
          if (conflict && dayOfWeek !== null) {
            const payload = conflict.payload;
            setConflict(null);
            await persist(dayOfWeek, payload);
          }
        }}
      />
    </Dialog>
  );
}
