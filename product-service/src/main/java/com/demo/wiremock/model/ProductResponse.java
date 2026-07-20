package com.demo.wiremock.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ProductResponse(
        String productId,
        String name,
        double price,
        String currency,
        String discount,
        int stockCount,
        String warehouse,
        boolean available,
        double averageRating,
        int reviewCount,
        String topReview,
        String fetchedAt,
        // Only present on error
        String error
) {
    // Success factory
    public static ProductResponse success(
            String productId, double price, String currency, String discount,
            int stockCount, String warehouse, boolean available,
            double averageRating, int reviewCount, String topReview) {
        return new ProductResponse(
                productId, "Wireless Headphones Pro",
                price, currency, discount,
                stockCount, warehouse, available,
                averageRating, reviewCount, topReview,
                Instant.now().toString(), null
        );
    }

    // Error factory
    public static ProductResponse error(String productId, String message) {
        return new ProductResponse(
                productId, null, 0, null, null,
                0, null, false, 0, 0, null,
                null, message
        );
    }
}

