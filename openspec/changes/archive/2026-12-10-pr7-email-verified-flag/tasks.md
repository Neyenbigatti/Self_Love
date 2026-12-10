# Tasks: PR #7 — Email Verified Flag

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~130–160 |
| 400-line budget risk | Low |
| Chained PRs recommended | No |
| Suggested split | Single PR |
| Delivery strategy | ask-on-risk |
| Chain strategy | pending |

Decision needed before apply: No
Chained PRs recommended: No
400-line budget risk: Low

## Phase 0: Pre-Apply — Design Adjustments

- [ ] 0.1 Update `proposal.md` with adjustments (emailVerifiedAt, isEmailVerified refactor, safe backfill)
- [ ] 0.2 Update `specs.md` with adjustments
- [ ] 0.3 Update `design.md` with adjustments
- [ ] 0.4 Update `tasks.md` with adjustments

## Phase 1: Schema & Migration

- [x] 1.1 Add `emailVerified` (boolean, default false) and `emailVerifiedAt` (nullable text) to `users` in `lib/db/schema.ts`
- [x] 1.2 Generate migration SQL via `drizzle-kit generate` → `lib/db/migrations/0002_add_email_verified.sql`
- [x] 1.3 Run migration via `npx drizzle-kit push` (or `npm run db:push`)
- [x] 1.4 Run backfill script — conservative: professionals + genuinely verified tokens only

## Phase 2: Verify-Email Route

- [x] 2.1 In `app/api/auth/verify-email/route.ts`: add `UPDATE users SET emailVerified = true, emailVerifiedAt = now()` AFTER token validation, BEFORE marking token as used
- [x] 2.2 Keep existing token validation logic intact (hash, find, check usedAt, check expiry)
- [x] 2.3 Return same responses (200, 404, 410)

## Phase 3: Login Route

- [x] 3.1 In `app/api/auth/login/route.ts`:
  - Add `emailVerified` to the `SELECT` from users
  - Replace the verification_tokens query block with a direct `if (!user.emailVerified)` check
  - Keep the same 403 response `{ error: "Verificá tu email..." }`
  - Remove the now-unnecessary imports: `verificationTokens`, `and`, `sql`

## Phase 4: Me Route

- [x] 4.1 In `app/api/auth/me/route.ts`:
  - Read `emailVerified` from `users` directly
  - Remove the verification_tokens query block
  - Remove unused imports: `verificationTokens`, `and`, `sql`

## Phase 5: Resend-Verification Route

- [x] 5.1 In `app/api/auth/resend-verification/route.ts`:
  - No caller changes needed — `isEmailVerified()` is refactored internally
  - Verify the import path from `lib/auth/tokens.ts` (or barrel) still works
  - Remove unused imports: `sql`, `and` (from drizzle-orm) only if they were only used by the old tokens query and not needed elsewhere

## Phase 6: Token Helpers Refactor

- [x] 6.1 In `lib/auth/tokens.ts`:
  - Refactor `isEmailVerified(db, userId)` to query `SELECT email_verified FROM users WHERE id = ?`
  - Add `users` import if missing
  - Keep existing JSDoc and export signature intact
- [x] 6.2 Verify `lib/auth.ts` barrel export still works (no import changes needed)

## Phase 7: Register Route

- [ ] 7.1 In `app/api/auth/register/route.ts`: add `emailVerified: false` and `emailVerifiedAt: null` to the INSERT values (explicit is better than implicit)

## Phase 8: Seed Script

- [x] 8.1 In `lib/db/seed.ts`: add `emailVerified: true` to the professional user creation

## Phase 9: Verify No Regressions

- [x] 9.1 Verify `password_reset` flow is NOT affected (no changes needed in forgot-password or reset-password routes)
- [x] 9.2 Verify `middleware.ts` doesn't need changes (it doesn't use verification state)
- [x] 9.3 Verify `app/api/auth/logout/route.ts` doesn't need changes
- [ ] 9.4 `npx tsc --noEmit` — zero type errors
- [ ] 9.5 `npm run build` — zero build errors

## Phase 10: QA / Smoke Tests

- [x] 10.1 Manual smoke: register patient → email not verified → login blocked with 403
- [x] 10.2 Manual smoke: verify email link → 200 → login succeeds
- [x] 10.3 Manual smoke: resend verification → does NOT change emailVerified
- [x] 10.4 Manual smoke: existing verified user (backfilled) → login succeeds
- [x] 10.5 Manual smoke: existing unverified user → login blocked with 403
- [x] 10.6 Manual smoke: professional seed → login succeeds (no verification required)
- [ ] 10.7 Manual smoke: password reset still works (independent flow)

## Closure note

Implementado en el commit `a469068` (`fix(auth): store email verification state in users.email_verified`). Migración `0002_add_email_verified.sql` y backfill aplicados en producción (Turso) el mismo día; el backfill marcó 2 usuarios (la profesional y 1 paciente). Desplegado en Vercel; login de profesional y paciente confirmado.

**Desvío respecto a design.md**: el backfill NO usa la comparación de UUID `id > id` (los UUID son aleatorios). Marca como verificados a los usuarios con un token `email_verification` usado y SIN ningún token sin usar restante (un resend siempre deja uno nuevo sin usar), más todos los profesionales. Dry-run por defecto; `--apply` escribe (`scripts/backfill-email-verified.ts`).

**Verificación** (DB temporal aislada, sin enviar mails): login de usuario nuevo → 403; resend y login sin clickear → sigue 403 (el bug original); verify-email → 200 con `email_verified=1` y `email_verified_at`; reuso de token → 410; `/me` → `emailVerified: true`; login de profesional OK; el backfill excluyó tokens invalidados / nunca usados / sin token.

**Tareas marcadas**: 1.x, 2.1–2.3, 3.1, 4.1, 5.1, 6.1–6.2, 8.1 (evidencia en código/commit); 9.1–9.3 (sin cambios en esos archivos en el commit); 10.1–10.6 (cubiertas por la verificación en DB temporal + producción).
**Sin marcar**:
- 0.1–0.4: ajustes a proposal/specs/design/tasks no re-verificados; el desvío del backfill queda documentado arriba.
- 7.1: register no setea `emailVerified` explícito (no está en el commit); el default `false` del schema cubre el caso.
- 9.4/9.5 (`tsc`/`build`): no re-ejecutados en esta sesión.
- 10.7 (password reset): no re-ejercido en esta sesión; flujo no modificado.
