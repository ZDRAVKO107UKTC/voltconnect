package com.voltconnect.station;

import com.voltconnect.security.CurrentUser;
import com.voltconnect.station.StationDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/stations")
@RequiredArgsConstructor
public class StationController {
    private final StationService service;

    @GetMapping({"", "/map"})
    public List<StationSummaryDto> search(@RequestParam(required = false) String q, @RequestParam(required = false) String city,
                                          @RequestParam(required = false) String connectorType,
                                          @RequestParam(required = false) BigDecimal minPowerKw,
                                          @RequestParam(required = false) BigDecimal maxPricePerKwh,
                                          @RequestParam(defaultValue = "false") boolean onlyAvailable,
                                          @RequestParam(required = false) Double lat, @RequestParam(required = false) Double lng,
                                          @RequestParam(required = false) Double radiusKm) {
        return service.search(new MapFilter(q, city, connectorType, minPowerKw, maxPricePerKwh, onlyAvailable, lat, lng, radiusKm),
                CurrentUser.find().orElse(null));
    }

    @GetMapping("/cities")
    public List<String> cities() {
        return service.cities();
    }

    @GetMapping("/managed")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
    public List<StationSummaryDto> managed() {
        return service.managed(CurrentUser.get());
    }

    @GetMapping("/{id}")
    public StationDetailDto get(@PathVariable Long id) {
        return service.details(id, CurrentUser.find().orElse(null));
    }

    @GetMapping("/{id}/events")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
    public List<StationEventDto> events(@PathVariable Long id, @RequestParam(defaultValue = "50") int size) {
        return service.events(id, CurrentUser.get(), size);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public StationDetailDto create(@Valid @RequestBody StationRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public StationDetailDto update(@PathVariable Long id, @Valid @RequestBody StationRequest req) {
        return service.update(id, req);
    }

    @PatchMapping("/{id}/operational-status")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public StationDetailDto setStatus(@PathVariable Long id, @Valid @RequestBody OperationalStatusRequest req) {
        return service.setOperationalStatus(id, req.status(), CurrentUser.get());
    }

    @PostMapping("/{id}/connectors")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public ConnectorDto addConnector(@PathVariable Long id, @Valid @RequestBody ConnectorRequest req) {
        return service.addConnector(id, req);
    }

    // ---------------- favourites ----------------
    @GetMapping("/favorites")
    public List<StationSummaryDto> favorites() {
        return service.favorites(CurrentUser.get());
    }

    @PutMapping("/{id}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addFavorite(@PathVariable Long id) {
        service.addFavorite(CurrentUser.get(), id);
    }

    @DeleteMapping("/{id}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFavorite(@PathVariable Long id) {
        service.removeFavorite(CurrentUser.get(), id);
    }
}
