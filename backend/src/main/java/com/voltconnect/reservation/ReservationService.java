package com.voltconnect.reservation;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.config.AppProperties;
import com.voltconnect.ocpp.OcppCommandService;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.station.*;
import com.voltconnect.vehicle.VehicleRepository;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationService {
    private final ReservationRepository reservations;
    private final ConnectorRepository connectors;
    private final StationRepository stations;
    private final VehicleRepository vehicles;
    private final OcppCommandService ocpp;
    private final AuditService audit;
    private final AppProperties props;
    private final Clock clock;

    public record CreateReservationRequest(@NotNull Long connectorId, @NotNull @Future Instant startTime, @NotNull Instant endTime,
                                           Long vehicleId) {}

    public record ReservationDto(Long id, Long userId, Long stationId, String stationName, String stationAddress, String city,
                                 Long connectorId, int connectorNumber, String connectorType, Instant startTime, Instant endTime,
                                 ReservationStatus status, Instant createdAt) {}

    public record BookedSlot(Long connectorId, int connectorNumber, Instant startTime, Instant endTime, boolean mine) {}

    public static ReservationDto toDto(Reservation r) {
        Connector c = r.getConnector();
        ChargingStation s = c.getStation();
        return new ReservationDto(r.getId(), r.getUserId(), s.getId(), s.getName(), s.getAddress(), s.getCity(), c.getId(),
                c.getConnectorNumber(), c.getConnectorType().getCode(), r.getStartTime(), r.getEndTime(), r.getStatus(), r.getCreatedAt());
    }

    @Transactional
    public ReservationDto create(UserPrincipal u, CreateReservationRequest req) {
        var cfg = props.reservations();
        Instant now = clock.instant();
        long minutes = Duration.between(req.startTime(), req.endTime()).toMinutes();
        if (minutes < cfg.minMinutes() || minutes > cfg.maxMinutes()) {
            throw ApiException.badRequest("INVALID_DURATION",
                    "Продължителността трябва да е между " + cfg.minMinutes() + " и " + cfg.maxMinutes() + " минути");
        }
        if (req.startTime().isAfter(now.plus(Duration.ofDays(cfg.maxDaysAhead())))) {
            throw ApiException.badRequest("TOO_FAR_AHEAD", "Резервация може да се направи до " + cfg.maxDaysAhead() + " дни напред");
        }
        Connector c = connectors.findWithStation(req.connectorId()).orElseThrow(() -> ApiException.notFound("Конектор"));
        ChargingStation s = c.getStation();
        if (!s.isPublic() || s.getOperationalStatus() != OperationalStatus.ACTIVE) {
            throw ApiException.conflict("STATION_NOT_AVAILABLE", "Станцията не приема резервации в момента");
        }
        if (c.getStatus() == ConnectorStatus.FAULTED || c.getStatus() == ConnectorStatus.UNAVAILABLE) {
            throw ApiException.conflict("CONNECTOR_NOT_AVAILABLE", "Конекторът е неизправен или недостъпен");
        }
        if (req.vehicleId() != null && vehicles.findById(req.vehicleId()).filter(v -> v.getUserId().equals(u.id())).isEmpty()) {
            throw ApiException.notFound("Автомобил");
        }
        if (reservations.countByUserIdAndStatusIn(u.id(), List.of(ReservationStatus.CONFIRMED, ReservationStatus.ACTIVE)) >= 3) {
            throw ApiException.conflict("TOO_MANY_RESERVATIONS", "Можете да имате най-много 3 активни резервации");
        }
        // Concurrent bookings of the same connector wait here one after another; each then sees the
        // previous insert and is rejected by the exclusion constraint with a clean 409 instead of a deadlock.
        connectors.lockForReservation(c.getId());
        Reservation r = new Reservation();
        r.setUserId(u.id());
        r.setConnector(c);
        r.setVehicleId(req.vehicleId());
        r.setStartTime(req.startTime());
        r.setEndTime(req.endTime());
        r.setStatus(ReservationStatus.CONFIRMED);
        try {
            reservations.saveAndFlush(r); // the exclusion constraint rejects overlaps even under concurrent requests
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("RESERVATION_OVERLAP", "Конекторът вече е резервиран за този период");
        }
        audit.log("RESERVATION_CREATED", "RESERVATION", r.getId(), s.getCode() + "#" + c.getConnectorNumber() + " " + r.getStartTime());
        return toDto(r);
    }

    @Transactional
    public ReservationDto cancel(UserPrincipal u, Long id) {
        Reservation r = reservations.findDetailed(id).orElseThrow(() -> ApiException.notFound("Резервация"));
        if (!r.getUserId().equals(u.id()) && !u.isAdmin()) {
            throw ApiException.notFound("Резервация");
        }
        if (r.getStatus() != ReservationStatus.CONFIRMED && r.getStatus() != ReservationStatus.ACTIVE) {
            throw ApiException.conflict("NOT_CANCELLABLE", "Резервацията не може да бъде отменена");
        }
        r.setStatus(ReservationStatus.CANCELLED);
        r.setCancelledAt(clock.instant());
        if (r.isOcppSent()) {
            ChargingStation s = r.getConnector().getStation();
            try {
                if (ocpp.isConnected(s) && s.supports("Reservation")) {
                    ocpp.cancelReservation(s, r.getId());
                }
            } catch (ApiException e) {
                log.info("CancelReservation for {} not sent: {}", r.getId(), e.getMessage());
            }
        }
        audit.log("RESERVATION_CANCELLED", "RESERVATION", id, null);
        return toDto(r);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReservationDto> mine(UserPrincipal u, int page, int size) {
        return PageResponse.of(reservations.findByUserIdOrderByStartTimeDesc(u.id(), PageRequest.of(page, Math.min(size, 100))),
                ReservationService::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReservationDto> all(ReservationStatus status, int page, int size) {
        return PageResponse.of(reservations.search(status, PageRequest.of(page, Math.min(size, 100))), ReservationService::toDto);
    }

    /** Booked intervals of all connectors of a station for one local day (no personal data of other users). */
    @Transactional(readOnly = true)
    public List<BookedSlot> booked(Long stationId, LocalDate date, UserPrincipal u) {
        stations.findById(stationId).orElseThrow(() -> ApiException.notFound("Станция"));
        ZoneId zone = ZoneId.of(props.pricing().timezone());
        Instant from = date.atStartOfDay(zone).toInstant();
        Instant to = date.plusDays(1).atStartOfDay(zone).toInstant();
        return reservations.findBookedForStation(stationId, from, to).stream()
                .map(r -> new BookedSlot(r.getConnector().getId(), r.getConnector().getConnectorNumber(), r.getStartTime(),
                        r.getEndTime(), u != null && r.getUserId().equals(u.id())))
                .toList();
    }
}
