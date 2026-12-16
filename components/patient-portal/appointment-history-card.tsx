"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar, Clock, Scissors } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/lib/types";

interface AppointmentHistoryCardProps {
  appointment: Appointment;
}

const statusStyles: Record<string, { label: string; className: string }> = {
  completed: {
    label: "Completado",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
  },
  cancelled: {
    label: "Cancelado",
    className: "bg-brand-warm-gray/20 text-gray-600 dark:text-gray-300",
  },
  pending: {
    label: "Pendiente",
    className: "bg-brand-warm-amber text-amber-800",
  },
  confirmed: {
    label: "Confirmado",
    className: "bg-brand-sage-light text-green-800 dark:text-green-300",
  },
};

export function AppointmentHistoryCard({
  appointment,
}: AppointmentHistoryCardProps) {
  const status = statusStyles[appointment.status] ?? statusStyles.completed;
  const isCancelled = appointment.status === "cancelled";

  return (
    <Card
      className={cn(
        "border-brand-warm-border transition-all duration-200",
        isCancelled && "opacity-70",
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          {/* Left: info */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Scissors className="size-4 shrink-0 text-brand-rose-dark" />
              <h3 className="truncate text-sm font-semibold text-foreground">
                {appointment.treatmentType}
              </h3>
            </div>

            <p className="text-sm text-muted-foreground lg:text-xs">
              {appointment.professionalName || "Profesional"}
            </p>

            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground lg:text-xs">
              <span className="flex items-center gap-1">
                <Calendar className="size-3.5 shrink-0" />
                <span className="sm:hidden">{format(appointment.date, "EEE d MMM", { locale: es })}</span>
                <span className="hidden sm:inline">{format(appointment.date, "EEEE, d MMMM yyyy", { locale: es })}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5 shrink-0" />
                {appointment.startTime} - {appointment.endTime}
              </span>
            </div>
          </div>

          {/* Right: status badge */}
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium lg:text-xs",
              status.className,
            )}
          >
            {status.label}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
