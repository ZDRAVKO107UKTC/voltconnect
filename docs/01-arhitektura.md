# 1. Архитектура на системата

VoltConnect е **модулен монолит**: едно Spring Boot приложение, разделено на ясно отграничени
пакети (модули) с собствени ентитети, услуги и контролери. Така се запазва простотата на внедряване
на монолита, без да се смесват отговорностите на отделните домейни.

## 1.1. Компоненти

```mermaid
flowchart LR
    subgraph Клиенти
        B[Браузър<br/>React SPA]
        CP[Зарядни станции<br/>OCPP 1.6J]
    end
    subgraph Docker Compose
        N[Nginx gateway<br/>:80]
        F[Frontend<br/>nginx + статичен build]
        A[Backend<br/>Spring Boot :8080]
        S[OCPP симулатор<br/>Node.js :9090]
        D[(PostgreSQL 16)]
    end
    B -- HTTPS /api, WSS /ws --> N
    CP -- WSS /ocpp/{id} --> N
    N --> F
    N --> A
    S -- WS /ocpp/{id} + Basic auth --> A
    A -- REST контролен канал<br/>(токен) --> S
    A --> D
```

| Компонент | Технологии | Отговорност |
|-----------|------------|-------------|
| Frontend | React 19, TypeScript, Vite, Tailwind, TanStack Query, React Hook Form + Zod, Recharts, Leaflet | Потребителски интерфейс за 4 роли, BG/EN, тъмна/светла тема |
| Backend | Java 25, Spring Boot 4.2, Spring Security, JPA, Flyway, WebSocket | REST API, JWT, OCPP 1.6J CSMS, бизнес логика, събития в реално време |
| Симулатор | Node.js 24, `ws` | Емулира до 50 зарядни станции като реални OCPP клиенти |
| База данни | PostgreSQL 16 | Данни, ограничения за цялост (exclusion constraint, частични уникални индекси) |
| Gateway | Nginx | Един произход за SPA, API, WebSocket и OCPP; защитни HTTP заглавия; rate limit |

## 1.2. Модули на backend

```mermaid
flowchart TB
    auth --> user
    auth --> security
    station --> ocpp
    ocpp --> session
    session --> tariff
    session --> payment
    reservation --> station
    maintenance --> station
    analytics --> session
    analytics --> payment
    realtime -.събития.-> station
    realtime -.събития.-> session
    notification --> user
    admin --> audit
```

| Пакет | Съдържание |
|-------|-----------|
| `auth`, `security` | Регистрация, вход, refresh токени с ротация, JWT филтър, rate limiting, CORS, заглавия |
| `user`, `vehicle` | Профили, роли, превозни средства, любими станции |
| `station` | Станции, конектори, оперативен и комуникационен статус, събития |
| `ocpp` | WebSocket крайна точка, парсване на рамки, обработка на съобщения, команди към станции, watchdog |
| `session` | Зарядни сесии, показания на измервателния уред |
| `reservation` | Резервации, проверка за застъпване, планировчик (напомняния, изтичане) |
| `tariff` | Тарифи, моментни снимки на тарифа, промо кодове, изчисляване на цена |
| `payment` | Демо плащания, фактури/касови бележки в PDF, възстановяване |
| `maintenance` | Kanban заявки за поддръжка, бележки, автоматични заявки при грешки |
| `analytics` | KPI, графики, CSV/PDF експорт |
| `realtime` | Браузърен WebSocket канал `/ws/events` (JWT удостоверяване) |
| `notification`, `audit`, `admin` | Известия, одитен дневник, системни настройки, контрол на симулатора |

## 1.3. Ключови архитектурни решения

1. **Статус на конектора ≠ комуникационен статус.** `connectors.status` идва само от OCPP
   `StatusNotification`; `charging_stations.comm_status` (ONLINE/OFFLINE) се управлява от
   WebSocket връзката и heartbeat watchdog-а. Офлайн станция запазва последния известен статус.
2. **Реални срещу изчислени стойности.** Енергия, мощност и SoC се показват само ако идват от
   `MeterValues`. Крайната цена се изчислява едва при `StopTransaction`; дотогава UI показва
   „прогнозна“ стойност с изрично обозначение.
3. **Моментна снимка на тарифата.** При старт на сесия тарифата се копира в `tariff_snapshots`,
   така че промяна на цените не засяга вече започнали сесии.
4. **Цялост на ниво база.** Застъпващи се резервации са невъзможни благодарение на
   `EXCLUDE USING gist`; една активна сесия на конектор — чрез частичен уникален индекс.
5. **Идемпотентност на OCPP.** Повторно получен `StopTransaction` не създава второ плащане;
   повтарящ се `Faulted` не създава втора заявка за поддръжка.
