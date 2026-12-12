package com.voltconnect.reservation;

import com.voltconnect.station.Connector;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "reservations")
@Getter
@Setter
public class Reservation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "connector_id")
    private Connector connector;
    private Long vehicleId;
    private Instant startTime;
    private Instant endTime;
    @Enumerated(EnumType.STRING)
    private ReservationStatus status;
    private boolean reminderSent;
    /** Whether ReserveNow was sent to the charge point. */
    private boolean ocppSent;
    private Instant createdAt = Instant.now();
    private Instant cancelledAt;
    @Version
    private long version;
}
