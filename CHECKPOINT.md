# SelfLove — Checkpoint Final

**Fecha**: 2026-12-10
**Último commit de código**: `b1e57ea` — fix(dashboard): keep header above customize popover and fix greeting double period
**Working tree**: limpio salvo el commit de documentación de este cierre
**tsc**: OK ✅
**Build**: OK ✅
**Migrations**: 3 (0000 + 0001_add_verification_tokens + 0002_add_email_verified) ✅ — aplicadas en producción
**P3.1A — Patient Clinical Hub**: ✅ COMPLETO — mergeado a main
**PR #5 — Auth Hardening**: ✅ COMPLETO — mergeado a main
**PR #6 — Password Recovery**: ✅ COMPLETO — mergeado a main
**PR #7 — Email Verified Flag**: ✅ COMPLETO — desplegado en Vercel y aplicado en Turso

---

## 1. Capacidades Completadas

| Capacidad | Módulo | SDD Change | Estado |
|-----------|--------|-----------|--------|
| Autenticación JWT (professional + patient) | Core | — | ✅ |
| Patient Portal (Inicio, Historial, Booking) | Portal Paciente | — | ✅ |
| Dashboard Profesional | Dashboard | — | ✅ |
| CRUD Availability (regular, break, blocked) | P1 — Availability | `p1-availability-management` | ✅ ARCHIVED |
| Availability API + slot generation | P1 — Availability | `p1-availability-management` | ✅ ARCHIVED |
| Appointment conflict detection | P1 — Availability | `p1-availability-management` | ✅ ARCHIVED |
| CRUD Treatment Types (create, edit, delete, toggle) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Treatment categories + grouping | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Treatment reordering (ChevronUp/Down) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Treatment activation/deactivation | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Duration-aware booking (30/60/90 min) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Rename guard (block rename with active appointments) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Delete guard (block delete with existing appointments) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Unique name per professional | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Patient filter server-side (patients see only active) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| treatmentTypeId migration (P2A) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Backward compatibility (treatmentType string) | P2 — Treatments | `p2-treatment-management` | ✅ ARCHIVED |
| Auto-refetch on focus/visibility (QA #3 fix) | Portal Paciente | `p2-treatment-management` | ✅ ARCHIVED |
| Z-index layers (backdrop 45, fab 46, sidebar 50, dialog 60) | Portal Paciente | `m-01a-mobile-compat` | ✅ ARCHIVED |
| FAB positioning (bottom-6 right-6, sin inline styles) | Portal Paciente | `m-01a-mobile-compat` | ✅ ARCHIVED |
| Bottom padding pb-20 para clearance del FAB | Portal Paciente | `m-01a-mobile-compat` | ✅ ARCHIVED |
| Fechas responsive en appointment cards | Portal Paciente | `m-01a-mobile-compat` | ✅ ARCHIVED |
| CTAs full-width en mobile (Step 2 + Step 3 booking) | Portal Paciente | `m-01a-mobile-compat` | ✅ ARCHIVED |
| Exploration Templates system (table + config JSON) | P3.1A — Templates | `p3-1-exploration-templates` | ✅ COMPLETE |
| Clinical Notes (schema + CRUD API) | P3.1A — Templates | `p3-1-exploration-templates` | ✅ COMPLETE |
| Explorations schema v2 + DynamicForm + FieldRenderer | P3.1A — Templates | `p3-1-exploration-templates` | ✅ COMPLETE |
| Template Field Editor (Configuración) | P3.1A — Templates | `p3-1-exploration-templates` | ✅ COMPLETE |
| **Patient Clinical Hub** — consolidación en Pacientes | P3.1A — Hub | `p3-1-exploration-templates` | ✅ COMPLETE |
| ExplorationsTab (read-only, dual format v2/legacy, fotos) | P3.1A — Hub | `p3-1-exploration-templates` | ✅ COMPLETE |
| ClinicalNotesTab (CRUD: crear, editar, eliminar) | P3.1A — Hub | `p3-1-exploration-templates` | ✅ COMPLETE |
| Transición de Historial Clínico (banner → redirect 308 a Pacientes → página eliminada; ARCH-01 completo) | P3.1A — Hub | `p3-1-exploration-templates` | ✅ COMPLETE |
| templateConfig en clinical-history API (batch lookup) | P3.1A — Hub | `p3-1-exploration-templates` | ✅ COMPLETE |
| Auth Hardening (email verification bloqueante, verification_tokens) | Core | `pr5-auth-hardening` | ✅ ARCHIVED |
| Password Recovery (forgot + reset, email, UI) | Core | `pr6-password-recovery` | ✅ ARCHIVED |
| Estado de verificación en `users.email_verified` + `email_verified_at` (login, /me, verify-email, resend); backfill | Core | `pr7-email-verified-flag` | ✅ ARCHIVED |
| Unicidad de nombre de tratamiento sin distinguir mayúsculas/espacios (POST y PATCH) — commit `ab42f6f` | P2 — Treatments | — | ✅ |
| i18n: textos de UI y mensajes de API al español — commit `4f050ae` | Core | — | ✅ |
| Fix timezone del cooldown de resend-verification (timestamps UTC de SQLite) | Core | — | ✅ |
| Módulo Pacientes (API list/create/get/patch + página real) | Dashboard | `patients-module-migration` | ✅ ARCHIVED |
| API de turnos (appointments, availability, slots, treatment-types) | Core | `fase-2-api-turnos` | ✅ ARCHIVED |
| Mensaje amigable de sesión inválida en POST /api/appointments (UX-07) y diálogo de borrado de tratamiento abierto en 409 (UX-05) — commit `24d8831` | Core / P2 — Treatments | — | ✅ |
| Fechas sin desfase de zona horaria (FIX-01): `lib/date-utils.ts` con `parseDbTimestamp` (UTC de SQLite) y `parseLocalDate` (`YYYY-MM-DD` como fecha local); aplicado en pacientes, historial clínico y diálogo de paciente — commit `9744a3b` | Core | — | ✅ |
| Fechas sin desfase (FIX-02): `app/dashboard/exploration/page.tsx` (FN) y `app/api/patients/recent/route.ts` (lastVisit/nextAppointment) usan `parseLocalDate` de `lib/date-utils.ts` — commit `1d2f38d` | Core | — | ✅ |
| "Hoy" con fecha de calendario local: `todayStr()` (exploración) y `todayISO()` (`components/patients/clinical-notes-tab.tsx`) usaban `toISOString()` (UTC) y pasadas las 21:00 en UTC-3 devolvían mañana; ahora `format(new Date(), "yyyy-MM-dd")` — commit `4ab62fb` | Core | — | ✅ |
| Registro solo para pacientes (FUT-05): `app/api/auth/register/route.ts` fuerza `role: 'patient'` (PR5) | Core | `pr5-auth-hardening` | ✅ |
| Dark Mode (FUT-03): `next-themes` (estrategia `class`, `defaultTheme="system"`); `components/theme-toggle.tsx` (Claro/Oscuro/Sistema) en el header del dashboard, el topbar del portal paciente y la card de auth (login/registro/reset); tokens `.dark` en `app/globals.css` ajustados por contraste (destructive 5.66:1, accent 4.69:1) y variantes dark de los tokens de marca; colores claros hardcodeados (`bg-white`, chips de estado) hechos theme-aware. Verificado con tsc, build, tabla de contraste y capturas headless; el usuario revisó toda la app en modo oscuro y confirmó que se ve bien — commit `26d1a2d` | UX | — | ✅ |
| Dashboard modular, capas 1 y 2 (UX-08 / FUT-02): widgets de lista (Próximos Turnos, Pendientes de Confirmación, Pacientes Recientes) con `max-h-[26rem]`, scroll interno y encabezado fijo; popover "Personalizar" con switches para 5 módulos (`stats`, `upcoming`, `pending`, `weekly`, `recent`) + "Restablecer"; elección persistida en `localStorage` (`selflove:dashboard-modules:v1`) vía `hooks/use-dashboard-modules.ts`; el layout se adapta al ocultar una columna o las stats; estado vacío con "Mostrar todo"; overflow móvil del horario semanal corregido (`grid-cols-1`). Sin dependencias nuevas ni cambios de DB. Verificado con tsc, build, script de lógica pura del hook y capturas headless (claro/oscuro/móvil) en DB temporal; el usuario lo probó y aprobó — commit `b1e0d5e` | UX | — | ✅ |
| Disponibilidad por día (AV-01): una tarjeta por día de la semana con editor del día, `PUT /api/availability/day` atómico (todo o nada), excepciones por fecha en sección aparte, advertencia de conflicto con turnos y filas `blocked` semanales preservadas; 7 días siempre visibles. Mergeado a main (PR #1, merge `1693b1d`; commits `2a56d15`, `b953508`, `a026c9e`); sin probar en navegador | UX / Disponibilidad | — | ✅ |
| Bloqueo de fechas futuras (AV-02): calendario mensual + panel para bloquear día completo u horarios puntuales con etiqueta opcional; los rangos se guardan como una fila por fecha en una sola transacción vía `PUT /api/availability/dates`; corrección del endpoint de slots (un bloqueo parcial vaciaba todo el día). Mergeado a main (PR #2, merge `b3d01e2`); sin probar en navegador | UX / Disponibilidad | — | ✅ |
| Fix D1/D2: `POST /api/appointments` rechaza reservas en horarios bloqueados o fuera de horario y horas/fechas inválidas — commit `0e15421`; mergeado a main | Core / Disponibilidad | — | ✅ |
| Fix D5: `capitalize` solo pone mayúscula en la primera letra de las fechas largas — commit `6e50c4e`; mergeado a main | UX / Disponibilidad | — | ✅ |
| Limpieza: se eliminó el componente sin uso `components/availability/availability-rule-card.tsx` — commit `0aba935`; mergeado a main | UX / Disponibilidad | — | ✅ |
| R1-001 (seguridad): brecha de autorización en `PATCH /api/appointments/[id]` — un paciente podía setear cualquier `status` (p. ej. `confirmed`). Ahora un paciente recibe 403 "Patients can only cancel their appointments" para cualquier status distinto de `cancelled`. Verificado con sonda `tsx` en DB temporal y verificación independiente (S2-S4 pasan); `npm run lint` no disponible (eslint no está instalado). Commit `9926d07`; mergeado a main (PR #3, merge `0f2a142`); detalle en `odd/tasks/r1-001-patient-status-guard.md` | Seguridad | — | ✅ |
| R1-002 (seguridad): en `PATCH /api/appointments/[id]` el paciente solo puede cancelar (`{status:'cancelled'}` solo) o reprogramar un turno pendiente; cambio de tratamiento, edición de notas, reprogramar turnos confirmados/cancelados/completados y cancelar + nuevos horarios devuelven 403; JSON malformado devuelve 400 "JSON inválido". Verificado con sonda `tsx` (21/21) y verificación independiente (50 casos, S2-S8 cumplidos). Commit `2ded9d8` en la rama `fix/r1-002-patient-edits-and-slot-dates` (pendiente de PR/merge); detalle en `odd/tasks/r1-002-d3-d4.md` | Seguridad | — | ✅ (pendiente de PR/merge) |
| Fix D3/D4: un bloqueo de fecha de día completo o que cubre todas las horas reservables del día vacía la lista de slots (bloqueos parciales sin cambios); el endpoint de slots rechaza fechas de calendario imposibles (`2026-13-01`, `2026-02-30`) con 400 — commit `116e0e2` en la rama `fix/r1-002-patient-edits-and-slot-dates` (pendiente de PR/merge) | Core / Disponibilidad | — | ✅ (pendiente de PR/merge) |

---

## 2. Bugs Conocidos (No Bloquean Producción)

| ID | Descripción | Severidad | Origen |
|----|------------|-----------|--------|
| ~~BUG-PORTAL-01~~ | ~~Turnos creados no reflejados en Inicio del Portal Paciente~~ | ~~Media~~ | ~~QA #1~~ |
| ~~BUG-P3-01~~ | ~~ZoneDetailForm no renderiza al seleccionar zona facial~~ | ~~Media~~ | ~~QA #16~~ |
| ~~BUG-P3-02~~ | ~~Response shape mismatch SLUG vs LIST route~~ | ~~Media~~ | ~~QA #16~~ |
| ~~BUG-P3-03~~ | ~~Double-stringify de config → Zod 400~~ | ~~Media~~ | ~~QA #16~~ |
| ~~BUG-P3-04~~ | ~~isActive y system se pierden al guardar (Zod strip)~~ | ~~Media~~ | ~~QA #16~~ |

   **→ FIXED ✅ — VERIFIED ✅**

---

## 3. Mejoras UX Pendientes (Backlog)

| ID | QA | Hallazgo | Prioridad |
|----|----|----------|-----------|
| ~~UX-01~~ | #1 | ~~Nombre del tratamiento en cards de Inicio~~ | Descartado (bajo valor, decisión del usuario) |
| ~~UX-02~~ | #1 | ~~Precio del tratamiento durante booking~~ | Cerrado — ya implementado en `app/patient/book/page.tsx` |
| ~~UX-03~~ | #8 | ~~Unicidad de nombre case-sensitive~~ | Cerrado — Opción A (`ab42f6f`): único ignorando mayúsculas/espacios extra; POST y PATCH lo aplican |
| ~~UX-04~~ | ~~#5b~~ | ~~Botón de confirmación delete dialog usa estilo incorrecto~~ | ~~Baja~~ |
| ~~UX-05~~ | ~~#5b~~ | ~~Error 409 cierra el diálogo de borrado antes de mostrar mensaje~~ | Cerrado — `24d8831`: el diálogo queda abierto en 409 y muestra "No se puede eliminar: tiene turnos activos" (verificado con tsc/build y probado manualmente en la app: muestra el mensaje y no cierra ni borra el tratamiento con turnos pendientes) |
| UX-06 | #6 | Drag & Drop como mejora futura sobre ChevronUp/Down | Baja |
| ~~UX-07~~ | ~~#10~~ | ~~Mensaje de error técnico "patientId must match your session" poco amigable~~ | Cerrado — `24d8831`: ahora "No pudimos validar tu sesión. Volvé a iniciar sesión e intentá de nuevo." (400; verificado contra el endpoint en DB temporal) |
| UX-08 | — | Dashboard Profesional Modular — altura fija por widget, scroll interno, ocultar/reordenar módulos | Capas 1-2 hechas (`b1e0d5e`: altura fija + scroll interno + ocultar módulos); pendiente capa 3 (reordenar con drag & drop, requeriría `@dnd-kit`; prioridad baja) |

---

## 4. Backlog Vigente

| ID | Descripción | Tipo | Estado |
|----|------------|------|--------|
| P3.1A | **Exploration Templates & Patient Clinical Hub** — sistema de plantillas, DynamicForm, Template Editor, y consolidación de datos clínicos en Pacientes | Feature | ✅ **COMPLETO** |
| M-01A | **Mobile Compatibility Foundation (Lite)** — z-index layers, responsive dates, CTAs full-width, FAB clearance | Mejora | ✅ **COMPLETO** |
| UX-06, UX-08 | Mejoras UX abiertas (detalle en sección 3); UX-01/02/03/04/05/07 cerrados; UX-08 solo con la capa 3 pendiente | UX | Backlog |
| ~~FIX-01~~ | — | ~~Fechas desfasadas por zona horaria~~ | Cerrado — `9744a3b`: nueva `lib/date-utils.ts` (`parseDbTimestamp`, reexportada desde `lib/auth/tokens.ts`; `parseLocalDate`) aplicada en `app/dashboard/patients/page.tsx`, `app/dashboard/clinical-history/page.tsx` y `components/patients/patient-dialog.tsx`. `createdAt` no se renderiza, pero "Última visita" y `dateOfBirth` (edad, calendario de edición) mostraban el día anterior en UTC-3 |
| ~~FIX-02~~ | — | ~~Restos de fechas sin corregir~~ | Cerrado — `1d2f38d`: `app/dashboard/exploration/page.tsx` (FN) y `app/api/patients/recent/route.ts` (lastVisit/nextAppointment) usan `parseLocalDate` de `lib/date-utils.ts`. Además `4ab62fb` corrigió `todayStr()` y `todayISO()` (UTC → fecha local; tras las 21:00 en UTC-3 daban el día siguiente). Verificado con reloj simulado (antes 2026-12-11, ahora 2026-12-10) más tsc y build; no probado en navegador (revisar pasadas las 21:00 locales) |
| ~~HC-F2/F3~~ | — | ~~Historial Clínico Fase 2 y 3~~ | Cerrado — `52f0d89`: se eliminó `app/dashboard/clinical-history/page.tsx`, se quitó "Historial Clínico" del sidebar y `next.config.mjs` redirige (permanente, 308) `/dashboard/clinical-history` → `/dashboard/patients`. La API `/api/patients/[id]/clinical-history` se mantiene (la usa el hub) y el tipo `ClinicalHistoryResponse` en `lib/types.ts` también (documenta la respuesta) |
| FUT-01 | **Multi-selección de tratamientos por paciente** — elegir 2-3 tratamientos consecutivos en un mismo turno | Feature | Idea |
| FUT-02 | **Dashboard modular** — paneles movibles/ocultables a gusto del profesional | UX | Capas 1-2 hechas (`b1e0d5e`: ocultar/mostrar módulos, config por navegador en `localStorage`, no por usuario en DB); pendiente capa 3: reordenar con drag & drop (`@dnd-kit`), prioridad baja |
| ~~FUT-03~~ | ~~**Dark Mode** — tema oscuro completo~~ | ~~UX~~ | Cerrado — `26d1a2d`: toggle Claro/Oscuro/Sistema con next-themes; revisado por el usuario en toda la app |
| DM-01 | Pulido menor de Dark Mode: `text-accent` sobre fondo oscuro da 4.0–4.2:1 (<4.5) y el hover del botón destructive (`components/ui/button.tsx`, `bg-destructive/90`) da 4.26:1 con texto blanco | UX | Baja (no bloquea) |
| ~~DM-02~~ | ~~Pulido menor del dashboard: el popover "Personalizar" quedaba por encima del header fijo al hacer scroll~~ | UX | Cerrado — `b1e57ea`: header `relative z-40`, `PopoverContent` `z-30` (razonado desde el código, no probado en navegador) |
| ~~DM-03~~ | ~~Saludo del dashboard con doble punto ("Dra..")~~ | UX | Cerrado — `b1e57ea`: se quita el punto final del token del nombre ("Dra." → "Dra") |
| FUT-04 | **Notificaciones** — sistema de notificaciones para profesionales y pacientes | Feature | Idea |
| ~~FUT-05~~ | ~~Restricción de registro — solo pacientes pueden registrarse~~ | ~~Seguridad~~ | Cumplido — `app/api/auth/register/route.ts` solo lee name/email/password/phone y fuerza `role: 'patient'` (title/clinicName/role se ignoran; PR5); el form no tiene selector de rol; la cuenta profesional solo existe vía seed |
| SEC-01 | **Rate limiting / protección anti-abuso** en `register`, `forgot-password`, `resend-verification` y `login` (hoy sin límite de intentos ni captcha; cada registro dispara un mail por Resend, así que bots podrían crear cuentas o agotar la cuota de mails). Hacerlo junto con habilitar Resend | Seguridad | Pendiente (prioridad baja-media) |
| AV-01 | **Mejorar el sistema de Disponibilidad de la profesional** — pedido por el usuario; hoy es por reglas (`availability`: `regular`, `break`, `blocked`) en `app/dashboard/availability/page.tsx` + `components/availability/` (lista, card de regla, diálogo de formulario, configurar horarios con presets rápidos, diálogo de conflicto al borrar una regla con turnos), generación de slots en `app/api/availability/**` y detección de solapes en `lib/availability/`. Dolor definido por el usuario: hoy cada intervalo es una tarjeta independiente (varias tarjetas "Lunes"); se pide **una única tarjeta por día de la semana** con todos sus intervalos ordenados cronológicamente y edición del día completo en un modal/panel. Especificación completa en la sección 10. La profesional deja el desarrollo total al usuario | Mejora UX / Feature | Mergeado a main (PR #1, merge `1693b1d`); pendiente probar en navegador (ver sección 10) |
| AV-02 | **Bloqueo de fechas futuras con calendario** — calendario + panel, día completo u horarios puntuales, rangos como una fila por fecha en una transacción (`PUT /api/availability/dates`); incluye corrección del endpoint de slots. Horizonte de reserva: 60 días (`BOOKING_WINDOW_DAYS`) | Mejora UX / Feature | Mergeado a main (PR #2, merge `b3d01e2`); D1 corregido (ya no bloquea). QA headless + API: UI OK; pendiente prueba manual en navegador |
| D1 | `POST /api/appointments` (`app/api/appointments/route.ts` ~L89-135) no consulta los bloqueos de disponibilidad: un paciente logueado creó turnos (201) en una fecha bloqueada de día completo y dentro de un bloqueo parcial. Ya existía en main. Fix: validar en el servidor con `computeSlots` (`lib/availability/slots.ts`), con tests | Bug (alto) | ✅ Cerrado — `0e15421`, en main |
| D2 | `timeStringSchema` (`lib/api/validators/common.ts` ~L12-15) solo valida formato; acepta `25:00` vía API (la UI no lo genera) | Bug (medio) | ✅ Cerrado — `0e15421`, en main |
| D3 | Un bloqueo `00:00-23:58` no cuenta como día completo (`lib/availability/slots.ts` ~L30): muestra slots no disponibles en vez de lista vacía. La UI no lo genera | Bug (bajo) | ✅ Cerrado — `116e0e2` (rama `fix/r1-002-patient-edits-and-slot-dates`, pendiente de PR/merge): un bloqueo de día completo o que cubre todas las horas reservables vacía la lista; los parciales no cambian |
| D4 | El endpoint de slots acepta fechas inválidas como `2026-13-01` (`app/api/availability/slots/route.ts` ~L26, solo regex). Ya existía | Bug (bajo) | ✅ Cerrado — `116e0e2` (misma rama, pendiente de PR/merge): fechas imposibles (`2026-13-01`, `2026-02-30`) devuelven 400 |
| D5 | `capitalize` rinde "Martes, 22 De Diciembre De 2026" (`components/availability/availability-dates-section.tsx` ~L242 y `availability-date-editor.tsx` ~L251) | Cosmético | ✅ Cerrado — `6e50c4e`, en main |
| R1-001 | **Brecha de autorización en `PATCH /api/appointments/[id]`**: un paciente podía setear cualquier `status` (p. ej. `confirmed`); hallazgo de la revisión nativa de `0e15421`. Fix: 403 "Patients can only cancel their appointments" para cualquier status distinto de `cancelled`; reprogramar/cancelar y el comportamiento del profesional no cambian | Seguridad | ✅ Cerrado — `9926d07`, mergeado a main (PR #3, merge `0f2a142`) |
| R1-002 | **Brechas preexistentes en `PATCH /api/appointments/[id]`** (no corregidas en R1-001): (a) el paciente podía editar libremente `notes`/`treatmentType`/`treatmentTypeId`; (b) podía reprogramar turnos confirmados o cancelados; (c) `status: 'cancelled'` junto con nuevos horarios omitía la validación de disponibilidad; (d) JSON malformado devolvía 500 en vez de 400. Ahora: el paciente solo cancela (`{status:'cancelled'}` solo) o reprograma un turno pendiente; el resto devuelve 403; JSON malformado → 400 "JSON inválido" | Seguridad / Bug | ✅ Corregido en `2ded9d8` (rama `fix/r1-002-patient-edits-and-slot-dates`); pendiente de PR/merge. Sonda `tsx` 21/21 y verificación independiente 50 casos (S2-S8 cumplidos) |
| R1-003 | **Advisories preexistentes de `PATCH /api/appointments/[id]`** (hallados en la verificación de R1-002, no introducidos por él): (a) un body vacío `{}` devuelve 500 "No values to set" en vez de un 400; (b) el chequeo de estado y el update de la ruta no son atómicos (una confirmación concurrente de la profesional podría intercalarse) | Bug / Robustez | Pendiente (prioridad baja) |
| LINT-01 | `npm run lint` falla porque eslint no está instalado | Tooling | Pendiente |
| UX-09 | La agenda del inicio del dashboard profesional muestra solo hasta el viernes; debería mostrar los 7 días | UX | Pendiente (prioridad baja) |
| AV-NOTA | Nota de diseño: se aceptan solapes entre intervalos `blocked`/`break` (`findOverlaps` solo compara `regular`) | Diseño | Sin acción |

---

## 5. Decisión Arquitectónica — ARCH-01

**Resolución**: Opción A aprobada — Consolidar en Pacientes.

```
Paciente (Hub Clínico principal)
├── Resumen
├── Historial Médico
├── Tratamientos
├── Exploraciones (read-only)
└── Notas Clínicas (CRUD)
```

**Reglas firmes**:
- Fotografías pertenecen a exploraciones — NO existe tab independiente
- ExploracionesTab es SOLO CONSULTA — edición/creación en `/dashboard/exploration`
- Historial Clínico en transición: Fase 1 (banner) ✅ → Fase 2 (redirect) ✅ → Fase 3 (cleanup) ✅ — ARCH-01 completo

---

## 6. P3.1A — División en PRs

| PR | Nombre | Estado |
|----|--------|--------|
| **PR #1** | Foundation: schema + seed + APIs (exploration_templates, clinical_notes, explorations v2) | ✅ **COMPLETE** — mergeado a main |
| **PR #2** | Dynamic Form Renderer + Exploration API v2 | ✅ **COMPLETE** — mergeado a main |
| **PR #3** | Admin UI: Template Field Editor (Configuración) | ✅ **COMPLETE** — mergeado a main |
| **PR #4** | Patient Clinical Hub — consolidación en Pacientes | ✅ **COMPLETE** — mergeado a main |
| **PR #5** | Auth Hardening — email verification bloqueante, verification_tokens, resend | ✅ **COMPLETE** — mergeado a main |
| **PR #6** | Password Recovery — forgot/reset endpoints, email, UI, auth-card modos | ✅ **COMPLETE** — mergeado a main |
| **PR #7** | Email Verified Flag — `users.email_verified`, migración 0002, backfill | ✅ **COMPLETE** — a469068, en producción |

   **→ UX-04 FIXED ✅** — `--destructive-foreground` corregido (era idéntico a `--destructive`)

---

### PR #4 — Patient Clinical Hub (NUEVO)

**Scope**:
- `ExplorationsTab`: lista accordion read-only con dual format (v2 con templateConfig, legacy con skin/facial)
- `ClinicalNotesTab`: CRUD completo (inline create, dialog edit, alert delete)
- `PatientDetail`: 5 tabs (Resumen, Historial Médico, Tratamientos, Exploraciones, Notas Clínicas)
- Banner de transición en `/dashboard/clinical-history`
- `templateConfig` en clinical-history API con batch lookup

**Archivos**:
| Archivo | Acción |
|---------|--------|
| `components/patients/explorations-tab.tsx` | Creado |
| `components/patients/clinical-notes-tab.tsx` | Creado |
| `components/patients/patient-detail.tsx` | Modificado (+2 tabs) |
| `app/dashboard/clinical-history/page.tsx` | Modificado (+banner); luego eliminado (ARCH-01 Fase 2/3) |
| `app/api/patients/[id]/clinical-history/route.ts` | Modificado (+templateConfig) |
| `lib/api/helpers.ts` | Modificado (+getTemplateConfigById, getTemplateConfigMap) |
| `lib/types.ts` | Modificado (+TemplateConfig types exportados) |

**Verificación**: `npx tsc --noEmit` ✅ | `npm run build` ✅

---

## 7. Arquitectura Actual

```
selflove/
├── app/
│   ├── api/
│   │   ├── auth/ -> login, logout, register, me, verify-email, resend-verification, forgot-password, reset-password
│   │   ├── appointments/ -> CRUD appointments
│   │   ├── availability/ -> CRUD availability + slots generation
│   │   ├── exploration-templates/ -> GET list, GET by slug, PUT update
│   │   ├── explorations/ -> CRUD explorations (v2: template_id + responses)
│   │   ├── patients/ -> Patient CRUD + clinical-history + medical-history + clinical-notes
│   │   └── treatment-types/ -> CRUD treatment types (P2)
│   ├── dashboard/        -> Professional dashboard
│   │   ├── availability/ -> Availability management (P1)
│   │   ├── calendar/     -> Appointment calendar
│   │   ├── exploration/  -> Exploración Física
│   │   ├── patients/     -> HUB CLÍNICO PRINCIPAL ⭐
│   │   ├── settings/     -> Template Editor (P3)
│   │   └── treatments/   -> Treatment management (P2)
│   └── patient/          -> Patient portal
│       ├── book/         -> Booking flow (3-step)
│       └── history/      -> Appointment history
│
├── components/
│   ├── exploration/     -> DynamicForm, FieldRenderer, FacialDiagram, PhotoCapture, etc.
│   ├── dashboard/       -> Sidebar, Header, widgets
│   ├── patient-portal/  -> PatientSidebar, BookingCalendar, etc.
│   ├── patients/        -> Patient list, detail, explorations-tab, clinical-notes-tab
│   └── ui/              -> shadcn/ui primitives
│
├── lib/
│   ├── db/              -> Drizzle schema + migrations (3)
│   ├── auth/            -> JWT auth
│   ├── api/             -> Validators, errors, auth-guard, helpers (incl. template lookup)
│   └── availability/    -> Overlap detection logic
│
└── openspec/
    ├── config.yaml       -> SDD project config
    ├── specs/            -> Source of truth (12 specs)
    └── changes/
        └── archive/      -> todos los changes archivados (P1, P2, P3.1A, fase-2, M-01A, patients, PR #5/#6/#7); sin changes activos
```

---

## 8. Estado del Repositorio

| Indicador | Valor |
|-----------|-------|
| Último commit de código | `b1e57ea` — fix(dashboard): keep header above customize popover and fix greeting double period |
| Working tree | Limpio (el commit de docs de este cierre se suma encima) |
| Origin | `origin/main` en sincronía tras el push |
| tsc | ✅ Sin errores |
| Build | ✅ Pass (Next.js 16.2.6, Turbopack) |
| Migraciones | 3 aplicadas en producción (0000, 0001_add_verification_tokens, 0002_add_email_verified) |
| Openspec | `changes/` sin activos; archivados (2026-12-10): fase-2-api-turnos, m-01a-mobile-compat, patients-module-migration, pr5-auth-hardening, pr6-password-recovery, pr7-email-verified-flag |

**Notas operativas**:
- El archivo de entorno local apunta a Turso de producción: para pruebas, correr scripts con `TURSO_DB_URL` sobreescrito (DB temporal).
- Backfill: `npx tsx scripts/backfill-email-verified.ts` (dry run por defecto), `--apply` para escribir. Marca profesionales y usuarios con token de verificación usado y sin tokens sin usar.
- **Limitación conocida**: sin dominio/DNS para Resend, los mails de verificación a destinatarios arbitrarios pueden no entregarse; PR #7 se probó sin enviar mails (token inyectado en DB temporal).
- **Resuelto — 2 pacientes bloqueados en login**: eran cuentas de prueba; no se marcan manualmente. Se reutilizarán cuando Resend funcione: pedirán de nuevo el link de verificación y verificarán normalmente.

---

## 9. Próxima Recomendación

P3.1A — **COMPLETO** ✅
PR #5 — Auth Hardening **COMPLETO** ✅
PR #6 — Password Recovery **COMPLETO** ✅

PR #7 — Email Verified Flag **COMPLETO** ✅ (UX-01/02/03/04/05/07 cerrados)

Próximos pasos sugeridos:
0. PR/merge de la rama `fix/r1-002-patient-edits-and-slot-dates` (R1-002 `2ded9d8`, D3/D4 `116e0e2`); R1-001 ya está en main (PR #3, merge `0f2a142`)
1. Resend con dominio propio (los 2 pacientes de prueba verificarán entonces normalmente)
2. SEC-01: rate limiting en register/forgot-password/resend-verification/login (junto con Resend)
3. Baja prioridad:
   - UX-06: Drag & Drop de tratamientos
   - UX-08 / FUT-02 capa 3: reordenar módulos del dashboard con drag & drop (`@dnd-kit`); las capas 1-2 ya están hechas
   - FUT-01: Multi-selección de tratamientos por paciente
   - FUT-04: Notificaciones
   - DM-01: pulido de contraste en Dark Mode (`text-accent`, hover destructive)
   - R1-003: advisories de `PATCH /api/appointments/[id]` (body `{}` → 500 "No values to set"; chequeo de estado y update no atómicos; ver sección 4)
   - LINT-01: eslint no está instalado, `npm run lint` falla
   - UX-09: la agenda del inicio del dashboard profesional muestra solo hasta el viernes; debería mostrar los 7 días
   - AV-01 / AV-02: ya mergeados a main (PR #1 `1693b1d`, PR #2 `b3d01e2`); falta probarlos en navegador (sección 10)

Nota QA AV-01/AV-02 (headless + API, DB temporal; UI OK, cero errores de consola/red; defectos D1-D5 en sección 4; detalle en `odd/tasks/av-02-date-blocking.md`, L4):
- Actualización: D1, D2 y D5 ya se corrigieron (`0e15421`, `6e50c4e`) y AV-01/AV-02 están mergeados a main (PR #1 `1693b1d`, PR #2 `b3d01e2`). D3 y D4 también se corrigieron (`116e0e2`, rama `fix/r1-002-patient-edits-and-slot-dates`, pendiente de PR/merge).
- Pendiente manual del usuario: probar en navegador (claro/oscuro/móvil). `components/availability/availability-rule-card.tsx` ya se eliminó (`0aba935`).
- No probado: confirmación de "Eliminar de todas formas" y `confirm()` nativo de días sin turnos; interacción móvil del calendario; build de producción.

---

## 10. AV-01 — Disponibilidad por día (implementado, mergeado a main)

**Estado**: AV-01 mergeado a main (PR #1, merge `1693b1d`; commits `2a56d15`, `b953508`, `a026c9e`; sin probar en navegador). Incluye: una tarjeta por día de la semana con editor del día, `PUT /api/availability/day` atómico, sección de excepciones por fecha, advertencia de conflicto con turnos y filas `blocked` semanales preservadas. Decisiones tomadas: endpoint batch atómico, excepciones como sección aparte, 7 días siempre visibles. Verificado solo con tsc, build, tests de lógica pura y tests de API con DB temporal. Pendiente: prueba en navegador. Abajo se conserva la especificación original.

(Original: el usuario indicó "No quiero implementar nada ahora"; "La profesional me deja el desarrollo total a mí".)

### Pedido (resumen estructurado)
Hoy cada intervalo horario es una tarjeta independiente. Ejemplo del usuario: el lunes tiene *Disponible 08:00–12:00*, *Descanso 12:00–13:00 (Almuerzo)* y *Disponible 13:00–17:00* → la UI muestra tres tarjetas, todas rotuladas "Lunes". Se quiere un sistema organizado por días de la semana:
- **Una única tarjeta por día**, sin importar cuántos intervalos tenga, con todos los intervalos ordenados cronológicamente.
- Visual **compacta, clara y moderna**, manteniendo la identidad visual actual; jerarquía clara disponibilidad vs. descanso, con indicadores visuales diferenciados por tipo.
- Acciones de editar y eliminar a nivel del día.
- **Editar desde la tarjeta del día**: el botón editar abre un modal/panel que administra todos los intervalos del día. Dentro del editor:
  - agregar intervalo de disponibilidad y agregar intervalo de descanso (acción para sumar intervalos adicionales en el mismo día);
  - modificar hora de inicio y fin de cada intervalo;
  - modificar etiquetas opcionales (Almuerzo, Capacitación, etc.);
  - eliminar intervalos individuales; ver todos los existentes;
  - cada intervalo se modifica/elimina individualmente sin tocar el resto;
  - **Guardar todos los cambios del día**.

### Estado actual (hechos del código)
- Cada intervalo ya es una fila independiente en la tabla `availability` (`dayOfWeek` 0-6 o `specificDate`, `startTime`/`endTime` HH:mm, `isAvailable`, `type` ∈ `regular|break|blocked`, `label`) → agrupar por día **no requiere cambio de esquema ni migración**.
- `components/availability/availability-list.tsx` ya separa reglas semanales (`dayOfWeek`) de excepciones (`specificDate`) y ordena por día y hora de inicio.
- `availability-form.tsx` ya valida solapes vía `lib/availability/` (`findOverlaps`/`hasOverlap`); la página ya tiene un diálogo de conflicto al borrar una regla con turnos.
- API: `app/api/availability/route.ts`, `app/api/availability/[id]/route.ts`; generación de slots en `app/api/availability/slots/route.ts`.
- Alcance probable: **solo UI** (sin cambios de DB ni de generación de slots).

### Decisiones abiertas (resolver al implementar)
1. **Excepciones por fecha** (feriados/días extra) no encajan en "una tarjeta por día de la semana" → propuesta: sección separada debajo de las 7 tarjetas.
2. **Tipo `blocked`**: solo en excepciones, o también como tercer indicador en el editor del día.
3. **"Guardar todos los cambios del día" vs. persistencia por fila**: crear/actualizar/borrar las filas del día en conjunto, todo-o-nada; puede requerir un endpoint batch o llamadas ordenadas con rollback. **Es la parte más delicada.**
4. **Días sin intervalos**: mostrar tarjeta vacía con "Agregar horario" para que los 7 días estén siempre visibles.
5. **Mantener la advertencia existente** al acortar/borrar un intervalo que tiene turnos.

### Evaluación
Tamaño medio, mayormente UI, riesgo bajo-medio; lo delicado es la decisión 3. Prioridad media, alcance definido, estado pendiente (no iniciado).

---

## CHECKPOINT SAVED ✅

**P3.1A Resumen de sesión**:
- PR #1 Foundation: ✅ COMPLETE (mergeado)
- PR #2 Dynamic Form: ✅ COMPLETE
- PR #3 Template Editor: ✅ COMPLETE — todos los smokes PASS
- **PR #4 Patient Clinical Hub: ✅ COMPLETE** — ARCH-01 aprobado, consolidación en Pacientes

**PR #5 — Auth Hardening**:
- Email verification bloqueante (register sin JWT, login bloqueado hasta verificar)
- verification_tokens table (SHA-256 hashed, email_verification + password_reset types)
- Resend verification (60s cooldown, invalidación de tokens previos, anti-enumeration)
- UI: verificación requerida en register + login 403
- Seed idempotente (professional pre-verificado)

**PR #6 — Password Recovery**:
- Forgot-password + reset-password endpoints con anti-enumeration
- Reutilización de verification_tokens (type=password_reset, 1h expiry)
- Email template + sender via Resend
- UI: forgot/reset forms + auth-card modos + login-form wiring
- UX polish: success screen con email, spam hint, "Enviar otro enlace"

**PR #7 — Email Verified Flag**:
- Bug: resend invalidaba tokens (used_at) y el login lo tomaba como verificado → estado ahora en `users.email_verified`
- Migración 0002 + backfill aplicados en producción (2 usuarios marcados: profesional y 1 paciente); login confirmado

**Guardado en engram**: ARCH-01 discovery, PR #4/5/6 design+tasks, implementación completa.
