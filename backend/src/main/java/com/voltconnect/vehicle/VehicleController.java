package com.voltconnect.vehicle;

import com.voltconnect.common.ApiException;
import com.voltconnect.security.CurrentUser;
import com.voltconnect.station.ConnectorTypeRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/vehicles")
@RequiredArgsConstructor
public class VehicleController {
    private final VehicleRepository vehicles;
    private final ConnectorTypeRepository connectorTypes;

    public record VehicleRequest(@NotBlank @Size(max = 60) String make, @NotBlank @Size(max = 60) String model,
                                 @Size(max = 16) String licensePlate,
                                 @DecimalMin("1") @DecimalMax("300") BigDecimal batteryCapacityKwh,
                                 @Size(max = 16) String connectorTypeCode) {}

    public record VehicleDto(Long id, String make, String model, String licensePlate, BigDecimal batteryCapacityKwh,
                             String connectorTypeCode) {}

    static VehicleDto toDto(Vehicle v) {
        return new VehicleDto(v.getId(), v.getMake(), v.getModel(), v.getLicensePlate(), v.getBatteryCapacityKwh(),
                v.getConnectorType() == null ? null : v.getConnectorType().getCode());
    }

    @GetMapping
    public List<VehicleDto> mine() {
        return vehicles.findByUserIdOrderByIdAsc(CurrentUser.get().id()).stream().map(VehicleController::toDto).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public VehicleDto create(@Valid @RequestBody VehicleRequest req) {
        Vehicle v = new Vehicle();
        v.setUserId(CurrentUser.get().id());
        apply(v, req);
        return toDto(vehicles.save(v));
    }

    @PutMapping("/{id}")
    @Transactional
    public VehicleDto update(@PathVariable Long id, @Valid @RequestBody VehicleRequest req) {
        Vehicle v = owned(id);
        apply(v, req);
        return toDto(v);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        vehicles.delete(owned(id));
    }

    private Vehicle owned(Long id) {
        Vehicle v = vehicles.findById(id).orElseThrow(() -> ApiException.notFound("Автомобил"));
        if (!v.getUserId().equals(CurrentUser.get().id())) {
            throw ApiException.notFound("Автомобил"); // do not reveal other users' resources
        }
        return v;
    }

    private void apply(Vehicle v, VehicleRequest req) {
        v.setMake(req.make().trim());
        v.setModel(req.model().trim());
        v.setLicensePlate(req.licensePlate());
        v.setBatteryCapacityKwh(req.batteryCapacityKwh());
        v.setConnectorType(req.connectorTypeCode() == null || req.connectorTypeCode().isBlank() ? null
                : connectorTypes.findByCode(req.connectorTypeCode())
                    .orElseThrow(() -> ApiException.badRequest("UNKNOWN_CONNECTOR_TYPE", "Непознат тип конектор")));
    }
}
