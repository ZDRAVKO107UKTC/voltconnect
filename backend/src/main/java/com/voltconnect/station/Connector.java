package com.voltconnect.station;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "connectors")
@Getter
@Setter
public class Connector {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "station_id")
    private ChargingStation station;
    private int connectorNumber;
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "connector_type_id")
    private ConnectorType connectorType;
    private BigDecimal maxPowerKw;
    @Enumerated(EnumType.STRING)
    private ConnectorStatus status = ConnectorStatus.OFFLINE;
    private String errorCode;
    private Instant statusUpdatedAt = Instant.now();
    @Version
    private long version;
}
