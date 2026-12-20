'use client'

import { useState, useEffect, useCallback } from 'react'
import { CalendarDays, Users, CheckCircle, Clock, Loader2, SlidersHorizontal, LayoutGrid } from 'lucide-react'
import { format, isSameDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { StatsCard } from '@/components/dashboard/stats-card'
import { AppointmentsTable } from '@/components/dashboard/appointments-table'
import { WeeklySchedule, type DaySchedule, type ScheduleSlot } from '@/components/dashboard/weekly-schedule'
import { RecentPatients } from '@/components/dashboard/recent-patients'
import { getWeekDays, getWeekRange } from '@/lib/dashboard/week-range'
import { buildDayCards } from '@/lib/dashboard/day-cards'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import {
  useDashboardModules,
  type DashboardModuleId,
} from '@/hooks/use-dashboard-modules'
import type { AppointmentTableItem } from './types'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime12h(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`
}

/** Map an API appointment to the AppointmentsTable shape */
function toAppointmentRow(apt: {
  id: string
  patientName: string
  patientAvatar: string | null
  treatmentType: string
  startTime: string
  status: string
}): AppointmentTableItem {
  return {
    id: apt.id,
    patientName: apt.patientName,
    patientAvatar: apt.patientAvatar ?? undefined,
    treatment: apt.treatmentType,
    time: formatTime12h(apt.startTime),
    status: apt.status as AppointmentTableItem['status'],
  }
}

/** Build the weekly schedule from availability rules + appointments */
function buildWeeklySchedule(
  availEntries: Array<{
    dayOfWeek: number | null
    specificDate: string | null
    startTime: string
    endTime: string
    type: string
    label: string | null
  }>,
  weekAppointments: Array<{
    date: string
    startTime: string
    endTime: string
    patientName: string
    status: string
    id?: string
    treatmentType?: string | null
    notes?: string | null
    patientPhone?: string | null
  }>,
  now: Date,
): DaySchedule[] {
  const days: DaySchedule[] = []

  // Monday … Sunday (7 days)
  for (const day of getWeekDays(now)) {
    const dayOfWeek = day.getDay() // 0=Sun, 1=Mon … 6=Sat
    const dateStr = format(day, 'yyyy-MM-dd')
    const isToday = isSameDay(day, now)

    const dayRules = availEntries.filter((e) => e.specificDate === dateStr || (!e.specificDate && e.dayOfWeek === dayOfWeek),
    )
    const dayAppts = weekAppointments.filter((a) => a.date === dateStr)
    const slots: ScheduleSlot[] = buildDayCards(dayRules, dayAppts, dayOfWeek, dateStr)

    days.push({
      day: format(day, 'EEE', { locale: es }),
      date: format(day, 'd'),
      isToday,
      slots,
    })
  }

  return days
}

const MODULE_LABELS: Record<DashboardModuleId, string> = {
  stats: 'Indicadores',
  upcoming: 'Próximos Turnos',
  pending: 'Pendientes de Confirmación',
  weekly: 'Agenda Semanal',
  recent: 'Pacientes Recientes',
}

// ─── Types for the API responses ─────────────────────────────────────────────

interface StatsResponse {
  stats: {
    appointmentsToday: number
    appointmentsTodayCompleted: number
    confirmedThisWeek: number
    pendingCount: number
    totalPatients: number
    newPatientsThisMonth: number
    trends: {
      appointmentsToday: number
      confirmedThisWeek: number
      totalPatients: number
    }
  }
}

interface AppointmentRow {
  id: string
  patientId: string
  patientName: string
  patientAvatar: string | null
  treatmentType: string
  date: string
  startTime: string
  endTime: string
  status: string
  notes: string | null
  patientPhone?: string | null
}

interface AppointmentsResponse {
  appointments: AppointmentRow[]
}

interface RecentPatientsResponse {
  patients: Array<{
    id: string
    name: string
    avatar: string | null
    lastVisit: string
    nextAppointment?: string
  }>
}

interface AvailabilityEntry {
  id: string
  professionalId: string
  dayOfWeek: number | null
  specificDate: string | null
  startTime: string
  endTime: string
  isAvailable: boolean
  type: string
  label: string | null
}

interface AvailabilityResponse {
  availability: AvailabilityEntry[]
}

// ─── Page Component ──────────────────────────────────────────────────────────

export default function DashboardPage() {
  const modules = useDashboardModules()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Data slices
  const [stats, setStats] = useState<StatsResponse['stats'] | null>(null)
  const [upcoming, setUpcoming] = useState<AppointmentRow[]>([])
  const [pending, setPending] = useState<AppointmentRow[]>([])
  const [recentPatientsData, setRecentPatientsData] = useState<
    RecentPatientsResponse['patients']
  >([])
  const [weeklyScheduleData, setWeeklyScheduleData] = useState<DaySchedule[]>([])
  const [professionalName, setProfessionalName] = useState<string>('')

  // ── Fetch all dashboard data ──────────────────────────────────────────────
  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const now = new Date()
      const { startDate: weekStart, endDate: weekEnd } = getWeekRange(now)

      // Fetch all data slices in parallel
      const [
        meRes,
        statsRes,
        upcomingRes,
        pendingRes,
        recentRes,
        availRes,
        weekApptsRes,
      ] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/dashboard/stats'),
        fetch(`/api/appointments?startDate=${weekStart}&endDate=${weekEnd}&status=confirmed`),
        fetch('/api/appointments?status=pending'),
        fetch('/api/patients/recent'),
        fetch('/api/availability'),
        fetch(`/api/appointments?startDate=${weekStart}&endDate=${weekEnd}`),
      ])

      // Check for errors
      const allOk = [
        meRes, statsRes, upcomingRes, pendingRes, recentRes, availRes, weekApptsRes,
      ].every((r) => r.ok)

      if (!allOk) {
        throw new Error('Error al cargar los datos del panel')
      }

      const meData = await meRes.json()
      const statsData: StatsResponse = await statsRes.json()
      const upcomingData: AppointmentsResponse = await upcomingRes.json()
      const pendingData: AppointmentsResponse = await pendingRes.json()
      const recentData: RecentPatientsResponse = await recentRes.json()
      const availData: AvailabilityResponse = await availRes.json()
      const weekApptsData: AppointmentsResponse = await weekApptsRes.json()

      setProfessionalName((meData.user?.name?.split(' ')[0] ?? '').replace(/\.+$/, ''))
      setStats(statsData.stats)
      setUpcoming(upcomingData.appointments)
      setPending(pendingData.appointments)
      setRecentPatientsData(recentData.patients)

      // Build weekly schedule from availability + week appointments
      const schedule = buildWeeklySchedule(
        availData.availability,
        weekApptsData.appointments,
        now,
      )
      setWeeklyScheduleData(schedule)
    } catch (err) {
      console.error('[dashboard] Failed to load:', err)
      setError(err instanceof Error ? err.message : 'Error al cargar el panel')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm lg:text-xs font-semibold uppercase tracking-widest text-accent mb-1">
              Resumen
            </p>
            <h1 className="font-serif text-2xl font-semibold text-foreground lg:text-3xl leading-tight">
              Inicio
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground animate-pulse">
              Cargando tu resumen...
            </p>
          </div>
        </div>

        {/* Stats skeleton */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border bg-card p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-muted rounded mb-4" />
              <div className="h-8 w-16 bg-muted rounded mb-3" />
              <div className="h-3 w-32 bg-muted rounded" />
            </div>
          ))}
        </div>

        {/* Content skeleton */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-xl border border-border bg-card shadow-sm animate-pulse">
              <div className="border-b border-border px-5 py-4">
                <div className="h-4 w-48 bg-muted rounded" />
              </div>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="h-8 w-8 rounded-full bg-muted" />
                  <div className="flex-1">
                    <div className="h-3 w-32 bg-muted rounded mb-1" />
                    <div className="h-3 w-24 bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-card shadow-sm animate-pulse">
              <div className="border-b border-border px-5 py-4">
                <div className="h-4 w-36 bg-muted rounded" />
              </div>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="h-8 w-8 rounded-full bg-muted" />
                  <div className="flex-1">
                    <div className="h-3 w-28 bg-muted rounded mb-1" />
                    <div className="h-3 w-20 bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-center max-w-md">
          <Loader2 className="mx-auto size-8 text-destructive mb-3" />
          <h2 className="text-lg font-semibold text-foreground mb-2">
            No se pudo cargar el inicio
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <button
            onClick={() => fetchDashboard()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent/90 transition-colors"
          >
            <Loader2 className="size-4" />
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  // ── Transform data for components ─────────────────────────────────────────

  const upcomingRows = upcoming.map(toAppointmentRow)
  const pendingRows = pending.map(toAppointmentRow)

  const statsCards = stats
    ? [
        {
          title: 'Turnos Hoy',
          value: stats.appointmentsToday,
          description: `${stats.appointmentsTodayCompleted} completados, ${stats.appointmentsToday - stats.appointmentsTodayCompleted} pendientes`,
          icon: CalendarDays,
          trend: {
            value: Math.abs(stats.trends.appointmentsToday),
            isPositive: stats.trends.appointmentsToday >= 0,
          },
        },
        {
          title: 'Turnos Confirmados',
          value: stats.confirmedThisWeek,
          description: 'Esta semana',
          icon: CheckCircle,
          trend: {
            value: Math.abs(stats.trends.confirmedThisWeek),
            isPositive: stats.trends.confirmedThisWeek >= 0,
          },
        },
        {
          title: 'Turnos Pendientes',
          value: stats.pendingCount,
          description: 'Esperando confirmación',
          icon: Clock,
        },
        {
          title: 'Pacientes Registrados',
          value: stats.totalPatients,
          description: `${stats.newPatientsThisMonth} nuevos este mes`,
          icon: Users,
          trend: {
            value: Math.abs(stats.trends.totalPatients),
            isPositive: stats.trends.totalPatients >= 0,
          },
        },
      ]
    : []

  const { isVisible } = modules
  const showLeft = isVisible('upcoming') || isVisible('weekly')
  const showRight = isVisible('pending') || isVisible('recent')
  const allHidden = modules.hidden.length === Object.keys(MODULE_LABELS).length

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm lg:text-xs font-semibold uppercase tracking-widest text-accent mb-1">
            Resumen
          </p>
          <h1 className="font-serif text-2xl font-semibold text-foreground lg:text-3xl leading-tight">
            Inicio
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Bienvenido{professionalName ? `, ${professionalName}` : ''}. Este es
            tu resumen del día.
          </p>
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="shrink-0">
              <SlidersHorizontal className="size-4" />
              Personalizar
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="z-30 w-72">
            <p className="text-sm font-semibold text-foreground">Módulos visibles</p>
            <p className="mt-0.5 mb-3 text-sm lg:text-xs text-muted-foreground">
              Elegí qué mostrar en tu inicio. Se guarda en este navegador.
            </p>
            <ul className="space-y-1">
              {(Object.keys(MODULE_LABELS) as DashboardModuleId[]).map((id) => (
                <li key={id} className="flex items-center justify-between gap-3 py-1.5">
                  <label
                    htmlFor={`module-${id}`}
                    className="text-sm text-foreground cursor-pointer"
                  >
                    {MODULE_LABELS[id]}
                  </label>
                  <Switch
                    id={`module-${id}`}
                    checked={isVisible(id)}
                    onCheckedChange={() => modules.toggle(id)}
                  />
                </li>
              ))}
            </ul>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 w-full"
              onClick={modules.reset}
              disabled={modules.hidden.length === 0}
            >
              Restablecer
            </Button>
          </PopoverContent>
        </Popover>
      </div>

      {allHidden && (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <LayoutGrid className="mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold text-foreground">
            No hay módulos visibles
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Ocultaste todos los módulos del inicio. Podés volver a mostrarlos cuando quieras.
          </p>
          <Button onClick={modules.reset}>Mostrar todo</Button>
        </div>
      )}

      {/* Stats Cards */}
      {isVisible('stats') && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statsCards.map((stat) => (
            <StatsCard key={stat.title} {...stat} />
          ))}
        </div>
      )}

      {/* Main Content Grid */}
      {(showLeft || showRight) && (
        <div className={showLeft && showRight ? 'grid grid-cols-1 gap-6 lg:grid-cols-3' : 'grid grid-cols-1 gap-6'}>
          {/* Left column: 2/3 width, or full width when the right column is empty */}
          {showLeft && (
            <div className={showRight ? 'space-y-6 lg:col-span-2' : 'space-y-6'}>
              {isVisible('upcoming') && (
                <AppointmentsTable title="Próximos Turnos" appointments={upcomingRows} />
              )}
              {isVisible('weekly') && <WeeklySchedule schedule={weeklyScheduleData} />}
            </div>
          )}

          {/* Right column: 1/3 width, or full width (two side by side) when alone */}
          {showRight && (
            <div
              className={
                showLeft ? 'space-y-6' : 'grid grid-cols-1 items-start gap-6 lg:grid-cols-2'
              }
            >
              {isVisible('pending') && (
                <AppointmentsTable
                  title="Pendientes de Confirmación"
                  appointments={pendingRows}
                />
              )}
              {isVisible('recent') && (
                <RecentPatients
                  patients={recentPatientsData.map((p) => ({
                    ...p,
                    avatar: p.avatar ?? undefined,
                  }))}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
