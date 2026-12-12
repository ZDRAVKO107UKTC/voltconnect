package com.voltconnect.vehicle;

import com.voltconnect.station.ConnectorType;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "vehicles")
@Getter
@Setter
public class Vehicle {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private String make;
    private String model;
    private String licensePlate;
    private BigDecimal batteryCapacityKwh;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "connector_type_id")
    private ConnectorType connectorType;
    private Instant createdAt = Instant.now();
}
