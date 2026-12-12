package com.voltconnect.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;
    private String passwordHash;
    private String firstName;
    private String lastName;
    private String phone;
    private String locale = "bg";
    /** OCPP idTag (RFID / app token) used by charge points to authorize this user. */
    @Column(nullable = false, unique = true)
    private String idTag;
    private Long operatorId;
    private boolean enabled = true;
    private boolean isDemo;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    @Version
    private long version;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"), inverseJoinColumns = @JoinColumn(name = "role_id"))
    private Set<Role> roles = new HashSet<>();

    public boolean hasRole(RoleName role) {
        return roles.stream().anyMatch(r -> r.getName() == role);
    }

    public String fullName() {
        return firstName + " " + lastName;
    }

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
