package com.voltconnect.reservation;

import com.voltconnect.common.PageResponse;
import com.voltconnect.reservation.ReservationService.*;
import com.voltconnect.security.CurrentUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class ReservationController {
    private final ReservationService service;

    @GetMapping("/api/v1/reservations")
    public PageResponse<ReservationDto> mine(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.get(), page, size);
    }

    @GetMapping("/api/v1/reservations/all")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public PageResponse<ReservationDto> all(@RequestParam(required = false) ReservationStatus status,
                                            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.all(status, page, size);
    }

    @PostMapping("/api/v1/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationDto create(@Valid @RequestBody CreateReservationRequest req) {
        return service.create(CurrentUser.get(), req);
    }

    @PostMapping("/api/v1/reservations/{id}/cancel")
    public ReservationDto cancel(@PathVariable Long id) {
        return service.cancel(CurrentUser.get(), id);
    }

    @GetMapping("/api/v1/stations/{id}/availability")
    public List<BookedSlot> availability(@PathVariable Long id, @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.booked(id, date, CurrentUser.find().orElse(null));
    }
}
