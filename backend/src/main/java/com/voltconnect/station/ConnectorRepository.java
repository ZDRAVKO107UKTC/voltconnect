package com.voltconnect.station;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ConnectorRepository extends JpaRepository<Connector, Long> {
    @Query("select c from Connector c join fetch c.station s where s.id = :stationId and c.connectorNumber = :number")
    Optional<Connector> findByStationAndNumber(@Param("stationId") Long stationId, @Param("number") int number);

    @Query("select c from Connector c join fetch c.station s left join fetch s.tariff where c.id = :id")
    Optional<Connector> findWithStation(@Param("id") Long id);

    /** Row lock that serializes reservation inserts per connector (avoids exclusion-constraint deadlocks). */
    @Query(value = "select id from connectors where id = :id for update", nativeQuery = true)
    Optional<Long> lockForReservation(@Param("id") Long id);
}
