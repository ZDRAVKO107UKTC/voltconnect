package com.voltconnect.admin;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "system_settings")
@Getter
@Setter
public class SystemSetting {
    @Id
    private String key;
    private String value;
    private String description;
    private Instant updatedAt = Instant.now();
}
