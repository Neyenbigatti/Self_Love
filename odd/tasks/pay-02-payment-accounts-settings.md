# PAY-02 — Editable payment accounts and WhatsApp number in dashboard settings

Branch `feat/payment-accounts-settings` (from main 40ec668, after PAY-01). Move the payment account data and the clinic WhatsApp number from the hardcoded `lib/payment/config.ts` into the `settings` table (key/value, migration 0005 already applied in production), editable by the professional in the same settings panel as the deposit. No new migration.

## Specs

- S1 — User request (verbatim): "También me gustaría que le cambies el alias de mercadopago lu.tec.cosmetologa ese era el correcto. y en el mismo panel donde se puede cambiar la seña, quizá estaría bueno que si la cosmetologa cambia alias o agrega cuentas nuevas sea posible reflejarlo en el panel de esa forma? tipo, así como se cambia la seña, aplicar las otras configuraciones, no se si me explico..."
- S2 — Account fields (user choice, verbatim): "Entidad + titular + alias y/o CBU/CVU" — "Ej: "Mercado Pago", "Lucía Belen Uncal", alias lu.tec.cosmetologa. Alias o CBU puede quedar vacío, pero al menos uno es obligatorio." The professional can add, edit and remove accounts.
- S3 — WhatsApp (user choice, verbatim): "Sí, editable en el panel" — "Si cambia de número, lo actualiza ella sin tocar el código."
- S4 — Initial accounts (user choice, verbatim): "Las dos, con el alias corregido" — "Mercado Pago con lu.tec.cosmetologa y Banco Provincia con el CBU 0140318103654458996487, ambas a nombre de Lucía Belen Uncal." These are the defaults when no settings row exists. Default WhatsApp: 5492473560625.
- S5 — Validation (Spanish errors, stored values unchanged on rejection): entidad and titular required (trimmed, non-empty, reasonable max length); at least one of alias or CBU/CVU per account; CBU/CVU exactly 22 digits; alias 6-20 chars of letters, digits, dots and hyphens (Argentine alias rules); at least one account in the list; WhatsApp: digits only after normalizing spaces, dashes and a leading "+", reasonable length (10-15 digits).
- S6 — The patient deposit card and the WhatsApp button read accounts and number from the API (no hardcoded account data left in components); each account shows its entity, titular, alias and/or CBU with "Copiar" buttons.
- S7 — Checks: tsx tests (`export {}` first line; temp SQLite DB with real migrations, like `app/api/settings/deposit/route.test.ts`) for read defaults, update, every validation rejection leaving data unchanged, professional-only writes (patient 403, anon 401); eslint on touched files; `npx tsc --noEmit`; parent runs build.

## Tasks

- T1 — S2, S3, S4, S5, S7 — settings storage + API for payment accounts and WhatsApp number (defaults, validation, professional-only PUT) — writer — commit: pending
- T2 — S1, S2, S3, S6, S7 — professional settings UI (accounts list editor + WhatsApp field) and patient deposit card reading from the API — writer — commit: pending

## Log

- L1 — User request (verbatim): see S1.
- L2 — User answers: accounts = "Entidad + titular + alias y/o CBU/CVU"; WhatsApp = "Sí, editable en el panel"; initial = "Las dos, con el alias corregido".
