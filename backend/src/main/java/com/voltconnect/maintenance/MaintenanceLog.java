package com.voltconnect.maintenance;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "maintenance_logs")
@Getter
@Setter
public class MaintenanceLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long ticketId;
    private Long authorId;
    private String note;
    private String statusFrom;
    private String statusTo;
    private Instant createdAt = Instant.now();
}
