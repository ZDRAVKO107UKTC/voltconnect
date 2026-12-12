package com.voltconnect.session;

import com.voltconnect.station.ChargingStation;
import com.voltconnect.station.Connector;
import com.voltconnect.tariff.TariffSnapshot;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "charging_sessions")
@Getter
@Setter
public class ChargingSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    /** OCPP transactionId issued by the central system in StartTransaction.conf. */
    private Integer transactionId;
    private Long userId;
    private Long vehicleId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "station_id")
    private ChargingStation station;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "connector_id")
    private Connector connector;
    private Long reservationId;
    private String idTag;
    private Instant startTime;
    private Instant endTime;
    private Long meterStartWh;
    private Long meterStopWh;
    private BigDecimal energyKwh = BigDecimal.ZERO;
    private BigDecimal currentPowerKw;
    @Column(name = "voltage_v")
    private BigDecimal voltageV;
    @Column(name = "current_a")
    private BigDecimal currentA;
    private Integer socPercent;
    private Instant lastChargingAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tariff_snapshot_id")
    private TariffSnapshot tariffSnapshot;
    private Long promoCodeId;
    private BigDecimal discountAmount = BigDecimal.ZERO;
    private BigDecimal totalCost;
    @Enumerated(EnumType.STRING)
    private SessionStatus status;
    private String stopReason;
    private String startSource = "APP";
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    @Version
    private long version;

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
