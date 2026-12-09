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

- [ ] 1.1 Add `emailVerified` (boolean, default false) and `emailVerifiedAt` (nullable text) to `users` in `lib/db/schema.ts`
- [ ] 1.2 Generate migration SQL via `drizzle-kit generate` → `lib/db/migrations/0002_add_email_verified.sql`
- [ ] 1.3 Run migration via `npx drizzle-kit push` (or `npm run db:push`)
- [ ] 1.4 Run backfill script — conservative: professionals + genuinely verified tokens only

## Phase 2: Verify-Email Route

- [ ] 2.1 In `app/api/auth/verify-email/route.ts`: add `UPDATE users SET emailVerified = true, emailVerifiedAt = now()` AFTER token validation, BEFORE marking token as used
- [ ] 2.2 Keep existing token validation logic intact (hash, find, check usedAt, check expiry)
- [ ] 2.3 Return same responses (200, 404, 410)

## Phase 3: Login Route

- [ ] 3.1 In `app/api/auth/login/route.ts`:
  - Add `emailVerified` to the `SELECT` from users
  - Replace the verification_tokens query block with a direct `if (!user.emailVerified)` check
  - Keep the same 403 response `{ error: "Verificá tu email..." }`
  - Remove the now-unnecessary imports: `verificationTokens`, `and`, `sql`

## Phase 4: Me Route

- [ ] 4.1 In `app/api/auth/me/route.ts`:
  - Read `emailVerified` from `users` directly
  - Remove the verification_tokens query block
  - Remove unused imports: `verificationTokens`, `and`, `sql`

## Phase 5: Resend-Verification Route

- [ ] 5.1 In `app/api/auth/resend-verification/route.ts`:
  - No caller changes needed — `isEmailVerified()` is refactored internally
  - Verify the import path from `lib/auth/tokens.ts` (or barrel) still works
  - Remove unused imports: `sql`, `and` (from drizzle-orm) only if they were only used by the old tokens query and not needed elsewhere

## Phase 6: Token Helpers Refactor

- [ ] 6.1 In `lib/auth/tokens.ts`:
  - Refactor `isEmailVerified(db, userId)` to query `SELECT email_verified FROM users WHERE id = ?`
  - Add `users` import if missing
  - Keep existing JSDoc and export signature intact
- [ ] 6.2 Verify `lib/auth.ts` barrel export still works (no import changes needed)

## Phase 7: Register Route

- [ ] 7.1 In `app/api/auth/register/route.ts`: add `emailVerified: false` and `emailVerifiedAt: null` to the INSERT values (explicit is better than implicit)

## Phase 8: Seed Script

- [ ] 8.1 In `lib/db/seed.ts`: add `emailVerified: true` to the professional user creation

## Phase 9: Verify No Regressions

- [ ] 9.1 Verify `password_reset` flow is NOT affected (no changes needed in forgot-password or reset-password routes)
- [ ] 9.2 Verify `middleware.ts` doesn't need changes (it doesn't use verification state)
- [ ] 9.3 Verify `app/api/auth/logout/route.ts` doesn't need changes
- [ ] 9.4 `npx tsc --noEmit` — zero type errors
- [ ] 9.5 `npm run build` — zero build errors

## Phase 10: QA / Smoke Tests

- [ ] 10.1 Manual smoke: register patient → email not verified → login blocked with 403
- [ ] 10.2 Manual smoke: verify email link → 200 → login succeeds
- [ ] 10.3 Manual smoke: resend verification → does NOT change emailVerified
- [ ] 10.4 Manual smoke: existing verified user (backfilled) → login succeeds
- [ ] 10.5 Manual smoke: existing unverified user → login blocked with 403
- [ ] 10.6 Manual smoke: professional seed → login succeeds (no verification required)
- [ ] 10.7 Manual smoke: password reset still works (independent flow)
