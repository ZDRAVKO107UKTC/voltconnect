package com.voltconnect.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/** Strongly typed application settings bound from the "voltconnect" prefix. */
@ConfigurationProperties(prefix = "voltconnect")
public record AppProperties(Security security, Ocpp ocpp, Reservations reservations, Pricing pricing,
                            Simulator simulator, Demo demo) {

    public record Security(String jwtSecret, int accessTokenTtlMinutes, int refreshTokenTtlDays,
                           List<String> corsAllowedOrigins, boolean refreshCookieSecure, int authRateLimitPerMinute) {}

    public record Ocpp(int heartbeatIntervalSeconds, int offlineAfterMissedHeartbeats, int callTimeoutSeconds) {}

    public record Reservations(int minMinutes, int maxMinutes, int maxDaysAhead, int reminderMinutesBefore) {}

    public record Pricing(String timezone, int vatPercent) {}

    public record Simulator(boolean enabled, String baseUrl, String controlToken) {}

    public record Demo(String userPassword, String stationPassword) {}
}
