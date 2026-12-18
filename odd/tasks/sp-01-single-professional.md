# SP-01 — Remove multi-professional leftovers (single professional clinic)

Branch `refactor/single-professional` (from main f29ee78). The clinic has exactly one professional (seeded). Remove the leftovers that assume several professionals, without schema changes and without rewriting existing `professional_id` data. The `professional` role and its guards stay.

## Specs

- S1 — User context (verbatim): "No debería poder cambiarse de profesional ya que el unico profesional que debería existir hasta el momento es Dra Uncal, que es a quien estamos creando la aplicación. Se que en un principio esto se desarrollo casi como un SASS pero se ve que quedaron restos de eso a fin de cuentas."
- S2 — User decision (verbatim): "Si, habría que quitar esos restos que quedaron." and "Seguimos con quitas los restos de multiprofesional".
- S3 — Server resolves the clinic professional: one helper (e.g. `lib/clinic/professional.ts` `getClinicProfessional()`) returns the single `role='professional'` user (if none: a clear 503/500 Spanish error; if more than one: deterministic choice documented, e.g. oldest by created_at). Patients never choose or send the professional.
- S4 — Security: `POST /api/appointments` must not trust a client-supplied `professionalId`. For patients the server uses the resolved clinic professional; a body `professionalId` that differs is ignored (or rejected with 400 — document the choice); booking against another user id (patient or nonexistent) must be impossible. Same resolution for `GET /api/treatment-types` and `GET /api/availability/slots` when called by a patient: `professionalId` becomes optional and, for patients, is ignored in favor of the resolved id. Professional-side behavior unchanged.
- S5 — Patient UI: the booking page has no professional picker, no "No hay profesionales disponibles" branch, no `professionals` list state; the calendar and treatment fetch no longer send `professionalId`. The patient may still see the professional's name as static info ("Reservando con …") if available from the API.
- S6 — `/api/auth/me` stops returning a list of professionals to patients; if the UI needs the professional's display name, return a single `professional: { name, title }` object. Check every consumer of `/api/auth/me` (`app/page.tsx`, `lib/auth-context.tsx`, `components/auth/login-form.tsx`, dashboard, patient pages) so nothing breaks.
- S7 — Dead code: `lib/mock-data.ts` is removed if nothing imports it (parent runs `git rm`).
- S8 — Checks: tsx route tests (`export {}` first line, temp SQLite with real migrations) for S3/S4 including "patient sends another user's id → appointment is created for the clinic professional (or 400), never for that id"; existing suites keep passing (`app/api/appointments/route.test.ts`, availability, validators, auth); eslint on touched files; `npx tsc --noEmit`; parent runs build.

## Tasks

- T1 — S3, S4, S8 — server: clinic professional helper + appointments/treatment-types/slots resolution + tests — writer — commit: pending
- T2 — S5, S6, S7, S8 — client booking flow + /api/auth/me shape + dead code — writer — commit: pending
- T3 — S1-S8 — independent verification (Risk: item 2 booking authorization; item 3 API contracts) — verifier — commit: n/a

## Log

- L1 — User (verbatim): see S1 and S2.
- L2 — Explorer map: patients can currently POST an appointment with any `professionalId` (only non-empty checked, `app/api/appointments/core.ts:34-47`); treatment-types and slots GETs trust the query param; booking page has a dead picker (`app/patient/book/page.tsx:300-340`); `/api/auth/me` lists professionals; `lib/mock-data.ts` appears unused.
