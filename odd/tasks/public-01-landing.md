# PUBLIC-01 — Public landing first ("Dar vuelta la aplicación")

Branch `feat/public-01-landing` (from main e7640da). Today `/` is the login page; the app should open on a public, server-rendered landing with treatments, free slots and booking, asking for registration only when the booking is confirmed. Pending-list item 1. Design directions come first; the user picks one before any code.

## Specs

- S1 — User request (L1): "readaptar la aplicación a tener una portada en vez de tener el login y el registro en primera plana". `/` becomes a public landing (who she is, treatments, address/contact/map, a "Reservar" call to action); login and register stay reachable but secondary.
- S2 — User request (L1): "poder ver tratamientos que ofrezca la tecnica cosmetologa". Public treatment catalog with prices (recorded decision L2; fallback per treatment: "consultar").
- S3 — User request (L1): "El poder visualizar los turnos/horarios libres para hacer reservas". Free slots visible without an account: free slots only, no patient data, rate-limited.
- S4 — User request (L1): "cuando ya sea la hora de fijar la reserva recién allí pedir el registro". Login/register is asked only at booking confirmation, keeps the chosen slot and returns to the flow; the slot is re-checked at confirmation.
- S5 — User request (L1): "ayuda a aparecer en busquedas de google y a recibir más pacientes". Technical SEO: metadata and Open Graph, sitemap.xml, robots.txt, schema.org BeautySalon/LocalBusiness with the public business address (L2).
- S6 — User request (L3): "Quiero ver ejemplos si es posible para elegir uno que quede bien y luego aplicarlo". Before code, landing design directions under `design/` for the user to choose; the chosen one is implemented.

- S7 — User requirement (L4): "Si se va a usar un boton de whatsapp quiero que el diseño del boton quede el que ya está implementado, no quiero otro. Ese mismo con el efecto de pulso, si ese boton va a estar aplicado no quiero que se modifique." Any WhatsApp button on the landing is the existing `components/patient-portal/whatsapp-fab.tsx` (pulse included), unchanged.

## Tasks

- T1 — S6, S7 (S1-S3 content) — gentle-ai-worker: design system sync + 3 landing directions in `design/public-landing/` — done, awaiting pick — commit: pending
- T2 — S1, S2, S7 — gentle-ai-worker: auth page moves from `/` to `/login` (all links/redirects follow); `/` becomes the server-rendered landing per artboard 02 (hero booking picker shell, about, catalog with prices from DB, address/map, contact, footer, existing WhatsAppFab unchanged). Risk item 2/3 (proxy redirects, `/` route contract) — verify PASS S1, S2, S7 — commit: see L8
- T3 — S3 — public free-slots endpoint (free slots only, no patient data, rate-limited, clinic TZ) wired into the hero picker. Risk item 2 — commit: pending
- T4 — S4 — booking confirmation asks login/register only then, keeps the chosen slot, returns to the flow, re-checks the slot. Risk item 2 — commit: pending
- T5 — S5 — metadata/Open Graph, sitemap.xml, robots.txt, schema.org BeautySalon — commit: pending

## Log

- L1 (user, 2026-12-24, recorded in pending list): "readaptar la aplicación a tener una portada en vez de tener el login y el registro en primera plana... El poder visualizar los turnos/horarios libres para hacer reservas, poder ver tratamientos que ofrezca la tecnica cosmetologa, y cuando ya sea la hora de fijar la reserva recién allí pedir el registro... ayuda a aparecer en busquedas de google y a recibir más pacientes"
- L2 (recorded decisions, 2026-12-24): prices shown publicly (agent's call under user's delegation; confirm with the cosmetologist). Public business address: "Calle 50 entre 128 y 129 N° 1374, Colón, Provincia de Buenos Aires". Brand: "Cosmetología Lu", logo mark `public/brand/logo-mark.png` (calla lily + LU). Domain cosmetologialu.com.ar. Risk item 2 (proxy.ts public routes + new public endpoints): independent verify + native review for the code units.
- L3 (user, 2026-12-24): "Vamos con el 1... Quiero ver ejemplos si es posible para elegir uno que quede bien y luego aplicarlo. Creo que anteriormente me habías dicho que me ibas a dar algunos ejemplos de muestra para elegir si no mal recuerdo"
- L4 (user, 2026-12-24): "Si se va a usar un boton de whatsapp quiero que el diseño del boton quede el que ya está implementado, no quiero otro. Ese mismo con el efecto de pulso, si ese boton va a estar aplicado no quiero que se modifique. gracias :D"
- L5 (user, 2026-12-24): production login after PR #43 deploy verified OK.
- L6 (agent, 2026-12-24): T1 delivered `design/system.md`, `design/system.html` and `design/public-landing/` with artboards 01-editorial-calma.html, 02-reserva-primero.html, 03-app-movil.html; WhatsApp FAB replicated 1:1 per S7. Spot check: 3 artboards, FAB present in each, design.json valid, no external URLs. Awaiting the user's pick.
- L7 (user, 2026-12-24): chose artboard `design/public-landing/02-reserva-primero.html` ("Reserva primero") via canvas handoff; 01 and 03 are alternatives. Handoff text: "Implement it in the project's real stack. Use the artboard as the visual spec: map its parts to the project's existing components and styles, and do not copy the artboard HTML verbatim. Take colors, typography, spacing, radius and shadows from design/system.md".
- L8 (agent, 2026-12-24): T2 implemented. Writer: proxy.test.ts RED 15/8 → GREEN 23/0; lib/landing/landing.test.ts 14/0 (no RED observed, written after module); tsc clean; next build OK on temp DB. Parent spot check: proxy.test.ts 23/0. Independent verify: S1, S2, S7 met, no blockers; advisory: `?redirect=` still unconsumed by login (pre-existing, T4).
