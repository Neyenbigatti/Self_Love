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

const fmt = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

/**
 * Single source of truth for the tramo rule, used by computeSlots and checkBookable.
 * Tramos = regular intervals with contiguous/overlapping rows merged. Start times are
 * 30-min slots generated per regular row. The last generated slot of a tramo may run
 * past the tramo end; every other slot must end at or before it.
 * (Overlaps with breaks/blocks/appointments are checked separately.)
 */
export function regularSlotStarts(regular: SlotEntry[]): { starts: number[]; fits: (start: number, end: number) => boolean } {
  const startSet = new Set<number>();
  for (const e of regular) {
    for (let t = timeToMinutes(e.startTime); t < timeToMinutes(e.endTime); t += 30) startSet.add(t);
  }
  const ranges = regular
    .map((e) => [timeToMinutes(e.startTime), timeToMinutes(e.endTime)] as [number, number])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);
  const tramos: { start: number; end: number; lastSlot: number }[] = [];
  for (const [s, e] of ranges) {
    const prev = tramos[tramos.length - 1];
    if (prev && s <= prev.end) prev.end = Math.max(prev.end, e);
    else tramos.push({ start: s, end: e, lastSlot: s });
  }
  for (const tr of tramos) {
    for (const t of startSet) if (t >= tr.start && t < tr.end && t > tr.lastSlot) tr.lastSlot = t;
  }
  const starts = [...startSet].sort((a, b) => a - b);
  const fits = (start: number, end: number) => {
    if (!startSet.has(start)) return false;
    const tr = tramos.find((x) => start >= x.start && start < x.end);
    if (!tr) return false;
    return start === tr.lastSlot || end <= tr.end;
  };
  return { starts, fits };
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

  const { starts, fits } = regularSlotStarts(regular);

  return starts.map((slotStart) => {
    const time = fmt(slotStart);
    const slotEnd = slotStart + slotDuration;
    const busy =
      !fits(slotStart, slotEnd) ||
      breaks.some((b) => slotsOverlap(slotStart, slotEnd, b.startTime, b.endTime)) ||
      blocked.some((b) => slotsOverlap(slotStart, slotEnd, b.startTime, b.endTime)) ||
      appointmentRanges.some((a) => slotsOverlap(slotStart, slotEnd, a.startTime, a.endTime));
    return { time, available: !busy };
  });
}
