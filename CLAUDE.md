# VoltConnect – notes for AI assistants

Full-stack EV charging network management (diploma project). Modular monolith.

## Layout
- `backend/` – Java 21, Spring Boot 3.3.5, Maven. Packages under `com.voltconnect.*` are modules (auth, station, ocpp, session, reservation, tariff, payment, maintenance, analytics, realtime, …).
- `frontend/` – React 18 + TS + Vite + Tailwind. Pages in `src/pages/{public,auth,customer,admin,staff}`, i18n in `src/i18n/{bg,en}.ts` (BG is default; keep both in sync).
- `simulator/` – Node 20 OCPP 1.6J charge point simulator (real WebSocket clients).
- `nginx/` – gateway config; `docs/` – Bulgarian documentation; `database/` – DB notes.

## Rules
- Schema changes only via new Flyway migrations (`V3__…`); Hibernate runs with `ddl-auto: validate`.
- Connector status comes only from OCPP StatusNotification; communication status (ONLINE/OFFLINE) is separate.
- Never show estimated values as measured. Final cost only after StopTransaction.
- Authorization is enforced in the backend (roles + ownership checks); UI hiding is not security.
- No secrets in code: everything via env vars (`.env.example`). Demo accounts exist only in the `demo` profile.
- Keep files under 500 lines.

## Commands
- Backend tests (no local JDK needed): `docker run --rm -v "$PWD/backend":/app -v vc-m2:/root/.m2 -v /var/run/docker.sock:/var/run/docker.sock -w /app maven:3.9-eclipse-temurin-21 mvn -B test` (add `-Pno-docker` to skip Testcontainers ITs).
- Frontend: `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build`, `npx playwright test` (needs a running stack; `E2E_BASE_URL`).
- Simulator: `npm test`.
- Full stack: `docker compose up --build`.
