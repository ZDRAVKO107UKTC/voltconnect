package com.voltconnect.ocpp;

import lombok.Getter;

/** Raised while processing a CALL; converted into a CALLERROR frame. */
@Getter
public class OcppException extends RuntimeException {
    private final OcppError error;

    public OcppException(OcppError error, String message) {
        super(message);
        this.error = error;
    }
}
