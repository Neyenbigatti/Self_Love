import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { settings } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import {
  paymentAccountsSchema,
  updatePaymentSettingsSchema,
  whatsappNumberSchema,
} from '@/lib/api/validators/settings';
import { badRequest, serverError } from '@/lib/api/errors';
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  DEFAULT_WHATSAPP_NUMBER,
  type PaymentAccount,
} from '@/lib/payment/config';

const ACCOUNTS_KEY = 'payment_accounts';
const WHATSAPP_KEY = 'whatsapp_number';

async function readValue(key: string): Promise<string | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return row ? row.value : null;
}

/** Stored accounts, or defaults when missing / corrupted / invalid. */
async function readAccounts(): Promise<PaymentAccount[]> {
  const raw = await readValue(ACCOUNTS_KEY);
  if (raw !== null) {
    try {
      const parsed = paymentAccountsSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // corrupted JSON → defaults
    }
  }
  return DEFAULT_PAYMENT_ACCOUNTS.map((a) => ({ ...a }));
}

async function readWhatsapp(): Promise<string> {
  const raw = await readValue(WHATSAPP_KEY);
  if (raw !== null) {
    const parsed = whatsappNumberSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
  }
  return DEFAULT_WHATSAPP_NUMBER;
}

const upsert = (key: string, value: string) =>
  db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: sql`(datetime('now'))` },
    });

// ─── GET /api/settings/payment ────────────────────────────────────────────────
// Both roles: payment accounts + clinic WhatsApp number
export async function GET() {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;

    return NextResponse.json({ accounts: await readAccounts(), whatsappNumber: await readWhatsapp() });
  } catch (error) {
    console.error('[settings/payment] GET error:', error);
    return serverError(error);
  }
}

// ─── PUT /api/settings/payment ────────────────────────────────────────────────
// Professional only: replace the full accounts list and WhatsApp number
export async function PUT(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest('JSON inválido');
    }

    const parsed = validate(updatePaymentSettingsSchema, body);
    if ('response' in parsed) return parsed.response;
    const { accounts, whatsappNumber } = parsed.data;

    // Single batch so both keys change together or not at all.
    await db.batch([upsert(ACCOUNTS_KEY, JSON.stringify(accounts)), upsert(WHATSAPP_KEY, whatsappNumber)]);

    return NextResponse.json({ accounts, whatsappNumber });
  } catch (error) {
    console.error('[settings/payment] PUT error:', error);
    return serverError(error);
  }
}
