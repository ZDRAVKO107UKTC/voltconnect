package com.voltconnect.session;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ChargingSessionRepository extends JpaRepository<ChargingSession, Long> {
    @EntityGraph(attributePaths = {"station", "connector", "tariffSnapshot"})
    Optional<ChargingSession> findByTransactionId(Integer transactionId);

    @EntityGraph(attributePaths = {"station", "connector", "tariffSnapshot"})
    @Query("select s from ChargingSession s where s.id = :id")
    Optional<ChargingSession> findDetailed(@Param("id") Long id);

    @EntityGraph(attributePaths = {"station", "connector"})
    Optional<ChargingSession> findFirstByConnectorIdAndStatus(Long connectorId, SessionStatus status);

    @EntityGraph(attributePaths = {"station", "connector", "tariffSnapshot"})
    List<ChargingSession> findByUserIdAndStatus(Long userId, SessionStatus status);

    @EntityGraph(attributePaths = {"station", "connector"})
    Page<ChargingSession> findByUserIdOrderByStartTimeDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"station", "connector"})
    @Query("""
            select s from ChargingSession s
            where (:status is null or s.status = :status)
              and (:stationId is null or s.station.id = :stationId)
              and (:allStations = true or s.station.id in :stationIds)
            order by s.startTime desc
            """)
    Page<ChargingSession> search(@Param("status") SessionStatus status, @Param("stationId") Long stationId,
                                 @Param("allStations") boolean allStations, @Param("stationIds") Collection<Long> stationIds,
                                 Pageable pageable);

    boolean existsByUserIdAndStatus(Long userId, SessionStatus status);

    @Query(value = "select nextval('ocpp_transaction_seq')", nativeQuery = true)
    long nextTransactionId();
}
