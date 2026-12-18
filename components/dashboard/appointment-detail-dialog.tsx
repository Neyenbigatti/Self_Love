'use client'

import { CalendarDays, Clock, FileText, Hourglass, Stethoscope, User } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { buildAppointmentDetail } from '@/lib/dashboard/appointment-detail'
import type { DayAppointment } from '@/lib/dashboard/day-cards'

interface AppointmentDetailDialogProps {
  appointment: DayAppointment | null
  onOpenChange: (open: boolean) => void
}

const statusClasses: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  pending: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  completed: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60',
  cancelled: 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60',
}

function Row({ icon: Icon, label, children }: { icon: typeof User; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="text-sm text-foreground break-words">{children}</div>
      </div>
    </div>
  )
}

export function AppointmentDetailDialog({ appointment, onOpenChange }: AppointmentDetailDialogProps) {
  const detail = appointment ? buildAppointmentDetail(appointment) : null

  return (
    <Dialog open={!!appointment} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        {detail && (
          <>
            <DialogHeader>
              <DialogTitle>Detalle del turno</DialogTitle>
              <DialogDescription className="sr-only">
                Información del turno de {detail.patientName}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Row icon={User} label="Paciente">
                <span className="font-medium">{detail.patientName}</span>
              </Row>
              {detail.treatment && <Row icon={Stethoscope} label="Tratamiento">{detail.treatment}</Row>}
              <Row icon={CalendarDays} label="Fecha">
                <span className="capitalize">{detail.dateLabel}</span>
              </Row>
              <Row icon={Clock} label="Horario">{detail.timeRange}</Row>
              <Row icon={Hourglass} label="Duración">{detail.duration}</Row>
              {detail.statusLabel && (
                <div className="pt-1">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium',
                      statusClasses[detail.status ?? ''] ?? 'bg-secondary text-muted-foreground border-border',
                    )}
                  >
                    {detail.statusLabel}
                  </span>
                </div>
              )}
              {detail.notes && (
                <Row icon={FileText} label="Notas">
                  <span className="whitespace-pre-wrap">{detail.notes}</span>
                </Row>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
