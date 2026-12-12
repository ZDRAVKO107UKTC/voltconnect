package com.voltconnect.station;

import com.voltconnect.station.StationDtos.ConnectorDto;
import com.voltconnect.station.StationDtos.ConnectorRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/connectors")
@RequiredArgsConstructor
public class ConnectorController {
    private final StationService service;
    private final ConnectorTypeRepository types;

    public record ConnectorTypeDto(String code, String name, String currentType) {}

    @GetMapping("/types")
    public List<ConnectorTypeDto> types() {
        return types.findAll().stream().map(t -> new ConnectorTypeDto(t.getCode(), t.getName(), t.getCurrentType())).toList();
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ConnectorDto update(@PathVariable Long id, @Valid @RequestBody ConnectorRequest req) {
        return service.updateConnector(id, req);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.deleteConnector(id);
    }
}
