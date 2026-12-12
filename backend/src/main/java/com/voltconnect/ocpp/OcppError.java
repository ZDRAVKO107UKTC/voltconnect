package com.voltconnect.ocpp;

/** OCPP-J CALLERROR codes (OCPP 1.6 JSON specification, section 4.2.3). */
public enum OcppError {
    NotImplemented, NotSupported, InternalError, ProtocolError, SecurityError, FormationViolation,
    PropertyConstraintViolation, OccurenceConstraintViolation, TypeConstraintViolation, GenericError
}
