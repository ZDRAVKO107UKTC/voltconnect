package com.voltconnect.ocpp;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.security.CurrentUser;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.station.ChargingStation;
import com.voltconnect.station.StationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

/** Diagnostics (raw OCPP traffic, command history) and manual commands for staff. */
@RestController
@RequestMapping("/api/v1/stations/{stationId}/ocpp")
@PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
@RequiredArgsConstructor
public class OcppController {
    private final StationService stations;
    private final OcppMessageLogRepository messages;
    private final OcppCommandRepository commandRepo;
    private final OcppCommandService commands;
    private final AuditService audit;

    public record MessageDto(Long id, String direction, String messageType, String uniqueId, String action, String payload, Instant createdAt) {}

    public record CommandDto(Long id, String uniqueId, String action, String request, String response, CommandStatus status,
                             Instant createdAt, Instant respondedAt) {}

    public record ResetRequest(boolean hard) {}

    public record AvailabilityRequest(@Min(0) int connectorNumber, @NotNull Boolean operative) {}

    @GetMapping("/messages")
    public PageResponse<MessageDto> messages(@PathVariable Long stationId, @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "50") int size) {
        StationService.requireDiagnose(CurrentUser.get(), stations.require(stationId));
        return PageResponse.of(messages.findByStationIdOrderByIdDesc(stationId, PageRequest.of(page, Math.min(size, 200))),
                m -> new MessageDto(m.getId(), m.getDirection(), m.getMessageType(), m.getUniqueId(), m.getAction(), PayloadRedactor.redact(m.getPayload()), m.getCreatedAt()));
    }

    @GetMapping("/commands")
    public PageResponse<CommandDto> commands(@PathVariable Long stationId, @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "50") int size) {
        StationService.requireDiagnose(CurrentUser.get(), stations.require(stationId));
        return PageResponse.of(commandRepo.findByStationIdOrderByIdDesc(stationId, PageRequest.of(page, Math.min(size, 200))),
                c -> new CommandDto(c.getId(), c.getUniqueId(), c.getAction(), PayloadRedactor.redact(c.getRequest()), PayloadRedactor.redact(c.getResponse()), c.getStatus(),
                        c.getCreatedAt(), c.getRespondedAt()));
    }

    @PostMapping("/reset")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public OcppCommandService.CommandResult reset(@PathVariable Long stationId, @RequestBody ResetRequest req) {
        ChargingStation s = managed(stationId);
        return audited(s, commands.send(commands.reset(s, req.hard(), CurrentUser.get().id())), req.hard() ? "hard" : "soft");
    }

    @PostMapping("/change-availability")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public OcppCommandService.CommandResult changeAvailability(@PathVariable Long stationId, @Valid @RequestBody AvailabilityRequest req) {
        ChargingStation s = managed(stationId);
        if (req.connectorNumber() > 0 && s.getConnectors().stream().noneMatch(c -> c.getConnectorNumber() == req.connectorNumber())) {
            throw ApiException.notFound("Конектор");
        }
        return audited(s, commands.send(commands.changeAvailability(s, req.connectorNumber(), req.operative(), CurrentUser.get().id())),
                "connector=" + req.connectorNumber() + " operative=" + req.operative());
    }

    public record UnlockRequest(@Min(1) int connectorNumber) {}

    public record TriggerRequest(@NotNull @Pattern(regexp = "BootNotification|Heartbeat|StatusNotification|MeterValues") String requestedMessage,
                                 @Min(1) Integer connectorNumber) {}

    /** Field technicians may unlock a stuck cable; the charge point ends a running transaction itself. */
    @PostMapping("/unlock-connector")
    public OcppCommandService.CommandResult unlockConnector(@PathVariable Long stationId, @Valid @RequestBody UnlockRequest req) {
        ChargingStation s = diagnosable(stationId);
        requireConnector(s, req.connectorNumber());
        return audited(s, commands.send(commands.unlockConnector(s, req.connectorNumber(), CurrentUser.get().id())), "connector=" + req.connectorNumber());
    }

    @PostMapping("/trigger-message")
    public OcppCommandService.CommandResult triggerMessage(@PathVariable Long stationId, @Valid @RequestBody TriggerRequest req) {
        ChargingStation s = diagnosable(stationId);
        if (req.connectorNumber() != null) {
            requireConnector(s, req.connectorNumber());
        }
        return audited(s, commands.send(commands.triggerMessage(s, req.requestedMessage(), req.connectorNumber(), CurrentUser.get().id())),
                req.requestedMessage());
    }

    private OcppCommandService.CommandResult audited(ChargingStation s, OcppCommandService.CommandResult r, String details) {
        audit.log("OCPP_" + r.action().toUpperCase(java.util.Locale.ROOT), "STATION", s.getId(), details + " -> " + r.status());
        return r;
    }

    private static void requireConnector(ChargingStation s, int number) {
        if (s.getConnectors().stream().noneMatch(c -> c.getConnectorNumber() == number)) {
            throw ApiException.notFound("Конектор");
        }
    }

    private ChargingStation diagnosable(Long stationId) {
        ChargingStation s = stations.require(stationId);
        StationService.requireDiagnose(CurrentUser.get(), s);
        return s;
    }

    private ChargingStation managed(Long stationId) {
        UserPrincipal u = CurrentUser.get();
        ChargingStation s = stations.require(stationId);
        if (!StationService.canManage(u, s)) {
            throw ApiException.forbidden();
        }
        return s;
    }
}
