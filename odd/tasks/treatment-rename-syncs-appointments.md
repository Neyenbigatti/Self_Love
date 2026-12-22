# Treatment rename syncs appointments

Branch `fix/treatment-rename-syncs-appointments` (from main 6477ae0). Appointments store a copy of the treatment name (`lib/db/schema.ts`, appointments table); renaming a treatment today leaves existing appointments with the old name. Pending-list item 7.

## Specs

- S1 — Recorded user decision (pending list, item 7): "renaming a treatment must update ALL its appointments incl. completed". When the professional renames a treatment type via `PATCH app/api/treatment-types/[id]/route.ts`, every appointment linked to that treatment type (`treatmentTypeId` = that id) gets the new name, whatever its status (pending, confirmed, cancelled, completed).
- S2 — The treatment rename and the appointment updates happen in the same transaction: either both are stored or neither is.
- S3 — Appointments not linked to that treatment type are unchanged, including legacy rows with a null `treatmentTypeId` that happen to carry the same name (recorded note: "legacy null treatmentTypeId rows won't update").
- S4 — A PATCH that does not change the name (other fields only, or the same name) leaves appointment rows unchanged. Existing PATCH behavior (validation, auth, unique-name 409 "Ya existe un tratamiento con este nombre", 400 conventions) is unchanged, except S5.
- S5 — Per L3: remove the PR #29 rename guard ("Cannot rename treatment type: there are active appointments referencing it"). Renaming is allowed even when pending/confirmed appointments exist, and those appointments also get the new name (S1). Tests for pending and confirmed renames go through the route.

## Tasks

- T1 — S1-S5 — gentle-ai-worker (test-first in `app/api/treatment-types/[id]/route.test.ts`) — commit: 312b567 (verify PASS S1-S5; native review approved, lineage review-3e2cb05c5ca04054)

## Log

- L1 (user, 2026-12-21): "Me parece así, sí" — approving the agent's proposal: "(a) medir + el renombre de tratamientos" where the rename item was described as "Renombrar un tratamiento y que se actualicen todos sus turnos (ítem 7). Eso ya lo decidiste vos: hoy, si renombrás un tratamiento, los turnos viejos quedan con el nombre anterior."
- L2 (memory, earlier session): "USER DECISION: renaming a treatment must update ALL its appointments incl. completed (appointments store name copy lib/db/schema.ts:100). Fix in PATCH app/api/treatment-types/[id]/route.ts (same transaction); legacy null treatmentTypeId rows won't update."
- L3 (user, 2026-12-21): "1" — answering the choice "1. Sacar el bloqueo (te lo recomiendo). La profesional puede renombrar siempre, y todos los turnos toman el nombre nuevo, sin importar su estado."
