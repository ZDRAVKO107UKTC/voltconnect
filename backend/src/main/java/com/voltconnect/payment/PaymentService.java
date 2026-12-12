package com.voltconnect.payment;

import com.voltconnect.audit.AuditService;
import com.voltconnect.common.ApiException;
import com.voltconnect.common.PageResponse;
import com.voltconnect.config.AppProperties;
import com.voltconnect.security.UserPrincipal;
import com.voltconnect.session.ChargingSession;
import com.voltconnect.session.ChargingSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final PaymentRepository payments;
    private final InvoiceRepository invoices;
    private final ChargingSessionRepository sessions;
    private final PaymentGateway gateway;
    private final AuditService audit;
    private final AppProperties props;

    public record PaymentDto(Long id, Long sessionId, BigDecimal amount, String currency, PaymentStatus status, String provider,
                             String invoiceNumber, Instant createdAt, String stationName, BigDecimal energyKwh) {}

    /** Charges a finished session exactly once (payments.session_id is unique) and issues an invoice. */
    @Transactional
    public Payment chargeSession(ChargingSession s) {
        var existing = payments.findBySessionId(s.getId());
        if (existing.isPresent()) {
            return existing.get();
        }
        BigDecimal amount = s.getTotalCost() == null ? BigDecimal.ZERO : s.getTotalCost();
        Payment p = new Payment();
        p.setSessionId(s.getId());
        p.setUserId(s.getUserId());
        p.setAmount(amount);
        p.setCurrency(s.getTariffSnapshot() == null ? "EUR" : s.getTariffSnapshot().getCurrency());
        p.setProvider(gateway.provider());
        if (amount.signum() == 0) {
            p.setStatus(PaymentStatus.SUCCEEDED);
        } else {
            var result = gateway.charge(s.getUserId(), amount, p.getCurrency(), "Charging session " + s.getTransactionId());
            p.setStatus(result.success() ? PaymentStatus.SUCCEEDED : PaymentStatus.FAILED);
            p.setProviderRef(result.providerRef());
        }
        payments.save(p);
        if (p.getStatus() == PaymentStatus.SUCCEEDED && amount.signum() > 0) {
            issueInvoice(p);
        }
        return p;
    }

    private void issueInvoice(Payment p) {
        BigDecimal vatRate = BigDecimal.valueOf(props.pricing().vatPercent());
        BigDecimal net = p.getAmount().multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(100).add(vatRate), 2, RoundingMode.HALF_UP);
        Invoice inv = new Invoice();
        inv.setPaymentId(p.getId());
        inv.setInvoiceNumber("VC-" + Year.now(ZoneOffset.UTC) + "-" + String.format("%06d", invoices.nextNumber()));
        inv.setNetAmount(net);
        inv.setVatAmount(p.getAmount().subtract(net));
        inv.setTotalAmount(p.getAmount());
        invoices.save(inv);
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentDto> mine(UserPrincipal u, int page, int size) {
        return PageResponse.of(payments.findByUserIdOrderByCreatedAtDesc(u.id(), PageRequest.of(page, Math.min(size, 100))), this::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentDto> all(PaymentStatus status, int page, int size) {
        return PageResponse.of(payments.search(status, PageRequest.of(page, Math.min(size, 100))), this::toDto);
    }

    @Transactional(readOnly = true)
    public Payment requireOwned(UserPrincipal u, Long id) {
        Payment p = payments.findById(id).orElseThrow(() -> ApiException.notFound("Плащане"));
        if (!p.getUserId().equals(u.id()) && !u.isAdmin()) {
            throw ApiException.notFound("Плащане");
        }
        return p;
    }

    @Transactional
    public PaymentDto refund(Long id) {
        Payment p = payments.findById(id).orElseThrow(() -> ApiException.notFound("Плащане"));
        if (p.getStatus() != PaymentStatus.SUCCEEDED) {
            throw ApiException.conflict("NOT_REFUNDABLE", "Само успешни плащания могат да бъдат възстановени");
        }
        var result = gateway.refund(p.getProviderRef(), p.getAmount());
        if (!result.success()) {
            throw ApiException.conflict("REFUND_FAILED", result.message());
        }
        p.setStatus(PaymentStatus.REFUNDED);
        audit.log("PAYMENT_REFUNDED", "PAYMENT", id, p.getAmount() + " " + p.getCurrency());
        return toDto(p);
    }

    PaymentDto toDto(Payment p) {
        var session = sessions.findDetailed(p.getSessionId()).orElse(null);
        return new PaymentDto(p.getId(), p.getSessionId(), p.getAmount(), p.getCurrency(), p.getStatus(), p.getProvider(),
                invoices.findByPaymentId(p.getId()).map(Invoice::getInvoiceNumber).orElse(null), p.getCreatedAt(),
                session == null ? null : session.getStation().getName(), session == null ? null : session.getEnergyKwh());
    }
}
