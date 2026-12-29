package com.voltconnect.it;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

class ReservationConcurrencyIT extends IntegrationTestBase {

    private static final ZoneId SOFIA = ZoneId.of("Europe/Sofia");

    /** A reservable connector (public, active station, not faulted) that has no reservations yet. */
    private static final String FREE_CONNECTOR = """
            select c.id from connectors c join charging_stations s on s.id = c.station_id
            where s.is_public and s.operational_status = 'ACTIVE' and c.status not in ('FAULTED', 'UNAVAILABLE')
              and s.ocpp_id <> 'VC-DEMO-049'
              and not exists (select 1 from reservations r where r.connector_id = c.id)
            order by c.id desc""";

    /** Registers a new customer (so no pre-existing reservations count against the limit) and returns its token. */
    private String freshCustomer(String tag) throws Exception {
        Res r = call("POST", "/auth/register", null, Map.of("email", "res." + tag + "." + System.nanoTime() + "@example.test",
                "password", "Secret123", "firstName", "Res", "lastName", "Test"));
        if (r.status() != 201) {
            throw new IllegalStateException("register failed " + r);
        }
        return r.body().get("accessToken").asString();
    }

    private static Map<String, Object> slot(Long connectorId, Instant start, long seconds) {
        return Map.of("connectorId", connectorId, "startTime", start.toString(), "endTime", start.plusSeconds(seconds).toString());
    }

    @Test
    void parallelBookingsOfTheSameSlotProduceExactlyOneReservation() throws Exception {
        Long connectorId = jdbc.queryForObject(FREE_CONNECTOR + " limit 1", Long.class);
        Instant start = LocalDate.now(SOFIA).plusDays(6).atTime(LocalTime.of(3, 0)).atZone(SOFIA).toInstant();
        Map<String, Object> body = slot(connectorId, start, 3600);

        List<String> tokens = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            tokens.add(freshCustomer("p" + i));
        }
        ExecutorService pool = Executors.newFixedThreadPool(tokens.size());
        List<Future<Integer>> results = new ArrayList<>();
        for (String t : tokens) {
            results.add(pool.submit((Callable<Integer>) () -> call("POST", "/reservations", t, body).status()));
        }
        List<Integer> codes = new ArrayList<>();
        for (Future<Integer> f : results) {
            codes.add(f.get());
        }
        pool.shutdown();

        assertThat(codes).as("status codes %s", codes).filteredOn(c -> c == 201).hasSize(1);
        assertThat(codes).as("status codes %s", codes).filteredOn(c -> c == 409).hasSize(tokens.size() - 1);
        Long rows = jdbc.queryForObject("select count(*) from reservations where connector_id = ? and start_time = ?::timestamptz",
                Long.class, connectorId, start.toString());
        assertThat(rows).isEqualTo(1);
    }

    @Test
    void overlappingAndInvalidReservationsAreRejected() throws Exception {
        String token = freshCustomer("a");
        Long connectorId = jdbc.queryForObject(FREE_CONNECTOR + " offset 1 limit 1", Long.class);
        Instant start = LocalDate.now(SOFIA).plusDays(5).atTime(LocalTime.of(4, 0)).atZone(SOFIA).toInstant();
        assertThat(call("POST", "/reservations", token, slot(connectorId, start, 3600)).status()).isEqualTo(201);
        // another customer, overlapping by 30 minutes
        assertThat(call("POST", "/reservations", freshCustomer("b"), slot(connectorId, start.plusSeconds(1800), 3600)).status())
                .isEqualTo(409);
        // too long (> 120 min) and too short (< 15 min)
        assertThat(call("POST", "/reservations", token, slot(connectorId, start.plusSeconds(7200), 3 * 3600)).status()).isEqualTo(400);
        assertThat(call("POST", "/reservations", token, slot(connectorId, start.plusSeconds(7200), 300)).status()).isEqualTo(400);
        // in the past
        assertThat(call("POST", "/reservations", token, slot(connectorId, Instant.parse("2020-01-01T10:00:00Z"), 3600)).status())
                .isEqualTo(400);
    }
}
