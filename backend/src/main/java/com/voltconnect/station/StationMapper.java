package com.voltconnect.station;

import com.voltconnect.station.StationDtos.*;
import com.voltconnect.tariff.TariffController;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;

public final class StationMapper {
    private StationMapper() {}

    public static ConnectorDto toDto(Connector c) {
        return new ConnectorDto(c.getId(), c.getConnectorNumber(), c.getConnectorType().getCode(), c.getConnectorType().getName(),
                c.getConnectorType().getCurrentType(), c.getMaxPowerKw(), c.getStatus(), c.getErrorCode(), c.getStatusUpdatedAt());
    }

    /** Aggregated colour for the map marker; communication status takes precedence over connector states. */
    public static MarkerStatus markerStatus(ChargingStation s) {
        if (!s.isOnline() || s.getOperationalStatus() == OperationalStatus.INACTIVE) {
            return MarkerStatus.OFFLINE;
        }
        List<Connector> cs = s.getConnectors();
        long usable = cs.stream().filter(c -> c.getStatus().isUsable()).count();
        if (s.getOperationalStatus() == OperationalStatus.MAINTENANCE || usable == 0) {
            return MarkerStatus.FAULTED;
        }
        long available = cs.stream().filter(c -> c.getStatus() == ConnectorStatus.AVAILABLE).count();
        if (available == 0) {
            return MarkerStatus.OCCUPIED;
        }
        return available * 2 >= usable ? MarkerStatus.AVAILABLE : MarkerStatus.LIMITED;
    }

    public static int availableCount(ChargingStation s) {
        if (!s.isOnline() || s.getOperationalStatus() != OperationalStatus.ACTIVE) {
            return 0;
        }
        return (int) s.getConnectors().stream().filter(c -> c.getStatus() == ConnectorStatus.AVAILABLE).count();
    }

    public static StationSummaryDto toSummary(ChargingStation s, Double distanceKm) {
        Set<String> types = new TreeSet<>();
        s.getConnectors().forEach(c -> types.add(c.getConnectorType().getCode()));
        return new StationSummaryDto(s.getId(), s.getCode(), s.getName(), s.getCity(), s.getAddress(), s.getLatitude(),
                s.getLongitude(), s.getMaxPowerKw(), s.getOpeningHours(), s.getCommStatus(), s.getOperationalStatus(),
                markerStatus(s), s.getTariff() == null ? null : s.getTariff().getPricePerKwh(),
                s.getTariff() == null ? "EUR" : s.getTariff().getCurrency(), s.getConnectors().size(), availableCount(s), types,
                s.getOperator() == null ? null : s.getOperator().getName(), s.isDemo(), distanceKm);
    }

    public static StationDetailDto toDetail(ChargingStation s, boolean favorite, boolean canManage, boolean staff) {
        return new StationDetailDto(s.getId(), s.getCode(), s.getName(), s.getManufacturer(), s.getModel(),
                staff ? s.getSerialNumber() : null, staff ? s.getOcppId() : null, staff ? s.getFirmwareVersion() : null,
                s.getCountry(), s.getCity(), s.getAddress(), s.getLatitude(), s.getLongitude(), s.getMaxPowerKw(),
                s.getOpeningHours(), s.operatorIdOrNull(), s.getOperator() == null ? null : s.getOperator().getName(),
                s.getTariff() == null ? null : TariffController.toDto(s.getTariff()), s.getImageUrl(), s.getDescription(),
                s.getCommStatus(), s.getOperationalStatus(), markerStatus(s), s.getLastHeartbeatAt(), s.featureSet(),
                s.isPublic(), s.isDemo(), s.getConnectors().stream().map(StationMapper::toDto).toList(), favorite, canManage);
    }

    public static StationEventDto toDto(StationEvent e) {
        return new StationEventDto(e.getId(), e.getConnectorId(), e.getEventType(), e.getDetails(), e.getCreatedAt());
    }
}
