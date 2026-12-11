# AV-01 — Disponibilidad: una tarjeta por día
Mejora del sistema de Disponibilidad de la profesional: una única tarjeta por día de la semana con edición del día completo en un modal/panel.
Especificación completa en CHECKPOINT.md sección 10.

## Specs

- **S1.** "Una única tarjeta por día", sin importar cuántos intervalos tenga, con todos los intervalos ordenados cronológicamente. Los 7 días de la semana se muestran siempre (un día vacío muestra una tarjeta con la acción "Agregar horario").
- **S2.** Visual compacta, clara y moderna, manteniendo la identidad visual actual; jerarquía clara disponibilidad vs. descanso, con indicadores visuales diferenciados por tipo. Modo claro y oscuro deben funcionar.
- **S3.** Acciones de editar y eliminar a nivel del día.
- **S4.** El botón editar abre un modal/panel que administra todos los intervalos del día: agregar intervalo de disponibilidad y de descanso; modificar hora de inicio y fin de cada intervalo; modificar etiquetas opcionales (Almuerzo, Capacitación, etc.); eliminar intervalos individuales; ver todos los existentes; "Guardar todos los cambios del día".
- **S5.** Guardado atómico (decisión): nuevo endpoint `PUT /api/availability/day` que valida solapamientos y reemplaza los intervalos semanales del día en una sola transacción de BD, todo o nada. Sin cambio de esquema, sin migración. Solo profesional (requireRole). Mensajes de error en español.
- **S6.** Las excepciones por fecha (specificDate) quedan en una sección aparte debajo de las 7 tarjetas de días, agrupadas en una tarjeta por fecha.
- **S7.** Mantener la advertencia existente al acortar o eliminar un intervalo que tiene citas (comportamiento de AppointmentConflictDialog).
- **S8.** La generación de slots (`app/api/availability/slots/route.ts`) y el esquema de BD no cambian.

## Tasks

- [x] T1 | S5,S8 | gentle-ai-worker | commit: 2a56d15 — batch endpoint + validator in lib/api/validators/availability.ts + tests
- [x] T2 | S1-S4,S6 | gentle-ai-worker | commit: b953508 — day cards UI, day editor dialog, exceptions section (depends on T1)
- [x] T3 | S7 | gentle-ai-worker | commit: a026c9e — conflict warning at day/interval level, update CHECKPOINT.md AV-01 status

## Log

- L1 (verbatim user request): "Mejorar el sistema de Disponibilidad de la profesional — hoy cada intervalo es una tarjeta independiente (varias tarjetas "Lunes"); se pide una única tarjeta por día de la semana con todos sus intervalos ordenados cronológicamente y edición del día completo en un modal/panel." (full spec in CHECKPOINT.md section 10)
- L2 (decisions, user answers): "Endpoint batch atómico (recomendado)"; "Sección aparte debajo de los 7 días (recomendado)"; "Sí, con "Agregar horario" (recomendado)".
- L3 (cierre de implementación): los slices son 3 commits (~1400 líneas escritas en total, por encima de la guía de ~400 por slice; los límites son los tres commits `2a56d15`, `b953508`, `a026c9e`). T2 y T3 no se ejercitaron en un navegador (solo tsc, build, tests de lógica pura y tests de API con DB temporal). Los tests de T1 se escribieron después de la implementación (RED no observado).
