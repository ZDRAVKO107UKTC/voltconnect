package com.voltconnect.tariff;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;

@Entity
@Table(name = "tariffs")
@Getter
@Setter
public class Tariff {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String currency = "EUR";
    private BigDecimal pricePerKwh;
    private BigDecimal pricePerMinute = BigDecimal.ZERO;
    private BigDecimal startFee = BigDecimal.ZERO;
    private BigDecimal idleFeePerMinute = BigDecimal.ZERO;
    private int idleGraceMinutes = 10;
    private BigDecimal nightPricePerKwh;
    private LocalTime nightStart;
    private LocalTime nightEnd;
    private boolean active = true;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    @Version
    private long version;

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
