import { addDays, endOfWeek, format, startOfWeek } from 'date-fns'

const WEEK_OPTIONS = { weekStartsOn: 1 } as const

/** The 7 days (Monday … Sunday) of the week containing `now`. */
export function getWeekDays(now: Date): Date[] {
  const weekStart = startOfWeek(now, WEEK_OPTIONS)
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
}

/** Inclusive yyyy-MM-dd range (Monday … Sunday) of the week containing `now`. */
export function getWeekRange(now: Date): { startDate: string; endDate: string } {
  return {
    startDate: format(startOfWeek(now, WEEK_OPTIONS), 'yyyy-MM-dd'),
    endDate: format(endOfWeek(now, WEEK_OPTIONS), 'yyyy-MM-dd'),
  }
}
