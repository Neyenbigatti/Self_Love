'use client';

import { format, addDays, subDays, startOfWeek, isSameDay, isToday } from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { statusLabel } from '@/lib/dashboard/appointment-detail';
import { Appointment } from '@/lib/types';
import { computeHourRange } from '@/lib/calendar/hour-range';

interface WeekViewProps {
  appointments: Appointment[];
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  onWeekChange: (direction: 'prev' | 'next') => void;
  onNewAppointment: () => void;
  onAppointmentClick: (appointment: Appointment) => void;
}


export function WeekView({
  appointments,
  selectedDate,
  onDateSelect,
  onWeekChange,
  onNewAppointment,
  onAppointmentClick,
}: WeekViewProps) {
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const { startHour: gridStartHour, endHour: gridEndHour } = computeHourRange(
    appointments.filter((apt) => weekDays.some((day) => isSameDay(apt.date, day))),
  );
  const timeSlots = Array.from(
    { length: gridEndHour - gridStartHour },
    (_, i) => `${String(gridStartHour + i).padStart(2, '0')}:00`,
  );

  const getAppointmentsForDay = (date: Date) => {
    return appointments.filter((apt) => isSameDay(apt.date, date));
  };

  const getAppointmentPosition = (startTime: string) => {
    const [hours, minutes] = startTime.split(':').map(Number);
    const startHour = gridStartHour;
    const hourHeight = 60;
    return ((hours - startHour) * hourHeight) + (minutes / 60 * hourHeight);
  };

  const getAppointmentHeight = (startTime: string, endTime: string) => {
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);
    const duration = (endHours * 60 + endMinutes) - (startHours * 60 + startMinutes);
    return (duration / 60) * 60;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-accent/15 border-accent text-accent dark:text-teal-300';
      case 'pending':
        return 'bg-amber-50 border-amber-400 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
      case 'cancelled':
        return 'bg-red-50 border-red-300 text-red-600 line-through opacity-60 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300';
      case 'completed':
        return 'bg-muted border-muted-foreground/30 text-muted-foreground';
      default:
        return 'bg-secondary border-border';
    }
  };

  const dayAppointments = getAppointmentsForDay(selectedDate)
    .slice()
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="flex flex-col h-full">
      {/* Mobile (<lg): single-day view with day selector (S8) */}
      <div className="flex flex-col h-full min-h-0 lg:hidden">
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="text-lg font-semibold text-foreground capitalize truncate">
            {format(selectedDate, 'MMMM yyyy', { locale: es })}
          </h2>
          <Button onClick={onNewAppointment} className="gap-2 shrink-0">
            <Plus data-icon="inline-start" />
            Nuevo Turno
          </Button>
        </div>

        {/* Week strip */}
        <div className="grid grid-cols-7 gap-1 pb-3 border-b border-border">
          {weekDays.map((day) => {
            const selected = isSameDay(day, selectedDate);
            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => onDateSelect(day)}
                aria-label={format(day, "EEEE d 'de' MMMM", { locale: es })}
                aria-pressed={selected}
                className={cn(
                  'min-w-0 rounded-lg py-2 text-center transition-colors',
                  selected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/50',
                )}
              >
                <div className="text-sm uppercase">{format(day, 'EEE', { locale: es })}</div>
                <div className={cn('text-lg leading-tight', isToday(day) && !selected && 'text-accent font-bold', selected && 'font-semibold')}>
                  {format(day, 'd')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Day selector */}
        <div className="flex items-center justify-between gap-2 py-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onDateSelect(subDays(selectedDate, 1))}
            aria-label="Día anterior"
            className="size-10 shrink-0"
          >
            <ChevronLeft />
          </Button>
          <div className="min-w-0 text-center text-base font-medium first-letter:uppercase">
            {format(selectedDate, "EEEE d 'de' MMMM", { locale: es })}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onDateSelect(addDays(selectedDate, 1))}
            aria-label="Día siguiente"
            className="size-10 shrink-0"
          >
            <ChevronRight />
          </Button>
        </div>

        {/* Day appointments */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {dayAppointments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No hay turnos para este día
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {dayAppointments.map((apt) => (
                <button
                  key={apt.id}
                  type="button"
                  onClick={() => onAppointmentClick(apt)}
                  title={`${apt.patientName} — ${apt.treatmentType} (${apt.startTime})`}
                  className={cn(
                    'w-full rounded-lg border-l-4 px-3 py-2 text-left text-sm cursor-pointer transition-all duration-150 hover:shadow-md hover:-translate-y-px hover:brightness-95 dark:hover:brightness-125 hover:ring-2 hover:ring-current/25 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    getStatusColor(apt.status),
                  )}
                >
                  <div className="font-semibold">
                    {apt.startTime} – {apt.endTime}
                  </div>
                  <div className="font-medium break-words">{apt.patientName}</div>
                  <div className="opacity-80 break-words">{apt.treatmentType}</div>
                  <div className="opacity-70">{statusLabel(apt.status) ?? apt.status}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Desktop (>=lg): week view */}
      <div className="hidden lg:contents">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onWeekChange('prev')}
            className="size-9"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onWeekChange('next')}
            className="size-9"
          >
            <ChevronRight />
          </Button>
          <h2 className="text-lg font-semibold text-foreground">
            {format(weekStart, "MMMM yyyy", { locale: es })}
          </h2>
        </div>
        <Button onClick={onNewAppointment} className="gap-2">
          <Plus data-icon="inline-start" />
          Nuevo Turno
        </Button>
      </div>

      {/* Week days header */}
      <div className="grid grid-cols-8 border-b border-border">
        <div className="w-16" />
        {weekDays.map((day) => (
          <button
            key={day.toISOString()}
            onClick={() => onDateSelect(day)}
            className={cn(
              "py-3 text-center transition-colors hover:bg-muted/50",
              isSameDay(day, selectedDate) && "bg-muted",
              isToday(day) && "font-semibold"
            )}
          >
            <div className="text-xs text-muted-foreground uppercase tracking-wide">
              {format(day, 'EEE', { locale: es })}
            </div>
            <div className={cn(
              "mt-1 text-xl",
              isToday(day) && "text-accent font-bold"
            )}>
              {format(day, 'd')}
            </div>
          </button>
        ))}
      </div>

      {/* Time grid */}
      <div className="flex-1 overflow-auto">
        <div className="grid grid-cols-8 min-h-[720px]">
          {/* Time labels */}
          <div className="border-r border-border">
            {timeSlots.map((time) => (
              <div
                key={time}
                className="h-[60px] pr-2 text-right text-xs text-muted-foreground"
              >
                {time}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {weekDays.map((day) => {
            const dayAppointments = getAppointmentsForDay(day);
            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "relative border-r border-border",
                  isSameDay(day, selectedDate) && "bg-muted/30"
                )}
              >
                {/* Hour lines */}
                {timeSlots.map((time) => (
                  <div
                    key={time}
                    className="h-[60px] border-b border-border/50"
                  />
                ))}

                {/* Appointments */}
                {dayAppointments.map((apt) => {
                  const aptHeight = getAppointmentHeight(apt.startTime, apt.endTime);
                  const isShort = aptHeight < 48;

                  return (
                    <button
                      key={apt.id}
                      onClick={() => onAppointmentClick(apt)}
                      title={`${apt.patientName} — ${apt.treatmentType} (${apt.startTime})`}
                      className={cn(
                        "absolute left-1 right-1 rounded-md border-l-2 text-left text-xs overflow-hidden hover:z-10 cursor-pointer transition-all duration-150 hover:shadow-md hover:-translate-y-px hover:brightness-95 dark:hover:brightness-125 hover:ring-2 hover:ring-current/25 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        getStatusColor(apt.status),
                        isShort ? "px-1.5 py-0.5" : "px-2 py-1"
                      )}
                      style={{
                        top: `${getAppointmentPosition(apt.startTime)}px`,
                        height: `${Math.max(aptHeight, 24)}px`,
                        minHeight: '24px',
                      }}
                    >
                      <div className="font-medium truncate leading-tight">{apt.patientName}</div>
                      {!isShort && (
                        <div className="truncate opacity-80 leading-tight">{apt.treatmentType}</div>
                      )}
                      <div className="opacity-70 leading-tight">{apt.startTime}</div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </div>
  );
}
