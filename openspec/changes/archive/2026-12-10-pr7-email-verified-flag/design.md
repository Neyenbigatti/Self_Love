# Design: PR #7 — Email Verified Flag

## Technical Approach

Migrar la source of truth del estado "email verificado" desde `verification_tokens` (derivado de `usedAt`) hacia una columna `emailVerified` en `users`. `verification_tokens` mantiene su rol como mecanismo transaccional de validación y audit trail.

---

## Architecture Decisions

### D1 — Columnas `emailVerified` y `emailVerifiedAt` en `users`

**Decisión**: Agregar `INTEGER NOT NULL DEFAULT 0` (booleano) + `TEXT nullable` (timestamp ISO) a `users`.

**Justificación**: El estado de verificación es un atributo del usuario, no de los tokens. Dos columnas en lugar de una:
- `emailVerified` — fuente única de verdad para decisiones de auth (login, /me, resend)
- `emailVerifiedAt` — audit trail sin depender de verification_tokens; permite futuras features (ej. "verificate antes de X fecha" para profesionales)
- Timestamp nullable: solo se setea en verify-email, no en backfill, no en resend
- Elimina la ambigüedad de `usedAt` (consumido vs invalidado)
- Consulta O(1) sin join

### D2 — `usedAt` mantiene su rol actual

**Decisión**: `usedAt` sigue siendo el mecanismo para marcar tokens como "no reutilizables", tanto por consumo (verify-email) como por invalidación (resend).

**Justificación**: El cambio no elimina el uso de `usedAt` para invalidación. Solo agrega que el verify-email ademas setee `emailVerified = true`. La invalidación via `usedAt` en resend sigue siendo correcta y necesaria.

### D3 — `isEmailVerified()` se refactoriza, no se elimina

**Decisión**: Refactorizar `isEmailVerified()` para que consulte `users.emailVerified` en lugar de `verification_tokens`. Mantener la misma firma pública `(db, userId): Promise<boolean>`.

**Justificación**: La función no es el problema — el problema era qué consultaba. Refactorizarla internamente:
- Mantiene una API estable para todos los callers (login, resend, /me)
- Minimiza el diff del cambio (los callers no cambian)
- Si en el futuro cambia la fuente de verdad (ej. cache), se actualiza en un solo lugar
- La exportación desde el barrel (`lib/auth.ts`) queda intacta

### D4 — verify-email realiza dos updates

**Decisión**: El route handler de verify-email ejecuta DOS statements:
1. `UPDATE users SET emailVerified = true WHERE id = ?`
2. `UPDATE verification_tokens SET usedAt = now() WHERE id = ?`

**Justificación**: SQLite (Turso) no soporta transacciones distribuidas. Si el primer update falla (raro), el token queda sin marcar y el usuario puede reintentar. Si el segundo falla (aún más raro), el usuario queda verificado pero el token reusable — el token expirará en 24h de todas formas. Es un risk aceptable.

---

## Data Flow

### Flujo A: Registro → Verificación → Login (CORREGIDO)

```
POST /api/auth/register
  │
  ├─ INSERT users (..., emailVerified = false)        ← explícito
  ├─ INSERT verification_tokens (type='email_verification')
  ├─ sendVerificationEmail(email, rawToken)
  └─ return 201 { message }

       ╔═════════════════════════════════╗
       ║ Usuario clickea link de email   ║
       ║ GET /verify-email?token=xxx     ║
       ╚═════════════════════════════════╝

POST /api/auth/verify-email
  │
  ├─ hashToken(rawToken)
  ├─ SELECT FROM verification_tokens WHERE token=hash AND type='email_verification'
  │    └─ no encontrado → 404
  │    └─ found.usedAt !== null → 410
  │    └─ found.expiresAt < now → 410
  │
  ├─ UPDATE users SET emailVerified = true              ← NUEVO
  │   WHERE id = found.userId
  │
  ├─ UPDATE verification_tokens SET usedAt = now()      ← existente
  │   WHERE id = found.id
  │
  └─ return 200 { message }

POST /api/auth/login
  │
  ├─ SELECT id, email, passwordHash, emailVerified, ...  ← emailVerified incluido
  │   FROM users WHERE email = ?
  │
  ├─ if !user || !verifyPassword → 401
  │
  ├─ if !user.emailVerified → 403                        ← NUEVO: lee columna
  │
  ├─ createToken({ sub: user.id, role: user.role })
  ├─ set cookie
  └─ return 200 { user }
```

### Flujo B: Resend (sin cambios funcionales)

```
POST /api/auth/resend-verification
  │
  ├─ SELECT id, name, emailVerified FROM users           ← NUEVO: lee columna
  │
  ├─ if !user → 200 (anti-enumeration)
  ├─ if user.emailVerified → 200 (ya verificado)         ← NUEVO
  │
  ├─ cooldown check (sin cambios)
  ├─ invalidate old tokens (sin cambios)
  ├─ generate new token (sin cambios)
  ├─ sendVerificationEmail (sin cambios)
  └─ return 200
```

---

## File Changes

| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `lib/db/schema.ts` | Modificar | Agregar `emailVerified` + `emailVerifiedAt` a `users` |
| `lib/db/migrations/0002_add_email_verified.sql` | **Crear** | Migration SQL con ambas columnas |
| `app/api/auth/verify-email/route.ts` | Modificar | Agregar `UPDATE users SET emailVerified = true, emailVerifiedAt = now()` |
| `app/api/auth/login/route.ts` | Modificar | Leer `emailVerified` de `users` en vez de tokens |
| `app/api/auth/me/route.ts` | Modificar | Leer `emailVerified` de `users` en vez de tokens |
| `app/api/auth/resend-verification/route.ts` | Modificar | Usar `isEmailVerified()` refactorizado |
| `app/api/auth/register/route.ts` | Modificar | Agregar `emailVerified: false, emailVerifiedAt: null` explícito en INSERT |
| `lib/auth/tokens.ts` | Modificar | Refactorizar `isEmailVerified()` — consultar `users` en vez de `verification_tokens` |
| `lib/db/seed.ts` | Modificar | Agregar `emailVerified: true` al profesional seed |

---

## Interfaces / Contracts

```typescript
// lib/db/schema.ts — new columns on users
export const users = sqliteTable('users', {
  // ... existing ...
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  emailVerifiedAt: text('email_verified_at'),  // nullable ISO timestamp
});

// lib/auth/tokens.ts — refactored isEmailVerified()
export async function isEmailVerified(
  db: DbClient,
  userId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.emailVerified ?? false;
}

// app/api/auth/login/route.ts — modified SELECT
const [user] = await db
  .select({
    id: users.id,
    email: users.email,
    passwordHash: users.passwordHash,
    emailVerified: users.emailVerified,     // ← new field
    role: users.role,
  })
  .from(users)
  .where(eq(users.email, email.trim().toLowerCase()))
  .limit(1);

// Then check (caller unchanged):
if (!user.emailVerified) {
  return NextResponse.json(
    { error: 'Verificá tu email antes de iniciar sesión', email: user.email },
    { status: 403 },
  );
}

// app/api/auth/verify-email/route.ts — new update
await db
  .update(users)
  .set({ emailVerified: true, emailVerifiedAt: new Date().toISOString() })
  .where(eq(users.id, found.userId));
```

---

## Migration / Rollout

### Order of Operations

1. Run migration SQL (`ALTER TABLE users ADD COLUMN email_verified`)
2. Run backfill script
3. Deploy code changes
4. Verify smoke tests

### Backfill Script

Strategy: conservative. Only mark as verified:
1. All professionals (created by admin)
2. Self-registered users with a verified token AND no newer invalidated token

No `emailVerifiedAt` backfill — stays NULL for pre-existing users.

```typescript
// scripts/backfill-email-verified.ts
import { db } from '@/lib/db';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and, sql, not, inArray, isNull } from 'drizzle-orm';

async function backfill() {
  console.log('→ Step 1: Professionals — automatic verified...');
  await db
    .update(users)
    .set({ emailVerified: true })
    .where(and(eq(users.role, 'professional'), not(users.emailVerified)));
  console.log('  ✓ Professionals marked as verified');

  console.log('→ Step 2: Users with genuinely used tokens (no newer invalidated token)...');
  // Users who have at least one used verification token
  // AND no newer unused token (which would invalidate the used one)
  const raw = await db.execute(sql`
    SELECT user_id FROM (
      SELECT 
        vt.user_id,
        vt.used_at,
        MAX(CASE WHEN vt2.used_at IS NULL AND vt2.id > vt.id THEN 1 ELSE 0 END) as has_newer_unused
      FROM verification_tokens vt
      LEFT JOIN verification_tokens vt2 
        ON vt2.user_id = vt.user_id 
        AND vt2.type = 'email_verification'
        AND vt2.id > vt.id
      WHERE vt.type = 'email_verification'
        AND vt.used_at IS NOT NULL
      GROUP BY vt.user_id, vt.used_at
    ) sub
    WHERE has_newer_unused = 0
  `);

  const verifiedIds = raw.rows.map((r: any) => r.user_id);
  if (verifiedIds.length > 0) {
    await db
      .update(users)
      .set({ emailVerified: true })
      .where(inArray(users.id, verifiedIds));
    console.log(`  ✓ ${verifiedIds.length} users marked as verified via token`);
  } else {
    console.log('  → No token-verified users found');
  }

  console.log('→ Done. Unverifiable users left as emailVerified = false');
}

backfill().catch(console.error);
```

### Rollback

- Code: revert git changes
- Schema: column is additive, `DROP COLUMN` is not supported in SQLite. If rollback needed, leave column in place (it's harmless with default `false`).

---

## Open Questions

- [ ] (Resolved) Booleano vs timestamp → **Ambos: booleano + nullable timestamp** ✅
- [ ] (Resolved) Mantener `isEmailVerified()` helper vs eliminar → **Refactorizar, no eliminar** ✅
- [ ] (Resolved) Backfill exacto vs "best effort" → **Conservador: solo profesionales + token-con-evidencia** ✅

## Estimación de Complejidad

| Componente | Complejidad | Depende de |
|-----------|-------------|-----------|
| Schema + migration | Baja | Nada |
| verify-email route update | Baja | Schema deployado |
| login route update | Baja | Schema deployado |
| me route update | Baja | Schema deployado |
| resend-verification update | Baja | Schema deployado |
| tokens.ts cleanup | Baja | Nada |
| Backfill script | Baja | Migration ejecutada |

**Riesgo general**: Bajo (cambio puramente aditivo, no remove funcionalidad existente hasta post-verificación)
