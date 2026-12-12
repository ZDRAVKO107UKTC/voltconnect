package com.voltconnect.ocpp;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OcppMessageLogRepository extends JpaRepository<OcppMessageLog, Long> {
    Page<OcppMessageLog> findByStationIdOrderByIdDesc(Long stationId, Pageable pageable);

    Page<OcppMessageLog> findAllByOrderByIdDesc(Pageable pageable);
}
