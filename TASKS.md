# VoltConnect – задачи по фази

Отметнато е само това, което е изградено **и** проверено (компилация, тестове или ръчна проверка в браузър).

## Фаза 1 – Структура и инфраструктура
- [x] Монорепо: `backend/`, `frontend/`, `simulator/`, `nginx/`, `database/`, `docs/`, `scripts/`
- [x] `.env.example`, `.gitignore`, без тайни в кода
- [x] Dockerfile за backend, frontend и симулатор; Nginx gateway; `docker-compose.yml` с health checks и конфигурируеми портове

## Фаза 2 – База данни
- [x] Flyway миграции: 28 таблици, индекси, CHECK ограничения
- [x] Exclusion constraint срещу застъпващи се резервации; частични уникални индекси
- [x] Демо данни (профил `demo`): 10 града, 50 станции, 150 конектора, 100 потребители, ~200 резервации, 2000 сесии, 30 заявки, 5 тарифи, 12 месеца финанси

## Фаза 3 – Сигурност и удостоверяване
- [x] Регистрация, вход, забравена/смяна на парола, BCrypt
- [x] JWT access токени, refresh токени с ротация и откриване на повторна употреба
- [x] Роли и проверка на собственост в backend-а; rate limiting; CORS; CSRF защита на refresh; защитни заглавия; одитен дневник

## Фаза 4 – Станции и карта
- [x] CRUD на станции и конектори, оперативен и комуникационен статус
- [x] Карта с Leaflet/OSM, групиране, цветни маркери, филтри, „близо до мен“, popup, детайли на станция, любими

## Фаза 5 – OCPP 1.6J CSMS
- [x] WebSocket крайна точка с Basic auth, парсване на рамки, CALLERROR
- [x] BootNotification, Heartbeat, StatusNotification, Authorize, Start/StopTransaction, MeterValues и др.
- [x] Команди: RemoteStart/Stop, Reset (Soft/Hard), ChangeAvailability, UnlockConnector, TriggerMessage; журнал на съобщенията и командите; ръчните команди се записват в одитния дневник
- [x] Heartbeat watchdog (OFFLINE след 3 пропуснати интервала)

## Фаза 6 – Симулатор
- [x] 47 симулирани станции като реални OCPP клиенти, физичен модел на зареждане
- [x] Контролен канал и Simulation Control Panel: скорост, авто-сесии, сценарии fault/recover/disconnect/reconnect/start/stop

## Фаза 7 – Резервации и зареждане
- [x] Резервации с времева линия, проверка за конфликт, напомняне, изтичане
- [x] Старт/стоп на зареждане от приложението, мониторинг на живо (WebSocket), графика на мощността, SoC и ETA само при реални данни
- [x] История на зарежданията

## Фаза 8 – Тарифи и плащания
- [x] Тарифи (kWh, минута, старт, престой, нощна), моментни снимки, промо кодове
- [x] Демо плащания, касова бележка в PDF с кирилица, възстановяване от администратор

## Фаза 9 – Поддръжка
- [x] Kanban табло с drag-and-drop, бележки, автоматични заявки при `Faulted`

## Фаза 10 – Администрация и анализи
- [x] Табло с KPI и графики, анализи с филтри, отчети (бруто/нето/ДДС), CSV/PDF експорт
- [x] Потребители и роли, тарифи, системни логове (одит/OCPP/контакти), системни настройки

## Фаза 11 – Интерфейс
- [x] 28 страници, BG (по подразбиране) и EN, тъмна/светла тема, адаптивен дизайн, зададената цветова палитра
- [x] Известия в реално време

## Фаза 12 – Тестове, CI и документация
- [x] Backend unit тестове (JUnit 5)
- [x] Backend интеграционни тестове (Testcontainers + PostgreSQL)
- [x] Frontend unit тестове (Vitest)
- [x] E2E тестове (Playwright)
- [x] Тестове на симулатора (node:test)
- [x] GitHub Actions workflow (`.github/workflows/ci.yml`) — създаден; **не е изпълняван** в GitHub (проектът не е публикуван)
- [x] README, CLAUDE.md, документация на български с Mermaid диаграми (`docs/`)
- [x] `docker compose up --build` – всички 5 услуги healthy, E2E тестовете минават през Nginx

## Резултати от тестовете

Изпълнени локално на 2026-12-10/11 (Windows 11, Docker Engine 29.1). Frontend редовете са повторени след преработката на UI/UX (2026-12-11):

| Пакет | Резултат |
|-------|----------|
| Backend unit (`PricingServiceTest`, `JwtServiceTest`, `OcppFrameTest`) | 18 / 18 ✔ |
| Backend интеграционни (`AuthAndAuthorizationIT`, `ReservationConcurrencyIT`, `OcppFlowIT`) | 11 / 11 ✔ |
| Frontend `tsc --noEmit` | без грешки ✔ |
| Frontend Vitest | 22 / 22 ✔ |
| Frontend `vite build` | успешен ✔ |
| Playwright E2E (срещу dev стек: Vite + backend + симулатор) | 7 / 7 ✔ (преди преработката на UI; не е повторен) |
| Playwright E2E (срещу `docker compose up --build`, през Nginx, `PW_CHANNEL=chrome`) | 7 / 7 ✔ |
| Симулатор (node:test) | 6 / 6 ✔ |
| Ръчна проверка на UI: светла/тъмна тема, 1440×900 и 375×812 без хоризонтален скрол, мобилно меню (Esc затваря) | ✔ |
| Ръчна проверка: PDF касова бележка (кирилица, DejaVu Sans), UnlockConnector/TriggerMessage от техник през симулатора, одитен запис | ✔ |

## Известни ограничения
- Плащанията са демонстрационни (без реален платежен доставчик); имейлите (напр. смяна на парола) не се изпращат — връзката се записва в лога на backend-а в демо профила.
- OCPP 1.6J Security Profile 1 (Basic auth); за производство е нужен TLS (Profile 2) в Nginx.
- Поддържа се само OCPP 1.6J (не 2.0.1); не са реализирани firmware/diagnostics команди и Smart Charging.
