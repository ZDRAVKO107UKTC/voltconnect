package com.voltconnect.analytics;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {
    private final NamedParameterJdbcTemplate jdbc;

    public record Overview(long totalStations, long activeStations, long onlineStations, long faultedStations,
                           long connectorsAvailable, long connectorsOccupied, long connectorsFaulted, long activeSessions,
                           BigDecimal energyKwhPeriod, BigDecimal revenuePeriod, long sessionsPeriod, BigDecimal revenueToday,
                           BigDecimal revenueMonth, BigDecimal avgDurationMinutes, BigDecimal networkLoadPercent, long registeredUsers,
                           long openTickets) {}

    public record TimePoint(String period, BigDecimal revenue, long sessions, BigDecimal energyKwh) {}

    public record HourPoint(int hour, long sessions, BigDecimal energyKwh) {}

    public record StationStat(Long stationId, String name, String city, long sessions, BigDecimal energyKwh, BigDecimal revenue,
                              BigDecimal utilizationPercent) {}

    public record TypeStat(String connectorType, long sessions, BigDecimal energyKwh) {}

    public record FaultPoint(String period, long faults) {}

    public record EfficiencyPoint(String period, BigDecimal utilizationPercent, BigDecimal avgEnergyPerSession, BigDecimal avgRevenuePerSession) {}

    private static final String SESSIONS = " from charging_sessions cs join charging_stations st on st.id = cs.station_id ";

    public Overview overview(AnalyticsFilter f) {
        MapSqlParameterSource p = f.params();
        String w = f.stationWhere();
        var stationRow = jdbc.queryForMap("""
                select count(*) total,
                       count(*) filter (where st.operational_status = 'ACTIVE') active,
                       count(*) filter (where st.comm_status = 'ONLINE') online,
                       count(*) filter (where st.operational_status = 'MAINTENANCE'
                           or exists (select 1 from connectors c where c.station_id = st.id and c.status = 'FAULTED')) faulted
                from charging_stations st where 1=1""" + w, p);
        var connRow = jdbc.queryForMap("""
                select count(*) filter (where c.status = 'AVAILABLE' and st.comm_status = 'ONLINE') available,
                       count(*) filter (where c.status in ('CHARGING','PREPARING','SUSPENDED','FINISHING') and st.comm_status = 'ONLINE') occupied,
                       count(*) filter (where c.status = 'FAULTED') faulted,
                       count(*) filter (where c.status not in ('FAULTED','UNAVAILABLE','OFFLINE') and st.comm_status = 'ONLINE') usable
                from connectors c join charging_stations st on st.id = c.station_id where 1=1""" + w, p);
        var periodRow = jdbc.queryForMap("select coalesce(sum(cs.energy_kwh),0) energy, count(*) sessions, "
                + "coalesce(avg(extract(epoch from (cs.end_time - cs.start_time)) / 60), 0) avg_min"
                + SESSIONS + "where cs.status = 'COMPLETED' and cs.start_time >= :from and cs.start_time < :to" + w, p);
        BigDecimal revenuePeriod = revenue(w, p, "pay.created_at >= :from and pay.created_at < :to");
        BigDecimal revenueToday = revenue(w, p, "pay.created_at >= date_trunc('day', now() at time zone 'Europe/Sofia') at time zone 'Europe/Sofia'");
        BigDecimal revenueMonth = revenue(w, p, "pay.created_at >= date_trunc('month', now() at time zone 'Europe/Sofia') at time zone 'Europe/Sofia'");
        Long active = jdbc.queryForObject("select count(*)" + SESSIONS + "where cs.status = 'ACTIVE'" + w, p, Long.class);
        Long users = jdbc.queryForObject("select count(*) from users", p, Long.class);
        Long tickets = jdbc.queryForObject("select count(*) from maintenance_tickets t join charging_stations st on st.id = t.station_id "
                + "where t.status <> 'RESOLVED'" + w, p, Long.class);
        long usable = num(connRow.get("usable")).longValue();
        long occupied = num(connRow.get("occupied")).longValue();
        BigDecimal load = usable == 0 ? BigDecimal.ZERO
                : BigDecimal.valueOf(occupied * 100.0 / usable).setScale(1, RoundingMode.HALF_UP);
        return new Overview(num(stationRow.get("total")).longValue(), num(stationRow.get("active")).longValue(),
                num(stationRow.get("online")).longValue(), num(stationRow.get("faulted")).longValue(),
                num(connRow.get("available")).longValue(), occupied, num(connRow.get("faulted")).longValue(), active == null ? 0 : active,
                dec(periodRow.get("energy"), 1), revenuePeriod, num(periodRow.get("sessions")).longValue(), revenueToday, revenueMonth,
                dec(periodRow.get("avg_min"), 1), load, users == null ? 0 : users, tickets == null ? 0 : tickets);
    }

    private BigDecimal revenue(String w, MapSqlParameterSource p, String condition) {
        BigDecimal v = jdbc.queryForObject("select coalesce(sum(pay.amount),0) from payments pay "
                + "join charging_sessions cs on cs.id = pay.session_id join charging_stations st on st.id = cs.station_id "
                + "where pay.status = 'SUCCEEDED' and " + condition + w, p, BigDecimal.class);
        return v == null ? BigDecimal.ZERO : v.setScale(2, RoundingMode.HALF_UP);
    }

    /** granularity: day | month (local time). */
    public List<TimePoint> timeline(AnalyticsFilter f, String granularity) {
        String unit = "month".equals(granularity) ? "month" : "day";
        String fmt = "month".equals(unit) ? "YYYY-MM" : "YYYY-MM-DD";
        return jdbc.query("select to_char(date_trunc('" + unit + "', cs.end_time at time zone 'Europe/Sofia'), '" + fmt + "') period, "
                        + "coalesce(sum(pay.amount) filter (where pay.status = 'SUCCEEDED'),0) revenue, count(*) sessions, coalesce(sum(cs.energy_kwh),0) energy"
                        + SESSIONS + "left join payments pay on pay.session_id = cs.id "
                        + "where cs.status = 'COMPLETED' and cs.end_time >= :from and cs.end_time < :to" + f.stationWhere()
                        + " group by 1 order by 1",
                f.params(), (rs, i) -> new TimePoint(rs.getString("period"), rs.getBigDecimal("revenue").setScale(2, RoundingMode.HALF_UP),
                        rs.getLong("sessions"), rs.getBigDecimal("energy").setScale(1, RoundingMode.HALF_UP)));
    }

    public List<HourPoint> hourlyLoad(AnalyticsFilter f) {
        List<HourPoint> rows = jdbc.query("select extract(hour from cs.start_time at time zone 'Europe/Sofia')::int h, count(*) n, "
                        + "coalesce(sum(cs.energy_kwh),0) e" + SESSIONS + "where cs.start_time >= :from and cs.start_time < :to"
                        + f.stationWhere() + " group by 1 order by 1",
                f.params(), (rs, i) -> new HourPoint(rs.getInt("h"), rs.getLong("n"), rs.getBigDecimal("e").setScale(1, RoundingMode.HALF_UP)));
        HourPoint[] all = new HourPoint[24];
        for (int h = 0; h < 24; h++) all[h] = new HourPoint(h, 0, BigDecimal.ZERO);
        rows.forEach(r -> all[r.hour()] = r);
        return List.of(all);
    }

    /** Utilisation = charging time / (connectors x period length). */
    public List<StationStat> stations(AnalyticsFilter f, int limit) {
        MapSqlParameterSource p = f.params().addValue("limit", Math.min(Math.max(limit, 1), 500));
        return jdbc.query("""
                select st.id, st.name, st.city, count(cs.id) n, coalesce(sum(cs.energy_kwh),0) e,
                       coalesce(sum(pay.amount) filter (where pay.status = 'SUCCEEDED'),0) r,
                       coalesce(sum(extract(epoch from (cs.end_time - cs.start_time))),0) secs,
                       (select count(*) from connectors c where c.station_id = st.id) conns
                from charging_stations st
                left join charging_sessions cs on cs.station_id = st.id and cs.status = 'COMPLETED' and cs.start_time >= :from and cs.start_time < :to
                left join payments pay on pay.session_id = cs.id
                where 1=1""" + f.stationWhere() + " group by st.id order by n desc, st.name limit :limit",
                p, (rs, i) -> {
                    double periodSecs = (double) java.time.Duration.between(f.from().atStartOfDay(), f.to().plusDays(1).atStartOfDay()).getSeconds();
                    long conns = Math.max(1, rs.getLong("conns"));
                    BigDecimal util = BigDecimal.valueOf(rs.getDouble("secs") * 100.0 / (periodSecs * conns)).setScale(1, RoundingMode.HALF_UP);
                    return new StationStat(rs.getLong("id"), rs.getString("name"), rs.getString("city"), rs.getLong("n"),
                            rs.getBigDecimal("e").setScale(1, RoundingMode.HALF_UP), rs.getBigDecimal("r").setScale(2, RoundingMode.HALF_UP), util);
                });
    }

    public List<TypeStat> connectorTypes(AnalyticsFilter f) {
        return jdbc.query("select ct.code, count(*) n, coalesce(sum(cs.energy_kwh),0) e" + SESSIONS
                        + "join connectors c on c.id = cs.connector_id join connector_types ct on ct.id = c.connector_type_id "
                        + "where cs.start_time >= :from and cs.start_time < :to" + f.stationWhere() + " group by ct.code order by n desc",
                f.params(), (rs, i) -> new TypeStat(rs.getString("code"), rs.getLong("n"), rs.getBigDecimal("e").setScale(1, RoundingMode.HALF_UP)));
    }

    public List<FaultPoint> faults(AnalyticsFilter f, String granularity) {
        String unit = "day".equals(granularity) ? "day" : "month";
        String fmt = "month".equals(unit) ? "YYYY-MM" : "YYYY-MM-DD";
        return jdbc.query("select to_char(date_trunc('" + unit + "', e.created_at at time zone 'Europe/Sofia'), '" + fmt + "') period, count(*) n "
                        + "from station_events e join charging_stations st on st.id = e.station_id "
                        + "where e.event_type = 'FAULT' and e.created_at >= :from and e.created_at < :to" + f.stationWhere() + " group by 1 order by 1",
                f.params(), (rs, i) -> new FaultPoint(rs.getString("period"), rs.getLong("n")));
    }

    public List<EfficiencyPoint> efficiency(AnalyticsFilter f) {
        Long connectors = jdbc.queryForObject("select count(*) from connectors c join charging_stations st on st.id = c.station_id where 1=1"
                + f.stationWhere(), f.params(), Long.class);
        long conns = connectors == null || connectors == 0 ? 1 : connectors;
        return jdbc.query("select to_char(date_trunc('month', cs.start_time at time zone 'Europe/Sofia'), 'YYYY-MM') period, "
                        + "sum(extract(epoch from (cs.end_time - cs.start_time))) secs, count(*) n, coalesce(avg(cs.energy_kwh),0) avg_e, "
                        + "coalesce(avg(cs.total_cost),0) avg_r, "
                        + "extract(epoch from (date_trunc('month', min(cs.start_time at time zone 'Europe/Sofia')) + interval '1 month' "
                        + " - date_trunc('month', min(cs.start_time at time zone 'Europe/Sofia')))) month_secs"
                        + SESSIONS + "where cs.status = 'COMPLETED' and cs.start_time >= :from and cs.start_time < :to" + f.stationWhere()
                        + " group by 1 order by 1",
                f.params(), (rs, i) -> new EfficiencyPoint(rs.getString("period"),
                        BigDecimal.valueOf(rs.getDouble("secs") * 100.0 / (rs.getDouble("month_secs") * conns)).setScale(2, RoundingMode.HALF_UP),
                        rs.getBigDecimal("avg_e").setScale(1, RoundingMode.HALF_UP), rs.getBigDecimal("avg_r").setScale(2, RoundingMode.HALF_UP)));
    }

    private static Number num(Object o) {
        return o == null ? 0 : (Number) o;
    }

    private static BigDecimal dec(Object o, int scale) {
        return o == null ? BigDecimal.ZERO : new BigDecimal(o.toString()).setScale(scale, RoundingMode.HALF_UP);
    }
}
