package com.voltconnect.station;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.ocpp.OcppCommandService;
import com.voltconnect.realtime.RealtimePublisher;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.station.StationDtos.*;
import com.voltconnect.tariff.TariffRepository;
import com.voltconnect.user.OperatorRepository;
import com.voltconnect.user.RoleName;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class StationService {
    private final StationRepository stations;
    private final ConnectorRepository connectors;
    private final ConnectorTypeRepository connectorTypes;
    private final TariffRepository tariffs;
    private final OperatorRepository operators;
    private final FavoriteStationRepository favorites;
    private final StationEventRepository events;
    private final OcppCommandService ocpp;
    private final RealtimePublisher realtime;
    private final AuditService audit;
    private final PasswordEncoder encoder;

    // ------------------------------------------------------------------ queries
    /** Stations for the public map / list, filtered in memory (network size is in the hundreds). */
    @Transactional(readOnly = true)
    public List<StationSummaryDto> search(MapFilter f, UserPrincipal p) {
        Stream<ChargingStation> stream = stations.findAllWithDetails().stream().filter(s -> canView(p, s));
        if (f.city() != null && !f.city().isBlank()) {
            stream = stream.filter(s -> s.getCity().equalsIgnoreCase(f.city()));
        }
        if (f.q() != null && !f.q().isBlank()) {
            String q = f.q().toLowerCase(Locale.ROOT).trim();
            stream = stream.filter(s -> (s.getName() + " " + s.getCity() + " " + s.getAddress() + " " + s.getCode())
                    .toLowerCase(Locale.ROOT).contains(q));
        }
        if (f.connectorType() != null && !f.connectorType().isBlank()) {
            stream = stream.filter(s -> s.getConnectors().stream().anyMatch(c -> c.getConnectorType().getCode().equals(f.connectorType())));
        }
        if (f.minPowerKw() != null) {
            stream = stream.filter(s -> s.getMaxPowerKw().compareTo(f.minPowerKw()) >= 0);
        }
        if (f.maxPricePerKwh() != null) {
            stream = stream.filter(s -> s.getTariff() != null && s.getTariff().getPricePerKwh().compareTo(f.maxPricePerKwh()) <= 0);
        }
        if (f.onlyAvailable()) {
            stream = stream.filter(s -> StationMapper.availableCount(s) > 0);
        }
        List<StationSummaryDto> result = stream.map(s -> StationMapper.toSummary(s, distance(f, s))).toList();
        if (f.lat() != null && f.lng() != null) {
            return result.stream()
                    .filter(s -> f.radiusKm() == null || s.distanceKm() <= f.radiusKm())
                    .sorted(Comparator.comparing(StationSummaryDto::distanceKm)).toList();
        }
        return result;
    }

    /** Stations managed by the caller: all for admins/technicians, own network for operators. */
    @Transactional(readOnly = true)
    public List<StationSummaryDto> managed(UserPrincipal p) {
        return stations.findAllWithDetails().stream().filter(s -> canManageOrDiagnose(p, s))
                .map(s -> StationMapper.toSummary(s, null)).toList();
    }

    @Transactional(readOnly = true)
    public StationDetailDto details(Long id, UserPrincipal p) {
        ChargingStation s = require(id);
        if (!canView(p, s)) {
            throw ApiException.notFound("Станция");
        }
        boolean fav = p != null && favorites.existsByUserIdAndStationId(p.id(), id);
        return StationMapper.toDetail(s, fav, p != null && canManage(p, s), p != null && p.isStaff());
    }

    @Transactional(readOnly = true)
    public List<StationEventDto> events(Long id, UserPrincipal p, int size) {
        ChargingStation s = require(id);
        requireDiagnose(p, s);
        return events.findByStationIdOrderByCreatedAtDesc(id, PageRequest.of(0, Math.min(size, 200))).map(StationMapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<String> cities() {
        return stations.findCities();
    }

    // ------------------------------------------------------------------ admin CRUD
    @Transactional
    public StationDetailDto create(StationRequest req) {
        if (stations.existsByCode(req.code())) {
            throw ApiException.conflict("STATION_CODE_EXISTS", "Вече има станция с този код");
        }
        if (stations.existsByOcppId(req.ocppId())) {
            throw ApiException.conflict("OCPP_ID_EXISTS", "Вече има станция с този OCPP идентификатор");
        }
        if (req.ocppPassword() == null) {
            throw ApiException.badRequest("OCPP_PASSWORD_REQUIRED", "Задайте парола за удостоверяване на станцията (минимум 8 символа)");
        }
        ChargingStation s = new ChargingStation();
        apply(s, req);
        List<ConnectorRequest> cons = req.connectors() == null ? List.of() : req.connectors();
        Set<Integer> numbers = new HashSet<>();
        for (ConnectorRequest cr : cons) {
            if (!numbers.add(cr.connectorNumber())) {
                throw ApiException.badRequest("DUPLICATE_CONNECTOR", "Номерата на конекторите трябва да са уникални");
            }
            s.getConnectors().add(newConnector(s, cr));
        }
        stations.save(s);
        audit.log("STATION_CREATED", "STATION", s.getId(), s.getCode());
        return StationMapper.toDetail(s, false, true, true);
    }

    @Transactional
    public StationDetailDto update(Long id, StationRequest req) {
        ChargingStation s = require(id);
        if (!s.getCode().equals(req.code()) && stations.existsByCode(req.code())) {
            throw ApiException.conflict("STATION_CODE_EXISTS", "Вече има станция с този код");
        }
        if (!s.getOcppId().equals(req.ocppId()) && stations.existsByOcppId(req.ocppId())) {
            throw ApiException.conflict("OCPP_ID_EXISTS", "Вече има станция с този OCPP идентификатор");
        }
        apply(s, req);
        audit.log("STATION_UPDATED", "STATION", id, s.getCode());
        publish(s);
        return StationMapper.toDetail(s, false, true, true);
    }

    /** Operators (own stations) and admins can change the operational status; it is mirrored to the charge point when possible. */
    @Transactional
    public StationDetailDto setOperationalStatus(Long id, OperationalStatus status, UserPrincipal p) {
        ChargingStation s = require(id);
        if (!canManage(p, s)) {
            throw ApiException.forbidden();
        }
        OperationalStatus before = s.getOperationalStatus();
        s.setOperationalStatus(status);
        events.save(new StationEvent(s.getId(), null, "OPERATIONAL_STATUS", before + " -> " + status));
        audit.log("STATION_STATUS_CHANGED", "STATION", id, before + " -> " + status);
        if (ocpp.isConnected(s) && before != status) {
            boolean operative = status == OperationalStatus.ACTIVE;
            ocpp.changeAvailability(s, 0, operative, p.id()); // asynchronous; outcome is tracked in ocpp_commands
        }
        publish(s);
        return StationMapper.toDetail(s, false, true, true);
    }

    @Transactional
    public ConnectorDto addConnector(Long stationId, ConnectorRequest req) {
        ChargingStation s = require(stationId);
        if (s.getConnectors().stream().anyMatch(c -> c.getConnectorNumber() == req.connectorNumber())) {
            throw ApiException.conflict("DUPLICATE_CONNECTOR", "Станцията вече има конектор с този номер");
        }
        Connector c = newConnector(s, req);
        s.getConnectors().add(c);
        connectors.save(c);
        audit.log("CONNECTOR_CREATED", "CONNECTOR", c.getId(), s.getCode() + "#" + c.getConnectorNumber());
        publish(s);
        return StationMapper.toDto(c);
    }

    @Transactional
    public ConnectorDto updateConnector(Long connectorId, ConnectorRequest req) {
        Connector c = connectors.findWithStation(connectorId).orElseThrow(() -> ApiException.notFound("Конектор"));
        if (c.getConnectorNumber() != req.connectorNumber()) {
            throw ApiException.badRequest("CONNECTOR_NUMBER_IMMUTABLE", "Номерът на конектора не може да се променя");
        }
        c.setConnectorType(type(req.typeCode()));
        c.setMaxPowerKw(req.maxPowerKw());
        audit.log("CONNECTOR_UPDATED", "CONNECTOR", connectorId, req.toString());
        return StationMapper.toDto(c);
    }

    @Transactional
    public void deleteConnector(Long connectorId) {
        Connector c = connectors.findWithStation(connectorId).orElseThrow(() -> ApiException.notFound("Конектор"));
        try {
            c.getStation().getConnectors().remove(c);
            connectors.delete(c);
            connectors.flush();
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            throw ApiException.conflict("CONNECTOR_IN_USE", "Конекторът има история на зареждания или резервации и не може да бъде изтрит");
        }
        audit.log("CONNECTOR_DELETED", "CONNECTOR", connectorId, null);
    }

    // ------------------------------------------------------------------ favourites
    @Transactional(readOnly = true)
    public List<StationSummaryDto> favorites(UserPrincipal p) {
        Set<Long> ids = new HashSet<>(favorites.findByUserId(p.id()).stream().map(FavoriteStation::getStationId).toList());
        return stations.findAllWithDetails().stream().filter(s -> ids.contains(s.getId()))
                .map(s -> StationMapper.toSummary(s, null)).toList();
    }

    @Transactional
    public void addFavorite(UserPrincipal p, Long stationId) {
        ChargingStation s = require(stationId);
        if (!canView(p, s)) {
            throw ApiException.notFound("Станция");
        }
        if (!favorites.existsByUserIdAndStationId(p.id(), stationId)) {
            favorites.save(new FavoriteStation(p.id(), stationId));
        }
    }

    @Transactional
    public void removeFavorite(UserPrincipal p, Long stationId) {
        favorites.deleteById(new FavoriteStation.Key(p.id(), stationId));
    }

    // ------------------------------------------------------------------ helpers
    public ChargingStation require(Long id) {
        return stations.findWithDetails(id).orElseThrow(() -> ApiException.notFound("Станция"));
    }

    public void publish(ChargingStation s) {
        realtime.broadcast("station.updated", StationMapper.toSummary(s, null));
    }

    public static boolean canView(UserPrincipal p, ChargingStation s) {
        return s.isPublic() || (p != null && p.isStaff());
    }

    public static boolean canManage(UserPrincipal p, ChargingStation s) {
        return p != null && (p.isAdmin() || isOwnOperator(p, s));
    }

    public static boolean canManageOrDiagnose(UserPrincipal p, ChargingStation s) {
        return canManage(p, s) || (p != null && p.has(RoleName.TECHNICIAN));
    }

    public static void requireDiagnose(UserPrincipal p, ChargingStation s) {
        if (!canManageOrDiagnose(p, s)) {
            throw ApiException.forbidden();
        }
    }

    private static boolean isOwnOperator(UserPrincipal p, ChargingStation s) {
        return p.has(RoleName.OPERATOR) && p.operatorId() != null && p.operatorId().equals(s.operatorIdOrNull());
    }

    private Double distance(MapFilter f, ChargingStation s) {
        if (f.lat() == null || f.lng() == null) {
            return null;
        }
        double r = 6371.0;
        double dLat = Math.toRadians(s.getLatitude().doubleValue() - f.lat());
        double dLng = Math.toRadians(s.getLongitude().doubleValue() - f.lng());
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(Math.toRadians(f.lat()))
                * Math.cos(Math.toRadians(s.getLatitude().doubleValue())) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10.0) / 10.0;
    }

    private void apply(ChargingStation s, StationRequest r) {
        s.setCode(r.code());
        s.setName(r.name().trim());
        s.setManufacturer(r.manufacturer());
        s.setModel(r.model());
        s.setSerialNumber(r.serialNumber());
        s.setOcppId(r.ocppId());
        if (r.ocppPassword() != null && !r.ocppPassword().isBlank()) {
            s.setOcppPasswordHash(encoder.encode(r.ocppPassword()));
        }
        s.setFirmwareVersion(r.firmwareVersion());
        s.setCountry(r.country().toUpperCase(Locale.ROOT));
        s.setCity(r.city().trim());
        s.setAddress(r.address().trim());
        s.setLatitude(r.latitude());
        s.setLongitude(r.longitude());
        s.setMaxPowerKw(r.maxPowerKw());
        s.setOpeningHours(r.openingHours());
        s.setOperator(r.operatorId() == null ? null : operators.findById(r.operatorId()).orElseThrow(() -> ApiException.notFound("Оператор")));
        s.setTariff(tariffs.findById(r.tariffId()).orElseThrow(() -> ApiException.notFound("Тарифа")));
        s.setImageUrl(r.imageUrl() == null || r.imageUrl().isBlank() ? null : r.imageUrl());
        s.setDescription(r.description());
        s.setSupportedFeatures(r.supportedFeatures() == null || r.supportedFeatures().isBlank() ? "Core" : r.supportedFeatures());
        s.setPublic(r.isPublic());
    }

    private Connector newConnector(ChargingStation s, ConnectorRequest r) {
        Connector c = new Connector();
        c.setStation(s);
        c.setConnectorNumber(r.connectorNumber());
        c.setConnectorType(type(r.typeCode()));
        c.setMaxPowerKw(r.maxPowerKw());
        return c;
    }

    private ConnectorType type(String code) {
        return connectorTypes.findByCode(code).orElseThrow(() -> ApiException.badRequest("UNKNOWN_CONNECTOR_TYPE", "Непознат тип конектор"));
    }
}
