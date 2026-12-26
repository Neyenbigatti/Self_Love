/**
 * Booking query → preselection + slot re-check. Run with: npx tsx lib/booking/preselect.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const { parseBookingQuery, findTreatment, isSlotFree, SLOT_TAKEN_MESSAGE } = await import('./preselect');
  const q = (s: string) => new URLSearchParams(s);

  const ok = parseBookingQuery(q('treatmentId=abc-1&date=2027-01-04&time=09:00'));
  assert(ok !== null && ok.treatmentId === 'abc-1' && ok.date === '2027-01-04' && ok.time === '09:00', 'valid query parsed');
  assert(parseBookingQuery(q('treatmentId=abc&date=2027-01-04&time=09%3A30'))?.time === '09:30', 'encoded colon decoded');

  const longId = 'x'.repeat(100);
  for (const s of [
    '', 'treatmentId=a', 'date=2027-01-04&time=09:00', 'treatmentId=a&date=2027-01-04', 'treatmentId=&date=2027-01-04&time=09:00',
    'treatmentId=a&date=2027-02-30&time=09:00', 'treatmentId=a&date=garbage&time=09:00', 'treatmentId=a&date=2027-1-4&time=09:00',
    'treatmentId=a&date=2027-01-04&time=25:00', 'treatmentId=a&date=2027-01-04&time=9:00', 'treatmentId=a&date=2027-01-04&time=09:60',
    'treatmentId=a&date=2027-01-04&time=noon', 'treatmentId=' + longId + '&date=2027-01-04&time=09:00',
    'treatmentId=%3Cscript%3E&date=2027-01-04&time=09:00', 'treatmentId=a%20b&date=2027-01-04&time=09:00',
  ]) {
    assert(parseBookingQuery(q(s)) === null, 'invalid ignored: ' + s.slice(0, 60));
  }
  assert(parseBookingQuery(null) === null, 'null params → null');

  const ts = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  assert(findTreatment(ts, 'b')?.name === 'B', 'treatment found');
  assert(findTreatment(ts, 'zzz') === undefined, 'unknown treatment → undefined');

  const slots = [{ time: '09:00', available: true }, { time: '09:30', available: false }, { time: '10:00', available: true }];
  assert(isSlotFree(slots, '09:00') === true, 'free slot');
  assert(isSlotFree(slots, '09:30') === false, 'taken slot');
  assert(isSlotFree(slots, '11:00') === false, 'absent slot');
  assert(isSlotFree([], '09:00') === false, 'empty → not free');
  assert(isSlotFree(undefined, '09:00') === false, 'undefined → not free');

  assert(SLOT_TAKEN_MESSAGE === 'Ese horario ya no está disponible, elegí otro', 'exact Spanish message');
  finish();
}
main();
