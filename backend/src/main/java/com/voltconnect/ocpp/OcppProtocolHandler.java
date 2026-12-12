package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * Version-specific adapter (one per OCPP-J sub-protocol). OCPP 1.6J is implemented by {@link Ocpp16ProtocolHandler};
 * an OCPP 2.0.1 adapter can be added as another bean with subprotocol "ocpp2.0.1" that maps its messages
 * (TransactionEvent, NotifyEvent ...) onto the same domain services.
 */
public interface OcppProtocolHandler {
    String subprotocol();

    JsonNode handleCall(ChargePointConnection connection, String action, JsonNode payload);
}
