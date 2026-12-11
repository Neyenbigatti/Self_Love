"use client";

import type { AvailabilityRule } from "@/app/dashboard/types";
import { groupAvailability } from "@/lib/availability/group";
import { AvailabilityDayCard } from "@/components/availability/availability-day-card";
import { AvailabilityRuleCard } from "@/components/availability/availability-rule-card";

// ─── Props ────────────────────────────────────────────────────────────────────

interface AvailabilityListProps {
  rules: AvailabilityRule[];
  onEditDay: (dayOfWeek: number) => void;
  onClearDay: (dayOfWeek: number) => void;
  onEditException: (rule: AvailabilityRule) => void;
  onDeleteException: (rule: AvailabilityRule) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDisplayDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// ─── AvailabilityList ─────────────────────────────────────────────────────────

export function AvailabilityList({
  rules,
  onEditDay,
  onClearDay,
  onEditException,
  onDeleteException,
}: AvailabilityListProps) {
  const { weekly, exceptions } = groupAvailability(rules);

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3">
          <h2 className="text-lg font-serif font-semibold text-foreground">
            Horario Semanal
          </h2>
          <p className="text-sm text-muted-foreground">
            Horarios recurrentes que se repiten todas las semanas
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {weekly.map((day) => (
            <AvailabilityDayCard
              key={day.dayOfWeek}
              dayOfWeek={day.dayOfWeek}
              intervals={day.intervals}
              onEdit={() => onEditDay(day.dayOfWeek)}
              onClear={() => onClearDay(day.dayOfWeek)}
            />
          ))}
        </div>
      </section>

      {exceptions.length > 0 && (
        <section>
          <div className="mb-3">
            <h2 className="text-lg font-serif font-semibold text-foreground">
              Excepciones
            </h2>
            <p className="text-sm text-muted-foreground">
              Cambios puntuales para fechas específicas (feriados, días
              adicionales, etc.)
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {exceptions.map((group) => (
              <div
                key={group.date}
                className="rounded-lg border border-border bg-card p-4"
              >
                <h3 className="mb-3 font-serif text-base font-semibold capitalize text-foreground">
                  {formatDisplayDate(group.date)}
                </h3>
                <div className="space-y-2">
                  {group.rules.map((rule) => (
                    <AvailabilityRuleCard
                      key={rule.id}
                      rule={rule}
                      hideTitle
                      onEdit={() => onEditException(rule)}
                      onDelete={() => onDeleteException(rule)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
