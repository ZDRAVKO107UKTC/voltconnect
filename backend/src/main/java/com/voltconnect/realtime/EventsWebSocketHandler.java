package com.voltconnect.realtime;

import com.voltconnect.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Map;

/**
 * Browser channel for live updates. Anonymous clients receive only public station availability;
 * a valid access token (query parameter "token") unlocks user-specific and staff events.
 */
@Component
@RequiredArgsConstructor
public class EventsWebSocketHandler extends TextWebSocketHandler implements HandshakeInterceptor {
    private final RealtimePublisher publisher;
    private final JwtService jwtService;

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler,
                                   Map<String, Object> attributes) {
        String token = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams().getFirst("token");
        if (token != null && !token.isBlank()) {
            var principal = jwtService.parse(token);
            if (principal.isEmpty()) {
                return false; // reject invalid/expired tokens instead of silently downgrading
            }
            attributes.put(RealtimePublisher.PRINCIPAL_ATTR, principal.get());
        }
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler, Exception ex) {}

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        publisher.register(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        publisher.unregister(session);
    }
}
