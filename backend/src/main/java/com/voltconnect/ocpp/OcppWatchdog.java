package com.voltconnect.ocpp;

import com.voltconnect.config.AppProperties;
import com.voltconnect.station.ChargingStation;
import com.voltconnect.station.StationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;

/**
 * Detects lost communication: a station marked ONLINE whose last message is older than
 * (heartbeat interval x allowed misses) is set OFFLINE and its stale socket is closed.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OcppWatchdog implements org.springframework.beans.factory.SmartInitializingSingleton {
    private final StationRepository stations;
    private final OcppConnectionRegistry registry;
    private final ChargePointService chargePoints;
    private final AppProperties props;
    private final Clock clock;

    @Scheduled(fixedDelayString = "PT30S", initialDelayString = "PT30S")
    public void check() {
        long limit = (long) props.ocpp().heartbeatIntervalSeconds() * props.ocpp().offlineAfterMissedHeartbeats();
        Instant threshold = clock.instant().minusSeconds(limit);
        for (ChargingStation s : stations.findOnlineWithHeartbeatBefore(threshold)) {
            log.warn("Charge point {} missed heartbeats - marking offline", s.getOcppId());
            registry.find(s.getOcppId()).ifPresent(c -> {
                try {
                    c.getSession().close(CloseStatus.SESSION_NOT_RELIABLE);
                } catch (IOException ignored) {
                    // already closing
                }
            });
            chargePoints.markStale(s.getId());
        }
    }

    /** Before any charge point can connect, stations left ONLINE by a previous run are reset to OFFLINE. */
    @Override
    public void afterSingletonsInstantiated() {
        int n = stations.markAllOffline();
        if (n > 0) {
            log.info("Reset {} stations to OFFLINE at startup", n);
        }
    }
}
