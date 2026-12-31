'use client'

import { useEffect, useId, useState } from 'react'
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
import { ConsultPriceLink } from './consult-price-link'
import { BOOKING_PICKER_ID, saveBookingSelection } from '@/lib/booking/context'
import { browserStorage } from '@/lib/booking/pending'
import {
  buildBookHref,
  pickerEmptyMessage,
  toPickerDays,
  type PickerDay,
  type PublicSlotsDay,
} from '@/lib/landing/picker'

export type { PickerDay }

export interface PickerTreatment {
  id: string
  name: string
  /** pre-formatted, e.g. "45 min · $22.000" or "60 min · Consultar" */
  summary: string
  /** true when the treatment has no price (null/0): shows "Consultar precio" */
  needsPriceConsult?: boolean
}

interface BookingPickerProps {
  treatments: PickerTreatment[]
}

type SlotsResult = { key: string; status: 'ready' | 'error'; days: PickerDay[] }

export function BookingPicker({ treatments }: BookingPickerProps) {
  const uid = useId()
  const [treatmentId, setTreatmentId] = useState<string | undefined>(treatments[0]?.id)
  const [dayIdx, setDayIdx] = useState<number | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<SlotsResult | null>(null)

  // Free slots for the chosen treatment (public endpoint: free times only).
  const requestKey = treatmentId ? `${treatmentId}:${attempt}` : null
  useEffect(() => {
    if (!treatmentId || !requestKey) return
    const controller = new AbortController()
    fetch(`/api/public/slots?treatmentId=${encodeURIComponent(treatmentId)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`status ${res.status}`)
        const data = (await res.json()) as { days?: PublicSlotsDay[] }
        setResult({ key: requestKey, status: 'ready', days: toPickerDays(data.days ?? []) })
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setResult({ key: requestKey, status: 'error', days: [] })
      })
    return () => controller.abort()
  }, [treatmentId, requestKey])

  const current = result && result.key === requestKey ? result : null
  const status: 'loading' | 'ready' | 'error' = !treatmentId ? 'ready' : (current?.status ?? 'loading')
  const days = current?.days ?? []
  const hasSlots = status === 'ready' && days.length > 0
  const day = dayIdx !== null ? (days[dayIdx] ?? null) : null
  const treatment = treatments.find((t) => t.id === treatmentId)
  const selection =
    hasSlots && day && time && treatmentId ? { treatmentId, date: day.date, time } : null

  return (
    <form
      id={BOOKING_PICKER_ID}
      aria-labelledby={`${uid}-title`}
      onSubmit={(e) => e.preventDefault()}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 scroll-mt-24 rounded-2xl border border-brand-sage-dark bg-card p-6"
    >
      <h2 id={`${uid}-title`} className="font-serif text-xl font-bold">
        Reservá tu turno
      </h2>

      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-treatment`}>1. Tratamiento</Label>
        {treatments.length > 0 ? (
          <Select
            value={treatmentId}
            onValueChange={(v) => {
              setTreatmentId(v)
              setDayIdx(null)
              setTime(null)
            }}
          >
            <SelectTrigger id={`${uid}-treatment`} className="h-auto min-h-12 w-full min-w-0 py-2 text-left whitespace-normal *:data-[slot=select-value]:line-clamp-none">
              <SelectValue placeholder="Elegí un tratamiento" />
            </SelectTrigger>
            <SelectContent className="max-w-(--radix-select-content-available-width)">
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
        {treatment?.needsPriceConsult ? (
          <ConsultPriceLink treatmentName={treatment.name} className="w-fit" />
        ) : null}
      </div>

      <div role="group" aria-labelledby={`${uid}-days`} className="grid gap-1.5">
        <span id={`${uid}-days`} className="text-sm font-medium">
          2. Día y horario libre
        </span>
        {hasSlots ? (
          <>
            <p className="text-sm text-muted-foreground">Solo se muestran horarios libres.</p>
            <div className="grid grid-cols-4 gap-2">
              {days!.map((d, i) => (
                <button
                  key={d.date}
                  type="button"
                  aria-pressed={i === dayIdx}
                  aria-label={d.longLabel}
                  onClick={() => {
                    // Toggle: tapping the open day again collapses it.
                    setDayIdx(i === dayIdx ? null : i)
                    setTime(null)
                  }}
                  className={cn(
                    'flex min-h-15 cursor-pointer flex-col items-center justify-center rounded-lg border text-sm outline-none transition-[background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:shadow-md active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring/60',
                    i === dayIdx
                      ? 'border-brand-sage-btn bg-brand-sage-btn text-white'
                      : 'border-border bg-card text-foreground hover:border-brand-sage-btn hover:bg-brand-sage-light dark:hover:bg-brand-sage-btn/30',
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
                      'inline-flex min-h-11 min-w-19 cursor-pointer items-center justify-center rounded-full border px-3.5 text-sm font-semibold outline-none transition-[background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:shadow-md active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring/60',
                      t === time
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-brand-sage-dark bg-card text-foreground hover:border-brand-sage-btn hover:bg-brand-sage-light dark:hover:bg-brand-sage-btn/30',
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
        ) : status === 'loading' ? (
          <p role="status" className="text-sm text-muted-foreground">
            Buscando horarios libres…
          </p>
        ) : status === 'error' ? (
          <div role="alert" className="grid gap-2 rounded-lg border border-dashed border-brand-sage-dark bg-brand-sage-light p-4 text-sm">
            <p>No pudimos cargar los horarios. Probá de nuevo en unos minutos.</p>
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setAttempt((n) => n + 1)}>
              Reintentar
            </Button>
          </div>
        ) : treatmentId ? (
          <p className="rounded-lg border border-dashed border-brand-sage-dark bg-brand-sage-light p-4 text-sm text-foreground">
            {pickerEmptyMessage}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Elegí un tratamiento para ver los horarios libres.</p>
        )}
      </div>

      <p aria-live="polite" className="min-h-6 font-semibold [overflow-wrap:anywhere]">
        {hasSlots
          ? selection
            ? `${treatment?.name ?? ''} — ${day?.longLabel}, ${time} h`
            : 'Elegí un día y un horario.'
          : ''}
      </p>

      {selection ? (
        <Button
          asChild
          size="lg"
          className="h-12 w-full bg-brand-sage-btn text-base font-semibold text-white hover:bg-brand-sage-btn hover:ring-4 hover:ring-brand-sage-btn/30 hover:shadow-lg hover:shadow-brand-sage-btn/40"
        >
          <Link
            href={buildBookHref(selection)}
            aria-describedby={`${uid}-help`}
            onClick={() => {
              // Remember the patient's own pick so /login can show exactly what they chose.
              if (treatment) saveBookingSelection(browserStorage(), { ...selection, name: treatment.name }, Date.now())
            }}
          >
            Reservar
          </Link>
        </Button>
      ) : (
        <Button
          type="button"
          size="lg"
          disabled
          aria-describedby={`${uid}-help`}
          className="h-12 w-full bg-brand-sage-btn text-base font-semibold text-white"
        >
          Reservar
        </Button>
      )}
      <p id={`${uid}-help`} className="text-sm text-muted-foreground">
        Te pedimos ingresar o registrarte recién al confirmar.
      </p>
    </form>
  )
}
