package com.voltconnect.session;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class SessionDtos {
    private SessionDtos() {}

    public record StartSessionRequest(@NotNull Long connectorId, Long vehicleId, @Size(max = 32) String promoCode) {}

    public record CommandResponse(String status, String message) {}

    /**
     * Live or historical session. "estimatedCost" is computed from the measured energy so far and is labelled
     * as an estimate in the UI; "totalCost" is only set after the session is finished. "simulated" marks data
     * that comes from the demo OCPP simulator rather than a physical charge point.
     */
    public record SessionDto(Long id, Integer transactionId, SessionStatus status, Long stationId, String stationName, String city,
                             Long connectorId, int connectorNumber, String connectorType, Instant startTime, Instant endTime,
                             long durationSeconds, BigDecimal energyKwh, BigDecimal currentPowerKw, BigDecimal voltageV,
                             BigDecimal currentA, Integer socPercent, BigDecimal estimatedCost, BigDecimal totalCost,
                             BigDecimal discountAmount, String currency, String tariffName, BigDecimal pricePerKwh, String stopReason,
                             String startSource, Long userId, Long vehicleId, boolean simulated) {}

    public record ReadingDto(Instant readAt, Long energyWh, BigDecimal powerKw, BigDecimal voltageV, BigDecimal currentA, Integer socPercent) {}

    public record SessionDetailDto(SessionDto session, List<ReadingDto> readings) {}

    /** One OCPP SampledValue already normalised to SI units. */
    public record MeterSample(Instant timestamp, Long energyWh, BigDecimal powerW, BigDecimal voltageV, BigDecimal currentA, Integer soc) {}
}
