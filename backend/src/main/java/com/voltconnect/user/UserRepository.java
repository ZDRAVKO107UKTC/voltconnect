package com.voltconnect.user;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByIdTag(String idTag);

    boolean existsByEmailIgnoreCase(String email);

    @Query("""
            select distinct u from User u left join u.roles r
            where (:anyText = true or lower(u.email) like :pattern
                   or lower(concat(u.firstName, ' ', u.lastName)) like :pattern)
              and (:role is null or r.name = :role)
            """)
    Page<User> search(@Param("anyText") boolean anyText, @Param("pattern") String pattern, @Param("role") RoleName role, Pageable pageable);

    @Query("select u from User u join u.roles r where r.name = :role and u.enabled = true")
    List<User> findAllByRole(@Param("role") RoleName role);

    @Query("select u from User u join u.roles r where r.name = 'OPERATOR' and u.operatorId = :operatorId and u.enabled = true")
    List<User> findOperatorsOf(@Param("operatorId") Long operatorId);

    List<User> findByIsDemoTrueAndPasswordHashIsNull();
}
