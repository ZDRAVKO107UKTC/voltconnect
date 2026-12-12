package com.voltconnect.analytics;

import com.voltconnect.security.UserPrincipal;
import com.voltconnect.user.RoleName;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;

import java.time.LocalDate;
import java.time.ZoneId;

/** Period and scope filter shared by all analytics queries. Operators are always restricted to their own network. */
public record AnalyticsFilter(LocalDate from, LocalDate to, String city, Long operatorId, Long stationId) {
    static final ZoneId ZONE = ZoneId.of("Europe/Sofia");

    public static AnalyticsFilter of(UserPrincipal p, LocalDate from, LocalDate to, String city, Long operatorId, Long stationId) {
        LocalDate t = to == null ? LocalDate.now(ZONE) : to;
        LocalDate f = from == null ? t.minusDays(29) : from;
        if (f.isAfter(t)) {
            LocalDate tmp = f;
            f = t;
            t = tmp;
        }
        Long op = operatorId;
        if (p.has(RoleName.OPERATOR) && !p.isAdmin()) {
            op = p.operatorId() == null ? -1L : p.operatorId();
        }
        return new AnalyticsFilter(f, t, city == null || city.isBlank() ? null : city, op, stationId);
    }

    /** SQL fragment on alias "st" (charging_stations). */
    String stationWhere() {
        StringBuilder sb = new StringBuilder();
        if (city != null) sb.append(" and st.city = :city");
        if (operatorId != null) sb.append(" and st.operator_id = :operatorId");
        if (stationId != null) sb.append(" and st.id = :stationId");
        return sb.toString();
    }

    MapSqlParameterSource params() {
        return new MapSqlParameterSource()
                .addValue("from", java.sql.Timestamp.from(from.atStartOfDay(ZONE).toInstant()))
                .addValue("to", java.sql.Timestamp.from(to.plusDays(1).atStartOfDay(ZONE).toInstant()))
                .addValue("city", city).addValue("operatorId", operatorId).addValue("stationId", stationId);
    }
}
