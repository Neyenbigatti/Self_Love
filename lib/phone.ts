/**
 * Phone helpers (pure). The clinic is in Argentina; users.phone is free-form text.
 */

/**
 * Normalizes a free-form Argentine phone number to the digits-only international
 * mobile format wa.me expects: "549" + area code + subscriber (10 digits total).
 * Returns null when it cannot be normalized confidently.
 *
 * Handles: "+54", "0054", "54 9", trunk "0", mobile "15" after the area code.
 * Not handled (null): non-AR "+" numbers, numbers without area code, bad lengths.
 */
export function normalizeArPhoneForWhatsApp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  let international = false;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
    international = true;
  } else if (trimmed.startsWith('+')) {
    international = true;
  }

  let local: string;
  if (digits.startsWith('54')) {
    local = digits.slice(2);
    // Mobile marker after the country code (area codes never start with 9)
    if (local.startsWith('9')) local = local.slice(1);
  } else if (international) {
    return null; // another country
  } else {
    local = digits;
  }

  // Trunk prefix "0" (e.g. 011, 02473)
  local = local.replace(/^0+/, '');

  // Mobile "15" between area code (2-4 digits) and subscriber: area + 15 + subscriber = 12 digits
  if (local.length === 12) {
    for (const areaLen of [2, 3, 4]) {
      if (local.slice(areaLen, areaLen + 2) === '15') {
        local = local.slice(0, areaLen) + local.slice(areaLen + 2);
        break;
      }
    }
  }

  // Area code + subscriber = 10 digits; area codes start with 1-3 (so "15..." is unknown-area)
  if (!/^[1-3]\d{9}$/.test(local) || local.startsWith('15')) return null;
  return '549' + local;
}
