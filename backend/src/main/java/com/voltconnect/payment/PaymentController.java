package com.voltconnect.payment;

import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.payment.PaymentService.PaymentDto;
import com.voltconnect.security.CurrentUser;
import com.voltconnect.session.ChargingSessionRepository;
import com.voltconnect.tariff.PricingService;
import com.voltconnect.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {
    private final PaymentService service;
    private final InvoiceRepository invoices;
    private final ChargingSessionRepository sessions;
    private final UserRepository users;
    private final ReceiptPdfService pdf;
    private final PricingService pricing;

    @GetMapping
    public PageResponse<PaymentDto> mine(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.get(), page, size);
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<PaymentDto> all(@RequestParam(required = false) PaymentStatus status,
                                        @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.all(status, page, size);
    }

    @PostMapping("/{id}/refund")
    @PreAuthorize("hasRole('ADMIN')")
    public PaymentDto refund(@PathVariable Long id) {
        return service.refund(id);
    }

    @GetMapping(value = "/{id}/receipt", produces = MediaType.APPLICATION_PDF_VALUE)
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> receipt(@PathVariable Long id) {
        Payment p = service.requireOwned(CurrentUser.get(), id);
        var inv = invoices.findByPaymentId(id).orElse(null);
        var s = sessions.findDetailed(p.getSessionId()).orElseThrow(() -> ApiException.notFound("Сесия"));
        var u = users.findById(p.getUserId()).orElseThrow();
        var cost = s.getTariffSnapshot() == null || s.getEndTime() == null ? null
                : pricing.calculate(s.getTariffSnapshot(), s.getStartTime(), s.getEndTime(), s.getEnergyKwh(), s.getLastChargingAt(), null);
        byte[] bytes = pdf.receipt(p, inv, s, u, cost);
        String name = "voltconnect-receipt-" + (inv == null ? p.getId() : inv.getInvoiceNumber()) + ".pdf";
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .contentType(MediaType.APPLICATION_PDF).body(bytes);
    }
}
