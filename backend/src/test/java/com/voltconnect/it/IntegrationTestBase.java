package com.voltconnect.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

/**
 * Starts the real application (demo profile = all migrations + demo seed) against a PostgreSQL 16 container.
 * One container is shared by all integration tests (singleton pattern).
 */
@Tag("integration")
@ActiveProfiles("demo")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class IntegrationTestBase {

    static final String PASSWORD = "Test1234!";
    static final String STATION_PASSWORD = "station-test-pass";
    static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        DB.start();
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", DB::getJdbcUrl);
        r.add("spring.datasource.username", DB::getUsername);
        r.add("spring.datasource.password", DB::getPassword);
        r.add("voltconnect.security.jwt-secret", () -> "integration-test-secret-0123456789-0123456789-0123456789");
        r.add("voltconnect.security.auth-rate-limit-per-minute", () -> "1000");
        r.add("voltconnect.demo.user-password", () -> PASSWORD);
        r.add("voltconnect.demo.station-password", () -> STATION_PASSWORD);
        r.add("voltconnect.ocpp.call-timeout-seconds", () -> "5");
    }

    @LocalServerPort
    protected int port;
    @Autowired
    protected ObjectMapper mapper;
    @Autowired
    protected JdbcTemplate jdbc;

    protected final HttpClient http = HttpClient.newHttpClient();

    protected record Res(int status, JsonNode body) {}

    protected Res call(String method, String path, String token, Object body) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                .header("Content-Type", "application/json");
        if (token != null) {
            b.header("Authorization", "Bearer " + token);
        }
        b.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
        JsonNode node = r.body() == null || r.body().isBlank() ? mapper.nullNode() : mapper.readTree(r.body());
        return new Res(r.statusCode(), node);
    }

    protected String login(String email) throws Exception {
        Res r = call("POST", "/auth/login", null, java.util.Map.of("email", email, "password", PASSWORD));
        if (r.status() != 200) {
            throw new IllegalStateException("login failed " + r);
        }
        return r.body().get("accessToken").asText();
    }

    protected long userId(String email) {
        return jdbc.queryForObject("select id from users where email = ?", Long.class, email);
    }
}
