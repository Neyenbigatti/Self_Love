/**
 * Client-safe date helpers (no server-only imports).
 */

/**
 * Parse a DB timestamp into epoch milliseconds.
 * SQLite `datetime('now')` yields UTC as `YYYY-MM-DD HH:MM:SS` with no timezone
 * marker, which JS would otherwise interpret as local time. Strings that already
 * carry a Z or offset are parsed as-is.
 */
export function parseDbTimestamp(value: string): number {
  const trimmed = value.trim();
  const hasTimezone = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(trimmed.replace(/^\d{4}-\d{2}-\d{2}/, ''));
  const normalized = hasTimezone ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  return new Date(normalized).getTime();
}

/**
 * Parse a date-only `YYYY-MM-DD` string as a LOCAL calendar date.
 * `new Date('YYYY-MM-DD')` is read as UTC midnight, which displays the previous
 * day in timezones behind UTC. Other formats fall back to `new Date(value)`.
 */
export function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return new Date(value);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
