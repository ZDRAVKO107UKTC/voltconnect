package com.voltconnect.tariff;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/api/v1/tariffs")
@RequiredArgsConstructor
public class TariffController {
    private final TariffRepository tariffs;
    private final PromoCodeRepository promoCodes;
    private final AuditService audit;
    private final Clock clock;

    public record TariffRequest(@NotBlank @Size(max = 80) String name,
                                @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 4) BigDecimal pricePerKwh,
                                @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 4) BigDecimal pricePerMinute,
                                @NotNull @DecimalMin("0") @Digits(integer = 8, fraction = 2) BigDecimal startFee,
                                @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 4) BigDecimal idleFeePerMinute,
                                @Min(0) @Max(240) int idleGraceMinutes,
                                @DecimalMin("0") @Digits(integer = 6, fraction = 4) BigDecimal nightPricePerKwh,
                                LocalTime nightStart, LocalTime nightEnd, boolean active) {
        @AssertTrue(message = "Нощната тарифа изисква цена, начален и краен час")
        public boolean isNightConsistent() {
            return (nightPricePerKwh == null) == (nightStart == null) && (nightStart == null) == (nightEnd == null);
        }
    }

    public record TariffDto(Long id, String name, String currency, BigDecimal pricePerKwh, BigDecimal pricePerMinute,
                            BigDecimal startFee, BigDecimal idleFeePerMinute, int idleGraceMinutes,
                            BigDecimal nightPricePerKwh, LocalTime nightStart, LocalTime nightEnd, boolean active) {}

    public record PromoValidation(String code, BigDecimal discountPercent, boolean valid) {}

    public static TariffDto toDto(Tariff t) {
        return new TariffDto(t.getId(), t.getName(), t.getCurrency(), t.getPricePerKwh(), t.getPricePerMinute(), t.getStartFee(),
                t.getIdleFeePerMinute(), t.getIdleGraceMinutes(), t.getNightPricePerKwh(), t.getNightStart(), t.getNightEnd(), t.isActive());
    }

    @GetMapping
    public List<TariffDto> list() {
        return tariffs.findAll(Sort.by("id")).stream().map(TariffController::toDto).toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TariffDto create(@Valid @RequestBody TariffRequest req) {
        if (tariffs.existsByNameIgnoreCase(req.name())) {
            throw ApiException.conflict("TARIFF_EXISTS", "Вече има тарифа с това име");
        }
        Tariff t = new Tariff();
        apply(t, req);
        tariffs.save(t);
        audit.log("TARIFF_CREATED", "TARIFF", t.getId(), t.getName());
        return toDto(t);
    }

    /** Changing a tariff never alters past sessions: they reference their own tariff snapshot. */
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public TariffDto update(@PathVariable Long id, @Valid @RequestBody TariffRequest req) {
        Tariff t = tariffs.findById(id).orElseThrow(() -> ApiException.notFound("Тарифа"));
        apply(t, req);
        audit.log("TARIFF_UPDATED", "TARIFF", id, req.toString());
        return toDto(t);
    }

    @GetMapping("/promo/{code}")
    public PromoValidation validatePromo(@PathVariable String code) {
        return promoCodes.findByCodeIgnoreCase(code)
                .map(p -> new PromoValidation(p.getCode(), p.getDiscountPercent(), p.isUsableAt(Instant.now(clock))))
                .orElse(new PromoValidation(code, BigDecimal.ZERO, false));
    }

    private void apply(Tariff t, TariffRequest r) {
        t.setName(r.name().trim());
        t.setPricePerKwh(r.pricePerKwh());
        t.setPricePerMinute(r.pricePerMinute());
        t.setStartFee(r.startFee());
        t.setIdleFeePerMinute(r.idleFeePerMinute());
        t.setIdleGraceMinutes(r.idleGraceMinutes());
        t.setNightPricePerKwh(r.nightPricePerKwh());
        t.setNightStart(r.nightStart());
        t.setNightEnd(r.nightEnd());
        t.setActive(r.active());
    }
}
