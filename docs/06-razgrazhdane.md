# 6. Разгръщане

## 6.1. Docker Compose (препоръчително)

```bash
cp .env.example .env        # сменете паролите и тайните
docker compose up --build
```

| Услуга | Описание | Порт по подразбиране (`.env`) |
|--------|----------|-------------------------------|
| `nginx` | вход към системата: SPA + `/api` + `/ws` + `/ocpp` | `NGINX_PORT=80` |
| `frontend` | статичен build на React приложението | `FRONTEND_PORT=5173` |
| `backend` | Spring Boot API и OCPP CSMS | `BACKEND_PORT=8080` |
| `simulator` | OCPP симулатор (само вътрешна мрежа) | — |
| `postgres` | PostgreSQL 16 с volume `pgdata` | `POSTGRES_PORT=5432` |

Ако порт е зает, сменете съответната променлива в `.env` (напр. `NGINX_PORT=8088`).

Редът на стартиране се управлява с health checks: postgres → backend → simulator и frontend → nginx.

## 6.2. Диаграма

```mermaid
flowchart LR
    U[Потребител] -->|:NGINX_PORT| N[nginx]
    N -->|/| F[frontend]
    N -->|/api /ws /ocpp| B[backend]
    SIM[simulator] -->|ws://backend:8080/ocpp| B
    B --> P[(postgres)]
    B -->|http://simulator:9090| SIM
```

## 6.3. Профили

| Профил | Миграции | Демо акаунти | Симулатор панел |
|--------|----------|--------------|-----------------|
| `demo` | схема + демо данни | да (`DEMO_USER_PASSWORD`) | да |
| без профил / `prod` | само схема и справочни данни | не | не |

## 6.4. Локална разработка

- Backend: `scripts/dev-backend-restart.sh` компилира в Docker (не изисква локален JDK/Maven).
- Frontend: `cd frontend && npm install && npm run dev` (Vite на `:5173`, проксира `/api`, `/ws`, `/ocpp`
  към `VITE_BACKEND_URL`, по подразбиране `http://localhost:8080`; задайте друг адрес във
  `frontend/.env.development.local`).
- Симулатор: `cd simulator && npm install && CSMS_URL=ws://localhost:8080/ocpp SIM_STATION_PASSWORD=... npm start`.
