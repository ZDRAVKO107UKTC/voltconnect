package com.voltconnect.ocpp;

import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OcppConnectionRegistry {
    private final Map<String, ChargePointConnection> byOcppId = new ConcurrentHashMap<>();

    /** Registers a connection and returns the one it replaced (a charge point may reconnect before the old socket closes). */
    public ChargePointConnection register(ChargePointConnection c) {
        return byOcppId.put(c.getOcppId(), c);
    }

    /** Removes the connection only if it is still the current one for that charge point. */
    public boolean unregister(ChargePointConnection c) {
        return byOcppId.remove(c.getOcppId(), c);
    }

    public Optional<ChargePointConnection> find(String ocppId) {
        return Optional.ofNullable(byOcppId.get(ocppId)).filter(ChargePointConnection::isOpen);
    }

    public Collection<ChargePointConnection> all() {
        return byOcppId.values();
    }
}
