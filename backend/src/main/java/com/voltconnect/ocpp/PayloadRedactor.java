package com.voltconnect.ocpp;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** OCPP payloads may carry RFID tags or keys; anything shown in the UI only ever gets a masked form (last 2 chars). */
public final class PayloadRedactor {
    private static final Pattern SECRET_FIELD = Pattern.compile(
            "(\"(?:idTag|parentIdTag|authorizationKey|password|token)\"\\s*:\\s*\")([^\"]*)(\")");

    private PayloadRedactor() {}

    public static String redact(String payload) {
        if (payload == null) return null;
        return SECRET_FIELD.matcher(payload).replaceAll(r -> {
            String v = r.group(2);
            String masked = v.length() <= 2 ? "••" : "••••" + v.substring(v.length() - 2);
            return Matcher.quoteReplacement(r.group(1) + masked + r.group(3));
        });
    }
}
