-- VoltConnect initial schema. All timestamps are stored as TIMESTAMPTZ (UTC).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE roles (
    id   SMALLSERIAL PRIMARY KEY,
    name VARCHAR(32) NOT NULL UNIQUE CHECK (name IN ('CUSTOMER','OPERATOR','TECHNICIAN','ADMIN'))
);

CREATE TABLE operators (
    id             BIGSERIAL PRIMARY KEY,
    name           VARCHAR(160) NOT NULL UNIQUE,
    company_number VARCHAR(32),
    email          VARCHAR(160),
    phone          VARCHAR(32),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(100),
    first_name    VARCHAR(80)  NOT NULL,
    last_name     VARCHAR(80)  NOT NULL,
    phone         VARCHAR(32),
    locale        VARCHAR(5)   NOT NULL DEFAULT 'bg' CHECK (locale IN ('bg','en')),
    id_tag        VARCHAR(20)  NOT NULL UNIQUE,
    operator_id   BIGINT REFERENCES operators(id),
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    is_demo       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version       BIGINT       NOT NULL DEFAULT 0
);
CREATE INDEX idx_users_operator ON users(operator_id);

CREATE TABLE user_roles (
    user_id BIGINT   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id SMALLINT NOT NULL REFERENCES roles(id),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE connector_types (
    id           SMALLSERIAL PRIMARY KEY,
    code         VARCHAR(16) NOT NULL UNIQUE,
    name         VARCHAR(40) NOT NULL,
    current_type VARCHAR(2)  NOT NULL CHECK (current_type IN ('AC','DC'))
);

CREATE TABLE vehicles (
    id                   BIGSERIAL PRIMARY KEY,
    user_id              BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    make                 VARCHAR(60) NOT NULL,
    model                VARCHAR(60) NOT NULL,
    license_plate        VARCHAR(16),
    battery_capacity_kwh NUMERIC(6,2) CHECK (battery_capacity_kwh > 0),
    connector_type_id    SMALLINT REFERENCES connector_types(id),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_vehicles_user ON vehicles(user_id);

CREATE TABLE tariffs (
    id                     BIGSERIAL PRIMARY KEY,
    name                   VARCHAR(80)   NOT NULL UNIQUE,
    currency               VARCHAR(3)    NOT NULL DEFAULT 'EUR',
    price_per_kwh          NUMERIC(10,4) NOT NULL CHECK (price_per_kwh >= 0),
    price_per_minute       NUMERIC(10,4) NOT NULL DEFAULT 0 CHECK (price_per_minute >= 0),
    start_fee              NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (start_fee >= 0),
    idle_fee_per_minute    NUMERIC(10,4) NOT NULL DEFAULT 0 CHECK (idle_fee_per_minute >= 0),
    idle_grace_minutes     INT           NOT NULL DEFAULT 10 CHECK (idle_grace_minutes >= 0),
    night_price_per_kwh    NUMERIC(10,4) CHECK (night_price_per_kwh >= 0),
    night_start            TIME,
    night_end              TIME,
    active                 BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    version                BIGINT        NOT NULL DEFAULT 0,
    CHECK ((night_price_per_kwh IS NULL) = (night_start IS NULL) AND (night_start IS NULL) = (night_end IS NULL))
);

-- Immutable copy of a tariff applied to a charging session (price history stays correct).
CREATE TABLE tariff_snapshots (
    id                  BIGSERIAL PRIMARY KEY,
    tariff_id           BIGINT REFERENCES tariffs(id),
    name                VARCHAR(80)   NOT NULL,
    currency            VARCHAR(3)    NOT NULL,
    price_per_kwh       NUMERIC(10,4) NOT NULL,
    price_per_minute    NUMERIC(10,4) NOT NULL,
    start_fee           NUMERIC(10,2) NOT NULL,
    idle_fee_per_minute NUMERIC(10,4) NOT NULL,
    idle_grace_minutes  INT           NOT NULL,
    night_price_per_kwh NUMERIC(10,4),
    night_start         TIME,
    night_end           TIME,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE promo_codes (
    id               BIGSERIAL PRIMARY KEY,
    code             VARCHAR(32)  NOT NULL UNIQUE,
    discount_percent NUMERIC(5,2) NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 100),
    valid_from       TIMESTAMPTZ  NOT NULL,
    valid_to         TIMESTAMPTZ  NOT NULL,
    max_uses         INT,
    used_count       INT          NOT NULL DEFAULT 0,
    active           BOOLEAN      NOT NULL DEFAULT TRUE,
    CHECK (valid_to > valid_from)
);

CREATE TABLE charging_stations (
    id                 BIGSERIAL PRIMARY KEY,
    code               VARCHAR(32)   NOT NULL UNIQUE,
    name               VARCHAR(160)  NOT NULL,
    manufacturer       VARCHAR(80),
    model              VARCHAR(80),
    serial_number      VARCHAR(64),
    ocpp_id            VARCHAR(48)   NOT NULL UNIQUE,
    ocpp_password_hash VARCHAR(100),
    firmware_version   VARCHAR(48),
    country            VARCHAR(2)    NOT NULL DEFAULT 'BG',
    city               VARCHAR(80)   NOT NULL,
    address            VARCHAR(200)  NOT NULL,
    latitude           NUMERIC(9,6)  NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude          NUMERIC(9,6)  NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    max_power_kw       NUMERIC(7,2)  NOT NULL CHECK (max_power_kw > 0),
    opening_hours      VARCHAR(80)   NOT NULL DEFAULT '24/7',
    operator_id        BIGINT REFERENCES operators(id),
    tariff_id          BIGINT REFERENCES tariffs(id),
    image_url          VARCHAR(300),
    description        TEXT,
    comm_status        VARCHAR(16)   NOT NULL DEFAULT 'NEVER_CONNECTED' CHECK (comm_status IN ('ONLINE','OFFLINE','NEVER_CONNECTED')),
    operational_status VARCHAR(16)   NOT NULL DEFAULT 'ACTIVE' CHECK (operational_status IN ('ACTIVE','MAINTENANCE','INACTIVE')),
    last_heartbeat_at  TIMESTAMPTZ,
    supported_features VARCHAR(300)  NOT NULL DEFAULT 'Core,RemoteTrigger,Reservation',
    is_public          BOOLEAN       NOT NULL DEFAULT TRUE,
    is_demo            BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    version            BIGINT        NOT NULL DEFAULT 0
);
CREATE INDEX idx_stations_city ON charging_stations(city);
CREATE INDEX idx_stations_operator ON charging_stations(operator_id);

CREATE TABLE connectors (
    id                BIGSERIAL PRIMARY KEY,
    station_id        BIGINT       NOT NULL REFERENCES charging_stations(id) ON DELETE CASCADE,
    connector_number  INT          NOT NULL CHECK (connector_number > 0),
    connector_type_id SMALLINT     NOT NULL REFERENCES connector_types(id),
    max_power_kw      NUMERIC(7,2) NOT NULL CHECK (max_power_kw > 0),
    status            VARCHAR(16)  NOT NULL DEFAULT 'OFFLINE' CHECK (status IN
                      ('AVAILABLE','PREPARING','CHARGING','RESERVED','SUSPENDED','FINISHING','FAULTED','UNAVAILABLE','OFFLINE')),
    error_code        VARCHAR(48),
    status_updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version           BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (station_id, connector_number)
);
CREATE INDEX idx_connectors_status ON connectors(status);

CREATE TABLE reservations (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT      NOT NULL REFERENCES users(id),
    connector_id        BIGINT      NOT NULL REFERENCES connectors(id),
    vehicle_id          BIGINT      REFERENCES vehicles(id) ON DELETE SET NULL,
    start_time          TIMESTAMPTZ NOT NULL,
    end_time            TIMESTAMPTZ NOT NULL,
    status              VARCHAR(16) NOT NULL CHECK (status IN ('CONFIRMED','ACTIVE','COMPLETED','CANCELLED','EXPIRED')),
    reminder_sent       BOOLEAN     NOT NULL DEFAULT FALSE,
    ocpp_sent           BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at        TIMESTAMPTZ,
    version             BIGINT      NOT NULL DEFAULT 0,
    CHECK (end_time > start_time),
    -- The database itself rejects overlapping active reservations for the same connector.
    CONSTRAINT no_overlapping_reservations EXCLUDE USING gist (
        connector_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&
    ) WHERE (status IN ('CONFIRMED','ACTIVE'))
);
CREATE INDEX idx_reservations_user ON reservations(user_id);
CREATE INDEX idx_reservations_status_start ON reservations(status, start_time);

CREATE TABLE charging_sessions (
    id                 BIGSERIAL PRIMARY KEY,
    transaction_id     INT          NOT NULL UNIQUE,
    user_id            BIGINT       REFERENCES users(id),
    vehicle_id         BIGINT       REFERENCES vehicles(id) ON DELETE SET NULL,
    station_id         BIGINT       NOT NULL REFERENCES charging_stations(id),
    connector_id       BIGINT       NOT NULL REFERENCES connectors(id),
    reservation_id     BIGINT       REFERENCES reservations(id),
    id_tag             VARCHAR(20)  NOT NULL,
    start_time         TIMESTAMPTZ  NOT NULL,
    end_time           TIMESTAMPTZ,
    meter_start_wh     BIGINT       NOT NULL CHECK (meter_start_wh >= 0),
    meter_stop_wh      BIGINT,
    energy_kwh         NUMERIC(10,3) NOT NULL DEFAULT 0,
    current_power_kw   NUMERIC(8,2),
    voltage_v          NUMERIC(7,1),
    current_a          NUMERIC(7,1),
    soc_percent        INT CHECK (soc_percent BETWEEN 0 AND 100),
    last_charging_at   TIMESTAMPTZ,
    tariff_snapshot_id BIGINT       REFERENCES tariff_snapshots(id),
    promo_code_id      BIGINT       REFERENCES promo_codes(id),
    discount_amount    NUMERIC(10,2) NOT NULL DEFAULT 0,
    total_cost         NUMERIC(10,2),
    status             VARCHAR(16)  NOT NULL CHECK (status IN ('ACTIVE','COMPLETED','FAILED')),
    stop_reason        VARCHAR(32),
    start_source       VARCHAR(16)  NOT NULL DEFAULT 'APP' CHECK (start_source IN ('APP','RFID','REMOTE')),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version            BIGINT       NOT NULL DEFAULT 0,
    CHECK (meter_stop_wh IS NULL OR meter_stop_wh >= meter_start_wh),
    CHECK (end_time IS NULL OR end_time >= start_time)
);
CREATE SEQUENCE ocpp_transaction_seq START 100000;
CREATE INDEX idx_sessions_user_start ON charging_sessions(user_id, start_time DESC);
CREATE INDEX idx_sessions_station_start ON charging_sessions(station_id, start_time DESC);
CREATE INDEX idx_sessions_status ON charging_sessions(status);
-- At most one active session per connector.
CREATE UNIQUE INDEX uq_active_session_per_connector ON charging_sessions(connector_id) WHERE status = 'ACTIVE';

CREATE TABLE meter_readings (
    id         BIGSERIAL PRIMARY KEY,
    session_id BIGINT      NOT NULL REFERENCES charging_sessions(id) ON DELETE CASCADE,
    read_at    TIMESTAMPTZ NOT NULL,
    energy_wh  BIGINT,
    power_w    NUMERIC(10,1),
    voltage_v  NUMERIC(7,1),
    current_a  NUMERIC(7,1),
    soc_percent INT
);
CREATE INDEX idx_meter_readings_session ON meter_readings(session_id, read_at);

CREATE TABLE payments (
    id           BIGSERIAL PRIMARY KEY,
    session_id   BIGINT        NOT NULL UNIQUE REFERENCES charging_sessions(id),
    user_id      BIGINT        NOT NULL REFERENCES users(id),
    amount       NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    currency     VARCHAR(3)    NOT NULL DEFAULT 'EUR',
    status       VARCHAR(16)   NOT NULL CHECK (status IN ('PENDING','SUCCEEDED','FAILED','REFUNDED')),
    provider     VARCHAR(16)   NOT NULL DEFAULT 'DEMO' CHECK (provider IN ('DEMO','STRIPE')),
    provider_ref VARCHAR(80),
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_payments_user ON payments(user_id, created_at DESC);
CREATE INDEX idx_payments_created ON payments(created_at);

CREATE TABLE invoices (
    id             BIGSERIAL PRIMARY KEY,
    payment_id     BIGINT        NOT NULL UNIQUE REFERENCES payments(id),
    invoice_number VARCHAR(24)   NOT NULL UNIQUE,
    net_amount     NUMERIC(10,2) NOT NULL,
    vat_amount     NUMERIC(10,2) NOT NULL,
    total_amount   NUMERIC(10,2) NOT NULL,
    issued_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE SEQUENCE invoice_number_seq START 1;

CREATE TABLE notifications (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(32)  NOT NULL,
    title      VARCHAR(160) NOT NULL,
    message    VARCHAR(600) NOT NULL,
    link       VARCHAR(200),
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE favorite_stations (
    user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    station_id BIGINT      NOT NULL REFERENCES charging_stations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, station_id)
);

CREATE TABLE maintenance_tickets (
    id             BIGSERIAL PRIMARY KEY,
    station_id     BIGINT       NOT NULL REFERENCES charging_stations(id),
    connector_id   BIGINT       REFERENCES connectors(id),
    title          VARCHAR(160) NOT NULL,
    description    TEXT         NOT NULL,
    error_code     VARCHAR(48),
    priority       VARCHAR(16)  NOT NULL CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    status         VARCHAR(16)  NOT NULL CHECK (status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED')),
    assigned_to    BIGINT       REFERENCES users(id),
    created_by     BIGINT       REFERENCES users(id),
    auto_generated BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    resolved_at    TIMESTAMPTZ,
    version        BIGINT       NOT NULL DEFAULT 0
);
CREATE INDEX idx_tickets_status ON maintenance_tickets(status);
-- No duplicate open tickets for the same automatically detected problem.
CREATE UNIQUE INDEX uq_open_auto_ticket ON maintenance_tickets(station_id, COALESCE(connector_id, 0), error_code)
    WHERE status <> 'RESOLVED' AND auto_generated;

CREATE TABLE maintenance_logs (
    id          BIGSERIAL PRIMARY KEY,
    ticket_id   BIGINT       NOT NULL REFERENCES maintenance_tickets(id) ON DELETE CASCADE,
    author_id   BIGINT       REFERENCES users(id),
    note        VARCHAR(2000) NOT NULL,
    status_from VARCHAR(16),
    status_to   VARCHAR(16),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_maintenance_logs_ticket ON maintenance_logs(ticket_id, created_at);

CREATE TABLE ocpp_messages (
    id           BIGSERIAL PRIMARY KEY,
    station_id   BIGINT       REFERENCES charging_stations(id) ON DELETE CASCADE,
    ocpp_id      VARCHAR(48)  NOT NULL,
    direction    VARCHAR(3)   NOT NULL CHECK (direction IN ('IN','OUT')),
    message_type VARCHAR(12)  NOT NULL CHECK (message_type IN ('CALL','CALLRESULT','CALLERROR')),
    unique_id    VARCHAR(64)  NOT NULL,
    action       VARCHAR(48),
    payload      TEXT         NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_ocpp_messages_station ON ocpp_messages(station_id, created_at DESC);

-- Outgoing commands (central system -> charge point) with their outcome.
CREATE TABLE ocpp_commands (
    id           BIGSERIAL PRIMARY KEY,
    station_id   BIGINT       NOT NULL REFERENCES charging_stations(id) ON DELETE CASCADE,
    unique_id    VARCHAR(64)  NOT NULL UNIQUE,
    action       VARCHAR(48)  NOT NULL,
    request      TEXT         NOT NULL,
    response     TEXT,
    status       VARCHAR(16)  NOT NULL CHECK (status IN ('PENDING','ACCEPTED','REJECTED','TIMEOUT','ERROR')),
    requested_by BIGINT       REFERENCES users(id),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    responded_at TIMESTAMPTZ
);
CREATE INDEX idx_ocpp_commands_station ON ocpp_commands(station_id, created_at DESC);

CREATE TABLE station_events (
    id           BIGSERIAL PRIMARY KEY,
    station_id   BIGINT      NOT NULL REFERENCES charging_stations(id) ON DELETE CASCADE,
    connector_id BIGINT      REFERENCES connectors(id) ON DELETE CASCADE,
    event_type   VARCHAR(32) NOT NULL,
    details      VARCHAR(600),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_station_events_station ON station_events(station_id, created_at DESC);
CREATE INDEX idx_station_events_type_created ON station_events(event_type, created_at);

CREATE TABLE audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       REFERENCES users(id) ON DELETE SET NULL,
    user_email  VARCHAR(160),
    action      VARCHAR(48)  NOT NULL,
    entity_type VARCHAR(48),
    entity_id   VARCHAR(48),
    details     VARCHAR(1000),
    ip_address  VARCHAR(45),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

CREATE TABLE refresh_tokens (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64)    NOT NULL UNIQUE,
    family_id   UUID        NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens(family_id);

CREATE TABLE password_reset_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64)    NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE system_settings (
    key         VARCHAR(64)  PRIMARY KEY,
    value       VARCHAR(500) NOT NULL,
    description VARCHAR(300),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE contact_messages (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    email      VARCHAR(160) NOT NULL,
    subject    VARCHAR(160) NOT NULL,
    message    VARCHAR(4000) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
