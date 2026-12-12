package com.voltconnect.ocpp;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class OcppMessageLogger {
    private static final int MAX_PAYLOAD = 10_000;
    private final OcppMessageLogRepository repository;

    public void log(Long stationId, String ocppId, String direction, int messageType, String uniqueId, String action, String payload) {
        try {
            OcppMessageLog m = new OcppMessageLog();
            m.setStationId(stationId);
            m.setOcppId(ocppId);
            m.setDirection(direction);
            m.setMessageType(switch (messageType) {
                case OcppFrame.CALL -> "CALL";
                case OcppFrame.CALL_RESULT -> "CALLRESULT";
                default -> "CALLERROR";
            });
            m.setUniqueId(uniqueId.length() > 64 ? uniqueId.substring(0, 64) : uniqueId);
            m.setAction(action);
            m.setPayload(payload.length() > MAX_PAYLOAD ? payload.substring(0, MAX_PAYLOAD) : payload);
            repository.save(m);
        } catch (RuntimeException e) {
            log.warn("Could not persist OCPP message {} from {}: {}", uniqueId, ocppId, e.getMessage());
        }
    }
}
