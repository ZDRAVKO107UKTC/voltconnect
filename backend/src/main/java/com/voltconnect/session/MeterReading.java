package com.voltconnect.session;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

/** A sample from OCPP MeterValues. Null fields mean the charge point did not report that measurand. */
@Entity
@Table(name = "meter_readings")
@Getter
@Setter
public class MeterReading {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long sessionId;
    private Instant readAt;
    private Long energyWh;
    @Column(name = "power_w")
    private BigDecimal powerW;
    @Column(name = "voltage_v")
    private BigDecimal voltageV;
    @Column(name = "current_a")
    private BigDecimal currentA;
    private Integer socPercent;
}
