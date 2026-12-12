package com.voltconnect.payment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    Page<Payment> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Optional<Payment> findBySessionId(Long sessionId);

    @Query("select p from Payment p where (:status is null or p.status = :status) order by p.createdAt desc")
    Page<Payment> search(@Param("status") PaymentStatus status, Pageable pageable);
}
