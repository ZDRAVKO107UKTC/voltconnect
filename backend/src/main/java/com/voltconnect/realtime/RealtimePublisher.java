package com.voltconnect.realtime;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltconnect.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

/**
 * Pushes events to connected browsers. Events raised inside a transaction are delivered only after
 * a successful commit, so clients never observe data that was rolled back.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RealtimePublisher {
    static final String PRINCIPAL_ATTR = "principal";
    private final ObjectMapper mapper;
    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();

    void register(WebSocketSession s) {
        sessions.put(s.getId(), s);
    }

    void unregister(WebSocketSession s) {
        sessions.remove(s.getId());
    }

    public int connectionCount() {
        return sessions.size();
    }

    /** Public data (station / connector availability) for everyone, including anonymous map viewers. */
    public void broadcast(String type, Object data) {
        send(new RealtimeEvent(type, data), s -> true);
    }

    public void toUser(Long userId, String type, Object data) {
        send(new RealtimeEvent(type, data), s -> {
            UserPrincipal p = principal(s);
            return p != null && p.id().equals(userId);
        });
    }

    /** Staff (admins, operators, technicians) and, optionally, the owning user. */
    public void toStaffAndUser(Long userId, String type, Object data) {
        send(new RealtimeEvent(type, data), s -> {
            UserPrincipal p = principal(s);
            return p != null && (p.isStaff() || p.id().equals(userId));
        });
    }

    private UserPrincipal principal(WebSocketSession s) {
        return (UserPrincipal) s.getAttributes().get(PRINCIPAL_ATTR);
    }

    private void send(RealtimeEvent event, Predicate<WebSocketSession> filter) {
        Runnable task = () -> {
            String json;
            try {
                json = mapper.writeValueAsString(event);
            } catch (JsonProcessingException e) {
                log.warn("Cannot serialize realtime event {}", event.type(), e);
                return;
            }
            TextMessage msg = new TextMessage(json);
            sessions.values().stream().filter(WebSocketSession::isOpen).filter(filter).forEach(s -> {
                try {
                    synchronized (s) {
                        s.sendMessage(msg);
                    }
                } catch (IOException | IllegalStateException e) {
                    log.debug("Dropping realtime client {}: {}", s.getId(), e.getMessage());
                    sessions.remove(s.getId());
                }
            });
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }
}
