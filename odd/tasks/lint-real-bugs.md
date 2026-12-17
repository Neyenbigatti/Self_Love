# LINT-REAL-BUGS — fix the real bugs ESLint reports

Branch `fix/eslint-real-bugs`. Pending item 1 of `selflove/pending-next-session`. Fix real React/a11y bugs flagged by ESLint without changing visible behavior. `no-explicit-any` and repo-wide lint cleanup are out of scope (pending item 10).

## Specs

- S1 — Pending item 1 as recorded (verbatim): "ESLint real bugs: app/dashboard/patients/page.tsx:86,:187 stale selectedPatient; app/dashboard/exploration/page.tsx:145 resetForm used before declared; components/patients/treatment-history-tab.tsx:86,:98 images without alt; components/auth/auth-card.tsx:49 setMode inside effect (also reset-password-form.tsx:51 set-state-in-effect, book/page.tsx:111, history/page.tsx:66,:82, booking-calendar.tsx:152)."
- S2 — `app/dashboard/patients/page.tsx`: no stale `selectedPatient` closure. ESLint baseline (2026-12-17, branch start): `88:6 react-hooks/exhaustive-deps missing dependency 'selectedPatient'`, `91:5 react-hooks/set-state-in-effect`, `200:6 react-hooks/exhaustive-deps missing dependency 'selectedPatient'`. After: none of these remain; selecting a patient, refreshing the list, and the detail panel keep showing the latest data for the selected patient.
- S3 — `app/dashboard/exploration/page.tsx`: baseline `145:7 Cannot access variable before it is declared ('resetForm' declared at 250:3)` and `146:7 react-hooks/set-state-in-effect`. After: neither remains; form reset behavior unchanged.
- S4 — `components/patients/treatment-history-tab.tsx`: baseline `jsx-a11y/alt-text` at 86:25, 98:31, 108:31. After: every image has a meaningful `alt` in Spanish (UI copy is Spanish), or `alt=""` only if purely decorative.
- S5 — set-state-in-effect baseline: `components/auth/auth-card.tsx:49:7`, `app/patient/book/page.tsx:111:5`, `app/patient/history/page.tsx:66:5` and `:82:5`, `components/patient-portal/booking-calendar.tsx:82:22` and `:152:7`. After: none remain, using React-recommended patterns (derive during render, event handlers, key reset, or setState in async callbacks), with identical visible behavior. `components/auth/reset-password-form.tsx` already has no set-state-in-effect; only its unused `useEffect` import (3:20) remains.
- S6 — Unused imports in touched files may be removed (`Label` exploration 11:10, `useRef` book 3:44, `useEffect` reset-password-form 3:20, `CardDescription` treatment-history-tab 7:3). `@typescript-eslint/no-explicit-any` errors are NOT touched.
- S7 — Checks: `npx eslint <touched files>` shows none of the baseline react-hooks / jsx-a11y / unused-vars findings above (only pre-existing `no-explicit-any` may remain); `npx tsc --noEmit` passes; `npm run build` passes.

## Tasks

- T1 — S1, S2, S3, S4, S6, S7 — dashboard files (patients page, exploration page, treatment-history-tab) — writer A — commit: a32d8e2
- T2 — S1, S5, S6, S7 — patient portal and auth files (auth-card, reset-password-form, book page, history page, booking-calendar) — writer B — commit: 0235ae0
- T3 — S7 — independent verification (Risk: item 6, no automated UI tests) — verifier — done — independent verifier: S2-S7 pass, no blockers

## Log

- L1 — User request (verbatim): "Vamos con el 1"
- L2 — ESLint baseline over the 9 target files: 24 problems (15 errors, 9 warnings), exit 1.
- L3 — T1 (writer A): eslint on the 3 dashboard files 16 problems → 6 (only `no-explicit-any` in exploration/page.tsx lines 39, 112, 191, 218, 264, 268); tsc exit 0. Selecting a patient no longer refetches the whole list (that refetch was the stale-closure bug); retry uses a `reloadKey`. Commit `a32d8e2`.
- L4 — T2 (writer B): eslint on the 5 portal/auth files 8 problems → 0; tsc exit 0. Render-time derivation guarded by previous-value state; fetches setState in promise callbacks. Commit `0235ae0`.
- L5 — Parent spot check: eslint on the 8 files → 6 problems, all `no-explicit-any` (in scope of pending item 10); `npx tsc --noEmit` exit 0; `npm run build` exit 0.
- L6 — Independent verifier: S2-S7 pass, no blockers. Advisories (pre-existing, not regressions): booking-calendar has no stale-response guard (an in-flight fetch for date A can clear loading while date B loads, briefly showing empty slots); `daysMap` in the slots effect deps causes a duplicate fetch; book page `loadTreatments` has no stale-response guard on rapid professional changes. Manual browser check still pending (no UI tests).
