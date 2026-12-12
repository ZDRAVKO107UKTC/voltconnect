package com.voltconnect.reservation;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {
    @EntityGraph(attributePaths = {"connector", "connector.station"})
    Page<Reservation> findByUserIdOrderByStartTimeDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"connector", "connector.station"})
    @Query("select r from Reservation r where (:status is null or r.status = :status) order by r.startTime desc")
    Page<Reservation> search(@Param("status") ReservationStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"connector", "connector.station"})
    @Query("select r from Reservation r where r.id = :id")
    Optional<Reservation> findDetailed(@Param("id") Long id);

    @Query("""
            select r from Reservation r join fetch r.connector c
            where c.station.id = :stationId and r.status in ('CONFIRMED','ACTIVE') and r.startTime < :to and r.endTime > :from
            order by r.startTime
            """)
    List<Reservation> findBookedForStation(@Param("stationId") Long stationId, @Param("from") Instant from, @Param("to") Instant to);

    @Query("""
            select r from Reservation r
            where r.connector.id = :connectorId and r.status in ('CONFIRMED','ACTIVE') and r.startTime <= :at and r.endTime > :at
            """)
    List<Reservation> findCovering(@Param("connectorId") Long connectorId, @Param("at") Instant at);

    long countByUserIdAndStatusIn(Long userId, List<ReservationStatus> statuses);

    @EntityGraph(attributePaths = {"connector", "connector.station"})
    @Query("select r from Reservation r where r.status = 'CONFIRMED' and r.reminderSent = false and r.startTime <= :until and r.startTime > :now")
    List<Reservation> findNeedingReminder(@Param("now") Instant now, @Param("until") Instant until);

    @EntityGraph(attributePaths = {"connector", "connector.station"})
    @Query("select r from Reservation r where r.status = 'CONFIRMED' and r.startTime <= :now")
    List<Reservation> findToActivate(@Param("now") Instant now);

    @EntityGraph(attributePaths = {"connector", "connector.station"})
    @Query("select r from Reservation r where r.status in ('CONFIRMED','ACTIVE') and r.endTime <= :now")
    List<Reservation> findToExpire(@Param("now") Instant now);
}
