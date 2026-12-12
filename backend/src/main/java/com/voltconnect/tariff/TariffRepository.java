package com.voltconnect.tariff;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TariffRepository extends JpaRepository<Tariff, Long> {
    boolean existsByNameIgnoreCase(String name);
}
