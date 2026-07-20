package com.demo.wiremock.service;

import com.demo.wiremock.model.InventoryResponse;
import com.demo.wiremock.model.PricingResponse;
import com.demo.wiremock.model.ProductResponse;
import com.demo.wiremock.model.ReviewsResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class ProductAggregatorService {

    private static final Logger log = LoggerFactory.getLogger(ProductAggregatorService.class);

    private final RestTemplate restTemplate;

    @Value("${api.pricing.url}")
    private String pricingApiUrl;

    @Value("${api.inventory.url}")
    private String inventoryApiUrl;

    @Value("${api.reviews.url}")
    private String reviewsApiUrl;

    public ProductAggregatorService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public ProductResponse getProduct(String productId) {
        log.info("Fetching product data for: {}", productId);

        // --- Call Pricing API ---
        PricingResponse pricing;
        try {
            String url = pricingApiUrl + "/" + productId;
            log.info("  -> Calling Pricing API: {}", url);
            pricing = restTemplate.getForObject(url, PricingResponse.class);
            log.info("  <- Pricing OK: price=${}", pricing.finalPrice());
        } catch (Exception e) {
            log.error("  <- Pricing FAILED: {}", e.getMessage());
            return ProductResponse.error(productId, "Pricing API failure: " + e.getMessage());
        }

        // --- Call Inventory API ---
        InventoryResponse inventory;
        try {
            String url = inventoryApiUrl + "/" + productId;
            log.info("  -> Calling Inventory API: {}", url);
            inventory = restTemplate.getForObject(url, InventoryResponse.class);
            log.info("  <- Inventory OK: stock={}", inventory.stockCount());
        } catch (Exception e) {
            log.error("  <- Inventory FAILED: {}", e.getMessage());
            return ProductResponse.error(productId, "Inventory API failure: " + e.getMessage());
        }

        // --- Call Reviews API ---
        ReviewsResponse reviews;
        try {
            String url = reviewsApiUrl + "/" + productId;
            log.info("  -> Calling Reviews API: {}", url);
            reviews = restTemplate.getForObject(url, ReviewsResponse.class);
            log.info("  <- Reviews OK: rating={}", reviews.averageRating());
        } catch (Exception e) {
            log.error("  <- Reviews FAILED: {}", e.getMessage());
            return ProductResponse.error(productId, "Reviews API failure: " + e.getMessage());
        }

        // --- Aggregate ---
        return ProductResponse.success(
                productId,
                pricing.finalPrice(),
                pricing.currency(),
                pricing.discount() + "% off",
                inventory.stockCount(),
                inventory.warehouse(),
                inventory.available(),
                reviews.averageRating(),
                reviews.reviewCount(),
                reviews.topReview()
        );
    }
}

