package com.voltconnect.audit;

import com.voltconnect.common.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@RequiredArgsConstructor
public class AuditLogController {
    private final AuditLogRepository repository;

    public record AuditLogDto(Long id, Long userId, String userEmail, String action, String entityType, String entityId,
                              String details, String ipAddress, Instant createdAt) {}

    @GetMapping
    public PageResponse<AuditLogDto> list(@RequestParam(required = false) String action, @RequestParam(required = false) String q,
                                          @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        String text = blankToNull(q);
        var p = repository.search(blankToNull(action), text == null, text == null ? "%" : "%" + text.toLowerCase() + "%",
                PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "createdAt")));
        return PageResponse.of(p, a -> new AuditLogDto(a.getId(), a.getUserId(), a.getUserEmail(), a.getAction(),
                a.getEntityType(), a.getEntityId(), a.getDetails(), a.getIpAddress(), a.getCreatedAt()));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }
}
