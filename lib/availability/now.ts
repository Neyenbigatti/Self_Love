// "Now" in the clinic timezone, plus the minimum-lead booking rule.
// Vercel runs in UTC, so server-local time must never be used for this.

export const CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires';
export const MIN_LEAD_MINUTES = 60;
export const MIN_LEAD_MESSAGE = 'Los turnos deben reservarse con al menos 1 hora de anticipación';

export interface ClinicNow {
  today: string; // YYYY-MM-DD
  time: string; // HH:MM
}

export function clinicNow(now: Date = new Date()): ClinicNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    today: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

/** Minutes since epoch of a clinic-local wall-clock date/time (tz-agnostic, for comparison only). */
function wallMinutes(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) / 60000;
}

/** True when date+startTime (clinic-local) starts at or after now + leadMinutes. */
export function meetsLeadTime(
  date: string,
  startTime: string,
  now: ClinicNow,
  leadMinutes: number = MIN_LEAD_MINUTES,
): boolean {
  return wallMinutes(date, startTime) >= wallMinutes(now.today, now.time) + leadMinutes;
}
