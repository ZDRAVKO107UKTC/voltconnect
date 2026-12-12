package com.voltconnect.payment;

import java.math.BigDecimal;

/**
 * Abstraction over a payment provider. The demo implementation never moves money; a Stripe implementation
 * (PaymentIntents with a saved PaymentMethod) can be added without changing the business logic.
 */
public interface PaymentGateway {
    String provider();

    GatewayResult charge(Long userId, BigDecimal amount, String currency, String description);

    GatewayResult refund(String providerRef, BigDecimal amount);

    record GatewayResult(boolean success, String providerRef, String message) {}
}
