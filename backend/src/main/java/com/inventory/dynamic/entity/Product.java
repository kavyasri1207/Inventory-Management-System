package com.inventory.dynamic.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity @Table(name = "products")
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "product_id") private Integer productId;
    @Column(name = "product_name", nullable = false) private String productName;
    @Column(name = "category_id", nullable = false) private Integer categoryId;
    @Column(name = "supplier_id", nullable = false) private Integer supplierId;
    @Column(name = "unit_price", nullable = false) private BigDecimal unitPrice;
    @Column(name = "lead_time_days", nullable = false) private Integer leadTimeDays;
    @Column(name = "created_at", insertable = false, updatable = false) private java.time.LocalDateTime createdAt;

    public Integer getProductId() { return productId; }
    public String getProductName() { return productName; }
    public void setProductName(String v) { this.productName = v; }
    public Integer getCategoryId() { return categoryId; }
    public void setCategoryId(Integer v) { this.categoryId = v; }
    public Integer getSupplierId() { return supplierId; }
    public void setSupplierId(Integer v) { this.supplierId = v; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal v) { this.unitPrice = v; }
    public Integer getLeadTimeDays() { return leadTimeDays; }
    public void setLeadTimeDays(Integer v) { this.leadTimeDays = v; }
    public java.time.LocalDateTime getCreatedAt() { return createdAt; }
}
