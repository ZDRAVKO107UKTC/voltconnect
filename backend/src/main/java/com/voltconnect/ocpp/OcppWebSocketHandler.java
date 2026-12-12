package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.SubProtocolCapable;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Central System WebSocket endpoint: frames incoming messages, dispatches CALLs and routes responses. */
@Slf4j
@Component
public class OcppWebSocketHandler extends TextWebSocketHandler implements SubProtocolCapable {
    private static final String CONNECTION = "connection";
    private final Map<String, OcppProtocolHandler> handlers;
    private final OcppConnectionRegistry registry;
    private final OcppCommandService commands;
    private final ChargePointService chargePoints;
    private final OcppMessageLogger messageLogger;
    private final ObjectMapper mapper;

    public OcppWebSocketHandler(List<OcppProtocolHandler> handlers, OcppConnectionRegistry registry, OcppCommandService commands,
                                ChargePointService chargePoints, OcppMessageLogger messageLogger, ObjectMapper mapper) {
        this.handlers = handlers.stream().collect(Collectors.toMap(OcppProtocolHandler::subprotocol, Function.identity()));
        this.registry = registry;
        this.commands = commands;
        this.chargePoints = chargePoints;
        this.messageLogger = messageLogger;
        this.mapper = mapper;
    }

    @Override
    public List<String> getSubProtocols() {
        return List.copyOf(handlers.keySet());
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws IOException {
        String protocol = session.getAcceptedProtocol();
        if (protocol == null || !handlers.containsKey(protocol)) {
            log.warn("Rejecting OCPP connection without a supported subprotocol: {}", protocol);
            session.close(CloseStatus.PROTOCOL_ERROR.withReason("Unsupported OCPP subprotocol"));
            return;
        }
        String ocppId = (String) session.getAttributes().get(OcppHandshakeInterceptor.OCPP_ID);
        Long stationId = (Long) session.getAttributes().get(OcppHandshakeInterceptor.STATION_ID);
        ChargePointConnection conn = new ChargePointConnection(ocppId, stationId, protocol, session);
        session.getAttributes().put(CONNECTION, conn);
        ChargePointConnection previous = registry.register(conn);
        if (previous != null && previous.isOpen()) {
            previous.getSession().close(CloseStatus.POLICY_VIOLATION.withReason("Replaced by a new connection"));
        }
        chargePoints.onConnected(stationId, protocol);
        log.info("Charge point {} connected ({})", ocppId, protocol);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        ChargePointConnection conn = (ChargePointConnection) session.getAttributes().get(CONNECTION);
        if (conn == null) {
            return;
        }
        String text = message.getPayload();
        OcppFrame frame;
        try {
            frame = OcppFrame.parse(mapper, text);
        } catch (OcppException e) {
            String id = extractId(text);
            messageLogger.log(conn.getStationId(), conn.getOcppId(), "IN", OcppFrame.CALL, id, null, text);
            reply(conn, OcppFrame.error(mapper, id, e.getError(), e.getMessage()), OcppFrame.CALL_ERROR, id, null);
            return;
        }
        messageLogger.log(conn.getStationId(), conn.getOcppId(), "IN", frame.messageType(), frame.uniqueId(), frame.action(),
                frame.payload() == null ? "" : frame.payload().toString());
        if (frame.messageType() != OcppFrame.CALL) {
            commands.onResponse(conn, frame);
            return;
        }
        try {
            JsonNode result = handlers.get(conn.getProtocol()).handleCall(conn, frame.action(), frame.payload());
            reply(conn, OcppFrame.result(mapper, frame.uniqueId(), result), OcppFrame.CALL_RESULT, frame.uniqueId(), result.toString());
        } catch (OcppException e) {
            reply(conn, OcppFrame.error(mapper, frame.uniqueId(), e.getError(), e.getMessage()), OcppFrame.CALL_ERROR, frame.uniqueId(), e.getMessage());
        } catch (RuntimeException e) {
            log.error("Error handling {} from {}", frame.action(), conn.getOcppId(), e);
            reply(conn, OcppFrame.error(mapper, frame.uniqueId(), OcppError.InternalError, "Internal error"), OcppFrame.CALL_ERROR,
                    frame.uniqueId(), "Internal error");
        }
    }

    private void reply(ChargePointConnection conn, String frame, int type, String id, String payloadForLog) throws IOException {
        conn.send(frame);
        messageLogger.log(conn.getStationId(), conn.getOcppId(), "OUT", type, id, null, payloadForLog == null ? frame : payloadForLog);
    }

    private String extractId(String text) {
        try {
            JsonNode n = mapper.readTree(text);
            if (n != null && n.isArray() && n.size() > 1 && n.get(1).isTextual()) {
                return n.get(1).asText();
            }
        } catch (Exception ignored) {
            // malformed frame - fall through
        }
        return "-1";
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        ChargePointConnection conn = (ChargePointConnection) session.getAttributes().get(CONNECTION);
        if (conn == null) {
            return;
        }
        conn.getPending().values().forEach(f -> f.completeExceptionally(new IllegalStateException("Connection closed")));
        if (registry.unregister(conn)) {
            chargePoints.onDisconnected(conn.getStationId(), "WebSocket closed (" + status.getCode() + ")");
            log.info("Charge point {} disconnected: {}", conn.getOcppId(), status);
        }
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.debug("Transport error on OCPP session {}: {}", session.getId(), exception.getMessage());
    }
}
