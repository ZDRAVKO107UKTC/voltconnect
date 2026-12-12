package com.voltconnect.tariff;

import com.voltconnect.config.AppProperties;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;

/**
 * Calculates the price of a charging session from an immutable tariff snapshot.
 * Rules:
 *  - energy is billed per kWh; the night rate applies when the session STARTS inside the night window
 *    (local time of the network, Europe/Sofia by default);
 *  - time component: started minutes x price per minute;
 *  - idle (blocking) fee: minutes between the last moment the car drew power and the end of the session,
 *    minus the grace period;
 *  - promo discount is applied to the subtotal; all amounts are rounded HALF_UP to cents.
 */
@Service
public class PricingService {
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private final ZoneId zone;

    public PricingService(AppProperties props) {
        this.zone = ZoneId.of(props.pricing().timezone());
    }

    public record CostBreakdown(BigDecimal energyPricePerKwh, boolean nightRate, BigDecimal energyKwh, BigDecimal energyCost,
                                long billedMinutes, BigDecimal timeCost, long idleMinutes, BigDecimal idleCost,
                                BigDecimal startFee, BigDecimal subtotal, BigDecimal discount, BigDecimal total, String currency) {}

    public CostBreakdown calculate(TariffSnapshot t, Instant start, Instant end, BigDecimal energyKwh,
                                   Instant lastChargingAt, BigDecimal discountPercent) {
        if (end.isBefore(start)) {
            throw new IllegalArgumentException("end before start");
        }
        BigDecimal energy = energyKwh == null || energyKwh.signum() < 0 ? BigDecimal.ZERO : energyKwh;
        boolean night = isNight(t, start);
        BigDecimal pricePerKwh = night ? t.getNightPricePerKwh() : t.getPricePerKwh();

        long seconds = Duration.between(start, end).getSeconds();
        long minutes = (seconds + 59) / 60;
        BigDecimal energyCost = energy.multiply(pricePerKwh);
        BigDecimal timeCost = t.getPricePerMinute().multiply(BigDecimal.valueOf(minutes));

        long idleMinutes = 0;
        if (lastChargingAt != null && lastChargingAt.isBefore(end)) {
            long idle = Duration.between(lastChargingAt, end).toMinutes() - t.getIdleGraceMinutes();
            idleMinutes = Math.max(0, idle);
        }
        BigDecimal idleCost = t.getIdleFeePerMinute().multiply(BigDecimal.valueOf(idleMinutes));

        BigDecimal subtotal = t.getStartFee().add(energyCost).add(timeCost).add(idleCost).setScale(2, RoundingMode.HALF_UP);
        BigDecimal discount = BigDecimal.ZERO.setScale(2);
        if (discountPercent != null && discountPercent.signum() > 0) {
            discount = subtotal.multiply(discountPercent).divide(HUNDRED, 2, RoundingMode.HALF_UP);
        }
        BigDecimal total = subtotal.subtract(discount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        return new CostBreakdown(pricePerKwh, night, energy, energyCost.setScale(2, RoundingMode.HALF_UP), minutes,
                timeCost.setScale(2, RoundingMode.HALF_UP), idleMinutes, idleCost.setScale(2, RoundingMode.HALF_UP),
                t.getStartFee().setScale(2, RoundingMode.HALF_UP), subtotal, discount, total, t.getCurrency());
    }

    boolean isNight(TariffSnapshot t, Instant at) {
        if (t.getNightPricePerKwh() == null || t.getNightStart() == null || t.getNightEnd() == null) {
            return false;
        }
        LocalTime local = at.atZone(zone).toLocalTime();
        LocalTime from = t.getNightStart();
        LocalTime to = t.getNightEnd();
        if (from.isBefore(to)) {
            return !local.isBefore(from) && local.isBefore(to);
        }
        return !local.isBefore(from) || local.isBefore(to); // window crosses midnight
    }
}
