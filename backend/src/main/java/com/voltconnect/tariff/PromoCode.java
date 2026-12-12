package com.voltconnect.tariff;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "promo_codes")
@Getter
@Setter
public class PromoCode {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private BigDecimal discountPercent;
    private Instant validFrom;
    private Instant validTo;
    private Integer maxUses;
    private int usedCount;
    private boolean active = true;

    public boolean isUsableAt(Instant now) {
        return active && !now.isBefore(validFrom) && now.isBefore(validTo) && (maxUses == null || usedCount < maxUses);
    }
}
