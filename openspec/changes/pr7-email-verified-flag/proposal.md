# Proposal: PR #7 — Email Verified Flag

## Intent

Corregir el defecto arquitectónico donde `verification_tokens.usedAt` tiene doble propósito semántico (token consumido vs token invalidado), moviendo la source of truth del estado "email verificado" a una columna dedicada en `users`.

## Contexto

Actualmente `login/route.ts` determina si un email está verificado consultando:

```sql
SELECT id FROM verification_tokens
WHERE userId = ? AND type = 'email_verification' AND usedAt IS NOT NULL
```

El problema es que `usedAt` se setea tanto cuando el usuario clickea el link de verificación (caso legítimo) como cuando el sistema invalida tokens viejos al generar uno nuevo desde `resend-verification` (efecto secundario). Esto permite que un usuario quede marcado como "verificado" sin haber clickeado nunca el link, simplemente porque un token anterior fue invalidado.

## Decisión Arquitectónica

**Mover el estado de verificación al usuario.** `users.emailVerified` pasa a ser la fuente única de verdad. `verification_tokens` queda como mecanismo transaccional (prueba de posesión del email) y audit trail.

## Scope

### In Scope

- `lib/db/schema.ts`: agregar `emailVerified` + `emailVerifiedAt` nullable a `users`
- Migration SQL: `ALTER TABLE users ADD COLUMN email_verified` + `ALTER TABLE users ADD COLUMN email_verified_at`
- `app/api/auth/verify-email/route.ts`: setear `emailVerified = true` y `emailVerifiedAt = now()` al verificar
- `app/api/auth/login/route.ts`: leer `emailVerified` de `users` en vez de consultar tokens
- `app/api/auth/me/route.ts`: leer `emailVerified` de `users` en vez de consultar tokens
- `app/api/auth/resend-verification/route.ts`: usa `isEmailVerified()` refactorizado (sin cambios en caller)
- `lib/auth/tokens.ts`: refactorizar `isEmailVerified()` para consultar `users` en vez de `verification_tokens`
- `lib/db/seed.ts`: setear `emailVerified: true` para profesionales seed
- Backfill script: conservador — solo profesionales + usuarios con token verificado genuino

### Out of Scope

- Password recovery flow (PR #6) — no se ve afectado
- Rate limiting
- Cambios en UI
- Refactor de la instrumentación de debugging (se elimina aparte)

## Estrategia de PRs

| PR | Scope | Est. líneas | Riesgo |
|----|-------|-------------|--------|
| **#7** | Schema migration + column + login/verify/me refactor + backfill | ~150 | Bajo |

## Affected Areas

| Área | Tipo | Archivos |
|------|------|----------|
| Schema | Modified | `lib/db/schema.ts` |
| Migration | New | `lib/db/migrations/0002_add_email_verified.sql` |
| Auth API | Modified | `app/api/auth/verify-email/route.ts`, `app/api/auth/login/route.ts`, `app/api/auth/me/route.ts`, `app/api/auth/resend-verification/route.ts` |
| Auth Helpers | Modified | `lib/auth/tokens.ts` |
| Seed | Modified | `lib/db/seed.ts` |

## Riesgos

| Riesgo | Prob. | Mitigación |
|--------|-------|------------|
| Backfill marca incorrectamente a usuarios con token invalidado como verificados | Baja | Script verifica que exista al menos un token usado SIN que exista uno más nuevo sin usar |
| Profesionales existentes quedan bloqueados | Baja | Backfill explicito para `role = 'professional'` |
| Race condition entre verify-email y resend-verification | Baja | verify-email usa transacción, resend no altera `emailVerified` |

## Rollback Plan

- Revertir code changes
- `DROP TABLE users` backup → recrear sin columna (solo si es necesario, la columna es backward-compatible)

## Dependencias

- Schema migration ejecutada en Turso
- Backfill script ejecutado post-migration

## Success Criteria

- [ ] Login bloquea a usuarios sin `emailVerified = true`
- [ ] Verify-email setea `emailVerified = true` y `emailVerifiedAt`
- [ ] Resend-verification no altera `emailVerified` y usa `isEmailVerified()` refactorizado
- [ ] `/me` devuelve `emailVerified` correcto
- [ ] `isEmailVerified()` refactorizada consulta `users` en vez de `verification_tokens`
- [ ] Usuarios existentes verificados siguen pudiendo loguearse
- [ ] Usuarios existentes no verificados quedan bloqueados
- [ ] Backfill conservador: no marca usuarios con token inválido
- [ ] `npx tsc --noEmit` = 0 errores
- [ ] `npm run build` = 0 errores
