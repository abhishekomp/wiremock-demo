package com.demo.wiremock.model;

public record InventoryResponse(
        String productId,
        int stockCount,
        String warehouse,
        boolean available
) {}

