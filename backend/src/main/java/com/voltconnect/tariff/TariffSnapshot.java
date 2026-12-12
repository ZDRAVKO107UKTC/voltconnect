package com.voltconnect.tariff;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;

/** Immutable copy of the tariff that was in force when a session started. */
@Entity
@Table(name = "tariff_snapshots")
@Getter
@Setter
public class TariffSnapshot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long tariffId;
    private String name;
    private String currency;
    private BigDecimal pricePerKwh;
    private BigDecimal pricePerMinute;
    private BigDecimal startFee;
    private BigDecimal idleFeePerMinute;
    private int idleGraceMinutes;
    private BigDecimal nightPricePerKwh;
    private LocalTime nightStart;
    private LocalTime nightEnd;
    private Instant createdAt = Instant.now();

    public static TariffSnapshot of(Tariff t) {
        TariffSnapshot s = new TariffSnapshot();
        s.tariffId = t.getId();
        s.name = t.getName();
        s.currency = t.getCurrency();
        s.pricePerKwh = t.getPricePerKwh();
        s.pricePerMinute = t.getPricePerMinute();
        s.startFee = t.getStartFee();
        s.idleFeePerMinute = t.getIdleFeePerMinute();
        s.idleGraceMinutes = t.getIdleGraceMinutes();
        s.nightPricePerKwh = t.getNightPricePerKwh();
        s.nightStart = t.getNightStart();
        s.nightEnd = t.getNightEnd();
        return s;
    }
}
