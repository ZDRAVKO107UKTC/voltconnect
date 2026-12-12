package com.voltconnect.station;

import com.voltconnect.tariff.TariffController.TariffDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;

public final class StationDtos {
    private StationDtos() {}

    public record ConnectorDto(Long id, int connectorNumber, String typeCode, String typeName, String currentType,
                               BigDecimal maxPowerKw, ConnectorStatus status, String errorCode, Instant statusUpdatedAt) {}

    public record StationSummaryDto(Long id, String code, String name, String city, String address, BigDecimal latitude,
                                    BigDecimal longitude, BigDecimal maxPowerKw, String openingHours, CommStatus commStatus,
                                    OperationalStatus operationalStatus, MarkerStatus markerStatus, BigDecimal pricePerKwh,
                                    String currency, int connectorsTotal, int connectorsAvailable, Set<String> connectorTypes,
                                    String operatorName, boolean demo, Double distanceKm) {}

    public record StationDetailDto(Long id, String code, String name, String manufacturer, String model, String serialNumber,
                                   String ocppId, String firmwareVersion, String country, String city, String address,
                                   BigDecimal latitude, BigDecimal longitude, BigDecimal maxPowerKw, String openingHours,
                                   Long operatorId, String operatorName, TariffDto tariff, String imageUrl, String description,
                                   CommStatus commStatus, OperationalStatus operationalStatus, MarkerStatus markerStatus,
                                   Instant lastHeartbeatAt, Set<String> supportedFeatures, boolean isPublic, boolean demo,
                                   List<ConnectorDto> connectors, boolean favorite, boolean canManage) {}

    public record ConnectorRequest(@Min(1) @Max(20) int connectorNumber, @NotBlank String typeCode,
                                   @NotNull @DecimalMin("1") @DecimalMax("1000") BigDecimal maxPowerKw) {}

    public record StationRequest(
            @NotBlank @Size(max = 32) @Pattern(regexp = "^[A-Za-z0-9_-]+$") String code,
            @NotBlank @Size(max = 160) String name,
            @Size(max = 80) String manufacturer, @Size(max = 80) String model, @Size(max = 64) String serialNumber,
            @NotBlank @Size(max = 48) @Pattern(regexp = "^[A-Za-z0-9_.-]+$") String ocppId,
            @Size(max = 48) String firmwareVersion,
            @NotBlank @Size(min = 2, max = 2) String country, @NotBlank @Size(max = 80) String city,
            @NotBlank @Size(max = 200) String address,
            @NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
            @NotNull @DecimalMin("1") @DecimalMax("2000") BigDecimal maxPowerKw,
            @NotBlank @Size(max = 80) String openingHours,
            Long operatorId, @NotNull Long tariffId,
            @Size(max = 300) @Pattern(regexp = "^(https?://.*)?$", message = "Невалиден URL") String imageUrl,
            @Size(max = 2000) String description,
            @Size(max = 300) String supportedFeatures,
            boolean isPublic,
            @Size(min = 8, max = 72) String ocppPassword,
            @Valid List<ConnectorRequest> connectors) {}

    public record OperationalStatusRequest(@NotNull OperationalStatus status) {}

    public record StationEventDto(Long id, Long connectorId, String eventType, String details, Instant createdAt) {}

    public record MapFilter(String q, String city, String connectorType, BigDecimal minPowerKw, BigDecimal maxPricePerKwh,
                            boolean onlyAvailable, Double lat, Double lng, Double radiusKm) {}
}
