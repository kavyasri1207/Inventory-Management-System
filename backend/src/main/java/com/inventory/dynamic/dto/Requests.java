package com.inventory.dynamic.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

/** All request bodies (with validation rules) in one place. */
public class Requests {
    public record ProductRequest(
        @NotBlank String productName,
        @NotNull Integer categoryId,
        @NotNull Integer supplierId,
        @NotNull @DecimalMin("0.0") BigDecimal unitPrice,
        @NotNull @Min(1) Integer leadTimeDays) {}

    public record SaleRequest(@NotNull Integer productId, @NotNull @Min(1) Integer quantity) {}

    public record SupplierRequest(
        @NotBlank String supplierName, String contactDetails,
        @NotNull @Min(1) Integer averageLeadTime, BigDecimal reliabilityScore) {}

    public record PoItem(@NotNull Integer productId, @NotNull @Min(1) Integer quantity, BigDecimal unitCost) {}

    public record PurchaseOrderRequest(
        @NotNull Integer supplierId, @NotEmpty @Valid List<PoItem> items) {}

    public record ChatRequest(@NotBlank String message) {}
}
