'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { DayAppointment } from '@/lib/dashboard/day-cards'
import { AppointmentDetailDialog } from './appointment-detail-dialog'

export interface ScheduleSlot {
  id: string
  time: string
  title: string
  type: 'appointment' | 'break' | 'blocked'
  appointment?: DayAppointment
}

export interface DaySchedule {
  day: string
  date: string
  isToday?: boolean
  slots: ScheduleSlot[]
}

interface WeeklyScheduleProps {
  schedule: DaySchedule[]
}

const slotStyles = {
  appointment: 'bg-accent/10 border-accent/30 text-accent',
  break: 'bg-secondary border-border text-muted-foreground',
  blocked: 'bg-muted border-border text-muted-foreground',
}

export function WeeklySchedule({ schedule }: WeeklyScheduleProps) {
  const [selected, setSelected] = useState<DayAppointment | null>(null)

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-4 py-4 lg:px-6">
        <h3 className="text-lg font-semibold text-foreground">Agenda Semanal</h3>
      </div>
      <div className="overflow-x-auto">
      <div className="grid min-w-[560px] grid-cols-7 divide-x divide-border lg:min-w-0">
        {schedule.map((day) => (
          <div key={day.day} className="min-h-[200px]">
            <div
              className={cn(
                'border-b border-border px-1 py-2 text-center lg:px-3',
                day.isToday && 'bg-accent/5'
              )}
            >
              <p className="text-sm lg:text-xs font-medium text-muted-foreground">{day.day}</p>
              <p
                className={cn(
                  'text-lg font-semibold',
                  day.isToday ? 'text-accent' : 'text-foreground'
                )}
              >
                {day.date}
              </p>
            </div>
            <div className="space-y-1 p-2">
              {day.slots.map((slot) => {
                const content = (
                  <>
                    <p className="font-medium break-words">{slot.time}</p>
                    <p className="truncate">{slot.title}</p>
                  </>
                )
                const base = cn(
                  'rounded-md border px-1 py-1.5 text-sm lg:px-2 lg:text-xs',
                  slotStyles[slot.type]
                )
                if (slot.type === 'appointment' && slot.appointment) {
                  const apt = slot.appointment
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelected(apt)}
                      aria-label={`Ver detalle del turno de ${apt.patientName}, ${slot.time}`}
                      className={cn(
                        base,
                        'block w-full cursor-pointer text-left transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'
                      )}
                    >
                      {content}
                    </button>
                  )
                }
                return (
                  <div key={slot.id} className={base}>
                    {content}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      </div>
      <AppointmentDetailDialog
        appointment={selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </div>
  )
}
