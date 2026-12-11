# AV-02 — Disponibilidad: bloqueo de fechas futuras con calendario
Construye sobre AV-01 (tarjetas por día). Rama `feat/av-02-date-blocking`.
Depende de `feat/av-01-availability-day-cards`, que todavía no está mergeada.

## Specs

- **S1.** "Un panel o un modal como las tarjetas mismas que ya están creadas pero para algún día futuro. o varios días futuros que se puedan bloquear de antemano, para no dar turnos"
- **S2.** "mostrar un calendario y desde ahi agregar alguna fecha para hacer modificaciones": un calendario mensual en la página de disponibilidad donde la profesional elige un día o un rango de días consecutivos; al elegir se abre un panel/diálogo similar al editor de día de AV-01. Las fechas que ya tienen excepciones se marcan en el calendario. Las fechas pasadas no son seleccionables.
- **S3.** Por fecha, la profesional puede bloquear el día completo o solo intervalos puntuales, con una etiqueta opcional (feriado, vacaciones, capacitación). (Decisión: "Día completo u horarios puntuales".) Abrir días extra queda fuera de alcance.
- **S4.** Rangos: una fila de `availability` por fecha (`specificDate` seteado, `dayOfWeek` null), creadas juntas en una sola transacción; sin cambio de esquema, sin migración; cada fecha se puede editar o eliminar después por separado. (Decisión: "Una fila por fecha, creadas juntas".)
- **S5.** La sección actual de excepciones (tarjetas de specificDate, AvailabilityForm) se reemplaza o se absorbe en el flujo del calendario, sin perder la posibilidad de editar o eliminar una excepción de fecha existente; se mantiene la advertencia de conflicto con citas (AppointmentConflictDialog) al bloquear fechas que ya tienen citas futuras pendientes/confirmadas.
- **S6.** La generación de slots (`app/api/availability/slots/route.ts`) debe respetar las filas specificDate bloqueadas para todas las fechas; verificar (no asumir) que lo hace, y verificar el horizonte de reserva del paciente (el usuario cree que es ~60 días desde hoy; confirmarlo en el código y reportarlo). No cambiar la generación de slots salvo que esté demostrablemente mal.
- **S7.** Textos de UI en español con voseo, compatibles con tema claro y oscuro.

## Tasks

- [x] T1 | S3,S4,S6 | gentle-ai-worker | commit: c68ff80 — endpoint batch atómico (p. ej. PUT /api/availability/dates) + validator + tests
- [x] T1b | S6 | gentle-ai-worker | commit: 903f809 — slots route: solo las fechas bloqueadas de día completo vacían la lista de slots; `computeSlots` extraído en lib/availability/slots.ts; verificado de forma independiente (comparación de 17.280 combinaciones, sin regresiones)
- [x] T2 | S1,S2,S3,S5,S7 | gentle-ai-worker | commit: 317cec1 — calendario + panel de fecha (depende de T1)
- [x] T3 | — | parent | checkpoint — actualización de CHECKPOINT.md

## Log

- L1 (verbatim user request): "Sabes que deberíamos implementar también ahí? Un panel o un modal como las tarjetas mismas que ya estan creadas pero para algún día futuro. o varios días futuros que se puedan bloquear de antemano, para no dar turnos, porque la aplicación tiene creo que hasta 60 días despues del día actual para reservar, entonces estaría bueno que se pudieran bloquear fechas u horarios a futuro también y no solamente de entre semana, o no agregar sino modificar las tarjetas para que se muestre un calendario y desde ahi se agregue alguna fecha para hacer modificaciones, no se, me explico mas o menos la idea?"
- L2 (decisions, user answers): "Calendario + panel (recomendado)"; "Día completo u horarios puntuales (recomendado)"; "Una fila por fecha, creadas juntas (recomendado)".
- L3 (hallazgos y cierre): bug encontrado en la ruta de slots (un bloqueo parcial vaciaba el día entero) y corregido (T1b). Horizonte de reserva confirmado en 60 días (`BOOKING_WINDOW_DAYS`, lib/constants.ts). 7 commits, ~3000 líneas escritas en la rama (apilada sobre AV-01 sin mergear); los límites son los commits. La UI no se ejercitó en un navegador (solo tsc, build, tests de lógica pura y tests de API con DB temporal). Advisory del verificador: un bloqueo specificDate de 00:00-23:58 no se trata como día completo (se muestran todos los slots como no disponibles en vez de lista vacía).
