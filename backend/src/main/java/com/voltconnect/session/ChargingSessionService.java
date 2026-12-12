package com.voltconnect.session;

import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.notification.NotificationService;
import com.voltconnect.ocpp.OcppCommandService;
import com.voltconnect.payment.PaymentService;
import com.voltconnect.realtime.RealtimePublisher;
import com.voltconnect.reservation.Reservation;
import com.voltconnect.reservation.ReservationRepository;
import com.voltconnect.reservation.ReservationStatus;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.session.SessionDtos.*;
import com.voltconnect.station.*;
import com.voltconnect.tariff.*;
import com.voltconnect.user.RoleName;
import com.voltconnect.user.User;
import com.voltconnect.user.UserRepository;
import com.voltconnect.vehicle.VehicleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChargingSessionService {
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);
    private static final BigDecimal CHARGING_THRESHOLD_W = BigDecimal.valueOf(100);

    private final ChargingSessionRepository sessions;
    private final MeterReadingRepository readings;
    private final ConnectorRepository connectors;
    private final StationRepository stations;
    private final UserRepository users;
    private final VehicleRepository vehicles;
    private final ReservationRepository reservations;
    private final TariffSnapshotRepository snapshots;
    private final PromoCodeRepository promoCodes;
    private final PricingService pricing;
    private final PaymentService payments;
    private final OcppCommandService ocpp;
    private final NotificationService notifications;
    private final RealtimePublisher realtime;
    private final StationEventRepository events;
    private final Clock clock;

    /** App-initiated starts waiting for the charge point's StartTransaction (keyed by connector id). */
    private final Map<Long, PendingStart> pendingStarts = new ConcurrentHashMap<>();

    record PendingStart(Long userId, Long vehicleId, Long promoCodeId, Instant expiresAt) {}

    public record StartResult(int transactionId, String idTagStatus) {}

    // ======================================================================= app-initiated
    /** Not transactional on purpose: it waits for the charge point's answer without holding a DB connection. */
    public CommandResponse startFromApp(UserPrincipal u, StartSessionRequest req) {
        Connector c = connectors.findWithStation(req.connectorId()).orElseThrow(() -> ApiException.notFound("Конектор"));
        ChargingStation s = c.getStation();
        User user = users.findById(u.id()).orElseThrow();
        if (!s.isPublic() && !u.isStaff()) {
            throw ApiException.notFound("Конектор");
        }
        if (s.getOperationalStatus() != OperationalStatus.ACTIVE) {
            throw ApiException.conflict("STATION_NOT_ACTIVE", "Станцията не е в експлоатация");
        }
        if (!s.isOnline() || !ocpp.isConnected(s)) {
            throw ApiException.unavailable("STATION_OFFLINE", "Станцията не е свързана към системата");
        }
        if (sessions.existsByUserIdAndStatus(u.id(), SessionStatus.ACTIVE)) {
            throw ApiException.conflict("SESSION_ALREADY_ACTIVE", "Вече имате активна зарядна сесия");
        }
        List<Reservation> covering = reservations.findCovering(c.getId(), clock.instant());
        boolean reservedByOther = covering.stream().anyMatch(r -> !r.getUserId().equals(u.id()));
        boolean reservedByMe = covering.stream().anyMatch(r -> r.getUserId().equals(u.id()));
        if (reservedByOther) {
            throw ApiException.conflict("CONNECTOR_RESERVED", "Конекторът е резервиран от друг потребител");
        }
        boolean statusOk = c.getStatus() == ConnectorStatus.AVAILABLE || c.getStatus() == ConnectorStatus.PREPARING
                || (c.getStatus() == ConnectorStatus.RESERVED && reservedByMe);
        if (!statusOk) {
            throw ApiException.conflict("CONNECTOR_NOT_AVAILABLE", "Конекторът не е свободен (статус " + c.getStatus() + ")");
        }
        if (req.vehicleId() != null && vehicles.findById(req.vehicleId()).filter(v -> v.getUserId().equals(u.id())).isEmpty()) {
            throw ApiException.notFound("Автомобил");
        }
        Long promoId = null;
        if (req.promoCode() != null && !req.promoCode().isBlank()) {
            PromoCode promo = promoCodes.findByCodeIgnoreCase(req.promoCode().trim())
                    .filter(p -> p.isUsableAt(clock.instant()))
                    .orElseThrow(() -> ApiException.badRequest("INVALID_PROMO", "Промоционалният код е невалиден или изтекъл"));
            promoId = promo.getId();
        }
        pendingStarts.put(c.getId(), new PendingStart(u.id(), req.vehicleId(), promoId, clock.instant().plusSeconds(120)));
        var result = ocpp.send(ocpp.remoteStart(s, c.getConnectorNumber(), user.getIdTag(), u.id()));
        if (!result.accepted()) {
            pendingStarts.remove(c.getId());
            throw ApiException.conflict("REMOTE_START_" + result.status(), "Станцията не прие командата за стартиране (" + result.status() + ")");
        }
        return new CommandResponse("ACCEPTED", "Станцията прие командата. Свържете кабела към автомобила.");
    }

    public CommandResponse stopFromApp(UserPrincipal u, Long sessionId) {
        ChargingSession cs = sessions.findDetailed(sessionId).orElseThrow(() -> ApiException.notFound("Сесия"));
        boolean owner = u.id().equals(cs.getUserId());
        if (!owner && !StationService.canManage(u, cs.getStation())) {
            throw ApiException.notFound("Сесия");
        }
        if (cs.getStatus() != SessionStatus.ACTIVE) {
            throw ApiException.conflict("SESSION_NOT_ACTIVE", "Сесията вече е приключила");
        }
        var result = ocpp.send(ocpp.remoteStop(cs.getStation(), cs.getTransactionId(), u.id()));
        if (!result.accepted()) {
            throw ApiException.conflict("REMOTE_STOP_" + result.status(), "Станцията не прие командата за спиране (" + result.status() + ")");
        }
        return new CommandResponse("ACCEPTED", "Командата за спиране е приета от станцията.");
    }

    // ======================================================================= OCPP-initiated
    @Transactional
    public StartResult onStartTransaction(Long stationId, int connectorNumber, String idTag, long meterStartWh, Instant timestamp,
                                          Integer reservationId) {
        Connector c = connectors.findByStationAndNumber(stationId, connectorNumber)
                .orElseThrow(() -> new IllegalArgumentException("Unknown connector " + connectorNumber));
        ChargingStation s = stations.findById(stationId).orElseThrow();
        Optional<User> user = users.findByIdTag(idTag).filter(User::isEnabled);
        int txId = (int) sessions.nextTransactionId();
        if (user.isEmpty()) {
            events.save(new StationEvent(stationId, c.getId(), "START_REJECTED", "Unknown idTag " + idTag));
            return new StartResult(txId, "Invalid");
        }
        Optional<ChargingSession> existing = sessions.findFirstByConnectorIdAndStatus(c.getId(), SessionStatus.ACTIVE);
        if (existing.isPresent()) {
            ChargingSession e = existing.get();
            if (e.getIdTag().equals(idTag) && e.getStartTime().equals(timestamp) && e.getMeterStartWh() == meterStartWh) {
                return new StartResult(e.getTransactionId(), "Accepted"); // retransmitted StartTransaction: same answer
            }
            e.setStatus(SessionStatus.FAILED);
            e.setStopReason("Superseded");
            e.setEndTime(timestamp.isAfter(e.getStartTime()) ? timestamp : e.getStartTime());
            sessions.saveAndFlush(e);
        }
        User u = user.get();
        if (sessions.existsByUserIdAndStatus(u.getId(), SessionStatus.ACTIVE)) {
            return new StartResult(txId, "ConcurrentTx");
        }
        PendingStart pending = pendingStarts.remove(c.getId());
        if (pending != null && (!pending.userId().equals(u.getId()) || pending.expiresAt().isBefore(clock.instant()))) {
            pending = null;
        }
        Tariff tariff = s.getTariff();
        TariffSnapshot snap = tariff == null ? null : snapshots.save(TariffSnapshot.of(tariff));

        ChargingSession cs = new ChargingSession();
        cs.setTransactionId(txId);
        cs.setUserId(u.getId());
        cs.setVehicleId(pending != null ? pending.vehicleId()
                : vehicles.findByUserIdOrderByIdAsc(u.getId()).stream().findFirst().map(v -> v.getId()).orElse(null));
        cs.setPromoCodeId(pending == null ? null : pending.promoCodeId());
        cs.setStation(s);
        cs.setConnector(c);
        cs.setIdTag(idTag);
        cs.setStartTime(timestamp);
        cs.setMeterStartWh(meterStartWh);
        cs.setTariffSnapshot(snap);
        cs.setStatus(SessionStatus.ACTIVE);
        cs.setStartSource(pending != null ? "APP" : "RFID");
        linkReservation(cs, c, u.getId(), reservationId, timestamp);
        sessions.save(cs);
        events.save(new StationEvent(stationId, c.getId(), "TRANSACTION_STARTED", "tx " + txId));
        realtime.toStaffAndUser(u.getId(), "session.started", toDto(cs));
        return new StartResult(txId, "Accepted");
    }

    private void linkReservation(ChargingSession cs, Connector c, Long userId, Integer reservationId, Instant at) {
        Optional<Reservation> r = reservationId != null && reservationId > 0
                ? reservations.findById(reservationId.longValue()).filter(x -> x.getUserId().equals(userId))
                : reservations.findCovering(c.getId(), at).stream().filter(x -> x.getUserId().equals(userId)).findFirst();
        r.filter(x -> x.getStatus() == ReservationStatus.CONFIRMED || x.getStatus() == ReservationStatus.ACTIVE).ifPresent(x -> {
            x.setStatus(ReservationStatus.COMPLETED);
            cs.setReservationId(x.getId());
        });
    }

    @Transactional
    public void onMeterValues(Long stationId, int connectorNumber, Integer transactionId, List<MeterSample> samples) {
        Optional<ChargingSession> found = transactionId != null ? sessions.findByTransactionId(transactionId)
                : connectors.findByStationAndNumber(stationId, connectorNumber)
                    .flatMap(c -> sessions.findFirstByConnectorIdAndStatus(c.getId(), SessionStatus.ACTIVE));
        if (found.isEmpty() || found.get().getStatus() != SessionStatus.ACTIVE || !found.get().getStation().getId().equals(stationId)) {
            return;
        }
        ChargingSession cs = found.get();
        for (MeterSample m : samples) {
            MeterReading r = new MeterReading();
            r.setSessionId(cs.getId());
            r.setReadAt(m.timestamp());
            r.setEnergyWh(m.energyWh());
            r.setPowerW(m.powerW());
            r.setVoltageV(m.voltageV());
            r.setCurrentA(m.currentA());
            r.setSocPercent(m.soc());
            readings.save(r);
            if (m.energyWh() != null && m.energyWh() >= cs.getMeterStartWh()) {
                cs.setEnergyKwh(kwh(m.energyWh() - cs.getMeterStartWh()));
            }
            if (m.powerW() != null) {
                cs.setCurrentPowerKw(m.powerW().divide(THOUSAND, 2, RoundingMode.HALF_UP));
                if (m.powerW().compareTo(CHARGING_THRESHOLD_W) > 0) {
                    cs.setLastChargingAt(m.timestamp());
                }
            }
            if (m.voltageV() != null) {
                cs.setVoltageV(m.voltageV());
            }
            if (m.currentA() != null) {
                cs.setCurrentA(m.currentA());
            }
            if (m.soc() != null) {
                cs.setSocPercent(m.soc());
            }
        }
        realtime.toStaffAndUser(cs.getUserId(), "session.updated", toDto(cs));
    }

    /** Idempotent: a repeated StopTransaction for a finished transaction is acknowledged without re-billing. */
    @Transactional
    public void onStopTransaction(Long stationId, int transactionId, long meterStopWh, Instant timestamp, String reason) {
        Optional<ChargingSession> found = sessions.findByTransactionId(transactionId);
        if (found.isEmpty()) {
            events.save(new StationEvent(stationId, null, "UNKNOWN_TRANSACTION", "StopTransaction for unknown tx " + transactionId));
            return;
        }
        ChargingSession cs = found.get();
        if (cs.getStatus() != SessionStatus.ACTIVE || !cs.getStation().getId().equals(stationId)) {
            return;
        }
        Instant end = timestamp.isBefore(cs.getStartTime()) ? cs.getStartTime() : timestamp;
        cs.setEndTime(end);
        cs.setMeterStopWh(Math.max(meterStopWh, cs.getMeterStartWh()));
        cs.setEnergyKwh(kwh(cs.getMeterStopWh() - cs.getMeterStartWh()));
        cs.setStatus(SessionStatus.COMPLETED);
        cs.setStopReason(reason == null ? "Local" : reason);
        cs.setCurrentPowerKw(BigDecimal.ZERO);

        BigDecimal discountPct = null;
        if (cs.getPromoCodeId() != null) {
            PromoCode promo = promoCodes.findById(cs.getPromoCodeId()).orElse(null);
            if (promo != null && promo.isUsableAt(end)) {
                discountPct = promo.getDiscountPercent();
                promo.setUsedCount(promo.getUsedCount() + 1);
            }
        }
        if (cs.getTariffSnapshot() != null) {
            var cost = pricing.calculate(cs.getTariffSnapshot(), cs.getStartTime(), end, cs.getEnergyKwh(), cs.getLastChargingAt(), discountPct);
            cs.setTotalCost(cost.total());
            cs.setDiscountAmount(cost.discount());
        } else {
            cs.setTotalCost(BigDecimal.ZERO.setScale(2));
        }
        sessions.save(cs);
        payments.chargeSession(cs);
        events.save(new StationEvent(stationId, cs.getConnector().getId(), "TRANSACTION_STOPPED", "tx " + transactionId + " " + cs.getStopReason()));
        notifications.notify(cs.getUserId(), "SESSION_COMPLETED", "Зареждането приключи",
                "Заредени " + cs.getEnergyKwh() + " kWh на " + cs.getStation().getName() + ". Сума: " + cs.getTotalCost() + " "
                        + (cs.getTariffSnapshot() == null ? "EUR" : cs.getTariffSnapshot().getCurrency()) + ".", "/history");
        realtime.toStaffAndUser(cs.getUserId(), "session.completed", toDto(cs));
    }

    // ======================================================================= queries
    @Transactional(readOnly = true)
    public Optional<SessionDto> active(UserPrincipal u) {
        return sessions.findByUserIdAndStatus(u.id(), SessionStatus.ACTIVE).stream().findFirst().map(this::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<SessionDto> mine(UserPrincipal u, int page, int size) {
        return PageResponse.of(sessions.findByUserIdOrderByStartTimeDesc(u.id(), PageRequest.of(page, Math.min(size, 100))), this::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<SessionDto> search(UserPrincipal u, SessionStatus status, Long stationId, int page, int size) {
        boolean all = u.isAdmin() || u.has(RoleName.TECHNICIAN);
        List<Long> scope = all ? List.of(-1L) : stations.findAll().stream()
                .filter(s -> u.operatorId() != null && u.operatorId().equals(s.operatorIdOrNull())).map(ChargingStation::getId).toList();
        return PageResponse.of(sessions.search(status, stationId, all, scope.isEmpty() ? List.of(-1L) : scope,
                PageRequest.of(page, Math.min(size, 100))), this::toDto);
    }

    @Transactional(readOnly = true)
    public SessionDetailDto detail(UserPrincipal u, Long id) {
        ChargingSession cs = sessions.findDetailed(id).orElseThrow(() -> ApiException.notFound("Сесия"));
        if (!u.id().equals(cs.getUserId()) && !StationService.canManageOrDiagnose(u, cs.getStation())) {
            throw ApiException.notFound("Сесия");
        }
        List<ReadingDto> rs = readings.findBySessionIdOrderByReadAtAsc(id).stream()
                .map(r -> new ReadingDto(r.getReadAt(), r.getEnergyWh(),
                        r.getPowerW() == null ? null : r.getPowerW().divide(THOUSAND, 2, RoundingMode.HALF_UP),
                        r.getVoltageV(), r.getCurrentA(), r.getSocPercent())).toList();
        return new SessionDetailDto(toDto(cs), rs);
    }

    @Transactional
    public void expirePendingStarts() {
        Instant now = clock.instant();
        pendingStarts.entrySet().removeIf(e -> e.getValue().expiresAt().isBefore(now));
    }

    SessionDto toDto(ChargingSession cs) {
        Instant end = cs.getEndTime() != null ? cs.getEndTime() : clock.instant();
        TariffSnapshot t = cs.getTariffSnapshot();
        BigDecimal estimate = null;
        if (cs.getStatus() == SessionStatus.ACTIVE && t != null) {
            estimate = pricing.calculate(t, cs.getStartTime(), end.isBefore(cs.getStartTime()) ? cs.getStartTime() : end,
                    cs.getEnergyKwh(), cs.getLastChargingAt(), null).total();
        }
        Connector c = cs.getConnector();
        return new SessionDto(cs.getId(), cs.getTransactionId(), cs.getStatus(), cs.getStation().getId(), cs.getStation().getName(),
                cs.getStation().getCity(), c.getId(), c.getConnectorNumber(), c.getConnectorType().getCode(), cs.getStartTime(),
                cs.getEndTime(), Math.max(0, Duration.between(cs.getStartTime(), end).getSeconds()), cs.getEnergyKwh(),
                cs.getCurrentPowerKw(), cs.getVoltageV(), cs.getCurrentA(), cs.getSocPercent(), estimate, cs.getTotalCost(),
                cs.getDiscountAmount(), t == null ? "EUR" : t.getCurrency(), t == null ? null : t.getName(),
                t == null ? null : t.getPricePerKwh(), cs.getStopReason(), cs.getStartSource(), cs.getUserId(), cs.getVehicleId(),
                cs.getStation().isDemo());
    }

    private static BigDecimal kwh(long wh) {
        return BigDecimal.valueOf(wh).divide(THOUSAND, 3, RoundingMode.HALF_UP);
    }
}
