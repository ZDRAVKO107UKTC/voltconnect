package com.voltconnect.station;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StationEventRepository extends JpaRepository<StationEvent, Long> {
    Page<StationEvent> findByStationIdOrderByCreatedAtDesc(Long stationId, Pageable pageable);
}
