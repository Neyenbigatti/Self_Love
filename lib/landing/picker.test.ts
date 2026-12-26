/**
 * Pure picker logic. Run with: npx tsx lib/landing/picker.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const { toPickerDays, buildBookHref, pickerEmptyMessage } = await import('./picker');

  const days = toPickerDays([
    { date: '2027-01-04', times: ['09:00', '10:30'] },
    { date: '2027-01-09', times: ['08:00'] },
  ]);
  assert(days.length === 2, 'two days kept');
  assert(days[0].weekday === 'Lun' && days[0].dayLabel === '4 ene' && days[0].longLabel === 'Lunes 4 de enero', `monday: ${JSON.stringify(days[0])}`);
  assert(days[1].weekday === 'Sáb' && days[1].longLabel === 'Sábado 9 de enero', `saturday: ${days[1].longLabel}`);
  assert(days[0].times.join() === '09:00,10:30' && days[0].date === '2027-01-04', 'times and date preserved');
  assert(toPickerDays([{ date: '2027-01-04', times: [] }]).length === 0, 'days without times dropped');
  assert(toPickerDays([]).length === 0, 'empty → empty');
  assert(toPickerDays([{ date: 'garbage', times: ['09:00'] }]).length === 0, 'invalid date dropped');

  const href = buildBookHref({ treatmentId: 't 1&x', date: '2027-01-04', time: '09:00' });
  const expectedInner = '/patient/book?treatmentId=t+1%26x&date=2027-01-04&time=09%3A00';
  assert(href === `/login?redirect=${encodeURIComponent(expectedInner)}`, `href: ${href}`);
  const u = new URL(href, 'http://x');
  const inner = new URL(u.searchParams.get('redirect')!, 'http://x');
  assert(inner.pathname === '/patient/book' && inner.searchParams.get('treatmentId') === 't 1&x' && inner.searchParams.get('time') === '09:00', 'round-trips');

  assert(pickerEmptyMessage === 'No hay horarios libres en los próximos días — escribinos por WhatsApp', 'empty message exact');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
