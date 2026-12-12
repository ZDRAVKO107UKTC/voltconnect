package com.voltconnect.session;

import com.voltconnect.common.PageResponse;
import com.voltconnect.security.CurrentUser;
import com.voltconnect.session.SessionDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sessions")
@RequiredArgsConstructor
public class SessionController {
    private final ChargingSessionService service;

    @GetMapping
    public PageResponse<SessionDto> mine(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.get(), page, size);
    }

    @GetMapping("/active")
    public ResponseEntity<SessionDto> active() {
        return service.active(CurrentUser.get()).map(ResponseEntity::ok).orElse(ResponseEntity.noContent().build());
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
    public PageResponse<SessionDto> all(@RequestParam(required = false) SessionStatus status, @RequestParam(required = false) Long stationId,
                                        @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(CurrentUser.get(), status, stationId, page, size);
    }

    @GetMapping("/{id}")
    public SessionDetailDto get(@PathVariable Long id) {
        return service.detail(CurrentUser.get(), id);
    }

    @PostMapping("/start")
    public CommandResponse start(@Valid @RequestBody StartSessionRequest req) {
        return service.startFromApp(CurrentUser.get(), req);
    }

    @PostMapping("/{id}/stop")
    public CommandResponse stop(@PathVariable Long id) {
        return service.stopFromApp(CurrentUser.get(), id);
    }
}
