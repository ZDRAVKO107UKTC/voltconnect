package com.voltconnect.station;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FavoriteStationRepository extends JpaRepository<FavoriteStation, FavoriteStation.Key> {
    List<FavoriteStation> findByUserId(Long userId);

    boolean existsByUserIdAndStationId(Long userId, Long stationId);
}
