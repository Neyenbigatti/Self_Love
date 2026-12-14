# R1-001 — Patient cannot change appointment status beyond cancel/reschedule

Security fix: `PATCH /api/appointments/[id]` lets an authenticated patient set any `status` (e.g. `confirmed`).
Branch `fix/r1-001-patient-status-guard` from `main` (`b3d01e2`). Risk: item 2 (authorization guard).

## Specs

- S1 — Recorded finding (verbatim): "a patient PATCH /api/appointments/[id] can change status (e.g. set 'confirmed') — pre-existing authorization gap found by native review of 0e15421 (app/api/appointments/[id]/route.ts ~L170-184). Patients should only be able to cancel/reschedule, not confirm."
- S2 — A patient request that sets any status other than the cancel status on their own appointment is rejected with the route's existing authorization-error convention, and the stored appointment (status and every other field) is left unchanged.
- S3 — A patient can still cancel and reschedule their own appointment exactly as before (reschedule keeps the existing slot/availability validation from `0e15421`).
- S4 — Professional behavior on this route is unchanged (can still confirm, complete, cancel, etc.).

## Tasks

- T1 — S1-S4 — route: `gentle-ai-worker` — commit: `9926d07` (verified: writer RED/GREEN probe, tsc exit 0, independent gentle-ai-verify S2-S4 pass; lint unavailable — eslint not installed)

## Log

- L1 — User (2026-12-13): "que nos queda por hacer aquí, sin tener en cuenta resend porque aun no me aprobaron el dominio" → proposed starting with R1-001; user: "le damos no más".
- L2 — Verify advisories (pre-existing, not fixed): patient can freely edit notes/treatmentType/treatmentTypeId; reschedule of confirmed/cancelled appointments allowed without returning to pending; status 'cancelled' + new times skips availability check (route.ts:179); malformed JSON returns 500 instead of 400.
