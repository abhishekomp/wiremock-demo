package com.demo.wiremock.model;

public record PricingResponse(
        String productId,
        double price,
        String currency,
        int discount,
        double finalPrice
) {}

