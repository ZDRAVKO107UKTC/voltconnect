package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Getter;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

/** One live WebSocket connection to a charge point plus its outstanding outgoing calls. */
@Getter
public class ChargePointConnection {
    private final String ocppId;
    private final Long stationId;
    private final String protocol;
    private final WebSocketSession session;
    private final Instant connectedAt = Instant.now();
    private final Map<String, CompletableFuture<JsonNode>> pending = new ConcurrentHashMap<>();

    public ChargePointConnection(String ocppId, Long stationId, String protocol, WebSocketSession session) {
        this.ocppId = ocppId;
        this.stationId = stationId;
        this.protocol = protocol;
        this.session = session;
    }

    public void send(String text) throws IOException {
        synchronized (session) {
            session.sendMessage(new TextMessage(text));
        }
    }

    public boolean isOpen() {
        return session.isOpen();
    }
}
