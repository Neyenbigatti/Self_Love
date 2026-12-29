'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import Link from 'next/link'
import { ArrowLeft, Check, Calendar, Clock, Scissors, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth-context'
import { ConsultPriceLink } from '@/components/landing/consult-price-link'
import { hasPrice } from '@/lib/landing/consult'
import { DepositPaymentCard } from '@/components/patient-portal/deposit-payment-card'
import { BookingCalendar } from '@/components/patient-portal/booking-calendar'
import {
  parseBookingQuery,
  findTreatment,
  isSlotFree,
  SLOT_TAKEN_MESSAGE,
  type BookingSelection,
} from '@/lib/booking/preselect'

// ─── Types ────────────────────────────────────────────────────────────────────

interface TreatmentType {
  id: string
  professionalId: string
  name: string
  duration: number
  description: string | null
  price: number | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function formatPrice(cents: number | null): string {
  if (cents === null || cents === 0) return ''
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Re-checks a slot against the existing availability API.
 * true = still free, false = taken/unlisted, null = could not check
 * (the booking POST keeps its own server-side validation either way).
 */
async function checkSlotFree(date: string, time: string, duration: number): Promise<boolean | null> {
  try {
    const res = await fetch(`/api/availability/slots?date=${date}&duration=${duration}`)
    if (!res.ok) return null
    const data = await res.json()
    return isSlotFree(data.slots, time)
  } catch {
    return null
  }
}

function parseLocalDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

type Step = 'treatment' | 'datetime' | 'confirm'

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BookAppointmentPage() {
  const router = useRouter()

  // Session data
  const { user, isLoading: authLoading, professional, refreshSession } = useAuth()
  const userId = user?.id ?? null
  const userName = user?.name ?? ''
  const [booked, setBooked] = useState<{ date: Date; startTime: string; treatmentType: string } | null>(null)
  const [sessionRefreshed, setSessionRefreshed] = useState(false)
  const loadingSession = authLoading || (!!userId && !professional && !sessionRefreshed)

  // Booking state
  const [step, setStep] = useState<Step>('treatment')
  const [selectedTreatment, setSelectedTreatment] = useState<TreatmentType | null>(null)
  const [treatmentTypes, setTreatmentTypes] = useState<TreatmentType[]>([])
  const [loadingTreatments, setLoadingTreatments] = useState(true)

  // Date & time state
  const [selectedDate, setSelectedDate] = useState<Date | undefined>()
  const [selectedTime, setSelectedTime] = useState<string | undefined>()

  // Booking submission
  const [booking, setBooking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slotNotice, setSlotNotice] = useState<string | null>(null)
  const [checkingSlot, setCheckingSlot] = useState(false)

  // Slot chosen on the landing (?treatmentId&date&time); read once, applied once.
  const preselectRef = useRef<{ read: boolean; value: BookingSelection | null }>({ read: false, value: null })

  // ── Fetch session (+ clinic professional display info) on mount ───────────
  useEffect(() => {
    // The session user comes from AuthProvider. Professional info is already
    // there after a page load; only refetch /me when it is missing (e.g. right
    // after an in-app login, which does not return it).
    if (authLoading || professional || !userId) return
    let cancelled = false
    refreshSession()
      .catch(() => {
        if (!cancelled) setError('Error al cargar la sesión. Intentá de nuevo.')
      })
      .finally(() => {
        if (!cancelled) setSessionRefreshed(true)
      })
    return () => {
      cancelled = true
    }
  }, [authLoading, professional, userId, refreshSession])

  // ── Fetch treatment types on mount ────────────────────────────────────────
  // Network request only: state is updated in async callbacks
  const loadTreatments = useCallback(() => {
    fetch('/api/treatment-types')
      .then((r) => r.json())
      .then((data) => {
        const list: TreatmentType[] = data.treatmentTypes ?? []
        setTreatmentTypes(list)

        // Apply the preselection once; invalid/unknown params are ignored.
        const pre = preselectRef.current
        if (!pre.read) {
          pre.read = true
          pre.value = parseBookingQuery(new URLSearchParams(window.location.search))
          const treatment = pre.value ? findTreatment(list, pre.value.treatmentId) : undefined
          if (pre.value && treatment) {
            const { date, time } = pre.value
            setSelectedTreatment(treatment)
            setSelectedDate(parseLocalDate(date))
            setSelectedTime(time)
            setStep('datetime')
            // Re-check before the user confirms; only a free slot moves on.
            setCheckingSlot(true)
            checkSlotFree(date, time, treatment.duration)
              .then((free) => {
                if (free === true) {
                  setStep('confirm')
                } else if (free === false) {
                  setSelectedTime(undefined)
                  setSlotNotice(SLOT_TAKEN_MESSAGE)
                }
              })
              .finally(() => setCheckingSlot(false))
          }
        }
      })
      .catch(() => {
        setError('Error al cargar tratamientos.')
      })
      .finally(() => setLoadingTreatments(false))
  }, [])

  // Refetch variant used by event handlers (marks loading first)
  const fetchTreatments = useCallback(() => {
    setLoadingTreatments(true)
    setTreatmentTypes([])
    loadTreatments()
  }, [loadTreatments])

  useEffect(() => {
    loadTreatments()
  }, [loadTreatments])

  // ── Refetch treatments when tab regains focus (e.g. treatment toggled active/inactive) ──
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchTreatments()
      }
    }

    const handleFocus = () => {
      fetchTreatments()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleFocus)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleFocus)
    }
  }, [fetchTreatments])

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleTreatmentSelect = (treatment: TreatmentType) => {
    setSelectedTreatment(treatment)
    setStep('datetime')
  }

  const handleSlotSelect = (date: Date, time: string) => {
    setSelectedDate(date)
    setSelectedTime(time)
    setSlotNotice(null)
  }

  // Taken slot: tell the user and let them pick another one.
  const rejectSlot = () => {
    setSelectedTime(undefined)
    setSlotNotice(SLOT_TAKEN_MESSAGE)
    setStep('datetime')
  }

  const handleProceedToConfirm = async () => {
    if (!selectedDate || !selectedTime || !selectedTreatment) return
    setCheckingSlot(true)
    setSlotNotice(null)
    const free = await checkSlotFree(format(selectedDate, 'yyyy-MM-dd'), selectedTime, selectedTreatment.duration)
    setCheckingSlot(false)
    if (free === false) rejectSlot()
    else setStep('confirm')
  }

  const handleConfirm = async () => {
    if (!userId || !selectedTreatment || !selectedDate || !selectedTime) return

    setBooking(true)
    setError(null)

    // Re-check right before fixing the reservation (server validation still applies).
    const free = await checkSlotFree(format(selectedDate, 'yyyy-MM-dd'), selectedTime, selectedTreatment.duration)
    if (free === false) {
      setBooking(false)
      rejectSlot()
      return
    }

    const endTime = addMinutes(selectedTime, selectedTreatment.duration)

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: userId,
          treatmentType: selectedTreatment.name,
          treatmentTypeId: selectedTreatment.id,
          date: format(selectedDate, 'yyyy-MM-dd'),
          startTime: selectedTime,
          endTime,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Error al reservar turno')
      }

      // Success — show deposit payment info (status flow unchanged)
      setBooked({ date: selectedDate, startTime: selectedTime, treatmentType: selectedTreatment.name })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal')
    } finally {
      setBooking(false)
    }
  }

  const handleBack = () => {
    setError(null)
    setSlotNotice(null)
    if (step === 'datetime') {
      setSelectedDate(undefined)
      setSelectedTime(undefined)
      setStep('treatment')
    } else if (step === 'confirm') {
      setStep('datetime')
    } else {
      router.push('/patient')
    }
  }

  // ── Loading state ─────────────────────────────────────────────────────────

  if (loadingSession) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-pulse text-muted-foreground text-sm">Cargando...</div>
      </div>
    )
  }

  // ── Booked: confirmation + deposit payment ────────────────────────────────

  if (booked) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-foreground lg:text-3xl leading-tight">
            ¡Turno reservado!
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Tu turno quedó pendiente. Para confirmarlo, abonás la seña y nos enviás el comprobante.
          </p>
        </div>
        <DepositPaymentCard patientName={userName} appointment={booked} />
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => router.push('/patient?booked=true')}>
          Ir a mis turnos
        </Button>
      </div>
    )
  }

  // ── Error state ───────────────────────────────────────────────────────────

  if (!userId) {
    return (
      <div className="space-y-8">
        <Link href="/patient" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="size-4" />
          Volver a mis turnos
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>Iniciá sesión</CardTitle>
            <CardDescription>Necesitás iniciar sesión para reservar un turno.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/login?redirect=/patient/book">Ir a Iniciar Sesión</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // ── Step indicator ────────────────────────────────────────────────────────

  const steps = [
    { key: 'treatment' as Step, label: 'Tratamiento', icon: Scissors },
    { key: 'datetime' as Step, label: 'Fecha y Hora', icon: Calendar },
    { key: 'confirm' as Step, label: 'Confirmar', icon: Check },
  ]

  return (
    <div className="space-y-8">
      {/* Back navigation */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <button
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          {step === 'datetime' && 'Cambiar tratamiento'}
          {step === 'confirm' && 'Cambiar fecha y hora'}
          {step === 'treatment' && 'Volver a mis turnos'}
        </button>

        {/* Step indicator */}
        <div className="flex shrink-0 items-center gap-2">
          {steps.map((s, i) => {
            const currentIndex = steps.findIndex((st) => st.key === step)
            const isActive = i <= currentIndex
            const isCurrent = s.key === step
            return (
              <div key={s.key} className="flex items-center gap-2">
                <div
                  className={cn(
                    'flex size-7 items-center justify-center rounded-full text-sm font-medium transition-colors lg:text-xs',
                    isCurrent
                      ? 'bg-accent text-accent-foreground'
                      : isActive
                      ? 'bg-accent/20 text-accent'
                      : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {i + 1}
                </div>
                <span
                  className={cn(
                    'hidden text-sm font-medium sm:inline lg:text-xs',
                    isCurrent ? 'text-foreground' : isActive ? 'text-accent' : 'text-muted-foreground',
                  )}
                >
                  {s.label}
                </span>
                {i < steps.length - 1 && (
                  <div
                    className={cn(
                      'h-px w-4',
                      i < currentIndex ? 'bg-accent' : 'bg-border',
                    )}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Heading */}
      <div>
        <h1 className="font-serif text-2xl font-semibold text-foreground lg:text-3xl leading-tight">
          {step === 'treatment' && 'Seleccionar Tratamiento'}
          {step === 'datetime' && 'Elija su fecha y hora más cómoda:'}
          {step === 'confirm' && 'Confirmar Turno'}
        </h1>
        {professional && (
          <p className="mt-1.5 text-sm text-muted-foreground">
            Reservando con <span className="font-medium text-foreground">{professional.name}</span>
          </p>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {slotNotice && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300">
          {slotNotice}
        </div>
      )}

      {/* ── Step 1: Treatment Selection ────────────────────────────────────── */}
      {step === 'treatment' && (
        <>
          {loadingTreatments ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-pulse text-muted-foreground text-sm">Cargando tratamientos...</div>
            </div>
          ) : treatmentTypes.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>No hay tratamientos disponibles</CardTitle>
                <CardDescription>
                  Todavía no hay tratamientos configurados.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {treatmentTypes.map((treatment) => (
                <Card
                  key={treatment.id}
                  className={cn(
                    'cursor-pointer transition-all hover:border-accent hover:shadow-sm',
                    selectedTreatment?.id === treatment.id && 'border-accent ring-1 ring-accent',
                  )}
                  onClick={() => handleTreatmentSelect(treatment)}
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{treatment.name}</CardTitle>
                    {treatment.description && (
                      <CardDescription className="text-sm lg:text-xs">
                        {treatment.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="flex items-center justify-between pt-0">
                    <div className="flex items-center gap-2">
                      <Clock className="size-3.5 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">
                        {treatment.duration} min
                      </span>
                    </div>
                    {hasPrice(treatment.price) && (
                      <Badge variant="secondary" className="text-sm lg:text-xs">
                        {formatPrice(treatment.price)}
                      </Badge>
                    )}
                  </CardContent>
                  {!hasPrice(treatment.price) && (
                    <CardContent className="pt-0" onClick={(e) => e.stopPropagation()}>
                      <ConsultPriceLink treatmentName={treatment.name} />
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Step 2: Date & Time Selection ──────────────────────────────────── */}
      {step === 'datetime' && (
        <div className="space-y-6">
          <BookingCalendar
            onSlotSelect={handleSlotSelect}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            duration={selectedTreatment?.duration}
          />

          {/* Continue button */}
          <div className="flex flex-col sm:flex-row justify-end gap-2">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              disabled={!selectedTreatment || !selectedDate || !selectedTime || checkingSlot}
              onClick={handleProceedToConfirm}
            >
              {checkingSlot ? 'Verificando horario...' : 'Continuar a Confirmar'}
              <Check className="ml-2 size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 3: Confirmation ──────────────────────────────────────────── */}
      {step === 'confirm' && selectedTreatment && selectedDate && selectedTime && (
        <Card>
          <CardHeader>
            <CardTitle>Resumen del Turno</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Treatment */}
              <div className="rounded-lg bg-secondary/50 p-4">
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-1 lg:text-xs">
                  Tratamiento
                </p>
                <p className="font-semibold text-foreground">{selectedTreatment.name}</p>
                <p className="text-sm text-muted-foreground">
                  {selectedTreatment.duration} min
                  {selectedTreatment.price !== null && selectedTreatment.price > 0 && (
                    <> &middot; {formatPrice(selectedTreatment.price)}</>
                  )}
                </p>
                {!hasPrice(selectedTreatment.price) && (
                  <ConsultPriceLink treatmentName={selectedTreatment.name} className="mt-3" />
                )}
              </div>

              {/* Professional */}
              {professional && (
                <div className="rounded-lg bg-secondary/50 p-4">
                  <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-1 lg:text-xs">
                    Profesional
                  </p>
                  <p className="font-semibold text-foreground">{professional.name}</p>
                  {professional.title && (
                    <p className="text-sm text-muted-foreground">{professional.title}</p>
                  )}
                </div>
              )}

              {/* Date & Time */}
              <div className="rounded-lg bg-secondary/50 p-4">
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-1 lg:text-xs">
                  Fecha
                </p>
                <p className="font-semibold text-foreground">
                  {format(selectedDate, "EEEE, d 'de' MMMM 'del' yyyy", { locale: es })}
                </p>
              </div>

              {/* Time */}
              <div className="rounded-lg bg-secondary/50 p-4">
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-1 lg:text-xs">
                  Horario
                </p>
                <p className="font-semibold text-foreground">
                  {selectedTime} - {addMinutes(selectedTime, selectedTreatment.duration)}
                </p>
              </div>
            </div>

            {/* Status note */}
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800 dark:bg-amber-950/30 dark:border-amber-800/50 dark:text-amber-300">
              <p className="font-medium">Pendiente de Confirmación</p>
              <p className="mt-1 text-amber-700 dark:text-amber-400">
                El turno se creará como pendiente. La clínica lo confirmará a la brevedad.
              </p>
            </div>

            {/* Book button */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <Button variant="outline" onClick={handleBack} className="w-full sm:w-auto">
                Cambiar
              </Button>
              <Button size="lg" onClick={handleConfirm} disabled={booking} className="w-full sm:w-auto">
                {booking ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Reservando...
                  </>
                ) : (
                  'Confirmar Reserva'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
