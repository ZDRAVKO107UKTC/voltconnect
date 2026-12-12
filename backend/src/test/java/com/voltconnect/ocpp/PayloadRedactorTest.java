package com.voltconnect.ocpp;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PayloadRedactorTest {
    @Test
    void masksIdTagsAndKeepsOtherFields() {
        String in = "[2,\"abc\",\"Authorize\",{\"idTag\":\"DEMO-RFID-0042\",\"connectorId\":1}]";
        String out = PayloadRedactor.redact(in);
        assertThat(out).doesNotContain("DEMO-RFID-0042").contains("\"idTag\":\"••••42\"").contains("\"connectorId\":1");
    }

    @Test
    void masksNestedAndShortValues() {
        assertThat(PayloadRedactor.redact("{\"idTagInfo\":{\"parentIdTag\":\"A\"},\"authorizationKey\" : \"secret99\"}"))
                .contains("\"parentIdTag\":\"••\"").contains("\"authorizationKey\" : \"••••99\"").doesNotContain("secret");
    }

    @Test
    void nullAndPlainPayloadsPassThrough() {
        assertThat(PayloadRedactor.redact(null)).isNull();
        assertThat(PayloadRedactor.redact("{\"status\":\"Accepted\"}")).isEqualTo("{\"status\":\"Accepted\"}");
    }
}
