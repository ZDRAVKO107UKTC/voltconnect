package com.voltconnect.ocpp;

import com.voltconnect.maintenance.MaintenanceService;
import com.voltconnect.notification.NotificationService;
import com.voltconnect.station.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;

/**
 * Protocol-independent handling of charge point lifecycle events (connection, boot, heartbeat, status).
 * OCPP version specific adapters translate their messages into calls to this service.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ChargePointService {
    private final StationRepository stations;
    private final ConnectorRepository connectors;
    private final StationEventRepository events;
    private final StationService stationService;
    private final MaintenanceService maintenance;
    private final NotificationService notifications;
    private final Clock clock;

    @Transactional
    public void onConnected(Long stationId, String protocol) {
        ChargingStation s = stationService.require(stationId);
        s.setCommStatus(CommStatus.ONLINE);
        s.setLastHeartbeatAt(clock.instant());
        events.save(new StationEvent(stationId, null, "CONNECTED", "WebSocket connected (" + protocol + ")"));
        stationService.publish(s);
    }

    @Transactional
    public void onDisconnected(Long stationId, String reason) {
        ChargingStation s = stationService.require(stationId);
        if (s.getCommStatus() == CommStatus.OFFLINE) {
            return;
        }
        s.setCommStatus(CommStatus.OFFLINE);
        events.save(new StationEvent(stationId, null, "DISCONNECTED", reason));
        stationService.publish(s);
        if (s.getOperationalStatus() == OperationalStatus.ACTIVE) {
            notifications.notifyAll(notifications.stationStaff(s.operatorIdOrNull(), false), "STATION_OFFLINE",
                    "Загубена връзка: " + s.getName(), "Станцията прекъсна връзката със системата (" + reason + ").", "/admin/stations/" + s.getId());
        }
    }

    @Transactional
    public void onBoot(Long stationId, String vendor, String model, String serial, String firmware) {
        ChargingStation s = stations.findById(stationId).orElseThrow();
        if (firmware != null && !firmware.isBlank()) {
            s.setFirmwareVersion(firmware);
        }
        if (serial != null && !serial.isBlank()) {
            s.setSerialNumber(serial);
        }
        s.setCommStatus(CommStatus.ONLINE);
        s.setLastHeartbeatAt(clock.instant());
        events.save(new StationEvent(stationId, null, "BOOT", vendor + " " + model + " fw " + firmware));
    }

    @Transactional
    public Instant onHeartbeat(Long stationId) {
        ChargingStation s = stations.findById(stationId).orElseThrow();
        Instant now = clock.instant();
        s.setLastHeartbeatAt(now);
        if (s.getCommStatus() != CommStatus.ONLINE) {
            s.setCommStatus(CommStatus.ONLINE);
        }
        return now;
    }

    /** connectorNumber 0 refers to the whole charge point. Returns false if the connector is unknown. */
    @Transactional
    public boolean onStatus(Long stationId, int connectorNumber, ConnectorStatus status, String errorCode, String info) {
        ChargingStation s = stationService.require(stationId);
        s.setLastHeartbeatAt(clock.instant());
        String error = errorCode == null || "NoError".equals(errorCode) ? null : errorCode;
        if (connectorNumber == 0) {
            events.save(new StationEvent(stationId, null, "STATION_STATUS", status + (error == null ? "" : " " + error)));
            if (status == ConnectorStatus.FAULTED) {
                events.save(new StationEvent(stationId, null, "FAULT", error == null ? "Faulted" : error));
                maintenance.autoTicket(s, null, error, info);
            }
            stationService.publish(s);
            return true;
        }
        Optional<Connector> oc = s.getConnectors().stream().filter(c -> c.getConnectorNumber() == connectorNumber).findFirst();
        if (oc.isEmpty()) {
            events.save(new StationEvent(stationId, null, "UNKNOWN_CONNECTOR", "StatusNotification for connector " + connectorNumber));
            return false;
        }
        Connector c = oc.get();
        ConnectorStatus before = c.getStatus();
        c.setStatus(status);
        c.setErrorCode(error);
        c.setStatusUpdatedAt(clock.instant());
        if (before != status) {
            events.save(new StationEvent(stationId, c.getId(), "STATUS_CHANGE", before + " -> " + status + (error == null ? "" : " (" + error + ")")));
        }
        if (status == ConnectorStatus.FAULTED && before != ConnectorStatus.FAULTED) {
            events.save(new StationEvent(stationId, c.getId(), "FAULT", error == null ? "Faulted" : error));
            maintenance.autoTicket(s, c, error, info);
        } else if (before == ConnectorStatus.FAULTED && status.isUsable()) {
            maintenance.noteRecovery(s, c);
        }
        stationService.publish(s);
        return true;
    }

    /** Called by the watchdog when no heartbeat arrived in time. */
    @Transactional
    public void markStale(Long stationId) {
        onDisconnected(stationId, "Heartbeat timeout");
    }
}
