"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvailabilityList } from "@/components/availability/availability-list";
import { AvailabilityDatesSection } from "@/components/availability/availability-dates-section";
import { AvailabilityDayEditor } from "@/components/availability/availability-day-editor";
import { DAY_NAMES } from "@/components/availability/availability-day-card";
import { AvailabilityForm } from "@/components/availability/availability-form";
import { ConfigureHours } from "@/components/availability/availability-configure-hours";
import { AppointmentConflictDialog } from "@/components/availability/appointment-conflict-dialog";
import type { AvailabilityRule } from "@/app/dashboard/types";
import {
  countNewlyUncovered,
  type ConflictAppointment,
} from "@/lib/availability/conflicts";
import type { DayIntervalDraft } from "@/lib/availability/group";

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AvailabilityPage() {
  const [rules, setRules] = useState<AvailabilityRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Form dialog state ────────────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);

  // ── Day editor state (0=Sunday … 6=Saturday, null = closed) ──────────────
  const [editingDay, setEditingDay] = useState<number | null>(null);

  // ── Clear-day conflict dialog state ──────────────────────────────────────
  const [clearState, setClearState] = useState<{
    dayOfWeek: number;
    appointmentCount: number;
  } | null>(null);

  // ── Fetch availability rules from API ─────────────────────────────────────
  const fetchRules = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/availability");
      if (!res.ok) throw new Error("Error al cargar los horarios");

      const data = await res.json();
      setRules(data.availability ?? []);
    } catch (err) {
      console.error("[availability] Failed to fetch:", err);
      setError(
        err instanceof Error ? err.message : "Error al cargar los horarios",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // ── CRUD Handlers ─────────────────────────────────────────────────────────

  const handleCreate = () => {
    setFormOpen(true);
  };

  // ── Count upcoming appointments left outside a day's availability ────────
  // Uses date/startTime/endTime/status from /api/appointments: past and
  // cancelled/completed appointments are ignored.
  const countDayConflicts = useCallback(
    async (
      dayOfWeek: number,
      newIntervals: DayIntervalDraft[],
    ): Promise<number> => {
      try {
        const res = await fetch("/api/appointments");
        if (!res.ok) return 0;
        const data = await res.json();
        const appointments: ConflictAppointment[] = data.appointments ?? [];
        const pad = (n: number) => String(n).padStart(2, "0");
        const n = new Date();
        const now = {
          today: `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`,
          time: `${pad(n.getHours())}:${pad(n.getMinutes())}`,
        };
        const oldIntervals = rules.filter(
          (r) => r.specificDate === null && r.dayOfWeek === dayOfWeek,
        );
        return countNewlyUncovered(
          appointments,
          dayOfWeek,
          oldIntervals,
          newIntervals,
          now,
        );
      } catch {
        return 0;
      }
    },
    [rules],
  );

  // ── Clear a whole day (PUT with no intervals) ───────────────────────────
  const performClearDay = useCallback(
    async (dayOfWeek: number) => {
      try {
        const res = await fetch("/api/availability/day", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dayOfWeek, intervals: [] }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Error al eliminar los horarios del día");
        }
        await fetchRules();
      } catch (err) {
        console.error("[availability] Failed to clear day:", err);
        alert(
          err instanceof Error
            ? err.message
            : "Error al eliminar los horarios del día",
        );
      }
    },
    [fetchRules],
  );

  // Count first: with conflicts show the dialog, otherwise a plain confirm
  const handleClearDay = useCallback(
    async (dayOfWeek: number) => {
      const count = await countDayConflicts(dayOfWeek, []);
      if (count > 0) {
        setClearState({ dayOfWeek, appointmentCount: count });
        return;
      }
      if (!confirm(`¿Eliminar todos los horarios del ${DAY_NAMES[dayOfWeek]}?`))
        return;
      await performClearDay(dayOfWeek);
    },
    [countDayConflicts, performClearDay],
  );

  const handleSaved = useCallback(() => {
    fetchRules();
  }, [fetchRules]);

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-56 bg-muted rounded" />
          <div className="h-4 w-72 bg-muted rounded" />
          <div className="h-48 bg-muted rounded-lg" />
          <div className="h-48 bg-muted rounded-lg" />
        </div>
      </div>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-semibold text-foreground">
            Disponibilidad
          </h1>
          <p className="text-muted-foreground mt-1">
            Gestioná tus horarios de atención
          </p>
        </div>
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-center max-w-md mx-auto">
          <Loader2 className="mx-auto size-8 text-destructive mb-3" />
          <h2 className="text-lg font-semibold text-foreground mb-2">
            No se pudieron cargar los horarios
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <button
            onClick={() => fetchRules()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent/90 transition-colors"
          >
            <Loader2 className="size-4" />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-semibold text-foreground">
            Disponibilidad
          </h1>
          <p className="text-muted-foreground mt-1">
            Configurá tus horarios de atención semanales y excepciones
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 size-4" />
          Agregar Horario
        </Button>
      </div>

      {/* Quick-set preset buttons */}
      <ConfigureHours onConfigured={fetchRules} />

      {/* Rule list */}
      <AvailabilityList
        rules={rules}
        onEditDay={setEditingDay}
        onClearDay={handleClearDay}
      />

      {/* Calendar: block specific dates */}
      <AvailabilityDatesSection rules={rules} onChanged={fetchRules} />

      {/* Day editor dialog */}
      <AvailabilityDayEditor
        dayOfWeek={editingDay}
        intervals={
          editingDay === null
            ? []
            : rules
                .filter(
                  (r) => r.specificDate === null && r.dayOfWeek === editingDay,
                )
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
        }
        onOpenChange={(open) => {
          if (!open) setEditingDay(null);
        }}
        onSaved={fetchRules}
        countConflicts={countDayConflicts}
      />

      {/* Create/Edit form dialog */}
      <AvailabilityForm
        open={formOpen}
        onOpenChange={setFormOpen}
        existingRules={rules}
        onSaved={handleSaved}
      />

      {/* Appointment conflict dialog on clearing a day */}
      <AppointmentConflictDialog
        open={clearState !== null}
        onOpenChange={(open) => {
          if (!open) setClearState(null);
        }}
        appointmentCount={clearState?.appointmentCount ?? 0}
        title={`Eliminar horarios del ${clearState ? DAY_NAMES[clearState.dayOfWeek] : ""}`}
        description={`Al eliminar todos los horarios, ${clearState?.appointmentCount ?? 0} turno${clearState?.appointmentCount === 1 ? "" : "s"} próximo${clearState?.appointmentCount === 1 ? "" : "s"} quedará${clearState?.appointmentCount === 1 ? "" : "n"} fuera de tu horario. Los turnos existentes no se modificarán, pero no se generarán nuevos turnos ese día.`}
        onConfirm={async () => {
          if (clearState) {
            const day = clearState.dayOfWeek;
            setClearState(null);
            await performClearDay(day);
          }
        }}
      />
    </div>
  );
}
