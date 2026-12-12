# VoltGrid redesign — task list

Status as of 11 Dec 2026. Each item says what was actually done and how it was verified.

## Done

### Foundation
- [x] VoltGrid tokens (dark default plus light), radii, chart series and typography (Space Grotesk, Manrope, IBM Plex Mono, self-hosted).
- [x] Original logo system: mark, lockup, mono, loader and two favicons.
- [x] Restyled primitives: button, card, badge, form, dialog, feedback, status.
- [x] Destructive buttons use dark text on red, because white text is only about 3:1 contrast.

### Signature components and showcase
- [x] Built EnergyRing, VoltNode, EnergyFlow, ConnectorMatrix, PowerSpectrum, SignalPulse, EnergyTicket and LiveMetric.
- [x] `/design-system` showcase (development builds only). Checked: no chunk for it in `dist/`.

### Shell
- [x] Collapsible grouped sidebar with counters, a live connection indicator, theme switch and profile.
- [x] Mobile bottom nav plus drawer.
- [x] Command palette on Ctrl/⌘ + K, role-aware.
- [x] Fixed: the palette ran the wrong item when Enter came before the debounce. Local sources now filter on the live query (covered by E2E).

### Screens
- [x] Landing.
- [x] Driver cockpit (new `/dashboard`). It is now the customer's home after login and registration.
- [x] Network Explorer map and station panel.
- [x] Active charging with phases and the receipt ticket.
- [x] Energy Command Center.
- [x] Stations grid/table.
- [x] Maintenance Kanban restyle.
- [x] Reservation flow: matrix selection plus a ticket preview.
- [x] Admin reservations timeline (new `/admin/reservations`).
- [x] OCPP monitor (new `/admin/ocpp`).

### Backend and security
- [x] `OcppMessageDto` now carries `uniqueId`.
- [x] `PayloadRedactor` masks idTag, parentIdTag, authorizationKey, password and token in every OCPP payload the API returns (admin log, station log, command request/response).

### Map and localisation
- [x] Map tiles: OSM default, dimmed in dark mode (no inversion), env-configurable provider, and a tightened CSP.
- [x] BG/EN strings for everything new (`src/i18n/volt.ts`). A unit test enforces identical key sets.

## Verification actually run

- `npx tsc --noEmit -p .`: no errors.
- `npx vitest run`: 27 tests passed (22 existing plus 5 new: EnergyRing truth rule, ConnectorMatrix radiogroup/disabled, signalFrom, BG/EN key parity).
- `npm run build`: succeeded.
- Backend `mvn test` (Docker Maven image, with `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal` on Docker Desktop): 32 tests, 0 failures — 21 unit tests (including 3 new `PayloadRedactorTest` cases) and 11 Testcontainers integration tests against PostgreSQL 16.
- `docker compose up --build`: backend and frontend healthy; nginx restarted with the new CSP.
- Playwright E2E against the stack (http://localhost:28080): 10 of 10 passed.
  - Updated: landing, map markers, registration → cockpit, charging receipt.
  - New: command palette, OCPP masking (checked through the API and the UI), map station panel, plus `/admin/ocpp`, `/admin/reservations` and `/admin/sessions` loading cleanly.
- Screenshots with Playwright and Chrome at 390×844, 768×1024, 1440×900 and 1920×1080, in dark and light, for landing, map, cockpit, charging, command center, OCPP monitor, stations, maintenance and reservations. The script also flags page errors and horizontal overflow.
  - Problems found and fixed:
    - Public header overflowed at 768.
    - Grid overflow at 390 on the charging and stations pages.
    - CARTO tiles returned “API key required”.
    - OCPP times showed a stray “ч.”.
    - Cluster labels were off-centre.
    - Bottom-nav labels were truncated.
    - Anonymous mobile nav showed only “More”.
    - The spectrum legend truncated station names.
    - The ticket card date ran into the assignee name.
  - The final pass reported no page errors and no horizontal overflow at any size.

## Photos

- [x] Nine Unsplash-licensed photos, self-hosted as WebP. Placement and rules are in `UI_DESIGN.md` §9.
- [x] Checks:
  - tsc and the production build were clean;
  - vitest: 27/27;
  - E2E: 9/10 on the full run; the admin dashboard test timed out once and then passed 5/5 when its file was re-run;
  - screenshots of landing, login, station, cockpit and 404 at 390 px and 1440 px, dark and light, showed no page errors and no horizontal overflow.

## Not done or open

- [ ] No automated contrast or axe audit was run. Contrast was checked by calculation for the key pairs only.
- [ ] Remaining secondary pages (users, tariffs, reports, logs, settings, simulation, profile, history, payments, vehicles, favourites, notifications) use the restyled primitives but were not redesigned individually or screenshot-reviewed.
- [ ] No “reserved” state on map markers: the API's `StationSummary` has no reservation data.
- [ ] Kanban drag-and-drop has no keyboard equivalent beyond the ticket dialog's status control.
- [ ] Weekday × hour heatmap: needs a new analytics endpoint.
- [ ] Dark basemap with a native dark style: needs a tile provider key (see `.env.example`).
