package com.voltconnect.admin;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.ocpp.OcppConnectionRegistry;
import com.voltconnect.ocpp.OcppMessageLogRepository;
import com.voltconnect.realtime.RealtimePublisher;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/** System settings and technical status (ADMIN only - enforced in SecurityConfig for /api/v1/admin/**). */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {
    private final SystemSettingRepository settings;
    private final OcppConnectionRegistry registry;
    private final OcppMessageLogRepository ocppMessages;
    private final RealtimePublisher realtime;
    private final AuditService audit;
    private final Environment env;

    public record SettingDto(String key, String value, String description, Instant updatedAt) {}

    public record SettingUpdate(@NotBlank @Size(max = 500) String value) {}

    public record OcppMessageDto(Long id, Long stationId, String ocppId, String direction, String messageType, String uniqueId,
                                 String action, String payload, Instant createdAt) {}

    @GetMapping("/settings")
    public List<SettingDto> list() {
        return settings.findAll(Sort.by("key")).stream()
                .map(s -> new SettingDto(s.getKey(), s.getValue(), s.getDescription(), s.getUpdatedAt())).toList();
    }

    @PutMapping("/settings/{key}")
    @Transactional
    public SettingDto update(@PathVariable String key, @Valid @RequestBody SettingUpdate req) {
        SystemSetting s = settings.findById(key).orElseThrow(() -> ApiException.notFound("Настройка"));
        String before = s.getValue();
        s.setValue(req.value().trim());
        s.setUpdatedAt(Instant.now());
        audit.log("SETTING_UPDATED", "SETTING", key, before + " -> " + s.getValue());
        return new SettingDto(s.getKey(), s.getValue(), s.getDescription(), s.getUpdatedAt());
    }

    @GetMapping("/system")
    public Map<String, Object> system() {
        Runtime rt = Runtime.getRuntime();
        return Map.of("profiles", Arrays.asList(env.getActiveProfiles()), "ocppConnections", registry.all().size(),
                "browserConnections", realtime.connectionCount(), "javaVersion", System.getProperty("java.version"),
                "usedMemoryMb", (rt.totalMemory() - rt.freeMemory()) / 1_048_576, "maxMemoryMb", rt.maxMemory() / 1_048_576,
                "serverTime", Instant.now());
    }

    @GetMapping("/ocpp-messages")
    public List<OcppMessageDto> ocppLog(@RequestParam(defaultValue = "100") int size) {
        return ocppMessages.findAllByOrderByIdDesc(PageRequest.of(0, Math.min(size, 500))).map(m -> new OcppMessageDto(m.getId(),
                m.getStationId(), m.getOcppId(), m.getDirection(), m.getMessageType(), m.getUniqueId(), m.getAction(), com.voltconnect.ocpp.PayloadRedactor.redact(m.getPayload()), m.getCreatedAt())).toList();
    }

}
