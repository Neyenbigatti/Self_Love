# MOBILE-01 — Mobile responsive polish

Branch `feat/mobile-01-patient` from `main` (`5518b46`). Small PRs per area: patient-facing first, professional dashboard after.
Risk: none expected (layout/CSS only); any change touching components/auth/** logic is flagged by native review by path.

## Specs

- S1 — User's words (verbatim, 2026-12-16): "ajustar y dejar pulido ... sea todo 100% legible y no haya que andar moviendo la pantalla a los costados ni nada, que quede todo acomodado al celular, tanto imagenes como parrafos, botones y textos y todo, todo 100% adaptado a mobile".
- S2 — Context (verbatim, pending list): "mobile version looks bad / too much padding on some screens" — friends testing on phones complained.
- S3 — At 360px and 414px viewport width, no page may scroll horizontally (document scrollWidth <= viewport width), including dialogs, tables and calendars.
- S4 — Text stays readable on mobile (body text not below 14px; no clipped or overlapping text), images and buttons fit the viewport, and padding is proportionate on small screens (no excessive side/top padding).
- S5 — Desktop layout (>= 1024px) stays visually unchanged.
- S6 — User decision: audit with automatic Playwright screenshots (installed in the OS temp dir, not the project), local app on a temp DB with seed data, never the production DB.
- S7 — User decision: patient-facing area first (landing/login/register/forgot/reset, patient home, book, history), then the professional dashboard.
- S8 — User decision (verbatim choice): "Vista de un día con selector de días (recomendado)" — on mobile the calendar shows one day at a time with arrows or a strip of days to change it; desktop keeps the current week view.

## Tasks

- T1 — S3-S6 — audit: Playwright screenshots + overflow/readability report for all screens at 360/414px into `odd/tasks/mobile-01-audit.md` — route: `gentle-ai-worker` — commit: `f6bc772`
- T2 — S1-S5, S7 — fix auth screens (landing, login, register, forgot, reset) — route: `gentle-ai-worker` — commit: `b838723` (360/414: small text 0, padding 20px; 1280 byte-identical)
- T3 — S1-S5, S7 — fix patient portal (layout/nav, home, book, history, dialogs) — route: `gentle-ai-worker` — commit: `24dbaeb` (360/414 overflow 0 on all patient screens, small text 0; 1280 unchanged)
- T4a — S1-S5, S8 — dashboard patients (list/detail single column on mobile) + calendar (day view with day selector on mobile) + appointment dialog — route: `gentle-ai-worker` — commit: `087553c` (360/414 main overflow 169/809/34 → 0, small text 0; 1280 unchanged)
- T4b — S1-S5 — dashboard home + header + treatments/availability/exploration/settings small text — route: `gentle-ai-worker` — commit: `ccc0c56` (small text 90/59/34/9/1 → 0; 1280 pixel-identical)

## Log

- L1 — User (2026-12-16, pending item MOBILE-01): "ajustar y dejar pulido ... sea todo 100% legible y no haya que andar moviendo la pantalla a los costados ni nada, que quede todo acomodado al celular, tanto imagenes como parrafos, botones y textos y todo, todo 100% adaptado a mobile".
- L2 — User (this session): "Vamos a ir por orden, desde lo importante a lo menos importante"; chose "Capturas automáticas con Playwright (recomendado)" and "Pacientes primero (recomendado)".
- L3 — T1 evidence: patient portal overflowed 109/135/195px at 360 (home/history/book); auth had no overflow but 48px insets and 12px text. Found unwired "Enviar Comprobante" / unmounted PaymentDialog (functional, out of scope).
- L4 — T3 note: on mobile the open patient sidebar covers its own close button (closes only via backdrop); left unchanged (logic), follow-up.
- L5 — User tested patient portal on a real phone: "el portal de pacientes quedó muy bien". Asked for the professional dashboard; chose "Vista de un día con selector de días (recomendado)" for the calendar on mobile.
- L6 — T4a/T4b notes: calendar day view on mobile is an agenda list (no hour grid); patient detail has a pre-existing 137px overflow inside main at 1280 left untouched to keep desktop identical; header search placeholder truncates at 360 ("Buscar pa…"); "Personalizar" popover and availability "Ir al mes anterior" not reachable by automation — user to check on phone.
