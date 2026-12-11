"use client";

import type { AvailabilityRule } from "@/app/dashboard/types";
import { groupAvailability } from "@/lib/availability/group";
import { AvailabilityDayCard } from "@/components/availability/availability-day-card";

// ─── Props ────────────────────────────────────────────────────────────────────

interface AvailabilityListProps {
  rules: AvailabilityRule[];
  onEditDay: (dayOfWeek: number) => void;
  onClearDay: (dayOfWeek: number) => void;
}

// ─── AvailabilityList ─────────────────────────────────────────────────────────

export function AvailabilityList({
  rules,
  onEditDay,
  onClearDay,
}: AvailabilityListProps) {
  const { weekly } = groupAvailability(rules);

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
    </div>
  );
}
