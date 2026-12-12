package com.voltconnect.maintenance;

import com.voltconnect.maintenance.MaintenanceService.*;
import com.voltconnect.security.CurrentUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/maintenance/tickets")
@PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
@RequiredArgsConstructor
public class MaintenanceController {
    private final MaintenanceService service;

    @GetMapping
    public List<TicketDto> list(@RequestParam(required = false) TicketStatus status, @RequestParam(required = false) Long stationId,
                                @RequestParam(required = false) Long assignedTo) {
        return service.list(CurrentUser.get(), status, stationId, assignedTo);
    }

    @GetMapping("/{id}")
    public TicketDetailDto get(@PathVariable Long id) {
        return service.get(CurrentUser.get(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDto create(@Valid @RequestBody CreateTicketRequest req) {
        return service.create(CurrentUser.get(), req);
    }

    @PatchMapping("/{id}")
    public TicketDto update(@PathVariable Long id, @Valid @RequestBody UpdateTicketRequest req) {
        return service.update(CurrentUser.get(), id, req);
    }
}
