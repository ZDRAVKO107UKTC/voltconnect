package com.voltconnect.ocpp;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface OcppCommandRepository extends JpaRepository<OcppCommand, Long> {
    Optional<OcppCommand> findByUniqueId(String uniqueId);

    Page<OcppCommand> findByStationIdOrderByIdDesc(Long stationId, Pageable pageable);

    @Modifying
    @Query("update OcppCommand c set c.status = :status, c.response = :response, c.respondedAt = :at where c.uniqueId = :uid and c.status = 'PENDING'")
    int complete(@Param("uid") String uniqueId, @Param("status") CommandStatus status, @Param("response") String response,
                 @Param("at") Instant at);
}
