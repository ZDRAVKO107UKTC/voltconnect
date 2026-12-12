package com.voltconnect.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.config.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Set;

/**
 * Proxy to the OCPP simulator control API. Available only to admins and only when the simulator is enabled
 * (demo profile). The simulator is reached with a shared secret token that never leaves the server.
 */
@RestController
@RequestMapping("/api/v1/admin/simulation")
@RequiredArgsConstructor
public class SimulationController {
    private static final Set<String> SCENARIOS = Set.of("fault", "recover", "disconnect", "reconnect", "start-session", "stop-session");
    private final AppProperties props;
    private final ObjectMapper mapper;
    private final AuditService audit;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    @GetMapping("/status")
    public JsonNode status() {
        return call("GET", "/status", null);
    }

    @PostMapping("/speed")
    public JsonNode speed(@RequestBody JsonNode body) {
        double factor = body.path("factor").asDouble(1);
        if (factor < 0.5 || factor > 20) {
            throw ApiException.badRequest("INVALID_SPEED", "Скоростта трябва да е между 0.5 и 20");
        }
        audit.log("SIMULATION_SPEED", "SIMULATOR", null, String.valueOf(factor));
        return call("POST", "/speed", mapper.createObjectNode().put("factor", factor).toString());
    }

    @PostMapping("/auto")
    public JsonNode auto(@RequestBody JsonNode body) {
        boolean enabled = body.path("enabled").asBoolean(true);
        audit.log("SIMULATION_AUTO", "SIMULATOR", null, String.valueOf(enabled));
        return call("POST", "/auto", mapper.createObjectNode().put("enabled", enabled).toString());
    }

    @PostMapping("/scenario")
    public JsonNode scenario(@RequestBody JsonNode body) {
        String name = body.path("name").asText();
        String station = body.path("stationId").asText();
        if (!SCENARIOS.contains(name) || !station.matches("[A-Za-z0-9_.-]{1,48}")) {
            throw ApiException.badRequest("INVALID_SCENARIO", "Невалиден сценарий");
        }
        var req = mapper.createObjectNode().put("name", name).put("stationId", station)
                .put("connectorId", Math.max(1, body.path("connectorId").asInt(1)));
        if (body.hasNonNull("errorCode")) {
            req.put("errorCode", body.get("errorCode").asText().replaceAll("[^A-Za-z]", ""));
        }
        if (body.hasNonNull("idTag")) {
            req.put("idTag", body.get("idTag").asText().replaceAll("[^A-Za-z0-9]", ""));
        }
        audit.log("SIMULATION_SCENARIO", "SIMULATOR", station, req.toString());
        return call("POST", "/scenario", req.toString());
    }

    private JsonNode call(String method, String path, String body) {
        var sim = props.simulator();
        if (!sim.enabled()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "SIMULATOR_DISABLED", "Симулаторът е изключен в тази среда");
        }
        try {
            HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(sim.baseUrl() + path)).timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + sim.controlToken()).header("Content-Type", "application/json");
            b = "POST".equals(method) ? b.POST(HttpRequest.BodyPublishers.ofString(body == null ? "{}" : body)) : b.GET();
            HttpResponse<String> res = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
            JsonNode json = mapper.readTree(res.body().isBlank() ? "{}" : res.body());
            if (res.statusCode() >= 400) {
                throw ApiException.badRequest("SIMULATOR_ERROR", json.path("error").asText("Грешка в симулатора"));
            }
            return json;
        } catch (ApiException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiException.unavailable("SIMULATOR_UNAVAILABLE", "Симулаторът не е достъпен");
        } catch (Exception e) {
            throw ApiException.unavailable("SIMULATOR_UNAVAILABLE", "Симулаторът не е достъпен");
        }
    }
}
