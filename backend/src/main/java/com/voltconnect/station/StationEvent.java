package com.voltconnect.station;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "station_events")
@Getter
@Setter
@NoArgsConstructor
public class StationEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long stationId;
    private Long connectorId;
    private String eventType;
    private String details;
    private Instant createdAt = Instant.now();

    public StationEvent(Long stationId, Long connectorId, String eventType, String details) {
        this.stationId = stationId;
        this.connectorId = connectorId;
        this.eventType = eventType;
        this.details = details == null ? null : details.substring(0, Math.min(600, details.length()));
    }
}
