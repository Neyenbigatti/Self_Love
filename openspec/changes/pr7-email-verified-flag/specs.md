# Specs: PR #7 — Email Verified Flag

## Schema Changes

### S1 — Columnas `emailVerified` y `emailVerifiedAt` en `users`

The `users` table MUST have two new columns:

- `email_verified` — `INTEGER NOT NULL DEFAULT 0` (boolean mode)
- `email_verified_at` — nullable `TEXT` (ISO 8601 timestamp)

```typescript
// lib/db/schema.ts
export const users = sqliteTable('users', {
  // ... existing columns ...
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  emailVerifiedAt: text('email_verified_at'),  // nullable ISO timestamp
});
```

**Rationale**: `emailVerified` is the single source of truth for state; `emailVerifiedAt` provides audit trail and enables future features (e.g. "verificate antes de X fecha" for professionals).

## API Contract Changes

### S2 — `POST /api/auth/register`

- SHALL set `emailVerified = false` and `emailVerifiedAt = null` when creating the user (explicit).
- All other behavior SHALL remain identical.

### S3 — `POST /api/auth/verify-email`

- SHALL validate the token as before (hash, find, check usedAt, check expiry).
- SHALL then perform TWO updates in the same request:
  1. `UPDATE users SET email_verified = true, email_verified_at = now() WHERE id = token.userId`
  2. `UPDATE verification_tokens SET used_at = now() WHERE id = token.id`
- SHALL return 200 with `{ message: "Email verificado exitosamente" }`.

**Scenarios**:

| Condition | Status | Response |
|-----------|--------|----------|
| Token not found (hashed mismatch) | 404 | `{ error: "Token inválido" }` |
| Token already used (`usedAt != null`) | 410 | `{ error: "Token ya utilizado" }` |
| Token expired | 410 | `{ error: "Token expirado..." }` |
| Token valid → user updated | 200 | `{ message: "Email verificado exitosamente" }` |
| DB error on user update | 500 | `{ error: "Error interno del servidor" }` |

### S4 — `POST /api/auth/login`

MUST determine email verification by reading `users.emailVerified`, NOT by querying `verification_tokens`.

Flow:
1. Find user by email
2. Verify password
3. **Read `users.emailVerified`** (same SELECT, no additional query)
4. If `!emailVerified` → 403 `{ error: "Verificá tu email antes de iniciar sesión", email }`
5. Create JWT session

**Scenarios**:

| Condition | Status | Response |
|-----------|--------|----------|
| Wrong email or password | 401 | `{ error: "Credenciales inválidas" }` |
| Email not verified (`emailVerified = false`) | 403 | `{ error: "Verificá tu email...", email }` |
| Email verified → session created | 200 | `{ user: {...} }` + session cookie |

### S5 — `GET /api/auth/me`

MUST include `emailVerified` in response by reading `users.emailVerified` directly, NOT by querying `verification_tokens`.

### S6 — `POST /api/auth/resend-verification`

- SHALL check verification status via the refactored `isEmailVerified(db, userId)` (which now reads `users.emailVerified`).
- If email IS already verified (`emailVerified = true`), SHALL return 200 (same message, no token generated, anti-enumeration).
- SHALL NOT alter `emailVerified` under ANY circumstance.

## Helper Changes

### S7 — `lib/auth/tokens.ts`

- `isEmailVerified()` SHALL be **refactored** (not removed) to query `users.emailVerified` instead of `verification_tokens`.
- The function signature SHALL accept `(db: DbClient, userId: string): Promise<boolean>`.
- The function SHALL perform a single SELECT: `SELECT email_verified FROM users WHERE id = ?`.
- All existing callers SHALL continue using `isEmailVerified()` with the new signature — no caller changes other than potential import path updates.
- Export from the barrel (`lib/auth.ts`) SHALL remain intact.

## Migration

### S8 — Schema Migration

```sql
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
```

### S9 — Backfill Strategy

The backfill script SHALL be conservative and avoid inference. Only users that can be verified with certainty SHALL be marked as `emailVerified = true`.

Rules, in order:

1. **Professionals**: All users with `role = 'professional'` SHALL be marked as `emailVerified = true` (they were created by the admin, not self-registered).
2. **Verified-by-token**: A self-registered user SHALL be considered verified ONLY if they have at least one `email_verification` token with `usedAt IS NOT NULL`, AND there is NO newer `email_verification` token with `usedAt IS NULL` for the same user (which would indicate the used token was invalidated by a resend). This is the most precise check possible.
3. **Uncertain**: Users who don't meet criteria 1 or 2 SHALL be left as `emailVerified = false`. No inference, no "best effort".
4. **No backfill for timestamp**: The `emailVerifiedAt` column SHALL NOT be backfilled — it SHALL remain `NULL` for all pre-existing users, even those marked verified. The timestamp is only set on future verifications.

## Seed Script

### S10 — `lib/db/seed.ts`

SHALL include `emailVerified: true` when creating the professional seed user.

## Quality

- `npx tsc --noEmit` SHALL report zero type errors.
- `npm run build` SHALL complete successfully.
