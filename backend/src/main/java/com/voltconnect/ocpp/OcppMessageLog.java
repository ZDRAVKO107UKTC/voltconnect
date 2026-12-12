package com.voltconnect.ocpp;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/** Raw OCPP frame exchanged with a charge point (both directions). */
@Entity
@Table(name = "ocpp_messages")
@Getter
@Setter
public class OcppMessageLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long stationId;
    private String ocppId;
    private String direction;
    private String messageType;
    private String uniqueId;
    private String action;
    @Column(columnDefinition = "text")
    private String payload;
    private Instant createdAt = Instant.now();
}
