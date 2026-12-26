'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { BOOK_LOGIN_HREF } from './constants'

export interface PickerTreatment {
  id: string
  name: string
  /** pre-formatted, e.g. "45 min · $22.000" or "60 min · Consultar" */
  summary: string
}

/**
 * Seam for T3: free slots grouped by day. When `days` is undefined/empty the
 * picker shows the placeholder; T3 passes real data (free slots only).
 */
export interface PickerDay {
  /** ISO date (yyyy-mm-dd) */
  date: string
  /** short label, e.g. "Lun" */
  weekday: string
  /** short label, e.g. "4 ene" */
  dayLabel: string
  /** long accessible label, e.g. "Lunes 4 de enero" */
  longLabel: string
  times: string[]
}

interface BookingPickerProps {
  treatments: PickerTreatment[]
  days?: PickerDay[]
}

export function BookingPicker({ treatments, days }: BookingPickerProps) {
  const uid = useId()
  const [treatmentId, setTreatmentId] = useState<string | undefined>(treatments[0]?.id)
  const [dayIdx, setDayIdx] = useState<number | null>(null)
  const [time, setTime] = useState<string | null>(null)

  const hasSlots = !!days && days.length > 0
  const day = dayIdx !== null && days ? days[dayIdx] : null
  const ready = !hasSlots || (!!day && !!time && !!treatmentId)
  const blocked = hasSlots && !ready
  const treatment = treatments.find((t) => t.id === treatmentId)

  return (
    <form
      aria-labelledby={`${uid}-title`}
      onSubmit={(e) => e.preventDefault()}
      className="grid gap-5 rounded-2xl border border-brand-sage-dark bg-card p-6"
    >
      <h2 id={`${uid}-title`} className="font-serif text-xl font-bold">
        Reservá tu turno
      </h2>

      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-treatment`}>1. Tratamiento</Label>
        {treatments.length > 0 ? (
          <Select value={treatmentId} onValueChange={setTreatmentId}>
            <SelectTrigger id={`${uid}-treatment`} className="h-12 w-full">
              <SelectValue placeholder="Elegí un tratamiento" />
            </SelectTrigger>
            <SelectContent>
              {treatments.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} · {t.summary}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-sm text-muted-foreground">
            Pronto vas a poder elegir el tratamiento acá.
          </p>
        )}
      </div>

      <div role="group" aria-labelledby={`${uid}-days`} className="grid gap-1.5">
        <span id={`${uid}-days`} className="text-sm font-medium">
          2. Día y horario libre
        </span>
        {hasSlots ? (
          <>
            <div className="grid grid-cols-4 gap-2">
              {days!.map((d, i) => (
                <button
                  key={d.date}
                  type="button"
                  aria-pressed={i === dayIdx}
                  aria-label={d.longLabel}
                  onClick={() => {
                    setDayIdx(i)
                    setTime(null)
                  }}
                  className={cn(
                    'flex min-h-15 flex-col items-center justify-center rounded-lg border text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    i === dayIdx
                      ? 'border-brand-sage-btn bg-brand-sage-btn text-white'
                      : 'border-border bg-card text-foreground hover:bg-brand-sage-light',
                  )}
                >
                  <b>{d.weekday}</b>
                  <small className={i === dayIdx ? 'text-white' : 'text-muted-foreground'}>
                    {d.dayLabel}
                  </small>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {day ? (
                day.times.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={t === time}
                    onClick={() => setTime(t)}
                    className={cn(
                      'inline-flex min-h-11 min-w-19 items-center justify-center rounded-full border px-3.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      t === time
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-brand-sage-dark bg-card text-foreground hover:bg-brand-sage-light',
                    )}
                  >
                    {t}
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Primero elegí un día.</p>
              )}
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-brand-sage-dark bg-brand-sage-light p-4 text-sm text-foreground">
            Estamos preparando la agenda en línea. Por ahora, ingresá o registrate para ver
            los horarios libres y reservar.
          </p>
        )}
      </div>

      <p aria-live="polite" className="min-h-6 font-semibold">
        {hasSlots
          ? ready
            ? `${treatment?.name ?? ''} — ${day?.longLabel}, ${time} h`
            : 'Elegí un día y un horario.'
          : ''}
      </p>

      <Button
        asChild
        size="lg"
        className={cn(
          'h-12 w-full bg-brand-sage-btn text-base font-semibold text-white hover:bg-brand-sage-btn/90',
          blocked && 'pointer-events-none opacity-60',
        )}
      >
        <Link
          href={BOOK_LOGIN_HREF}
          aria-disabled={blocked ? true : undefined}
          tabIndex={blocked ? -1 : undefined}
          aria-describedby={`${uid}-help`}
        >
          {hasSlots ? 'Reservar este horario' : 'Reservar'}
        </Link>
      </Button>
      <p id={`${uid}-help`} className="text-sm text-muted-foreground">
        Te pedimos ingresar o registrarte recién al confirmar.
      </p>
    </form>
  )
}
