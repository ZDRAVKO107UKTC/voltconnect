package com.voltconnect.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/** A company that operates a group of charging stations. */
@Entity
@Table(name = "operators")
@Getter
@Setter
public class Operator {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String companyNumber;
    private String email;
    private String phone;
    private Instant createdAt = Instant.now();
}
