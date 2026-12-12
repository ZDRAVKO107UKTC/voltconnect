package com.voltconnect.station;

import com.voltconnect.tariff.Tariff;
import com.voltconnect.user.Operator;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Table(name = "charging_stations")
@Getter
@Setter
public class ChargingStation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String name;
    private String manufacturer;
    private String model;
    private String serialNumber;
    private String ocppId;
    private String ocppPasswordHash;
    private String firmwareVersion;
    private String country = "BG";
    private String city;
    private String address;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private BigDecimal maxPowerKw;
    private String openingHours = "24/7";
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operator_id")
    private Operator operator;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tariff_id")
    private Tariff tariff;
    private String imageUrl;
    @Column(columnDefinition = "text")
    private String description;
    @Enumerated(EnumType.STRING)
    private CommStatus commStatus = CommStatus.NEVER_CONNECTED;
    @Enumerated(EnumType.STRING)
    private OperationalStatus operationalStatus = OperationalStatus.ACTIVE;
    private Instant lastHeartbeatAt;
    /** Comma separated OCPP feature profiles reported/configured for this charge point. */
    private String supportedFeatures = "Core,RemoteTrigger,Reservation";
    private boolean isPublic = true;
    private boolean isDemo;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    @Version
    private long version;

    @OneToMany(mappedBy = "station", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("connectorNumber ASC")
    private List<Connector> connectors = new ArrayList<>();

    public Set<String> featureSet() {
        return Arrays.stream(supportedFeatures.split(",")).map(String::trim).collect(Collectors.toSet());
    }

    public boolean supports(String feature) {
        return featureSet().contains(feature);
    }

    public boolean isOnline() {
        return commStatus == CommStatus.ONLINE;
    }

    public Long operatorIdOrNull() {
        return operator == null ? null : operator.getId();
    }

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
