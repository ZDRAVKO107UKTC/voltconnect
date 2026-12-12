# VoltGrid Design System — VoltConnect UI

Concept: **Living Energy Network.** The interface reads like a precise instrument for a live network. Data is dense but calm, colour carries status, and motion only shows things that are really happening (energy flowing, a heartbeat, a command in flight).

Taglines: *“Powering the way forward.”* / *“Енергия за всяко пътуване.”*

## 1. Principles

1. **Truth over decoration.** Every number on screen is either measured (OCPP MeterValues and StatusNotification) or explicitly marked as an estimate or as simulated data. Without a reported SoC, the ring shows delivered energy, never an invented percentage. The final price appears only after StopTransaction.
2. **Status first.** Colour, shape and text always appear together, so meaning never depends on colour alone (WCAG 1.4.1).
3. **Asymmetry and instrument detail.** Mono eyebrows, corner ticks (`.vg-corner`), a hairline grid (`.vg-grid`) and tabular numerals replace generic soft-card SaaS styling.
4. **Motion means change.** Animations run 120–300 ms for UI and continuously only for live energy. Everything respects `prefers-reduced-motion` through a global rule in `index.css`.

## 2. Tokens (`frontend/src/index.css`, `tailwind.config.js`)

All colours are HSL CSS variables consumed as `hsl(var(--x) / <alpha>)`. Dark is the default (`class="dark"` on `<html>`, stored in `localStorage['vc-theme']`).

| Token | Dark | Light | Use |
|---|---|---|---|
| `--background` | #080D14 | #F4F6F2 | page |
| `--surface` / `--card` | #101923 | #FFFFFF | panels, sidebar |
| `--elevated` | #172330 | — | popovers |
| `--interactive` | #202E3C | — | hover / selected rows |
| `--border` | #293747 | #DDE3E8 | hairlines |
| `--volt` = `--primary` | #C5FF45 Volt Lime | #397500 | primary action, available, energy |
| `--accent` | #35D9FF Energy Blue | #007A99 | power, DC, CALL |
| `--success` / `--warning` / `--danger` | #36D399 / #FFBD59 / #FF5C72 | darker AA variants | states |
| `--foreground` / `--muted-foreground` / `--subtle-foreground` | #F3F6FA / #9BAABC / #718096 | #101923 / #526170 / — | text |

Radii: `sm 5px`, `md 8px`, `lg 10px`, `xl 14px`, `2xl 16px`. Chart series (`components/admin/charts.tsx`) use the same tokens.

Contrast notes: primary text on lime uses `--primary-foreground` (#080D14), about 15:1. Destructive buttons use dark text on #FF5C72, because white text on that red is only about 3:1. Light-mode accents are darkened so they meet 4.5:1 on white.

## 3. Typography

- **Space Grotesk Variable** for headings (`font-display`, `h1–h3`), with tight tracking.
- **Manrope Variable** for UI text. With `lang="bg"` the font applies its Bulgarian Cyrillic forms (`locl`), which is intentional.
- **IBM Plex Mono** (400/500/600) for all numbers (`.num`, tabular), eyebrows (`.eyebrow`), OCPP IDs and payloads.
- Fonts are self-hosted from `@fontsource`, with no requests to external font services.

## 4. Brand

`components/brand/VoltMark.tsx` holds the original mark: a “V” drawn as a circuit trace between three network nodes, with an energy branch. There is no lightning bolt.

- Variants: `VoltMark` (full, mono, animated), `VoltLogo` (horizontal lockup, compact) and `VoltLoader` (tracing animation).
- Favicons: `public/favicon.svg` (dark tile) and `public/favicon-light.svg`.

## 5. Signature components (`components/volt/`)

| Component | Purpose | Truth rule |
|---|---|---|
| `EnergyRing` | 48-segment ring. Segments show SoC, or power ÷ connector max when SoC is missing. Inner arc shows power. Flowing dash while charging. Phase colours. | Centre shows SoC only if reported, otherwise delivered kWh. |
| `VoltNode` | Hexagonal station marker with a status glyph, connector pips, a pulse while charging and a dashed outline when offline. Also used as the Leaflet `divIcon` (`vg-marker`). | Status comes from OCPP only. |
| `EnergyFlow` | CSMS hub plus up to 18 stations on two orbits. Link speed and width follow measured kW, or the share of busy connectors on the landing page. | Labelled as simulated data where shown publicly. |
| `ConnectorMatrix` | Connector grid (number, AC/DC, type, max kW, live kW, status, reserved). Becomes an accessible `radiogroup` with `isDisabled` when selectable. | Live kW only from active sessions. |
| `PowerSpectrum` | Stacked bar plus legend of measured power by station (top N, then “Others”). | Sum of `currentPowerKw`. |
| `SignalPulse` | online / unstable / offline / fault, each with a different shape and label. “Unstable” means the last heartbeat is older than two intervals. | Derived from comm status and heartbeat. |
| `EnergyTicket` | Receipt or reservation “ticket” with a perforated divider. | Marks estimate vs final. |
| `LiveMetric` | Mono metric with label, unit, hint and tone. | Hints say “measured” or “estimate”. |

The standard primitives (`ui/button`, `card`, `badge`, `form`, `dialog`, `table`, `feedback`) are restyled to VoltGrid. Together these cover the requested VoltButton, VoltInput, VoltSelect, VoltDialog, VoltDataTable, VoltStatus, EmptyState, ErrorState, LoadingSkeleton and CommandPalette roles. In development, `/design-system` shows every component and state; that route is excluded from production builds.

## 6. Shell and navigation

- **Sidebar** (`layout/AppLayout.tsx`, `layout/nav.ts`):
  - Collapsible to 68 px; the state persists in `vc-sidebar`.
  - Groups: Overview, Infrastructure, Operations, Business, System, Driver.
  - Lime active bar, plus counters for unread notifications and open tickets.
  - Live WebSocket connection indicator, theme switch and profile.
  - Role-aware: staff groups come first.
- **Command palette** (Ctrl/⌘ + K, or the top search):
  - Searches pages, stations, active sessions, tickets, users and the user's own reservations.
  - Only sources the role may read are queried (backend authorisation still applies).
  - Local sources filter on the live query, so Enter always acts on the item shown.
- **Mobile:** a bottom bar with four role-specific destinations plus “More” (drawer). Anonymous users get Map and Login.

## 7. Key screens

- **Landing** (`pages/public/Landing.tsx`, `landingSections.tsx`):
  - Asymmetric hero with “Бъдещето е свързано.” and a live `EnergyFlow`.
  - Sections, in order: live counts, network status distribution, interactive station preview, process, connector compatibility and city coverage, price range, drivers/operators, FAQ, final CTA.
  - Every figure is counted from `/stations/map`.
- **Driver cockpit** (`/dashboard`): greeting, active charging (EnergyRing), vehicle, month totals, next reservation ticket, energy per day, free stations, favourites, recent activity.
- **Network Explorer** (`/map`):
  - Full-height map with a collapsible search/filter column and a synchronised list.
  - Cluster markers, fly-to on selection, and a details panel with ConnectorMatrix, tariff, reserve and navigate. The panel becomes a bottom sheet on mobile.
- **Active charging** (`/charging/:id`):
  - Phase timeline (connecting → charging → finishing → completed), a large EnergyRing and measured V/A/kW/kWh.
  - Estimated cost, live power chart, and stop with confirmation.
  - After a stop is sent, the screen says “pending” until StopTransaction confirms it. The receipt ticket shows the final price.
- **Energy Command Center** (`/admin`):
  - Network Pulse row, with power right now = Σ measured kW.
  - Network graph, incident feed and power distribution.
  - Date filters, revenue/energy chart, hourly load heat grid, active transactions and top stations.
- **Stations:** card or table view (persists in `vc-stations-view`).
- **Maintenance:** Kanban with priority stripes.
- **Reservations admin:** per-connector 24 h timeline with a “now” line.
- **OCPP monitor** (`/admin/ocpp`, admin only):
  - Live stream with pause, plus direction, type and text filters.
  - CALL ↔ reply pairing by unique id gives the processing time.
  - JSON syntax highlighting (token-based, never `innerHTML`) and copy.
  - idTags and keys are masked by the backend (`ocpp/PayloadRedactor.java`) before they reach any browser.

## 8. Map tiles

The default is OpenStreetMap standard tiles with the “© OpenStreetMap contributors” attribution.

- In dark mode the tiles are dimmed with `brightness/saturate` and never inverted.
- A provider with a native dark style can be configured at build time with `VITE_TILES_DARK`, `VITE_TILES_LIGHT` and `VITE_TILES_ATTRIBUTION`. Its host must then be added to `img-src` in `nginx/nginx.conf`.
- CARTO basemaps were tried first, but they now return “API key required” tiles without a key.

## 9. Photography

Nine stock photos from Unsplash, used under the [Unsplash Licence](https://unsplash.com/license) (free commercial use, no attribution required).

- **Self-hosted.** The photos are served from `frontend/public/photos/` as WebP in 800 px and 1600 px widths, so the CSP `img-src` stays unchanged. All nine total about 1.3 MB, and pages load only the photos they show.
- **Code.** Sources and authors are in `components/photo/photos.ts`. The `Photo`, `StationPhoto` and `IllustrationTag` components are in `components/photo/Photo.tsx`. The public footer credits each photographer anyway (`PhotoCredits`).
- **Where they appear:**
  - landing hero background;
  - driver and operator panels;
  - final call to action;
  - login and register photo panel (large screens only);
  - station details header and map station panel;
  - empty state of the customer cockpit;
  - 404 page.
- **Honesty.** Station photos carry an “Илюстрация / Illustration” tag with the hint “not a photo of this station”. The photo is picked steadily from the station id.
- **Legibility.** Background photos sit under gradient overlays in the theme's background colour, so text contrast holds in dark and light themes. Decorative photos have empty `alt`; meaningful ones have BG/EN alt text (`volt.photo.*`).

## 10. Known limitations

- `StationSummary` has no reservation data, so map markers cannot show a “reserved” state. Reservations are shown in the matrix (when supplied), the timeline and the tickets.
- The hourly heat grid covers 24 hours only, because the API aggregates by hour, not by weekday × hour.
- Drag-and-drop on the Kanban is pointer-only. The keyboard path is opening a card and changing its status in the dialog.
