# 3. OCPP 1.6J интеграция и симулатор

## 3.1. Крайна точка

- URL: `ws(s)://<host>/ocpp/{chargePointId}`, подпротокол `ocpp1.6`.
- Удостоверяване: **OCPP Security Profile 1** — HTTP Basic, потребителското име трябва да съвпада с
  `chargePointId`, паролата се сравнява с BCrypt хеша на станцията. В производствена среда — само през
  TLS (`wss://`, Security Profile 2).
- Невалидни рамки → `CALLERROR` с `FormationViolation`; липсващи/невалидни полета →
  `PropertyConstraintViolation`; неподдържани действия → `NotImplemented`.

## 3.2. Поддържани съобщения

| Посока | Съобщения |
|--------|-----------|
| Станция → CSMS | BootNotification, Heartbeat, StatusNotification, Authorize, StartTransaction, StopTransaction, MeterValues, DataTransfer, DiagnosticsStatusNotification, FirmwareStatusNotification |
| CSMS → Станция | RemoteStartTransaction, RemoteStopTransaction, Reset (Soft/Hard), ChangeAvailability, UnlockConnector, TriggerMessage (BootNotification, Heartbeat, StatusNotification, MeterValues) |

Всяко входящо и изходящо съобщение се записва в `ocpp_messages`; командите — в `ocpp_commands`
със статус и отговор (видими в „Системни логове“ и в панела на станцията).

## 3.3. Поток на зарядна сесия

```mermaid
sequenceDiagram
    actor К as Клиент (браузър)
    participant B as Backend (CSMS)
    participant S as Станция / симулатор
    К->>B: POST /api/v1/sessions/start {connectorId, vehicleId, promo}
    B->>S: RemoteStartTransaction {idTag, connectorId}
    S-->>B: {status: Accepted}
    S->>B: StatusNotification Preparing
    S->>B: StartTransaction {meterStart, idTag}
    B-->>S: {transactionId, idTagInfo: Accepted}
    B--)К: WS session.started
    loop на всеки N секунди
        S->>B: MeterValues (Energy, Power, Voltage, Current, SoC)
        B--)К: WS session.updated
    end
    К->>B: POST /api/v1/sessions/{id}/stop
    B->>S: RemoteStopTransaction {transactionId}
    S->>B: StopTransaction {meterStop}
    B->>B: изчисляване на цена (моментна тарифа), плащане, фактура
    B--)К: WS session.completed
```

## 3.4. Комуникационен статус

```mermaid
stateDiagram-v2
    [*] --> OFFLINE
    OFFLINE --> ONLINE: WebSocket + BootNotification
    ONLINE --> ONLINE: Heartbeat / всяко съобщение
    ONLINE --> OFFLINE: затворена връзка
    ONLINE --> OFFLINE: 3 пропуснати heartbeat интервала (watchdog)
```

## 3.5. Симулатор

Отделен Node.js процес (`simulator/`), който отваря **истински** OCPP WebSocket връзки към backend-а
за станциите `VC-DEMO-001` … `VC-DEMO-047` (048–050 са оставени за ръчни тестове и интеграционните
тестове). Той:

- отговаря на командите на CSMS (RemoteStart/Stop, Reset, ChangeAvailability, UnlockConnector, TriggerMessage, ReserveNow/CancelReservation);
- изпраща `MeterValues` с физически правдоподобен профил на зареждане (крива на мощността според SoC);
- при `SIM_AUTO_SESSIONS=true` стартира и спира автоматични сесии с демо idTag-ове;
- има контролен HTTP канал (защитен с `SIMULATOR_CONTROL_TOKEN`), използван от
  **Simulation Control Panel** в админ панела: скорост (0.5×–20×), авто-сесии, сценарии
  `fault`, `recover`, `disconnect`, `reconnect`, `start-session`, `stop-session`.

Данните от симулатора минават през същия OCPP път като данни от реална станция — backend-ът не
знае, че източникът е симулатор. В интерфейса е показано известие, че демо средата използва симулатор.
