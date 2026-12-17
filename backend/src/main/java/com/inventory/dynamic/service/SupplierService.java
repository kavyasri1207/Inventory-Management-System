package com.inventory.dynamic.service;

import com.inventory.dynamic.dto.Requests.SupplierRequest;
import com.inventory.dynamic.entity.Supplier;
import com.inventory.dynamic.repository.SupplierRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.*;

@Service
public class SupplierService {
    private final SupplierRepository repo;
    private final JdbcTemplate jdbc;
    public SupplierService(SupplierRepository repo, JdbcTemplate jdbc) { this.repo = repo; this.jdbc = jdbc; }

    public List<Map<String, Object>> list() {
        return jdbc.queryForList("""
            SELECT s.*, COUNT(p.product_id) AS product_count,
                   GROUP_CONCAT(p.product_name ORDER BY p.product_name SEPARATOR ', ') AS products
            FROM suppliers s LEFT JOIN products p ON p.supplier_id=s.supplier_id
            GROUP BY s.supplier_id ORDER BY s.supplier_name""");
    }

    public Supplier create(SupplierRequest r) {
        Supplier s = new Supplier();
        s.setSupplierName(r.supplierName().trim());
        s.setContactDetails(r.contactDetails());
        s.setAverageLeadTime(r.averageLeadTime());
        if (r.reliabilityScore() != null) s.setReliabilityScore(r.reliabilityScore());
        return repo.save(s);
    }
}
