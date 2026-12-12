package com.voltconnect.ocpp;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/** A command sent by the central system to a charge point, tracked until it is answered or times out. */
@Entity
@Table(name = "ocpp_commands")
@Getter
@Setter
public class OcppCommand {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long stationId;
    private String uniqueId;
    private String action;
    @Column(columnDefinition = "text")
    private String request;
    @Column(columnDefinition = "text")
    private String response;
    @Enumerated(EnumType.STRING)
    private CommandStatus status = CommandStatus.PENDING;
    private Long requestedBy;
    private Instant createdAt = Instant.now();
    private Instant respondedAt;
}
