package com.voltconnect.station;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.Instant;

@Entity
@Table(name = "favorite_stations")
@IdClass(FavoriteStation.Key.class)
@Getter
@Setter
@NoArgsConstructor
public class FavoriteStation {
    @Id
    private Long userId;
    @Id
    private Long stationId;
    private Instant createdAt = Instant.now();

    public FavoriteStation(Long userId, Long stationId) {
        this.userId = userId;
        this.stationId = stationId;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Key implements Serializable {
        private Long userId;
        private Long stationId;
    }
}
