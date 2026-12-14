// Pure slot computation for GET /api/availability/slots.

export interface SlotEntry {
  type: string;
  specificDate: string | null;
  startTime: string;
  endTime: string;
}
export interface BusyRange {
  startTime: string;
  endTime: string;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function slotsOverlap(
  slotStart: number,
  slotEnd: number,
  aptStart: string,
  aptEnd: string,
): boolean {
  return slotStart < timeToMinutes(aptEnd) && slotEnd > timeToMinutes(aptStart);
}

/** Full-day block, as written by PUT /api/availability/dates. */
export function isFullDayBlock(e: SlotEntry): boolean {
  return e.type === 'blocked' && e.startTime <= '00:00' && e.endTime >= '23:59';
}

export function computeSlots(
  entries: SlotEntry[],
  appointmentRanges: BusyRange[],
  date: string,
  slotDuration: number,
): { time: string; available: boolean }[] {
  const regular = entries.filter((e) => e.type === 'regular');
  const breaks = entries.filter((e) => e.type === 'break');
  const blocked = entries.filter((e) => e.type === 'blocked');

  if (regular.length === 0) return [];

  // A date block empties the day when it is a full-day block, or when it covers
  // every bookable hour (earliest regular start through latest regular end),
  // e.g. 00:00-23:58. Partial blocks keep marking only their slots unavailable.
  const firstStart = Math.min(...regular.map((e) => timeToMinutes(e.startTime)));
  const lastEnd = Math.max(...regular.map((e) => timeToMinutes(e.endTime)));
  const coversDay = (e: SlotEntry) =>
    isFullDayBlock(e) ||
    (timeToMinutes(e.startTime) <= firstStart && timeToMinutes(e.endTime) >= lastEnd);
  if (blocked.some((e) => e.specificDate === date && coversDay(e))) return [];

  const times: string[] = [];
  for (const entry of regular) {
    const start = timeToMinutes(entry.startTime);
    const end = timeToMinutes(entry.endTime);
    for (let t = start; t < end; t += 30) {
      times.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    }
  }
  times.sort((a, b) => a.localeCompare(b));

  return times.map((time) => {
    const slotStart = timeToMinutes(time);
    const slotEnd = slotStart + slotDuration;
    const busy =
      breaks.some((b) => slotsOverlap(slotStart, slotEnd, b.startTime, b.endTime)) ||
      blocked.some((b) => slotsOverlap(slotStart, slotEnd, b.startTime, b.endTime)) ||
      appointmentRanges.some((a) => slotsOverlap(slotStart, slotEnd, a.startTime, a.endTime));
    return { time, available: !busy };
  });
}
