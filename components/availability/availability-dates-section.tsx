"use client";

import { useCallback, useMemo, useState } from "react";
import { es } from "react-day-picker/locale";
import type { DateRange } from "react-day-picker";
import { Ban, CalendarX, Pencil, Trash2 } from "lucide-react";
import type { AvailabilityRule } from "@/app/dashboard/types";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
import { BOOKING_WINDOW_DAYS } from "@/lib/constants";
import { clinicNow } from "@/lib/availability/now";
import {
  expandDateRange,
  exceptionKinds,
  isFullDayRows,
  MAX_RANGE_DATES,
  parseDateString,
  toDateString,
} from "@/lib/availability/calendar";
import {
  countNewlyUncoveredOnDates,
  type ConflictAppointment,
} from "@/lib/availability/conflicts";
import {
  groupAvailability,
  type DayIntervalDraft,
} from "@/lib/availability/group";
import { AvailabilityDateEditor } from "@/components/availability/availability-date-editor";
import { capitalizeFirst } from "@/components/availability/format-date-label";
import { AppointmentConflictDialog } from "@/components/availability/appointment-conflict-dialog";

// ─── Types / helpers ──────────────────────────────────────────────────────────

type CountConflicts = (
  dates: string[],
  intervals: DayIntervalDraft[],
) => Promise<number>;

interface AvailabilityDatesSectionProps {
  rules: AvailabilityRule[];
  onChanged: () => void;
}

const DOT =
  "after:absolute after:bottom-1 after:left-1/2 after:size-1.5 after:-translate-x-1/2 after:rounded-full";

const fmtLong = (date: string) =>
  capitalizeFirst(
    parseDateString(date).toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );

// ─── Section ──────────────────────────────────────────────────────────────────

export function AvailabilityDatesSection({
  rules,
  onChanged,
}: AvailabilityDatesSectionProps) {
  const [range, setRange] = useState<DateRange | undefined>();
  const [editing, setEditing] = useState<string[] | null>(null);
  const [clearing, setClearing] = useState<string | null>(null);

  const today = useMemo(() => {
    // Clinic-timezone "today" (the browser may be elsewhere), as a local-midnight Date.
    return parseDateString(clinicNow().today);
  }, []);
  const todayStr = toDateString(today);
  const windowEnd = useMemo(() => {
    const e = new Date(today);
    e.setDate(e.getDate() + BOOKING_WINDOW_DAYS);
    return e;
  }, [today]);

  const { exceptions } = useMemo(() => groupAvailability(rules), [rules]);
  const upcoming = exceptions.filter((g) => g.date >= todayStr);
  const kinds = useMemo(() => exceptionKinds(rules), [rules]);
  const datesOfKind = (kind: "full" | "partial") =>
    [...kinds].filter(([, k]) => k === kind).map(([d]) => parseDateString(d));

  const selectedDates = range?.from
    ? expandDateRange(
        toDateString(range.from),
        toDateString(range.to ?? range.from),
      )
    : [];
  const spanDays = range?.from
    ? Math.round(
        ((range.to ?? range.from).getTime() - range.from.getTime()) / 86400000,
      ) + 1
    : 0;
  const tooMany = spanDays > MAX_RANGE_DATES;

  // Upcoming appointments that would be left uncovered by the new intervals
  const countConflicts = useCallback<CountConflicts>(
    async (dates, intervals) => {
      try {
        const res = await fetch("/api/appointments");
        if (!res.ok) return 0;
        const data = await res.json();
        const appointments: ConflictAppointment[] = data.appointments ?? [];
        const pad = (n: number) => String(n).padStart(2, "0");
        const n = new Date();
        const now = {
          today: toDateString(n),
          time: `${pad(n.getHours())}:${pad(n.getMinutes())}`,
        };
        return countNewlyUncoveredOnDates(
          appointments,
          dates,
          rules.filter((r) => r.specificDate === null),
          rules.filter((r) => r.specificDate !== null),
          intervals,
          now,
        );
      } catch {
        return 0;
      }
    },
    [rules],
  );

  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-serif font-semibold text-foreground">
          Bloqueo de fechas
        </h2>
        <p className="text-sm text-muted-foreground">
          Elegí un día o un rango en el calendario para bloquearlo (feriados,
          vacaciones, capacitaciones).
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="self-start rounded-lg border border-border bg-card p-2 sm:p-3">
          <Calendar
            mode="range"
            locale={es}
            weekStartsOn={1}
            selected={range}
            onSelect={setRange}
            disabled={{ before: today }}
            startMonth={today}
            modifiers={{
              inWindow: { from: today, to: windowEnd },
              fullBlock: datesOfKind("full"),
              partialBlock: datesOfKind("partial"),
            }}
            modifiersClassNames={{
              inWindow: "bg-muted/60 rounded-md",
              fullBlock: `${DOT} after:bg-rose-500`,
              partialBlock: `${DOT} after:bg-amber-500`,
            }}
            className="mx-auto w-full p-0 sm:p-1 [&_th]:text-sm lg:[&_th]:text-[0.8rem]"
          />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 text-sm lg:text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-500" />
              Día completo bloqueado
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-500" />
              Horarios bloqueados
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-muted" />
              Próximos {BOOKING_WINDOW_DAYS} días (reservas abiertas)
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-border bg-card p-4">
            {selectedDates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Seleccioná una fecha, o hacé clic en dos fechas para elegir un
                rango. También podés bloquear fechas más allá de los próximos{" "}
                {BOOKING_WINDOW_DAYS} días.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-foreground">
                  {selectedDates.length === 1
                    ? `Fecha elegida: ${fmtLong(selectedDates[0])}`
                    : `${selectedDates.length} días elegidos`}
                </p>
                {tooMany && (
                  <p role="alert" className="text-sm text-destructive">
                    Podés elegir hasta {MAX_RANGE_DATES} días a la vez.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={tooMany}
                    onClick={() => setEditing(selectedDates)}
                  >
                    <Ban className="mr-1 size-4" />
                    Bloquear / editar fechas seleccionadas
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setRange(undefined)}
                  >
                    Limpiar selección
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium text-foreground">
              Próximas fechas bloqueadas
            </h3>
            {upcoming.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border py-4 text-center text-sm text-muted-foreground">
                No tenés fechas bloqueadas.
              </p>
            ) : (
              <div className="grid gap-2">
                {upcoming.map((g) => {
                  const full = isFullDayRows(g.rules);
                  const label = g.rules.find((r) => r.label)?.label;
                  return (
                    <div
                      key={g.date}
                      className="rounded-lg border border-border bg-card p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif text-sm font-semibold text-foreground">
                          {fmtLong(g.date)}
                        </h4>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditing([g.date])}
                            title="Editar fecha"
                            aria-label={`Editar ${fmtLong(g.date)}`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setClearing(g.date)}
                            title="Quitar bloqueo"
                            aria-label={`Quitar bloqueo de ${fmtLong(g.date)}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                      {full ? (
                        <p className="mt-2 flex items-center gap-2 rounded-md border-l-4 border-rose-500 bg-rose-500/10 px-2.5 py-1.5 text-sm text-rose-700 dark:text-rose-400">
                          <Ban className="size-3.5 shrink-0" />
                          <span className="font-medium">Día completo</span>
                          {label && (
                            <span className="truncate text-sm lg:text-xs text-muted-foreground">
                              · {label}
                            </span>
                          )}
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {g.rules.map((r) => (
                            <li
                              key={r.id}
                              className="flex items-center gap-2 rounded-md border-l-4 border-rose-500 bg-rose-500/10 px-2.5 py-1.5 text-sm text-rose-700 dark:text-rose-400"
                            >
                              <CalendarX className="size-3.5 shrink-0" />
                              <span className="font-medium tabular-nums">
                                {r.startTime} – {r.endTime}
                              </span>
                              {r.label && (
                                <span className="truncate text-sm lg:text-xs text-muted-foreground">
                                  · {r.label}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <AvailabilityDateEditor
        dates={editing}
        rules={
          editing
            ? rules.filter(
                (r) => r.specificDate && editing.includes(r.specificDate),
              )
            : []
        }
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        onSaved={() => {
          setRange(undefined);
          onChanged();
        }}
        countConflicts={countConflicts}
      />

      <ClearDateDialog
        date={clearing}
        countConflicts={countConflicts}
        onClose={() => setClearing(null)}
        onCleared={onChanged}
      />
    </section>
  );
}

// ─── Clear a single date from the list ────────────────────────────────────────

function ClearDateDialog({
  date,
  countConflicts,
  onClose,
  onCleared,
}: {
  date: string | null;
  countConflicts: CountConflicts;
  onClose: () => void;
  onCleared: () => void;
}) {
  const [conflictCount, setConflictCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clear = async (d: string) => {
    try {
      const res = await fetch("/api/availability/dates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dates: [d], intervals: [] }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudo quitar el bloqueo");
        return;
      }
      onCleared();
      onClose();
    } catch {
      setError("No se pudo quitar el bloqueo");
    }
  };

  const confirm = async () => {
    if (!date) return;
    setError(null);
    const count = await countConflicts([date], []);
    if (count > 0) {
      setConflictCount(count);
      return;
    }
    await clear(date);
  };

  return (
    <>
      <AlertDialog
        open={date !== null && conflictCount === null}
        onOpenChange={(o) => {
          if (!o) {
            setError(null);
            onClose();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quitar bloqueo</AlertDialogTitle>
            <AlertDialogDescription>
              Vas a quitar el bloqueo del {date ? fmtLong(date) : ""}. Volverá
              a regir tu horario semanal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirm();
              }}
            >
              Quitar bloqueo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AppointmentConflictDialog
        open={conflictCount !== null}
        onOpenChange={(o) => {
          if (!o) {
            setConflictCount(null);
            onClose();
          }
        }}
        appointmentCount={conflictCount ?? 0}
        title="Quitar bloqueo"
        description={`Esto deja ${conflictCount ?? 0} turno${conflictCount === 1 ? "" : "s"} próximo${conflictCount === 1 ? "" : "s"} fuera de tu horario. Los turnos existentes no se modificarán, pero no se generarán nuevos turnos en esos horarios.`}
        confirmLabel="Continuar de todas formas"
        onConfirm={async () => {
          const d = date;
          setConflictCount(null);
          if (d) await clear(d);
        }}
      />
    </>
  );
}
