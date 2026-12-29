package com.voltconnect.it;

import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AuthAndAuthorizationIT extends IntegrationTestBase {

    @Test
    void registerLoginAndProfile() throws Exception {
        Res bad = call("POST", "/auth/register", null, Map.of("email", "not-an-email", "password", "short", "firstName", "", "lastName", "X"));
        assertThat(bad.status()).isEqualTo(400);
        assertThat(bad.body().get("fieldErrors").has("email")).isTrue();

        Map<String, String> reg = Map.of("email", "new.user@example.test", "password", "Secret123", "firstName", "Нов", "lastName", "Потребител");
        Res ok = call("POST", "/auth/register", null, reg);
        assertThat(ok.status()).isEqualTo(201);
        assertThat(ok.body().at("/user/roles/0").asString()).isEqualTo("CUSTOMER");
        assertThat(call("POST", "/auth/register", null, reg).status()).isEqualTo(409);

        String hash = jdbc.queryForObject("select password_hash from users where email = 'new.user@example.test'", String.class);
        assertThat(hash).startsWith("$2").doesNotContain("Secret123");

        Res wrong = call("POST", "/auth/login", null, Map.of("email", "new.user@example.test", "password", "Wrong1234"));
        assertThat(wrong.status()).isEqualTo(401);
        Res me = call("GET", "/users/me", ok.body().get("accessToken").asString(), null);
        assertThat(me.body().get("email").asString()).isEqualTo("new.user@example.test");
    }

    @Test
    void refreshTokenRotationDetectsReuse() throws Exception {
        HttpResponse<String> login = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/login"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"customer@voltconnect.demo\",\"password\":\"" + PASSWORD + "\"}")).build(),
                HttpResponse.BodyHandlers.ofString());
        String cookie1 = login.headers().firstValue("Set-Cookie").orElseThrow().split(";")[0];
        assertThat(login.headers().firstValue("Set-Cookie").orElseThrow()).contains("HttpOnly").contains("SameSite=Strict");

        HttpResponse<String> r1 = refresh(cookie1, true);
        assertThat(r1.statusCode()).isEqualTo(200);
        String cookie2 = r1.headers().firstValue("Set-Cookie").orElseThrow().split(";")[0];
        assertThat(cookie2).isNotEqualTo(cookie1);

        assertThat(refresh(cookie2, false).statusCode()).as("CSRF header required").isEqualTo(403);
        assertThat(refresh(cookie1, true).statusCode()).as("old token reuse").isEqualTo(401);
        assertThat(refresh(cookie2, true).statusCode()).as("whole family revoked after reuse").isEqualTo(401);
    }

    private HttpResponse<String> refresh(String cookie, boolean xhr) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/refresh"))
                .header("Cookie", cookie).POST(HttpRequest.BodyPublishers.noBody());
        if (xhr) {
            b.header("X-Requested-With", "XMLHttpRequest");
        }
        return http.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void roleBasedAccessIsEnforcedByTheBackend() throws Exception {
        assertThat(call("GET", "/sessions", null, null).status()).isEqualTo(401);
        assertThat(call("GET", "/stations/map", null, null).status()).isEqualTo(200);
        assertThat(call("GET", "/users/me", "forged.jwt.token", null).status()).isEqualTo(401);

        String customer = login("customer@voltconnect.demo");
        assertThat(call("GET", "/admin/settings", customer, null).status()).isEqualTo(403);
        assertThat(call("GET", "/analytics/overview", customer, null).status()).isEqualTo(403);
        assertThat(call("GET", "/users", customer, null).status()).isEqualTo(403);
        assertThat(call("GET", "/maintenance/tickets", customer, null).status()).isEqualTo(403);

        String technician = login("technician@voltconnect.demo");
        assertThat(call("GET", "/maintenance/tickets", technician, null).status()).isEqualTo(200);
        assertThat(call("GET", "/payments/all", technician, null).status()).isEqualTo(403);

        String admin = login("admin@voltconnect.demo");
        assertThat(call("GET", "/admin/settings", admin, null).status()).isEqualTo(200);
        assertThat(call("GET", "/users?q=customer", admin, null).body().get("totalElements").asInt()).isGreaterThan(0);
    }

    @Test
    void objectLevelAuthorizationProtectsOtherUsersData() throws Exception {
        long other = userId("customer9@voltconnect.demo");
        Long foreignSession = jdbc.queryForObject("select id from charging_sessions where user_id = ? limit 1", Long.class, other);
        Long foreignVehicle = jdbc.queryForObject("select id from vehicles where user_id = ? limit 1", Long.class, other);
        Long foreignPayment = jdbc.queryForObject("select p.id from payments p join charging_sessions s on s.id = p.session_id where s.user_id = ? limit 1", Long.class, other);

        String customer = login("customer@voltconnect.demo");
        assertThat(call("GET", "/sessions/" + foreignSession, customer, null).status()).isIn(403, 404);
        assertThat(call("PUT", "/vehicles/" + foreignVehicle, customer, Map.of("make", "X", "model", "Y")).status()).isIn(403, 404);
        assertThat(call("DELETE", "/vehicles/" + foreignVehicle, customer, null).status()).isIn(403, 404);
        assertThat(call("GET", "/payments/" + foreignPayment + "/receipt", customer, null).status()).isIn(403, 404);
        assertThat(call("POST", "/sessions/" + foreignSession + "/stop", customer, null).status()).isIn(403, 404, 409);
    }

    @Test
    void operatorOnlySeesOwnStations() throws Exception {
        String operator = login("operator@voltconnect.demo");
        Long opId = jdbc.queryForObject("select operator_id from users where email = 'operator@voltconnect.demo'", Long.class);
        Long foreign = jdbc.queryForObject("select id from charging_stations where operator_id <> ? limit 1", Long.class, opId);
        Res managed = call("GET", "/stations/managed", operator, null);
        managed.body().forEach(s -> assertThat(s.get("operatorName").asString()).isNotBlank());
        long own = jdbc.queryForObject("select count(*) from charging_stations where operator_id = ?", Long.class, opId);
        assertThat(managed.body().size()).isEqualTo((int) own);
        assertThat(call("PATCH", "/stations/" + foreign + "/operational-status", operator, Map.of("status", "MAINTENANCE")).status()).isEqualTo(403);
    }

    @Test
    void validationAndSqlInjectionAttemptsAreHarmless() throws Exception {
        Res r = call("GET", "/stations/map?q=%27%20or%201%3D1--", null, null);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.body().size()).isZero();
        String admin = login("admin@voltconnect.demo");
        Res audit = call("GET", "/admin/audit-logs?q=%25%27%3B%20drop%20table%20users%3B--", admin, null);
        assertThat(audit.status()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from users", Long.class)).isGreaterThan(0);
    }
}
