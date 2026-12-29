"use client";

import { TIME_INPUT_CLASS } from "./time-input-class";
import { useEffect, useState } from "react";
import { Ban, Loader2, Plus, Trash2 } from "lucide-react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  validateDayIntervals,
  type DayIntervalDraft,
} from "@/lib/availability/group";
import { fullDayInterval, isFullDayRows, parseDateString } from "@/lib/availability/calendar";
import { capitalizeFirst } from "@/components/availability/format-date-label";
import { AppointmentConflictDialog } from "@/components/availability/appointment-conflict-dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Draft {
  uid: number;
  startTime: string;
  endTime: string;
  type: DayIntervalDraft["type"];
  label: string;
}

interface AvailabilityDateEditorProps {
  /** Dates being edited (YYYY-MM-DD, sorted), or null when closed */
  dates: string[] | null;
  /** Existing exception rows of those dates */
  rules: AvailabilityRule[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  /** Upcoming appointments left uncovered after replacing these dates' intervals */
  countConflicts: (
    dates: string[],
    intervals: DayIntervalDraft[],
  ) => Promise<number>;
}

const fmt = (date: string, opts: Intl.DateTimeFormatOptions) =>
  parseDateString(date).toLocaleDateString("es-AR", opts);

export function formatDatesTitle(dates: string[]): string {
  if (dates.length === 0) return "";
  const long: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  };
  if (dates.length === 1) return capitalizeFirst(fmt(dates[0], long));
  const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  return `${fmt(dates[0], short)} al ${fmt(dates[dates.length - 1], short)} (${dates.length} días)`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AvailabilityDateEditor({
  dates,
  rules,
  onOpenChange,
  onSaved,
  countConflicts,
}: AvailabilityDateEditorProps) {
  const open = dates !== null && dates.length > 0;
  const [mode, setMode] = useState<"full" | "partial">("full");
  const [label, setLabel] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [nextUid, setNextUid] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [conflict, setConflict] = useState<{
    count: number;
    payload: DayIntervalDraft[];
    clearing: boolean;
  } | null>(null);

  const hasExisting = rules.length > 0;

  // Seed the form whenever the editor opens for another selection
  const key = dates?.join(",") ?? "";
  useEffect(() => {
    if (!dates || dates.length === 0) return;
    // Prefill only when editing a single existing date
    const rows = dates.length === 1 ? rules : [];
    const sorted = [...rows].sort((a, b) =>
      a.startTime.localeCompare(b.startTime),
    );
    if (sorted.length > 0 && !isFullDayRows(sorted)) {
      setMode("partial");
      setLabel("");
      setDrafts(
        sorted.map((r, index) => ({
          uid: index,
          startTime: r.startTime,
          endTime: r.endTime,
          type: r.type,
          label: r.label ?? "",
        })),
      );
      setNextUid(sorted.length);
    } else {
      setMode("full");
      setLabel(sorted[0]?.label ?? "");
      setDrafts([]);
      setNextUid(0);
    }
    setError(null);
    setSaving(false);
    setConfirmClear(false);
    setConflict(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = (uid: number, patch: Partial<Draft>) => {
    setDrafts((prev) => prev.map((d) => (d.uid === uid ? { ...d, ...patch } : d)));
    setError(null);
  };

  const remove = (uid: number) => {
    setDrafts((prev) => prev.filter((d) => d.uid !== uid));
    setError(null);
  };

  const add = () => {
    setDrafts((prev) => [
      ...prev,
      { uid: nextUid, startTime: "09:00", endTime: "13:00", type: "blocked", label: "" },
    ]);
    setNextUid((n) => n + 1);
    setError(null);
  };

  const persist = async (payload: DayIntervalDraft[], clearing: boolean) => {
    if (!dates) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/availability/dates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dates, intervals: payload }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          data.error ??
            (clearing
              ? "No se pudo quitar el bloqueo"
              : "No se pudieron guardar los cambios"),
        );
        return;
      }
      onSaved();
      onOpenChange(false);
    } catch {
      setError(
        clearing
          ? "No se pudo quitar el bloqueo"
          : "No se pudieron guardar los cambios",
      );
    } finally {
      setSaving(false);
    }
  };

  const submit = async (payload: DayIntervalDraft[], clearing: boolean) => {
    if (!dates) return;
    setSaving(true);
    let count = 0;
    try {
      count = await countConflicts(dates, payload);
    } finally {
      setSaving(false);
    }
    if (count > 0) {
      setConflict({ count, payload, clearing });
      return;
    }
    await persist(payload, clearing);
  };

  const handleSave = async () => {
    let payload: DayIntervalDraft[];
    if (mode === "full") {
      payload = [fullDayInterval(label)];
    } else {
      if (drafts.length === 0) {
        setError("Agregá al menos un horario para bloquear");
        return;
      }
      payload = drafts.map((d) => ({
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
    }
    await submit(payload, false);
  };

  const modeBtn = (value: "full" | "partial", text: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === value}
      onClick={() => {
        setMode(value);
        setError(null);
        if (value === "partial" && drafts.length === 0) add();
      }}
      className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
        mode === value
          ? "border-accent bg-accent/10 text-foreground"
          : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      {text}
    </button>
  );

  const conflictWord = (n: number) =>
    `${n} turno${n === 1 ? "" : "s"} próximo${n === 1 ? "" : "s"}`;

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">
            {dates ? formatDatesTitle(dates) : ""}
          </DialogTitle>
          <DialogDescription>
            Bloqueá el día completo o solo algunos horarios. No se ofrecerán
            turnos en lo bloqueado.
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

          <div role="radiogroup" aria-label="Tipo de bloqueo" className="flex gap-2">
            {modeBtn("full", "Día completo")}
            {modeBtn("partial", "Horarios puntuales")}
          </div>

          {mode === "full" ? (
            <Input
              value={label}
              maxLength={100}
              onChange={(e) => {
                setLabel(e.target.value);
                setError(null);
              }}
              placeholder="Motivo (ej: Feriado, Vacaciones, Capacitación)"
              aria-label="Motivo"
            />
          ) : (
            <div className="flex flex-col gap-3">
              {drafts.map((d) => (
                <div
                  key={d.uid}
                  className="rounded-lg border border-l-4 border-l-rose-500 bg-card p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-sm lg:text-xs font-medium text-rose-700 dark:text-rose-400">
                      <Ban className="size-3" />
                      Bloqueado
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => remove(d.uid)}
                      title="Quitar horario"
                      aria-label="Quitar horario"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="time"
 className={TIME_INPUT_CLASS}
                      value={d.startTime}
                      onChange={(e) => update(d.uid, { startTime: e.target.value })}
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
                      placeholder="Motivo (opcional)"
                      aria-label="Motivo"
                    />
                  </div>
                </div>
              ))}
              <div>
                <Button type="button" variant="outline" size="sm" onClick={add}>
                  <Plus className="mr-1 size-4" />
                  Agregar horario
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2 gap-2 sm:justify-between">
          {hasExisting ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => setConfirmClear(true)}
              disabled={saving}
            >
              Quitar bloqueo
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
              Guardar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quitar bloqueo</AlertDialogTitle>
            <AlertDialogDescription>
              {dates && dates.length > 1
                ? `Vas a quitar los bloqueos de las ${dates.length} fechas seleccionadas.`
                : "Vas a quitar el bloqueo de esta fecha."}{" "}
              Volverá a regir tu horario semanal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmClear(false);
                void submit([], true);
              }}
            >
              Quitar bloqueo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AppointmentConflictDialog
        open={conflict !== null}
        onOpenChange={(o) => {
          if (!o) setConflict(null);
        }}
        appointmentCount={conflict?.count ?? 0}
        title={conflict?.clearing ? "Quitar bloqueo" : "Bloquear fechas"}
        description={`Estos cambios dejan ${conflictWord(conflict?.count ?? 0)} fuera de tu horario. Los turnos existentes no se modificarán, pero no se generarán nuevos turnos en esos horarios.`}
        confirmLabel="Continuar de todas formas"
        onConfirm={async () => {
          if (conflict) {
            const { payload, clearing } = conflict;
            setConflict(null);
            await persist(payload, clearing);
          }
        }}
      />
    </Dialog>
  );
}
