# DEL-01 — Delete patient from the professional dashboard

Professional-only "Eliminar paciente" action so test patients can be removed without SQL in Turso.
Irreversible and permission-sensitive: Risk items 1 (irreversible data) and 2 (authorization).

## Specs

- S1: A professional can delete a patient from the dashboard ("Eliminar paciente" button), instead of running SQL in Turso. Only the `professional` role may delete; patients and anonymous users are rejected and nothing is deleted. Only users with role `patient` can be deleted (never a professional).
- S2: User decision verbatim: "Bloquear el borrado (Recommended)" — "Solo se pueden eliminar pacientes sin historia clínica. Sirve para los de prueba y protege los registros reales." If the patient has any clinical notes, explorations (incl. photos) or medical history, the delete is rejected with a Spanish message and nothing is deleted.
- S3: User decision verbatim: "Se borran todos con ella (Recommended)" — "Pendientes, confirmados, completados y cancelados. El horario vuelve a quedar libre." All the patient's appointments (any status) and verification tokens are deleted together with the user, atomically (all or nothing).
- S4: User decision verbatim: "Escribir el nombre (Recommended)" — "El diálogo pide escribir el nombre de la paciente para habilitar el botón Eliminar." The confirmation dialog shows how many appointments will be deleted and enables "Eliminar" only when the typed name matches the patient's name.
- S5: Error cases return the project's Spanish messages: patient not found → 404; blocked by clinical history → 409; unexpected error → 500 `INTERNAL_SERVER_ERROR_MESSAGE`. After a successful delete the UI leaves the deleted patient's view and the list no longer shows them.

## Tasks

- T1 [S1-S5] writer: DELETE endpoint for a patient (auth + guards + transaction) with route tests, plus the dashboard button and typed-name confirmation dialog. Commit: pending.

## Log

- L1 (user, verbatim): "Y por qué no agregarlo ahora? Así no nos complicamos con los comandos para poner en Turso" — replying to the agent's offer: "puedo agregar más adelante un botón \"Eliminar paciente\" en el panel, así no tenés que entrar a Turso".
- L2 (user decisions, 2026-12-29): historia clínica → "Bloquear el borrado (Recommended)"; turnos → "Se borran todos con ella (Recommended)"; confirmación → "Escribir el nombre (Recommended)".
- L3: Branch feat/delete-patient from main @ 0d9b4c7. Local .env points to production Turso: tests must use a temp DB.
