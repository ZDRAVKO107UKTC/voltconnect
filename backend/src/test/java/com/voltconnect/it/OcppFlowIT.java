package com.voltconnect.it;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.http.WebSocket;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

/** Drives the OCPP 1.6J central system like a real charge point and checks the effects through the REST API. */
class OcppFlowIT extends IntegrationTestBase {

    private static final String CP = "VC-DEMO-049";

    /** Minimal OCPP-J charge point client: correlates CALL_RESULTs and accepts every server CALL. */
    class ChargePoint implements WebSocket.Listener {
        final Map<String, CompletableFuture<JsonNode>> pending = new ConcurrentHashMap<>();
        final StringBuilder buf = new StringBuilder();
        final List<String> received = new CopyOnWriteArrayList<>();
        final String cpId;
        WebSocket ws;

        ChargePoint() {
            this(CP);
        }

        ChargePoint(String cpId) {
            this.cpId = cpId;
        }

        ChargePoint connect(String password) throws Exception {
            String auth = Base64.getEncoder().encodeToString((cpId + ":" + password).getBytes(StandardCharsets.UTF_8));
            ws = http.newWebSocketBuilder().header("Authorization", "Basic " + auth).subprotocols("ocpp1.6")
                    .buildAsync(URI.create("ws://localhost:" + port + "/ocpp/" + cpId), this).get(10, TimeUnit.SECONDS);
            return this;
        }

        JsonNode call(String action, ObjectNode payload) throws Exception {
            String id = UUID.randomUUID().toString();
            CompletableFuture<JsonNode> f = new CompletableFuture<>();
            pending.put(id, f);
            ws.sendText(mapper.writeValueAsString(List.of(2, id, action, payload)), true).get();
            return f.get(10, TimeUnit.SECONDS);
        }

        @Override
        public CompletionStage<?> onText(WebSocket w, CharSequence data, boolean last) {
            buf.append(data);
            if (last) {
                try {
                    JsonNode msg = mapper.readTree(buf.toString());
                    buf.setLength(0);
                    String id = msg.get(1).asString();
                    switch (msg.get(0).asInt()) {
                        case 3 -> pending.remove(id).complete(msg.get(2));
                        case 4 -> pending.remove(id).complete(mapper.createObjectNode().put("error", msg.get(2).asString()));
                        case 2 -> {
                            String action = msg.get(2).asString();
                            received.add(action);
                            String status = "UnlockConnector".equals(action) ? "Unlocked" : "Accepted";
                            w.sendText("[3,\"" + id + "\",{\"status\":\"" + status + "\"}]", true);
                        }
                        default -> { }
                    }
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            }
            w.request(1);
            return null;
        }
    }

    private ObjectNode obj() {
        return mapper.createObjectNode();
    }

    @Test
    void rejectsChargePointWithWrongPassword() {
        assertThatThrownBy(() -> new ChargePoint().connect("wrong-password")).isNotNull();
    }

    @Test
    void fullChargingTransactionProducesSessionPaymentAndRealtimeEvents() throws Exception {
        long stationId = jdbc.queryForObject("select id from charging_stations where ocpp_id = ?", Long.class, CP);
        long customerId = userId("customer@voltconnect.demo");
        String idTag = jdbc.queryForObject("select id_tag from users where id = ?", String.class, customerId);
        String token = login("customer@voltconnect.demo");

        // browser realtime channel (JWT in query string) collects events
        List<String> events = new CopyOnWriteArrayList<>();
        http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/ws/events?token=" + token), new WebSocket.Listener() {
            @Override
            public CompletionStage<?> onText(WebSocket w, CharSequence data, boolean last) {
                events.add(data.toString());
                w.request(1);
                return null;
            }
        }).get(10, TimeUnit.SECONDS);

        ChargePoint cp = new ChargePoint().connect(STATION_PASSWORD);
        JsonNode boot = cp.call("BootNotification", obj().put("chargePointVendor", "Test").put("chargePointModel", "IT"));
        assertThat(boot.get("status").asString()).isEqualTo("Accepted");
        assertThat(cp.call("Heartbeat", obj()).has("currentTime")).isTrue();
        cp.call("StatusNotification", obj().put("connectorId", 1).put("status", "Available").put("errorCode", "NoError"));
        assertThat(call("GET", "/stations/" + stationId, null, null).body().get("commStatus").asString()).isEqualTo("ONLINE");

        assertThat(cp.call("Authorize", obj().put("idTag", idTag)).at("/idTagInfo/status").asString()).isEqualTo("Accepted");
        assertThat(cp.call("Authorize", obj().put("idTag", "UNKNOWN01")).at("/idTagInfo/status").asString()).isEqualTo("Invalid");
        assertThat(cp.call("Heartbeat", mapper.createObjectNode()).has("currentTime")).isTrue();
        JsonNode bad = cp.call("StartTransaction", obj().put("connectorId", 1).put("idTag", idTag));
        assertThat(bad.has("error")).as("missing meterStart is a protocol error").isTrue();

        Instant start = Instant.now().minusSeconds(20 * 60);
        JsonNode started = cp.call("StartTransaction", obj().put("connectorId", 1).put("idTag", idTag).put("meterStart", 1000).put("timestamp", start.toString()));
        assertThat(started.at("/idTagInfo/status").asString()).isEqualTo("Accepted");
        int tx = started.get("transactionId").asInt();
        cp.call("StatusNotification", obj().put("connectorId", 1).put("status", "Charging").put("errorCode", "NoError"));

        ObjectNode mv = obj().put("connectorId", 1).put("transactionId", tx);
        ObjectNode sample = mv.putArray("meterValue").addObject().put("timestamp", Instant.now().minusSeconds(60).toString());
        var sv = sample.putArray("sampledValue");
        sv.addObject().put("value", "11000").put("measurand", "Energy.Active.Import.Register").put("unit", "Wh");
        sv.addObject().put("value", "22.0").put("measurand", "Power.Active.Import").put("unit", "kW");
        sv.addObject().put("value", "45").put("measurand", "SoC").put("unit", "Percent");
        cp.call("MeterValues", mv);

        JsonNode active = call("GET", "/sessions/active", token, null).body();
        assertThat(active.get("status").asString()).isEqualTo("ACTIVE");
        assertThat(active.get("energyKwh").decimalValue()).isEqualByComparingTo("10");
        assertThat(active.get("socPercent").asInt()).isEqualTo(45);
        assertThat(active.get("totalCost").isNull()).as("final cost only after stop").isTrue();

        ObjectNode stop = obj().put("transactionId", tx).put("meterStop", 21000).put("timestamp", Instant.now().toString()).put("reason", "Local");
        cp.call("StopTransaction", stop);
        cp.call("StopTransaction", stop); // duplicate delivery must be idempotent

        long sessionId = active.get("id").asLong();
        JsonNode done = call("GET", "/sessions/" + sessionId, token, null).body().get("session");
        assertThat(done.get("status").asString()).isEqualTo("COMPLETED");
        assertThat(done.get("energyKwh").decimalValue()).isEqualByComparingTo("20");
        assertThat(done.get("totalCost").decimalValue()).isPositive();
        assertThat(jdbc.queryForObject("select count(*) from payments where session_id = ? and status = 'SUCCEEDED'", Long.class, sessionId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from invoices i join payments p on p.id = i.payment_id where p.session_id = ?", Long.class, sessionId)).isEqualTo(1);

        await().atMost(java.time.Duration.ofSeconds(10)).untilAsserted(() -> {
            assertThat(events).anyMatch(e -> e.contains("\"session.started\""));
            assertThat(events).anyMatch(e -> e.contains("\"session.completed\""));
            assertThat(events).anyMatch(e -> e.contains("\"station.updated\""));
        });

        // a fault creates exactly one maintenance ticket even when reported repeatedly
        ObjectNode fault = obj().put("connectorId", 1).put("status", "Faulted").put("errorCode", "GroundFailure");
        cp.call("StatusNotification", fault);
        cp.call("StatusNotification", fault);
        assertThat(jdbc.queryForObject("select count(*) from maintenance_tickets where station_id = ? and error_code = 'GroundFailure' and status <> 'RESOLVED'",
                Long.class, stationId)).isEqualTo(1);

        // disconnect -> communication status OFFLINE, independent from the connector status
        cp.ws.sendClose(WebSocket.NORMAL_CLOSURE, "bye").get();
        await().atMost(java.time.Duration.ofSeconds(10)).untilAsserted(() ->
                assertThat(call("GET", "/stations/" + stationId, null, null).body().get("commStatus").asString()).isEqualTo("OFFLINE"));
    }

    @Test
    void staffCommandsRespectRolesAndAreAudited() throws Exception {
        String cpId = "VC-DEMO-048";
        long stationId = jdbc.queryForObject("select id from charging_stations where ocpp_id = ?", Long.class, cpId);
        ChargePoint cp = new ChargePoint(cpId).connect(STATION_PASSWORD);
        cp.call("BootNotification", obj().put("chargePointVendor", "Test").put("chargePointModel", "IT"));
        String technician = login("technician@voltconnect.demo");
        String base = "/stations/" + stationId + "/ocpp/";

        Res unlock = call("POST", base + "unlock-connector", technician, Map.of("connectorNumber", 1));
        assertThat(unlock.status()).isEqualTo(200);
        assertThat(unlock.body().get("status").asString()).isEqualTo("ACCEPTED");
        Res trigger = call("POST", base + "trigger-message", technician, Map.of("requestedMessage", "StatusNotification"));
        assertThat(trigger.body().get("status").asString()).isEqualTo("ACCEPTED");
        assertThat(cp.received).contains("UnlockConnector", "TriggerMessage");

        assertThat(call("POST", base + "trigger-message", technician, Map.of("requestedMessage", "DeleteEverything")).status()).isEqualTo(400);
        assertThat(call("POST", base + "unlock-connector", technician, Map.of("connectorNumber", 99)).status()).isEqualTo(404);
        assertThat(call("POST", base + "reset", technician, Map.of("hard", false)).status()).as("reset is for admin/operator").isEqualTo(403);
        assertThat(call("POST", base + "unlock-connector", login("customer@voltconnect.demo"), Map.of("connectorNumber", 1)).status()).isEqualTo(403);

        assertThat(jdbc.queryForObject("select count(*) from audit_logs where action in ('OCPP_UNLOCKCONNECTOR', 'OCPP_TRIGGERMESSAGE') and entity_id = ?",
                Long.class, String.valueOf(stationId))).isEqualTo(2);
        cp.ws.sendClose(WebSocket.NORMAL_CLOSURE, "bye").get();
    }
}
