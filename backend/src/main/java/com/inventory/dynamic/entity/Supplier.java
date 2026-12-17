package com.inventory.dynamic.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity @Table(name = "suppliers")
public class Supplier {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "supplier_id") private Integer supplierId;
    @Column(name = "supplier_name", nullable = false) private String supplierName;
    @Column(name = "contact_details") private String contactDetails;
    @Column(name = "average_lead_time", nullable = false) private Integer averageLeadTime;
    @Column(name = "reliability_score", nullable = false) private BigDecimal reliabilityScore = new BigDecimal("90");

    public Integer getSupplierId() { return supplierId; }
    public String getSupplierName() { return supplierName; }
    public void setSupplierName(String v) { this.supplierName = v; }
    public String getContactDetails() { return contactDetails; }
    public void setContactDetails(String v) { this.contactDetails = v; }
    public Integer getAverageLeadTime() { return averageLeadTime; }
    public void setAverageLeadTime(Integer v) { this.averageLeadTime = v; }
    public BigDecimal getReliabilityScore() { return reliabilityScore; }
    public void setReliabilityScore(BigDecimal v) { this.reliabilityScore = v; }
}
