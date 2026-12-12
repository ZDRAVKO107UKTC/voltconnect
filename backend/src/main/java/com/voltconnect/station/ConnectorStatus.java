package com.voltconnect.station;

import java.util.Locale;

/** Operational state of a single connector, as reported by the charge point. */
public enum ConnectorStatus {
    AVAILABLE, PREPARING, CHARGING, RESERVED, SUSPENDED, FINISHING, FAULTED, UNAVAILABLE, OFFLINE;

    /** Maps OCPP 1.6 ChargePointStatus values to the internal model. */
    public static ConnectorStatus fromOcpp16(String status) {
        return switch (status) {
            case "Available" -> AVAILABLE;
            case "Preparing" -> PREPARING;
            case "Charging" -> CHARGING;
            case "SuspendedEV", "SuspendedEVSE" -> SUSPENDED;
            case "Finishing" -> FINISHING;
            case "Reserved" -> RESERVED;
            case "Unavailable" -> UNAVAILABLE;
            case "Faulted" -> FAULTED;
            default -> throw new IllegalArgumentException("Unknown OCPP status " + status.toLowerCase(Locale.ROOT));
        };
    }

    public boolean isUsable() {
        return this != FAULTED && this != UNAVAILABLE && this != OFFLINE;
    }
}
