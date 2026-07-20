package com.demo.wiremock.model;

public record ReviewsResponse(
        String productId,
        double averageRating,
        int reviewCount,
        String topReview
) {}

