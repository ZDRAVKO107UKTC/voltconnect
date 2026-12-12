package com.voltconnect.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("""
            select a from AuditLog a
            where (:action is null or a.action = :action)
              and (:anyText = true or lower(a.userEmail) like :pattern or lower(a.details) like :pattern)
            """)
    Page<AuditLog> search(@Param("action") String action, @Param("anyText") boolean anyText, @Param("pattern") String pattern, Pageable pageable);
}
