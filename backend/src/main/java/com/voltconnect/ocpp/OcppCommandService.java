package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.voltconnect.common.ApiException;
import com.voltconnect.config.AppProperties;
import com.voltconnect.station.ChargingStation;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Sends central-system initiated OCPP 1.6 commands to charge points. Every command gets a unique id
 * (correlation id), is persisted with status PENDING and is completed by the matching CALLRESULT/CALLERROR
 * or marked TIMEOUT. Feature support is checked before sending.
 */
@Slf4j
@Service
public class OcppCommandService {
    private final OcppConnectionRegistry registry;
    private final OcppCommandRepository commands;
    private final OcppMessageLogger messageLogger;
    private final ObjectMapper mapper;
    private final TransactionTemplate newTx;
    private final int timeoutSeconds;

    public OcppCommandService(OcppConnectionRegistry registry, OcppCommandRepository commands, OcppMessageLogger messageLogger,
                              ObjectMapper mapper, PlatformTransactionManager txManager, AppProperties props) {
        this.registry = registry;
        this.commands = commands;
        this.messageLogger = messageLogger;
        this.mapper = mapper;
        this.newTx = new TransactionTemplate(txManager);
        this.newTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.timeoutSeconds = props.ocpp().callTimeoutSeconds();
    }

    public record CommandResult(String uniqueId, String action, CommandStatus status, JsonNode response) {
        public boolean accepted() {
            return status == CommandStatus.ACCEPTED;
        }
    }

    public boolean isConnected(ChargingStation s) {
        return registry.find(s.getOcppId()).isPresent();
    }

    // ------------------------------------------------------------------ typed commands
    public CompletableFuture<CommandResult> remoteStart(ChargingStation s, int connectorNumber, String idTag, Long requestedBy) {
        ObjectNode p = mapper.createObjectNode().put("connectorId", connectorNumber).put("idTag", idTag);
        return sendAsync(s, "RemoteStartTransaction", p, requestedBy);
    }

    public CompletableFuture<CommandResult> remoteStop(ChargingStation s, int transactionId, Long requestedBy) {
        return sendAsync(s, "RemoteStopTransaction", mapper.createObjectNode().put("transactionId", transactionId), requestedBy);
    }

    public CompletableFuture<CommandResult> reserveNow(ChargingStation s, int connectorNumber, Instant expiry, String idTag,
                                                       long reservationId) {
        requireFeature(s, "Reservation");
        ObjectNode p = mapper.createObjectNode().put("connectorId", connectorNumber).put("expiryDate", expiry.toString())
                .put("idTag", idTag).put("reservationId", reservationId);
        return sendAsync(s, "ReserveNow", p, null);
    }

    public CompletableFuture<CommandResult> cancelReservation(ChargingStation s, long reservationId) {
        requireFeature(s, "Reservation");
        return sendAsync(s, "CancelReservation", mapper.createObjectNode().put("reservationId", reservationId), null);
    }

    /** connectorNumber 0 addresses the whole charge point. type: Operative | Inoperative. */
    public CompletableFuture<CommandResult> changeAvailability(ChargingStation s, int connectorNumber, boolean operative, Long requestedBy) {
        ObjectNode p = mapper.createObjectNode().put("connectorId", connectorNumber).put("type", operative ? "Operative" : "Inoperative");
        return sendAsync(s, "ChangeAvailability", p, requestedBy);
    }

    public CompletableFuture<CommandResult> reset(ChargingStation s, boolean hard, Long requestedBy) {
        return sendAsync(s, "Reset", mapper.createObjectNode().put("type", hard ? "Hard" : "Soft"), requestedBy);
    }

    /** Releases the cable lock; a running transaction on that connector is ended by the charge point. */
    public CompletableFuture<CommandResult> unlockConnector(ChargingStation s, int connectorNumber, Long requestedBy) {
        return sendAsync(s, "UnlockConnector", mapper.createObjectNode().put("connectorId", connectorNumber), requestedBy);
    }

    /** Asks the charge point to send a message now (connectorNumber null = whole charge point). */
    public CompletableFuture<CommandResult> triggerMessage(ChargingStation s, String requestedMessage, Integer connectorNumber, Long requestedBy) {
        ObjectNode p = mapper.createObjectNode().put("requestedMessage", requestedMessage);
        if (connectorNumber != null) {
            p.put("connectorId", connectorNumber);
        }
        return sendAsync(s, "TriggerMessage", p, requestedBy);
    }

    public void requireFeature(ChargingStation s, String feature) {
        if (!s.supports(feature)) {
            throw ApiException.conflict("FEATURE_NOT_SUPPORTED", "Станцията не поддържа функцията " + feature);
        }
    }

    // ------------------------------------------------------------------ transport
    public CompletableFuture<CommandResult> sendAsync(ChargingStation s, String action, ObjectNode payload, Long requestedBy) {
        ChargePointConnection conn = registry.find(s.getOcppId())
                .orElseThrow(() -> ApiException.unavailable("STATION_OFFLINE", "Станцията не е свързана към системата"));
        String uid = UUID.randomUUID().toString();
        OcppCommand cmd = new OcppCommand();
        cmd.setStationId(s.getId());
        cmd.setUniqueId(uid);
        cmd.setAction(action);
        cmd.setRequest(payload.toString());
        cmd.setRequestedBy(requestedBy);
        newTx.executeWithoutResult(st -> commands.save(cmd));

        CompletableFuture<JsonNode> future = new CompletableFuture<>();
        conn.getPending().put(uid, future);
        String frame = OcppFrame.call(mapper, uid, action, payload);
        try {
            conn.send(frame);
            messageLogger.log(s.getId(), s.getOcppId(), "OUT", OcppFrame.CALL, uid, action, payload.toString());
        } catch (IOException | IllegalStateException e) {
            conn.getPending().remove(uid);
            finish(uid, CommandStatus.ERROR, "send failed: " + e.getMessage());
            throw ApiException.unavailable("STATION_OFFLINE", "Неуспешно изпращане на командата към станцията");
        }
        return future.orTimeout(timeoutSeconds, TimeUnit.SECONDS).handle((resp, err) -> {
            conn.getPending().remove(uid);
            CommandStatus status;
            if (err != null) {
                Throwable cause = err instanceof CompletionException ? err.getCause() : err;
                status = cause instanceof TimeoutException ? CommandStatus.TIMEOUT : CommandStatus.ERROR;
                finish(uid, status, cause == null ? null : String.valueOf(cause.getMessage()));
                log.info("OCPP {} to {} finished with {}", action, s.getOcppId(), status);
                return new CommandResult(uid, action, status, null);
            }
            status = interpret(resp);
            finish(uid, status, resp.toString());
            return new CommandResult(uid, action, status, resp);
        });
    }

    /** Blocking variant for REST calls; never call it from a charge point's own message-handling thread. */
    public CommandResult send(CompletableFuture<CommandResult> future) {
        return future.join();
    }

    static CommandStatus interpret(JsonNode resp) {
        String status = resp == null || resp.get("status") == null ? "" : resp.get("status").asText();
        return switch (status) {
            case "Accepted", "Scheduled", "Unlocked" -> CommandStatus.ACCEPTED;
            default -> CommandStatus.REJECTED;
        };
    }

    private void finish(String uid, CommandStatus status, String response) {
        try {
            newTx.executeWithoutResult(st -> commands.complete(uid, status, response, Instant.now()));
        } catch (RuntimeException e) {
            log.warn("Could not update OCPP command {}: {}", uid, e.getMessage());
        }
    }

    /** Called by the WebSocket handler for CALLRESULT / CALLERROR frames. */
    void onResponse(ChargePointConnection conn, OcppFrame frame) {
        CompletableFuture<JsonNode> f = conn.getPending().get(frame.uniqueId());
        if (f == null) {
            log.debug("Late or unknown response {} from {}", frame.uniqueId(), conn.getOcppId());
            return;
        }
        if (frame.messageType() == OcppFrame.CALL_RESULT) {
            f.complete(frame.payload());
        } else {
            f.completeExceptionally(new IllegalStateException(frame.errorCode() + ": " + frame.errorDescription()));
        }
    }

    public static String nowIso() {
        return ZonedDateTime.now().toInstant().toString();
    }
}
