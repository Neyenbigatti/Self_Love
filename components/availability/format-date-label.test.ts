/**
 * Tests for date label capitalization.
 * Run with: npx tsx components/availability/format-date-label.test.ts
 */
import { capitalizeFirst } from "./format-date-label";

let failed = 0;
function eq(a: string, b: string, label: string) {
  if (a === b) console.log(`  ✅ ${label}`);
  else { console.log(`  ❌ ${label}: got "${a}"`); failed++; }
}

eq(capitalizeFirst("martes, 22 de diciembre de 2026"), "Martes, 22 de diciembre de 2026", "only first letter");
eq(capitalizeFirst("22 dic al 24 dic (3 días)"), "22 dic al 24 dic (3 días)", "digit start unchanged");
eq(capitalizeFirst(""), "", "empty");
eq(capitalizeFirst("Ya Mayús"), "Ya Mayús", "existing case preserved");
if (failed) process.exit(1);
