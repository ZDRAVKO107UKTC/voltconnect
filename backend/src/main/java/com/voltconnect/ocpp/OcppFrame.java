package com.voltconnect.ocpp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;

/**
 * OCPP-J message frame: [2, id, action, payload] (CALL), [3, id, payload] (CALLRESULT),
 * [4, id, errorCode, errorDescription, errorDetails] (CALLERROR).
 */
public record OcppFrame(int messageType, String uniqueId, String action, JsonNode payload, String errorCode, String errorDescription) {
    public static final int CALL = 2;
    public static final int CALL_RESULT = 3;
    public static final int CALL_ERROR = 4;

    public static OcppFrame parse(ObjectMapper mapper, String text) {
        JsonNode root;
        try {
            root = mapper.readTree(text);
        } catch (Exception e) {
            throw new OcppException(OcppError.FormationViolation, "Message is not valid JSON");
        }
        if (root == null || !root.isArray() || root.size() < 3 || !root.get(0).isInt() || !root.get(1).isTextual()) {
            throw new OcppException(OcppError.FormationViolation, "Message is not a valid OCPP-J frame");
        }
        String id = root.get(1).asText();
        if (id.isEmpty() || id.length() > 36) {
            throw new OcppException(OcppError.FormationViolation, "Invalid unique id");
        }
        return switch (root.get(0).asInt()) {
            case CALL -> {
                if (root.size() != 4 || !root.get(2).isTextual() || !root.get(3).isObject()) {
                    throw new OcppException(OcppError.FormationViolation, "Invalid CALL frame");
                }
                yield new OcppFrame(CALL, id, root.get(2).asText(), root.get(3), null, null);
            }
            case CALL_RESULT -> new OcppFrame(CALL_RESULT, id, null, root.get(2), null, null);
            case CALL_ERROR -> new OcppFrame(CALL_ERROR, id, null, root.size() > 4 ? root.get(4) : null,
                    root.get(2).asText(), root.size() > 3 ? root.get(3).asText() : "");
            default -> throw new OcppException(OcppError.FormationViolation, "Unknown message type");
        };
    }

    public static String call(ObjectMapper mapper, String id, String action, JsonNode payload) {
        ArrayNode a = mapper.createArrayNode();
        a.add(CALL).add(id).add(action).add(payload);
        return a.toString();
    }

    public static String result(ObjectMapper mapper, String id, JsonNode payload) {
        ArrayNode a = mapper.createArrayNode();
        a.add(CALL_RESULT).add(id).add(payload);
        return a.toString();
    }

    public static String error(ObjectMapper mapper, String id, OcppError code, String description) {
        ArrayNode a = mapper.createArrayNode();
        a.add(CALL_ERROR).add(id).add(code.name()).add(description == null ? "" : description).add(mapper.createObjectNode());
        return a.toString();
    }
}
