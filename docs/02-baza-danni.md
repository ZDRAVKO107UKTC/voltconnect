# 2. База данни

PostgreSQL 16, схемата се управлява изцяло от **Flyway**:

| Миграция | Съдържание | Профил |
|----------|-----------|--------|
| `V1__initial_schema.sql` | 28 таблици, индекси, ограничения, последователности | всички |
| `V2__reference_data.sql` | роли, типове конектори, системни настройки | всички |
| `db/demo/V100__demo_data.sql` | демо данни (10 града, 50 станции, 100 потребители, 2000 сесии, …) | само `demo` |

Hibernate работи в режим `validate` — схемата никога не се променя от ORM-а.

## 2.1. ER диаграма (основни таблици)

```mermaid
erDiagram
    users ||--o{ user_roles : има
    roles ||--o{ user_roles : ""
    operators ||--o{ users : "служители"
    operators ||--o{ charging_stations : притежава
    users ||--o{ vehicles : има
    users ||--o{ favorite_stations : ""
    charging_stations ||--o{ favorite_stations : ""
    tariffs ||--o{ charging_stations : "ценоразпис"
    charging_stations ||--o{ connectors : има
    connector_types ||--o{ connectors : ""
    connectors ||--o{ reservations : ""
    users ||--o{ reservations : прави
    connectors ||--o{ charging_sessions : ""
    users ||--o{ charging_sessions : ""
    tariff_snapshots ||--o{ charging_sessions : "цена към момента"
    promo_codes ||--o{ charging_sessions : ""
    charging_sessions ||--o{ meter_readings : "MeterValues"
    charging_sessions ||--o| payments : ""
    payments ||--o| invoices : ""
    charging_stations ||--o{ maintenance_tickets : ""
    maintenance_tickets ||--o{ maintenance_logs : ""
    charging_stations ||--o{ ocpp_messages : ""
    charging_stations ||--o{ ocpp_commands : ""
    charging_stations ||--o{ station_events : ""
    users ||--o{ refresh_tokens : ""
    users ||--o{ notifications : ""
    users ||--o{ audit_logs : "извършител"
```

Други таблици: `password_reset_tokens`, `system_settings`, `contact_messages`.

## 2.2. Ограничения за цялост

| Механизъм | Цел |
|-----------|-----|
| `CONSTRAINT no_overlapping_reservations EXCLUDE USING gist (connector_id WITH =, tstzrange(start_time, end_time) WITH &&) WHERE (status IN ('PENDING','CONFIRMED','ACTIVE'))` | Две активни резервации за един конектор не могат да се застъпват дори при паралелни заявки |
| `uq_active_session_per_connector` (частичен уникален индекс, `status = 'ACTIVE'`) | Най-много една активна сесия на конектор |
| `uq_open_auto_ticket` | Една отворена автоматична заявка за поддръжка на (станция, конектор, код на грешка) |
| `ocpp_transaction_seq`, `invoice_number_seq` | Уникални OCPP transactionId и последователни номера на фактури |
| `CHECK` ограничения | неотрицателни цени и енергия, валидни статуси, `end_time > start_time` |

## 2.3. Пароли и тайни в базата

- Паролите се пазят като **BCrypt** хеш (`password_hash`).
- Refresh токените и токените за смяна на парола се пазят само като **SHA-256 хеш**.
- Паролите на зарядните станции (OCPP Basic auth) се пазят като BCrypt хеш.
