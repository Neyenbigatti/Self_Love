# MOBILE-01 — T1 audit (S3-S6)

Factual audit of every screen at 360 / 414 px (h 800, DPR 2, isMobile, hasTouch) with a 1280 px desktop baseline.
Branch `feat/mobile-01-patient` (working tree as of `5518b46`). Measured with Playwright (installed only in the OS temp dir).

## Method / environment (S6)

- Temp SQLite DB (`file:` URL in the OS temp dir, `TURSO_AUTH_TOKEN` set to empty), migrations from `lib/db/migrations` applied via drizzle `migrate`, then `npm run db:seed`. Production DB never touched. A login with a seed account worked and the temp DB file mtime changed.
- Seed patients are `email_verified = false`; to log in the audit set `email_verified = 1` on the **temp DB only**.
- A `next dev` for the project was already running on :3000 (PID 17192, not started by this audit, left alone; Next 16 allows one dev server per project dir). The audit therefore ran a **copy of the working tree** (no `.env*`, no `data/`, `node_modules` junction) in the temp dir with `next dev --webpack -p 3100` (Turbopack rejects the junction). Code under test = repo code.
- Seed logins: professional `dra.uncal@selflove.com`, patient `maria.garcia@email.com` (password in `lib/db/seed.ts`).
- Per state: `documentElement.scrollWidth` vs viewport (**overflow px**), deepest elements with `getBoundingClientRect().right > vw+1` not clipped by an ancestor (**offenders**), computed font-size < 14px on visible text (**small text**, counted per text-bearing element), `main` padding, buttons/images/inputs wider than viewport, elements with inner horizontal scroll or clipped content (`scrollWidth > clientWidth`), ellipsis truncation.
- Dev-only Next.js "N" badge was hidden by CSS; `sr-only` elements are excluded from conclusions.
- Screenshots (full page, 196 PNG + `results-{360,414,1280}.json` with all raw numbers): `C:/Users/Neyen/AppData/Local/Temp/gptCwTlS/gayeisWF/selflove-audit-I8N2/shots` (file name = `<screen>_<width>.png`).
- Important caveat: the professional dashboard scrolls inside `<main class="overflow-y-auto">`, so **document overflow is 0 there even where content is cut off**. For `/dashboard/*` the table therefore also reports inner-scroll/clipped content, which is a real S3 failure for the user (content unreachable or needs sideways drag).

## Summary of worst problems

1. **Whole patient portal overflows horizontally** (S3): page is 469 px wide at 360 (+109) on `/patient`, 495 (+135) on `/history`, 555 (+195) on `/book`; at 414: +55 / +80 / +141. Root cause is the topbar (logo + `whitespace-nowrap` "Cosmetología Lu" + title + theme + bell + avatar in one row) widening the flex column (`flex-1 flex-col` without `min-w-0` in `app/patient/layout.tsx`); every page below grows to that width, dialogs/buttons then render wider than the screen.
2. **Booking step 2 (`/patient/book`)**: calendar grid and "Continuar a Confirmar" button are 523 px wide at 360 and the calendar day buttons overlay the continue button (Playwright could not click it: "`button aria-label=jueves 17…` intercepts pointer events").
3. **Professional `/dashboard/patients`**: list pane `w-96` (384 px) + detail pane in a `flex gap-6 h-[calc(100vh-4rem)]` row → `main` scrolls horizontally (scrollWidth 529 at 360/414; 1169 when a patient is open). "Nuevo" button and visit badges are cut off the screen; patient rows are 382 px wide at 360.
4. **Professional `/dashboard/calendar`**: 8-column week grid squeezed into ~326 px; appointment blocks clipped (40 px content in 26 px at 360); "Editar Turno" dialog content (labels, date button, fields) overflows the dialog by ~33 px (content right edge 377 > dialog right 344, dialog `scrollW 360 > clientW 326`).
5. **Auth card**: no overflow, but `p-8` inside the card inside `main p-4` → 48 px side inset per side at 360 (text column 264 px): the "too much padding" complaint (S2/S4).
6. **Small text**: 12 px (`text-xs`) is used pervasively (auth links/legal text 5 per screen; patient 3–18; dashboard 79 on `/dashboard`, 59 on settings, 41 calendar, 27 availability); 10–11 px on dashboard badges ("Activo" 10 px ×8, "↑ 100%" 11 px).

## Public / auth (T2)

No horizontal overflow at 360/414 in any state; desktop (1280) identical structure. The `main` is `p-4` (16 px) at 360/414, `p-8` (32 px) at 1280.

| Screen / state | Width | Overflow px | Offending elements | Small text (<14px) | Padding notes | Severity |
|---|---|---|---|---|---|---|
| `/` login | 360 / 414 | 0 / 0 | none (decorative blur div `absolute inset-0 overflow-hidden` is clipped, fine) | 5: "¿Olvidaste tu contraseña?" 12px button, "¿Nuevo en Cosmetología Lu?", "Al continuar, aceptás nuestros", "Términos de Servicio", "Política de Privacidad" | `main p-4` (16) + card content `p-8` (32) = 48 px inset/side; heading left x=16 | medium (padding, small text) |
| `/` register view (tab "Crear Cuenta") | 360 / 414 | 0 / 0 | none | 5: "Mínimo 8 caracteres", "¿Ya tenés una cuenta?", legal text/links | same 48 px inset | medium |
| `/` forgot-password view | 360 / 414 | 0 / 0 | none | 4: "¿Recordaste tu contraseña?", legal text/links | same | medium |
| `/auth/reset-password?token=dummy` | 360 / 414 | 0 / 0 | none | 1: "¿Problemas con el enlace?" | same | low |
| `/auth/reset-password` (no token) | 360 / 414 | 0 / 0 | none (falls back to login view, same as `/`) | 5 | same | low |
| `/?verified=1`, `/?verified=already` | 360 / 414 | 0 / 0 | none | 5 (notice itself is `text-sm` 14px) | same | low |
| `/?verify_error=expired`, `=invalid` | 360 / 414 | 0 / 0 | none | 6: extra 12px `text-xs` paragraph "Iniciá sesión con tu email y contraseña…" inside the error notice | same | low-medium (12px explanatory text) |
| `/` login error state (bad credentials) | 360 / 414 | 0 / 0 | none | 5 | same | low |

Likely sources: `components/auth/auth-card.tsx` (`<div className="p-8">`, legal `text-xs`), `components/auth/login-form.tsx` (`text-xs` links around lines 216, 297), `register-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`, `app/page.tsx` (`p-4 sm:p-6 lg:p-8`), `app/auth/reset-password`.

Not reached: login "email no verificado / reenviar verificación" state (needs an unverified account; seed accounts were force-verified on the temp DB) and the post-submit success states of register/forgot (would send email).

## Patient portal (T3)

All patient routes share the overflow cause (topbar/layout, see Summary 1). Numbers identical for every state of a page (dialogs inherit the widened layout).

| Screen / state | Width | Overflow px | Offending elements (deepest, right edge px) | Small text | Padding notes | Severity |
|---|---|---|---|---|---|---|
| `/patient` | 360 | **109** (page 469) | `h1 "Mis Turnos"` r=453 w=437; subtitle `p` r=453; avatar `MG` r=451; bell dot r=391; "PRÓXIMOS" `h2`; "Pendiente de Pago" badge | 3: "Preparado para", "Pendiente de Pago", address line | `main p-4 sm:p-6` = 16 px; heading starts x=16 but is 437 px wide | **high** |
| `/patient` | 414 | **55** (page 469) | same elements (h1 r=453, badge r=428) | 3 | 16 px | **high** |
| `/patient` mobile nav (hamburger → sidebar) | 360 / 414 | 109 / 55 | backdrop `fixed inset-0` r=469 w=469 (wider than viewport, because layout is wider); sidebar itself opens and works | 3 | – | high (inherits) |
| `/patient` "Enviar Comprobante" | 360 / 414 | 109 / 55 | **No-op**: `onSendPayment` is not passed by `app/patient/page.tsx`; nothing opens. `components/patient-portal/payment-dialog.tsx` is not imported anywhere → **payment dialog unreachable, not audited** | – | – | – |
| `/patient` dialog "Cancelar Turno" (AlertDialog) | 360 | 109 | dialog w=437 (left 16 right 453, wider than viewport); buttons "Mantener Turno"/"Sí, Cancelar" w=387 | 3 | – | **high** |
| `/patient` dialog "Cancelar Turno" | 414 | 55 | dialog extends past viewport (same layout width 469) | 3 | – | high |
| `/patient/history` | 360 | **135** (page 495) | "Cambiar tema" button r=370; avatar r=476; `h1` r=478 w=462; badge "Confirmado" r=461 | **13**: provider name "Dra. Lucía Belén Uncal" ×3, time ranges "09:00 - 09:30" ×2, status "Completado" ×2, … | 16 px | **high** |
| `/patient/history` | 414 | **80** | h1 r=478, badge r=461, avatar r=476 | 13 | 16 px | **high** |
| `/patient/book` initial (treatment list, single professional auto-selected) | 360 | **195** (page 555) | topbar title `h1 "Reservar Turno"` r=363 (truncated to "Reservar Tu…" because logo text is `whitespace-nowrap`); step indicator circles r=416; avatar r=537; bell r=477 | **18**: step numbers "1/2/3" 12px, labels, price/duration chips, "Preparado para" | 16 px | **high** |
| `/patient/book` initial | 414 | **141** | same (circle r=416, avatar r=537) | 18 | 16 px | **high** |
| `/patient/book` step 2 datetime (calendar) | 360 / 414 | 195 / 141 | `button "Continuar a Confirmar"` w=523; calendar grid wider than viewport; "Mes anterior/siguiente" controls | 11 | 16 px | **high** |
| `/patient/book` day selected (slots) / slot selected | 360 / 414 | 195 / 141 | same; **calendar day buttons overlay "Continuar a Confirmar"** (pointer intercept) | 11 | – | **high** |
| `/patient/book` step 3 confirm (not submitted) | 360 / 414 | 195 / 141 | `button "Cambiar"` w=473, `button "Confirmar Reserva"` w=473 | 8 | – | **high** |
| Patient at 1280 (all pages) | 1280 | 0 | none | 3–21 (same as before) | `main p-6` 24 px | baseline OK |

Likely sources: `app/patient/layout.tsx` (`flex min-h-screen` > `flex flex-1 flex-col md:pl-64`, children without `min-w-0`), `components/patient-portal/patient-topbar.tsx` (logo block `whitespace-nowrap font-serif text-lg` + `h1.truncate` + theme + bell + avatar in `px-4 gap-4` row, `md:hidden` logo block), `components/patient-portal/booking-calendar.tsx` (`grid gap-6 md:grid-cols-[1fr_1.5fr]`, day grid `h-9`, slots `px-3 py-2 text-sm`), `app/patient/book/page.tsx` (step indicator ~lines 323-360, buttons `w-full sm:w-auto`), `components/patient-portal/appointment-card.tsx` / `appointment-history-card.tsx` (`text-xs` details/badges), `components/patient-portal/patient-sidebar.tsx` (backdrop), `components/patient-portal/whatsapp-fab.tsx` (FAB overlaps last cards at 360, seen in `/book` initial screenshot).

Not reached: reschedule dialog (does not exist in code), payment dialog (unmounted, see above), submitting a booking (stopped at confirm step on purpose), empty states (seed has data).

## Professional dashboard (T4)

Document overflow is 0 everywhere (scroll happens inside `main`); table lists real cut-off content. `main` padding `p-4 lg:p-6` (16 px at 360/414, 24 px at 1280). Mobile sidebar drawer opens correctly (≈240 px wide, `Colapsar` text 12 px).

| Screen / state | Width | Overflow px (doc / inner) | Offending / clipped elements | Small text (<14px) | Severity |
|---|---|---|---|---|---|
| `/dashboard` | 360 / 414 | 0 / none | topbar search shows "Buscar pa…" (truncated), avatar text "DLBU" overflows its circle; 23 / 8 ellipsized texts (patient names in tables/lists) | **79**: "Confirmado" badges 12px ×5, patient first names 12px, "↑ 100%" 11px ×3 | medium (readability) |
| `/dashboard` nav menu open, "Ver Todos", "Personalizar" | 360 / 414 | 0 | drawer OK; "Personalizar" click timed out (not opened, unreachable by automation) | 79 | – |
| `/dashboard/calendar` | 360 / 414 | 0 / 333>326 card | week grid `grid-cols-8` in ~326 px: appointment blocks `absolute left-1 right-1` clip content (40>26 px at 360, 40>33 at 414); hour labels 12px; 24 / 23 ellipsized | 41 | **high** |
| `/dashboard/calendar` dialog "Nuevo Turno" | 360 / 414 | 0 | dialog w=328 / 382, `scrollW` = clientW; OK | 41 | low |
| `/dashboard/calendar` dialog "Editar Turno" (click on appointment) | 360 | 0 / dialog `scrollW 360 > clientW 326` | labels "Paciente/Tratamiento/Fecha", date button "14 de diciembre de 2026" right edge 377 > dialog right 344 (content spills ~33 px beyond dialog; `grid grid-cols-2 gap-4` fields) | 41 | **high** |
| `/dashboard/calendar` dialog "Editar Turno" | 414 | 0 / `scrollW 380 = clientW` | fits | 41 | low |
| `/dashboard/patients` | 360 / 414 | 0 / **`main` 529>360 / 529>414** | list pane `w-96 shrink-0` (384 px); rows w=382 at 360; "Nuevo" button, search input, "N visitas" badges cut off at right edge (see screenshot); "Carlos Rodríguez Fernán…" ellipsized | 11–13: "2 visitas", "Última visita: 18 Dec 2026", "Colapsar" | **high** |
| `/dashboard/patients` patient detail + tabs (Resumen, Historial Médico, Tratamientos, Exploraciones, Notas Clínicas) | 360 / 414 | 0 / **`main` 1169>360 (1169>414)** | detail pane sits to the right of the `w-96` list in `flex gap-6`, reachable only by sideways scroll inside `main` (selecting a patient auto-scrolls `main` sideways: screenshots show the list half off-screen to the left and the detail header, "Nueva Exploración Física" button and tab bar cut at the right edge; tab contents mostly off-screen) | 11–13 | **high** |
| `/dashboard/patients` dialog "Nuevo" | 360 | 0 / dialog `scrollW 349 > clientW 326` | "Seleccionar género" select r=366 > 360 | 11 | medium |
| `/dashboard/patients` dialog "Nuevo" | 414 | 0 / `scrollW 380 = clientW` | fits | 11 | low |
| `/dashboard/treatments` (+ dialogs "Nuevo Tratamiento", "Editar Botox", "Eliminar Botox") | 360 / 414 | 0 / none; dialogs w=328/382 fit | description lines ellipsized (10 / 5) | 9: "Activo" badge **10px** ×8 | low-medium |
| `/dashboard/availability` (+ dialogs "Agregar Horario", "Editar Lunes", day cards, month calendar) | 360 / 414 | 0 / none; dialogs fit | – | 27–32: "Disponible" 12px ×11, "Descanso · Almuerzo" 12px ×5, calendar weekday headers 12.8px | medium (small text) |
| `/dashboard/exploration` (+ "Seleccionar paciente" dialog) | 360 / 414 | 0 / none | – | 1–6 (initials avatars 12px) | low |
| `/dashboard/settings` (template editor; dialogs "Agregar sección", "Agregar campo") | 360 / 414 | 0 / none; dialog w=328 fit | 10 ellipsized at 414 ("¿Dónde?") | 59: "Sistema" 12px ×29, field-type chips "boolean/text/textarea" 12px ×25 | medium (small text) |
| Pro pages at 1280 | 1280 | 0 | none; side-by-side patients layout, calendar 8 columns fit | 1–80 (unchanged baseline) | baseline OK |

Likely sources: `app/dashboard/layout.tsx` (`main flex-1 overflow-y-auto p-4 lg:p-6` scroll container), `app/dashboard/patients/page.tsx` (lines ~61-71: `flex gap-6 h-[calc(100vh-4rem)]`, `w-96 shrink-0`; same pattern in loading skeleton ~lines 190-250), `components/patients/patient-list.tsx`, `components/patients/patient-detail.tsx`, `components/patients/patient-dialog.tsx`, `components/calendar/week-view.tsx` (`grid grid-cols-8`, `min-h-[720px]`), `components/calendar/appointment-dialog.tsx` (`grid grid-cols-2 gap-4`, `sm:max-w-[500px]`), `components/dashboard/{header,appointments-table,recent-patients,stats-card,weekly-schedule,sidebar}.tsx`, `app/dashboard/treatments/components/treatment-card.tsx` (badge), `components/availability/*`, `app/dashboard/settings/page.tsx` + `components/exploration/template-editor.tsx`.

## Prioritized fix list

### T2 — auth screens (one PR)
1. `components/auth/auth-card.tsx`: reduce card content padding on small screens (e.g. `p-5 sm:p-8`), keep desktop `p-8` (S5). Bring the 48 px inset to ~32 px.
2. Raise legal/helper text (`text-xs` = 12px) to ≥14px on mobile in `auth-card.tsx`, `login-form.tsx`, `register-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx` (links "¿Olvidaste tu contraseña?", "¿Nuevo en…?", "Términos…", "Mínimo 8 caracteres", verify-error helper paragraph).
3. Re-measure; no overflow to fix (all states 0).

### T3 — patient portal (one or two PRs)
1. **Layout overflow (high, fixes most of the +109/+135/+195)**: `app/patient/layout.tsx` add `min-w-0` to the content column (and `overflow-x-hidden` only as a last resort); `patient-topbar.tsx`: allow the brand text to shrink/hide on small widths (e.g. hide "Cosmetología Lu" text below `sm`, or drop the duplicated `h1` title on mobile), keep tap targets ≥ 40 px.
2. `/patient/book`: step indicator width, calendar + slots grid (`min-w-0`, `grid-cols-[minmax(0,1fr)]` on mobile), make "Continuar a Confirmar"/"Confirmar Reserva" buttons fit; verify day buttons no longer overlay the continue button.
3. Dialogs (Cancelar Turno) fit after fix 1; re-verify at 360/414. Decide separately about the unwired "Enviar Comprobante" button / unmounted `PaymentDialog` (functional, outside layout scope — report to parent).
4. Small text in `appointment-card.tsx`, `appointment-history-card.tsx`, booking step indicator and chips: raise `text-xs` to `text-sm` where it carries body info (provider, time range, address, status).
5. Check `whatsapp-fab.tsx` overlap with last card/button on 360 (FAB overlaps card content in `/book`).

### T4 — professional dashboard (suggested PR-sized split, separate branch)
1. **Patients (high)**: `app/dashboard/patients/page.tsx` + `patient-list.tsx` + `patient-detail.tsx`: single-column on mobile (list OR detail with a back button), list `w-full lg:w-96`, remove fixed height row on mobile; fix "Nuevo" button/search/badges; `patient-dialog.tsx` select/inputs fit (≤ dialog width).
2. **Calendar (high)**: `week-view.tsx` mobile strategy (day view or horizontal day selector instead of 8 columns, or readable min width inside an explicit scroller), `appointment-dialog.tsx` grid → single column below `sm`, date button/fields `min-w-0 w-full`.
3. **Dashboard home + header (medium)**: tables/lists text ≥14px, badges ≥12px→14px for key info, header search/avatar (initials overflow "DLBU"), `stats-card.tsx` badges 11px.
4. **Treatments / availability / settings+exploration (medium-low)**: small-text pass ("Activo" 10px, "Disponible", "Sistema", type chips), no layout overflow to fix; unreachable by automation: "Personalizar" popup on `/dashboard`, availability "Ir al mes anterior" (clicks timed out; verify manually).

## Coverage gaps / unreachable
- Payment dialog (unmounted), reschedule dialog (does not exist).
- Booking submit success and error states (stopped before "Confirmar Reserva"); login "unverified email" state; register/forgot submit success (email).
- `/dashboard` "Personalizar" and availability "Ir al mes anterior": automation click timed out at 360/414 (and "Ir al mes anterior" also at 1280), not inspected.
- Dropdown/select popovers opened inside dialogs (not individually measured), avatar user menus, exploration create/edit forms after selecting a patient, photo capture, treatment drag/reorder.
- Dark theme not audited.
- Measured in Chromium (Playwright) only, dev build via webpack; no real device.
- Audit actions (opening dialogs, "Guardar" excluded but template save fired once via settings flow) only changed the temp DB.
