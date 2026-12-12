package com.voltconnect.unit;

import com.voltconnect.config.AppProperties;
import com.voltconnect.tariff.PricingService;
import com.voltconnect.tariff.TariffSnapshot;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PricingServiceTest {

    private final PricingService pricing = new PricingService(
            new AppProperties(null, null, null, new AppProperties.Pricing("Europe/Sofia", 20), null, null));

    private static TariffSnapshot tariff() {
        TariffSnapshot t = new TariffSnapshot();
        t.setName("Test");
        t.setCurrency("EUR");
        t.setPricePerKwh(new BigDecimal("0.50"));
        t.setPricePerMinute(new BigDecimal("0.02"));
        t.setStartFee(new BigDecimal("1.00"));
        t.setIdleFeePerMinute(new BigDecimal("0.10"));
        t.setIdleGraceMinutes(10);
        return t;
    }

    // 10:00 UTC = 12:00 Europe/Sofia (winter)
    private static final Instant DAY = Instant.parse("2026-01-15T10:00:00Z");

    @Test
    void energyTimeAndStartFee() {
        var r = pricing.calculate(tariff(), DAY, DAY.plusSeconds(30 * 60), new BigDecimal("20"), null, null);
        // 1.00 + 20 * 0.50 + 30 * 0.02 = 11.60
        assertThat(r.total()).isEqualByComparingTo("11.60");
        assertThat(r.billedMinutes()).isEqualTo(30);
        assertThat(r.nightRate()).isFalse();
    }

    @Test
    void partialMinutesAreRoundedUp() {
        var r = pricing.calculate(tariff(), DAY, DAY.plusSeconds(61), BigDecimal.ZERO, null, null);
        assertThat(r.billedMinutes()).isEqualTo(2);
    }

    @Test
    void idleFeeOnlyAfterGracePeriod() {
        Instant end = DAY.plusSeconds(60 * 60);
        Instant lastCharging = end.minusSeconds(25 * 60); // 25 min idle, 10 grace -> 15 billed
        var r = pricing.calculate(tariff(), DAY, end, new BigDecimal("10"), lastCharging, null);
        assertThat(r.idleMinutes()).isEqualTo(15);
        assertThat(r.idleCost()).isEqualByComparingTo("1.50");

        var withinGrace = pricing.calculate(tariff(), DAY, end, new BigDecimal("10"), end.minusSeconds(5 * 60), null);
        assertThat(withinGrace.idleMinutes()).isZero();
    }

    @Test
    void nightRateAppliesAcrossMidnightWindowInSofiaTime() {
        TariffSnapshot t = tariff();
        t.setNightPricePerKwh(new BigDecimal("0.30"));
        t.setNightStart(LocalTime.of(22, 0));
        t.setNightEnd(LocalTime.of(6, 0));
        Instant night = Instant.parse("2026-01-15T21:30:00Z"); // 23:30 Sofia
        var r = pricing.calculate(t, night, night.plusSeconds(60), new BigDecimal("10"), null, null);
        assertThat(r.nightRate()).isTrue();
        assertThat(r.energyPricePerKwh()).isEqualByComparingTo("0.30");
        assertThat(pricing.calculate(t, DAY, DAY.plusSeconds(60), BigDecimal.ONE, null, null).nightRate()).isFalse();
    }

    @Test
    void promoDiscountIsAppliedToSubtotalWithHalfUpRounding() {
        var r = pricing.calculate(tariff(), DAY, DAY.plusSeconds(60), new BigDecimal("3.333"), null, new BigDecimal("10"));
        // subtotal 1.00 + 1.6665 + 0.02 = 2.6865 -> 2.69; discount 0.269 -> 0.27; total 2.42
        assertThat(r.subtotal()).isEqualByComparingTo("2.69");
        assertThat(r.discount()).isEqualByComparingTo("0.27");
        assertThat(r.total()).isEqualByComparingTo("2.42");
    }

    @Test
    void negativeEnergyIsTreatedAsZeroAndInvalidIntervalRejected() {
        var r = pricing.calculate(tariff(), DAY, DAY, new BigDecimal("-5"), null, null);
        assertThat(r.energyKwh()).isEqualByComparingTo("0");
        assertThatThrownBy(() -> pricing.calculate(tariff(), DAY, DAY.minusSeconds(1), BigDecimal.ONE, null, null))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
