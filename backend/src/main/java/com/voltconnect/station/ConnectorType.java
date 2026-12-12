package com.voltconnect.station;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "connector_types")
@Getter
@Setter
public class ConnectorType {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Short id;
    private String code;
    private String name;
    private String currentType;
}
