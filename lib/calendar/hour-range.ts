export const MIN_START_HOUR = 8;
export const MIN_END_HOUR = 20;

interface TimedRange {
  startTime: string;
  endTime: string;
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

/**
 * Hour range (start inclusive, end exclusive, 0..24) of the week grid.
 * Minimum 08:00-20:00, extended to the floor/ceil hour of the appointments.
 */
export function computeHourRange(appointments: TimedRange[]): { startHour: number; endHour: number } {
  let startHour = MIN_START_HOUR;
  let endHour = MIN_END_HOUR;
  for (const apt of appointments) {
    const start = toMinutes(apt.startTime);
    let end = toMinutes(apt.endTime);
    if (end < start) end = 24 * 60; // wraps past midnight: show until end of day
    startHour = Math.min(startHour, Math.floor(start / 60));
    endHour = Math.max(endHour, Math.ceil(end / 60));
  }
  return { startHour: Math.max(0, startHour), endHour: Math.min(24, endHour) };
}
