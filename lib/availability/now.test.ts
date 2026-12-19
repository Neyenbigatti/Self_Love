export {};
import { clinicNow, meetsLeadTime } from './now';

let failed = 0;
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`);
  else { console.log(`  ❌ ${label}`); failed++; }
}

// 2030-01-15T18:20:00Z = 15:20 in Buenos Aires (UTC-3)
const n = clinicNow(new Date('2030-01-15T18:20:00Z'));
assert(n.today === '2030-01-15' && n.time === '15:20', 'UTC 18:20 → BA 15:20');
const m = clinicNow(new Date('2030-01-15T02:30:00Z'));
assert(m.today === '2030-01-14' && m.time === '23:30', 'UTC 02:30 → previous day 23:30 BA');
const z = clinicNow(new Date('2030-01-15T03:00:00Z'));
assert(z.today === '2030-01-15' && z.time === '00:00', 'midnight BA is 00:00 (not 24:00)');

assert(meetsLeadTime('2030-01-15', '16:20', n), 'exactly now+60 allowed');
assert(!meetsLeadTime('2030-01-15', '16:19', n), 'now+59 rejected');
assert(!meetsLeadTime('2030-01-15', '15:00', n), 'earlier today rejected');
assert(meetsLeadTime('2030-01-15', '17:00', n), 'later today allowed');
assert(!meetsLeadTime('2030-01-14', '20:00', n), 'past date rejected');
assert(meetsLeadTime('2030-01-16', '00:00', n), 'future date allowed');
const late = { today: '2030-01-15', time: '23:30' };
assert(!meetsLeadTime('2030-01-15', '23:30', late), '23:30 → nothing more today');
assert(!meetsLeadTime('2030-01-16', '00:00', late), 'next day 00:00 within 60 min rejected');
assert(meetsLeadTime('2030-01-16', '00:30', late), 'next day 00:30 (now+60) allowed');

console.log(failed ? `\n  ${failed} failed` : '\n  all passed');
process.exit(failed ? 1 : 0);
