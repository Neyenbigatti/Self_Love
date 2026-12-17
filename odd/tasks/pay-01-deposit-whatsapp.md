# PAY-01 — Deposit (seña) payment info, copy buttons and WhatsApp receipt

Branch `feat/payment-deposit-whatsapp`. Replaces the unused `components/patient-portal/payment-dialog.tsx` placeholder ("Enviar Comprobante" did nothing; accountHolder "SelfLove Clinic S.L." placeholder). Patients pay a deposit by transfer and send the receipt to the clinic's WhatsApp.

## Specs

- S1 — User's intended behavior (verbatim): "yo esperaba un funcionamiento del boton de enviar comprobante como que abra whatsapp y envíe el comprobante al whatsapp del consultorio"
- S2 — Clinic WhatsApp number (verbatim): "+54 9 2473 56-0625 ese es el numero del consultorio." The button opens `https://wa.me/5492473560625?text=<urlencoded message>` with a prefilled Spanish message naming the patient and the appointment (date, time, treatment), e.g. "Hola, soy Ana Pérez. Te envío el comprobante de la seña del turno del 22/12 a las 10:00 (Limpieza facial)." The patient attaches the receipt manually (wa.me cannot attach files).
- S3 — Show transfer data with copy (verbatim): "estaría bueno que se muestren esos datos así como alias y cbu, también que de la opcion a copiar y que el usuario luego lo pegue en su cuenta para hacer la transferencia y luego enviar el comprobante." Each of alias and CBU has a "Copiar" button with "¡Copiado!" feedback (clipboard API, graceful fallback if unavailable).
- S4 — Account data (verbatim): "Titular de la cuenta: Lucía Belen Uncal" / "lucia.belen.uncal (MercadoPago)" / "0140318103654458996487 (Banco Provincia)". The alias is a Mercado Pago account and the CBU is a Banco Provincia account; label each with its institution. Stored in one config module (public data, not secrets), not hardcoded across components.
- S5 — Deposit rule (verbatim): "Tiene que ser la a y actualmente cobra $17.000 (pesos argentinos) eso ella debería poder aumentarlo o reducirlo cuando la profesional lo requiera también diria yo". Option (a) = a deposit (seña) when booking, to confirm the appointment. Default amount 17000 ARS, shown formatted as "$17.000". The professional can change the amount from the dashboard settings; it persists in the database (new table or settings row via a new migration `0005_*`; the user applies migrations manually in the Turso shell BEFORE deploying). Amount validation: positive integer pesos; invalid input rejected with a Spanish error and the stored value unchanged.
- S6 — Where it shows: after a patient books (booking confirmation) and on the patient's pending appointments, so the patient can find the payment info and the WhatsApp button later. Appointment status flow is unchanged (the professional still confirms manually).
- S7 — Checks: tsx tests (repo has no test runner; `npx tsx <file>`, temp SQLite DB per existing `lib/security/test-setup.ts` patterns, every test file starts with `export {}`) for the settings API (read default, update, reject invalid amounts leaving the value unchanged, professional-only auth) and for the pure helpers (wa.me URL builder with exact encoded output, ARS formatting "$17.000"); `npx eslint` on touched files; `npx tsc --noEmit`; parent runs `npm run build`.

## Tasks

- T1 — S4, S5, S7 — deposit amount persistence (migration 0005, schema, API, professional settings UI) + payment config module — writer — commit: pending
- T2 — S1, S2, S3, S4, S6, S7 — patient-side payment card (transfer data with copy, deposit amount, WhatsApp button) replacing the placeholder dialog — writer — commit: pending
- T3 — S1-S7 — independent verification (Risk: item 1, new migration; item 2, professional-only settings endpoint) — verifier — commit: n/a

## Log

- L1 — User request (verbatim): "Pregunto, como es eso que se necesitan los datos bancarios? yo esperaba un funcionamiento del boton de enviar comprobante como que abra whatsapp y envíe el comprobante al whatsapp del consultorio"
- L2 — User (verbatim): "1. +54 9 2473 56-0625 ese es el numero del consultorio. 2. Ah sisi, estaría bueno que se muestren esos datos así como alias y cbu, también que de la opcion a copiar y que el usuario luego lo pegue en su cuenta para hacer la transferencia y luego enviar el comprobante. ¿Que te parece?"
- L3 — User (verbatim): "1. Titular de la cuenta: Lucía Belen Uncal 2. lucia.belen.uncal (MercadoPago) 3. 0140318103654458996487 (Banco Provincia) 5. Tiene que ser la a y actualmente cobra $17.000 (pesos argentinos) eso ella debería poder aumentarlo o reducirlo cuando la profesional lo requiera también diria yo"
