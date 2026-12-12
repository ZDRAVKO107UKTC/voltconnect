package com.voltconnect.unit;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltconnect.ocpp.OcppError;
import com.voltconnect.ocpp.OcppException;
import com.voltconnect.ocpp.OcppFrame;
import com.voltconnect.station.ConnectorStatus;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OcppFrameTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void parsesCallResultAndError() {
        OcppFrame call = OcppFrame.parse(mapper, "[2,\"abc\",\"Heartbeat\",{}]");
        assertThat(call.messageType()).isEqualTo(2);
        assertThat(call.action()).isEqualTo("Heartbeat");

        OcppFrame result = OcppFrame.parse(mapper, "[3,\"abc\",{\"status\":\"Accepted\"}]");
        assertThat(result.payload().get("status").asText()).isEqualTo("Accepted");

        OcppFrame error = OcppFrame.parse(mapper, "[4,\"abc\",\"NotSupported\",\"nope\",{}]");
        assertThat(error.errorCode()).isEqualTo("NotSupported");
        assertThat(error.errorDescription()).isEqualTo("nope");
    }

    @ParameterizedTest
    @ValueSource(strings = {"not json", "{}", "[2]", "[9,\"x\",\"A\",{}]", "[2,\"x\",\"A\",[]]", "[2,\"\",\"A\",{}]",
            "[2,\"0123456789012345678901234567890123456789\",\"A\",{}]"})
    void rejectsMalformedFramesWithFormationViolation(String text) {
        assertThatThrownBy(() -> OcppFrame.parse(mapper, text))
                .isInstanceOf(OcppException.class)
                .extracting("error").isEqualTo(OcppError.FormationViolation);
    }

    @Test
    void buildsFrames() {
        String call = OcppFrame.call(mapper, "id1", "Reset", mapper.createObjectNode().put("type", "Soft"));
        assertThat(call).isEqualTo("[2,\"id1\",\"Reset\",{\"type\":\"Soft\"}]");
        assertThat(OcppFrame.result(mapper, "id1", mapper.createObjectNode())).isEqualTo("[3,\"id1\",{}]");
    }

    @Test
    void mapsOcpp16StatusesSeparatelyFromCommunicationStatus() {
        assertThat(ConnectorStatus.fromOcpp16("SuspendedEV")).isEqualTo(ConnectorStatus.SUSPENDED);
        assertThat(ConnectorStatus.fromOcpp16("Faulted")).isEqualTo(ConnectorStatus.FAULTED);
        assertThatThrownBy(() -> ConnectorStatus.fromOcpp16("Broken")).isInstanceOf(IllegalArgumentException.class);
    }
}
