package com.voltconnect.station;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface StationRepository extends JpaRepository<ChargingStation, Long> {
    @EntityGraph(attributePaths = {"connectors", "tariff", "operator"})
    @Query("select s from ChargingStation s order by s.city, s.name")
    List<ChargingStation> findAllWithDetails();

    @EntityGraph(attributePaths = {"connectors", "tariff", "operator"})
    @Query("select s from ChargingStation s where s.id = :id")
    Optional<ChargingStation> findWithDetails(@Param("id") Long id);

    Optional<ChargingStation> findByOcppId(String ocppId);

    boolean existsByCode(String code);

    boolean existsByOcppId(String ocppId);

    @Query("select s from ChargingStation s where s.commStatus = 'ONLINE' and (s.lastHeartbeatAt is null or s.lastHeartbeatAt < :threshold)")
    List<ChargingStation> findOnlineWithHeartbeatBefore(@Param("threshold") Instant threshold);

    @Query("select distinct s.city from ChargingStation s order by s.city")
    List<String> findCities();

    List<ChargingStation> findByIsDemoTrue();

    @org.springframework.transaction.annotation.Transactional
    @org.springframework.data.jpa.repository.Modifying
    @Query("update ChargingStation s set s.commStatus = com.voltconnect.station.CommStatus.OFFLINE where s.commStatus = com.voltconnect.station.CommStatus.ONLINE")
    int markAllOffline();
}
