"use client";

import { Ban, Coffee, Pencil, Plus, Trash2 } from "lucide-react";
import type { AvailabilityRule } from "@/app/dashboard/types";
import { Button } from "@/components/ui/button";

// ─── Constants ────────────────────────────────────────────────────────────────

export const DAY_NAMES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

// ─── Props ────────────────────────────────────────────────────────────────────

interface AvailabilityDayCardProps {
  dayOfWeek: number;
  intervals: AvailabilityRule[];
  onEdit: () => void;
  onClear: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AvailabilityDayCard({
  dayOfWeek,
  intervals,
  onEdit,
  onClear,
}: AvailabilityDayCardProps) {
  const name = DAY_NAMES[dayOfWeek];
  const isEmpty = intervals.length === 0;

  return (
    <div
      className={`flex flex-col rounded-lg border bg-card p-4 transition-colors ${
        isEmpty ? "border-dashed border-border bg-card/50" : "border-border"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-base font-semibold text-foreground">
          {name}
        </h3>
        {!isEmpty && (
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="size-8 text-muted-foreground hover:text-foreground"
              title="Editar día"
              aria-label={`Editar ${name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClear}
              className="size-8 text-muted-foreground hover:text-destructive"
              title="Eliminar todos los horarios del día"
              aria-label={`Eliminar horarios de ${name}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </div>

      {isEmpty ? (
        <div className="mt-3 flex flex-1 flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">Sin horarios</p>
          <Button
            variant="outline"
            size="sm"
            onClick={onEdit}
            aria-label={`Agregar horario el ${name}`}
          >
            <Plus className="mr-1 size-4" />
            Agregar horario
          </Button>
        </div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {intervals.map((i) => {
            const isBreak = i.type === "break";
            const isBlocked = i.type === "blocked";
            return (
              <li
                key={i.id}
                className={`flex items-center gap-2 rounded-md border-l-4 px-2.5 py-1.5 text-sm ${
                  isBlocked
                    ? "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-400"
                    : isBreak
                      ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      : "border-accent bg-accent/10 text-foreground"
                }`}
              >
                {isBreak && <Coffee className="size-3.5 shrink-0" />}
                {isBlocked && <Ban className="size-3.5 shrink-0" />}
                <span className="font-medium tabular-nums">
                  {i.startTime} – {i.endTime}
                </span>
                <span className="truncate text-sm lg:text-xs text-muted-foreground">
                  {isBlocked ? "Bloqueado" : isBreak ? "Descanso" : "Disponible"}
                  {i.label ? ` · ${i.label}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
