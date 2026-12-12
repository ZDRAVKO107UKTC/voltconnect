# VoltConnect

**Разработка на приложение за управление на мрежа от зарядни станции за електромобили.**

Пълностеково приложение: карта на станциите, резервации, зареждане с мониторинг в реално време
през OCPP 1.6J, тарифи и демо плащания, поддръжка (Kanban), анализи и отчети, администрация —
за четири роли (клиент, техник, оператор, администратор), на български (по подразбиране) и английски,
с тъмна и светла тема.

## Бърз старт

Изисквания: Docker Desktop / Docker Engine с Compose v2.

```bash
cp .env.example .env     # сменете паролите и тайните (JWT_SECRET: openssl rand -base64 48)
docker compose up --build
```

Отворете **http://localhost** (или `http://localhost:<NGINX_PORT>`). Първото стартиране изгражда
образите и зарежда демо данните (около 2–4 минути).

Портовете се задават в `.env`: `NGINX_PORT` (80), `FRONTEND_PORT` (5173), `BACKEND_PORT` (8080),
`POSTGRES_PORT` (5432). Ако някой е зает, сменете го и добавете новия адрес в `CORS_ALLOWED_ORIGINS`.

| Адрес | Какво |
|-------|-------|
| `http://localhost/` | Приложението |
| `http://localhost/api/swagger-ui.html` | OpenAPI / Swagger UI |
| `ws://localhost/ocpp/{chargePointId}` | OCPP 1.6J крайна точка за станции |

## Тестови акаунти (само профил `demo`)

Създават се **само** когато `SPRING_PROFILES_ACTIVE=demo`. Паролата е стойността на
`DEMO_USER_PASSWORD` от `.env` (в `.env.example`: `Demo1234!`). Паролата не е записана в кода.

| Роля | Имейл |
|------|-------|
| Администратор | `admin@voltconnect.demo` |
| Оператор | `operator@voltconnect.demo` |
| Техник | `technician@voltconnect.demo` |
| Клиент | `customer@voltconnect.demo` (и `customer9…customer100@voltconnect.demo`) |

Демо промо кодове: `VOLT10` (10 %) и `DEMO25` (25 %) — управляват се от „Тарифи“ в админ панела.

## Демо данни

10 български града, 50 станции, 150 конектора, 100 потребители, ~200 резервации, ~2000 исторически
сесии за 12 месеца, 30 заявки за поддръжка, 5 тарифи. Станции `VC-DEMO-001…047` се управляват от
OCPP симулатора; `048–050` остават свободни за ръчно свързване на станция или тестове.

> Демо средата използва **OCPP симулатор** — това е показано в интерфейса. Данните от него минават
> по същия OCPP път като от реална станция. Плащанията са демонстрационни, без реален доставчик.

## Технологии (фиксирани версии)

| Слой | |
|------|--|
| Frontend | React 18.3, TypeScript 5.6, Vite 5.4, Tailwind 3.4, React Router 6.28, TanStack Query 5.62, React Hook Form 7.54 + Zod 3.23, Recharts 2.13, Leaflet 1.9.4 + markercluster, i18next, Radix UI, Lucide |
| Backend | Java 21, Spring Boot 3.3.5 (Web, Security, Data JPA, Validation, WebSocket, Actuator), jjwt 0.12.6, Flyway, springdoc 2.6, OpenPDF 2.0.3 |
| База | PostgreSQL 16 |
| Симулатор | Node.js 20, ws 8.18 |
| Тестове | JUnit 5, Mockito, AssertJ, Testcontainers 1.21.4, Vitest 2.1, Testing Library, Playwright 1.49, node:test |
| Инфраструктура | Docker, Docker Compose, Nginx 1.27, GitHub Actions |

## Тестове

```bash
# Backend: unit + интеграционни (Testcontainers, изисква Docker). Без локален JDK:
docker run --rm -v "$PWD/backend":/app -v vc-m2:/root/.m2 -v /var/run/docker.sock:/var/run/docker.sock \
  -w /app maven:3.9-eclipse-temurin-21 mvn -B test
# само unit тестове: mvn -B test -Pno-docker

# Frontend
cd frontend && npm ci && npx tsc --noEmit -p . && npx vitest run && npm run build
# E2E (нужен е работещ стек и инсталиран Chromium/Chrome)
E2E_BASE_URL=http://localhost npx playwright test

# Симулатор
cd simulator && npm ci && npm test
```

Резултати от последното изпълнение: виж [TASKS.md](TASKS.md#резултати-от-тестовете).

## Разработка

- Backend без локален JDK: [scripts/dev-backend-restart.sh](scripts/dev-backend-restart.sh).
- Frontend: `cd frontend && npm install && npm run dev` → http://localhost:5173. Vite проксира `/api`,
  `/ws`, `/ocpp` към `VITE_BACKEND_URL` (по подразбиране `http://localhost:8080`); друг адрес се задава
  във `frontend/.env.development.local` (не се commit-ва).

## Документация

| | |
|--|--|
| [docs/01-arhitektura.md](docs/01-arhitektura.md) | Архитектура, модули, решения |
| [docs/02-baza-danni.md](docs/02-baza-danni.md) | База данни, ER диаграма, ограничения |
| [docs/03-ocpp.md](docs/03-ocpp.md) | OCPP 1.6J, поток на сесия, симулатор |
| [docs/04-roli-i-funkcii.md](docs/04-roli-i-funkcii.md) | Роли, страници, функционалности |
| [docs/05-testvane.md](docs/05-testvane.md) | Стратегия и обхват на тестовете |
| [docs/06-razgrazhdane.md](docs/06-razgrazhdane.md) | Docker, профили, локална разработка |
| [docs/07-sigurnost.md](docs/07-sigurnost.md) | Мерки за сигурност, производствена среда |

## Производствена среда

HTTPS/WSS в Nginx, `REFRESH_COOKIE_SECURE=true`, профил без `demo`, силни тайни, затворени портове на
базата и backend-а. Подробно: [docs/07-sigurnost.md](docs/07-sigurnost.md).

### Публикуване: Railway (backend) + Vercel (frontend)

Vercel хоства само статичния frontend. Backend-ът (Spring Boot), PostgreSQL и OCPP симулаторът
вървят в Railway. REST заявките минават през rewrite във `frontend/vercel.json` (същият произход, така
бисквитката за refresh остава first-party), а WebSocket връзката отива директно към Railway.

1. **Railway → New Project → Deploy from GitHub repo.** Добавете три услуги:
   - **Postgres** (Railway database).
   - **backend** – Root Directory `backend` (взема `backend/railway.json`). Променливи:
     `DB_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}`,
     `DB_USER=${{Postgres.PGUSER}}`, `DB_PASSWORD=${{Postgres.PGPASSWORD}}`, `SERVER_PORT=8080`,
     `SPRING_PROFILES_ACTIVE=demo`, `JWT_SECRET` (`openssl rand -base64 48`), `DEMO_USER_PASSWORD`
     (собствена, не стойността от `.env.example`), `DEMO_STATION_PASSWORD`, `SIMULATOR_CONTROL_TOKEN`,
     `SIMULATOR_URL=http://${{simulator.RAILWAY_PRIVATE_DOMAIN}}:9090`, `REFRESH_COOKIE_SECURE=true`,
     `CORS_ALLOWED_ORIGINS=https://<вашият-проект>.vercel.app`. Settings → Networking → Generate Domain (порт 8080).
   - **simulator** – Root Directory `simulator`. Променливи:
     `CSMS_URL=ws://${{backend.RAILWAY_PRIVATE_DOMAIN}}:8080/ocpp`, `SIM_STATION_PASSWORD=${{backend.DEMO_STATION_PASSWORD}}`,
     `SIMULATOR_CONTROL_TOKEN=${{backend.SIMULATOR_CONTROL_TOKEN}}`, `PORT=9090`
     (Railway проверява `/health` на порта от `PORT`; без него симулаторът не минава проверката и бива спрян).
2. **Vercel → проектът с Root Directory `frontend`.** Сложете Railway домейна в `frontend/vercel.json`
   и задайте `VITE_WS_URL=wss://<backend-домейн>.up.railway.app`.

Демо профилът е публичен, когато сайтът е публичен: всеки с паролата влиза като администратор на
симулираната мрежа. Затова паролата на демо акаунтите в публикувана среда е собствена.
