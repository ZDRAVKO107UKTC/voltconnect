package com.voltconnect.ocpp;

import com.voltconnect.station.ChargingStation;
import com.voltconnect.station.StationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Authenticates charge points (OCPP 1.6 Security Profile 1: HTTP Basic auth over WS/WSS).
 * The URL is /ocpp/{chargePointId}; the Basic username must equal that id and the password must match
 * the station's stored BCrypt hash. Unknown or unauthenticated charge points are rejected.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OcppHandshakeInterceptor implements HandshakeInterceptor {
    static final String STATION_ID = "stationId";
    static final String OCPP_ID = "ocppId";
    private final StationRepository stations;
    private final PasswordEncoder encoder;

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler,
                                   Map<String, Object> attributes) {
        String path = request.getURI().getPath();
        String ocppId = path.substring(path.lastIndexOf('/') + 1);
        if (ocppId.isBlank() || ocppId.length() > 48 || !ocppId.matches("[A-Za-z0-9_.-]+")) {
            response.setStatusCode(HttpStatus.NOT_FOUND);
            return false;
        }
        Optional<ChargingStation> station = stations.findByOcppId(ocppId);
        if (station.isEmpty()) {
            log.warn("OCPP connection from unknown charge point {}", ocppId);
            response.setStatusCode(HttpStatus.NOT_FOUND);
            return false;
        }
        if (!authenticated(request.getHeaders().get("Authorization"), ocppId, station.get().getOcppPasswordHash())) {
            log.warn("OCPP authentication failed for {}", ocppId);
            response.getHeaders().add("WWW-Authenticate", "Basic realm=\"VoltConnect OCPP\"");
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
        attributes.put(STATION_ID, station.get().getId());
        attributes.put(OCPP_ID, ocppId);
        return true;
    }

    boolean authenticated(List<String> headers, String ocppId, String hash) {
        if (headers == null || headers.isEmpty() || hash == null) {
            return false;
        }
        String h = headers.get(0);
        if (!h.startsWith("Basic ")) {
            return false;
        }
        String decoded;
        try {
            decoded = new String(Base64.getDecoder().decode(h.substring(6).trim()), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return false;
        }
        int sep = decoded.indexOf(':');
        return sep > 0 && decoded.substring(0, sep).equals(ocppId) && encoder.matches(decoded.substring(sep + 1), hash);
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler, Exception ex) {}
}
