package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.voltconnect.config.AppProperties;
import com.voltconnect.session.ChargingSessionService;
import com.voltconnect.session.SessionDtos.MeterSample;
import com.voltconnect.station.ConnectorStatus;
import com.voltconnect.user.User;
import com.voltconnect.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

/** OCPP 1.6J: validates incoming CALL payloads and translates them to domain calls. */
@Component
@RequiredArgsConstructor
public class Ocpp16ProtocolHandler implements OcppProtocolHandler {
    private final ObjectMapper mapper;
    private final ChargePointService chargePoints;
    private final ChargingSessionService sessions;
    private final UserRepository users;
    private final AppProperties props;

    @Override
    public String subprotocol() {
        return "ocpp1.6";
    }

    @Override
    public JsonNode handleCall(ChargePointConnection conn, String action, JsonNode p) {
        Long stationId = conn.getStationId();
        return switch (action) {
            case "BootNotification" -> {
                chargePoints.onBoot(stationId, requireText(p, "chargePointVendor", 20), requireText(p, "chargePointModel", 20),
                        optText(p, "chargePointSerialNumber", 25), optText(p, "firmwareVersion", 50));
                yield obj().put("status", "Accepted").put("currentTime", Instant.now().toString())
                        .put("interval", props.ocpp().heartbeatIntervalSeconds());
            }
            case "Heartbeat" -> obj().put("currentTime", chargePoints.onHeartbeat(stationId).toString());
            case "StatusNotification" -> {
                int connectorId = requireInt(p, "connectorId", 0);
                ConnectorStatus status;
                try {
                    status = ConnectorStatus.fromOcpp16(requireText(p, "status", 20));
                } catch (IllegalArgumentException e) {
                    throw new OcppException(OcppError.PropertyConstraintViolation, "Unknown status");
                }
                requireText(p, "errorCode", 30);
                chargePoints.onStatus(stationId, connectorId, status, optText(p, "errorCode", 30), optText(p, "info", 50));
                yield obj();
            }
            case "Authorize" -> {
                String idTag = requireText(p, "idTag", 20);
                boolean ok = users.findByIdTag(idTag).map(User::isEnabled).orElse(false);
                yield obj().set("idTagInfo", obj().put("status", ok ? "Accepted" : "Invalid"));
            }
            case "StartTransaction" -> {
                int connectorId = requireInt(p, "connectorId", 1);
                String idTag = requireText(p, "idTag", 20);
                long meterStart = requireLong(p, "meterStart");
                Instant ts = requireTime(p, "timestamp");
                Integer reservationId = p.hasNonNull("reservationId") ? p.get("reservationId").asInt() : null;
                ChargingSessionService.StartResult r;
                try {
                    r = sessions.onStartTransaction(stationId, connectorId, idTag, meterStart, ts, reservationId);
                } catch (IllegalArgumentException e) {
                    throw new OcppException(OcppError.PropertyConstraintViolation, e.getMessage());
                }
                ObjectNode res = obj().put("transactionId", r.transactionId());
                res.set("idTagInfo", obj().put("status", r.idTagStatus()));
                yield res;
            }
            case "StopTransaction" -> {
                int txId = requireInt(p, "transactionId", Integer.MIN_VALUE);
                long meterStop = requireLong(p, "meterStop");
                Instant ts = requireTime(p, "timestamp");
                sessions.onStopTransaction(stationId, txId, meterStop, ts, optText(p, "reason", 30));
                yield p.hasNonNull("idTag") ? obj().set("idTagInfo", obj().put("status", "Accepted")) : obj();
            }
            case "MeterValues" -> {
                int connectorId = requireInt(p, "connectorId", 0);
                Integer txId = p.hasNonNull("transactionId") ? p.get("transactionId").asInt() : null;
                JsonNode values = p.get("meterValue");
                if (values == null || !values.isArray() || values.isEmpty()) {
                    throw new OcppException(OcppError.OccurenceConstraintViolation, "meterValue is required");
                }
                sessions.onMeterValues(stationId, connectorId, txId, parseMeterValues(values));
                yield obj();
            }
            case "DataTransfer" -> obj().put("status", "UnknownVendorId");
            case "DiagnosticsStatusNotification", "FirmwareStatusNotification" -> obj();
            default -> throw new OcppException(OcppError.NotImplemented, "Action " + action + " is not supported");
        };
    }

    List<MeterSample> parseMeterValues(JsonNode values) {
        List<MeterSample> out = new ArrayList<>();
        for (JsonNode mv : values) {
            Instant ts = requireTime(mv, "timestamp");
            Long energy = null;
            BigDecimal power = null, voltage = null, current = null;
            Integer soc = null;
            JsonNode sampled = mv.get("sampledValue");
            if (sampled == null || !sampled.isArray()) {
                throw new OcppException(OcppError.OccurenceConstraintViolation, "sampledValue is required");
            }
            for (JsonNode sv : sampled) {
                String measurand = sv.hasNonNull("measurand") ? sv.get("measurand").asText() : "Energy.Active.Import.Register";
                String unit = sv.hasNonNull("unit") ? sv.get("unit").asText() : null;
                BigDecimal v;
                try {
                    v = new BigDecimal(requireText(sv, "value", 64));
                } catch (NumberFormatException e) {
                    throw new OcppException(OcppError.TypeConstraintViolation, "value must be numeric");
                }
                switch (measurand) {
                    case "Energy.Active.Import.Register" ->
                            energy = ("kWh".equals(unit) ? v.multiply(BigDecimal.valueOf(1000)) : v).setScale(0, RoundingMode.HALF_UP).longValue();
                    case "Power.Active.Import" -> power = "kW".equals(unit) ? v.multiply(BigDecimal.valueOf(1000)) : v;
                    case "Voltage" -> voltage = v;
                    case "Current.Import" -> current = v;
                    case "SoC" -> soc = Math.max(0, Math.min(100, v.intValue()));
                    default -> { /* other measurands are ignored */ }
                }
            }
            out.add(new MeterSample(ts, energy, power, voltage, current, soc));
        }
        return out;
    }

    private ObjectNode obj() {
        return mapper.createObjectNode();
    }

    private static String requireText(JsonNode p, String field, int maxLen) {
        JsonNode n = p.get(field);
        if (n == null || n.isNull()) {
            throw new OcppException(OcppError.OccurenceConstraintViolation, field + " is required");
        }
        if (!n.isTextual()) {
            throw new OcppException(OcppError.TypeConstraintViolation, field + " must be a string");
        }
        if (n.asText().length() > maxLen) {
            throw new OcppException(OcppError.PropertyConstraintViolation, field + " is too long");
        }
        return n.asText();
    }

    private static String optText(JsonNode p, String field, int maxLen) {
        return p.hasNonNull(field) ? requireText(p, field, maxLen) : null;
    }

    private static int requireInt(JsonNode p, String field, int min) {
        JsonNode n = p.get(field);
        if (n == null || n.isNull()) {
            throw new OcppException(OcppError.OccurenceConstraintViolation, field + " is required");
        }
        if (!n.isInt()) {
            throw new OcppException(OcppError.TypeConstraintViolation, field + " must be an integer");
        }
        if (n.asInt() < min) {
            throw new OcppException(OcppError.PropertyConstraintViolation, field + " out of range");
        }
        return n.asInt();
    }

    private static long requireLong(JsonNode p, String field) {
        JsonNode n = p.get(field);
        if (n == null || !n.canConvertToLong() || !n.isIntegralNumber()) {
            throw new OcppException(OcppError.TypeConstraintViolation, field + " must be an integer");
        }
        return n.asLong();
    }

    private static Instant requireTime(JsonNode p, String field) {
        String text = requireText(p, field, 40);
        try {
            return Instant.parse(text);
        } catch (DateTimeParseException e) {
            throw new OcppException(OcppError.TypeConstraintViolation, field + " must be an ISO-8601 date-time");
        }
    }
}
