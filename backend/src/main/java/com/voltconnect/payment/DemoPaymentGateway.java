package com.voltconnect.payment;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

/** Demonstration provider: approves every charge, stores no card data and performs no real transaction. */
@Component
public class DemoPaymentGateway implements PaymentGateway {
    @Override
    public String provider() {
        return "DEMO";
    }

    @Override
    public GatewayResult charge(Long userId, BigDecimal amount, String currency, String description) {
        return new GatewayResult(true, "demo_" + UUID.randomUUID(), "Demo payment approved (no real money moved)");
    }

    @Override
    public GatewayResult refund(String providerRef, BigDecimal amount) {
        return new GatewayResult(true, providerRef, "Demo refund approved (no real money moved)");
    }
}
