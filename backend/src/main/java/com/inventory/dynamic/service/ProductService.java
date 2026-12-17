package com.inventory.dynamic.service;

import com.inventory.dynamic.dto.Requests.ProductRequest;
import com.inventory.dynamic.entity.Product;
import com.inventory.dynamic.exception.ApiException;
import com.inventory.dynamic.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
public class ProductService {
    private final ProductRepository repo;
    private final JdbcTemplate jdbc;
    public ProductService(ProductRepository repo, JdbcTemplate jdbc) { this.repo = repo; this.jdbc = jdbc; }

    private static final String SELECT = """
        SELECT p.product_id, p.product_name, p.category_id, c.category_name, p.supplier_id, s.supplier_name,
               p.unit_price, p.lead_time_days, p.created_at, i.available_quantity, i.reserved_quantity
        FROM products p JOIN categories c ON c.category_id=p.category_id
        JOIN suppliers s ON s.supplier_id=p.supplier_id LEFT JOIN inventory i ON i.product_id=p.product_id""";

    public List<Map<String, Object>> list() { return jdbc.queryForList(SELECT + " ORDER BY p.product_name"); }

    public Map<String, Object> get(int id) {
        List<Map<String, Object>> r = jdbc.queryForList(SELECT + " WHERE p.product_id = ?", id);
        if (r.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Product " + id + " not found");
        return r.get(0);
    }

    public Map<String, Object> create(ProductRequest r) {
        Product p = new Product();
        apply(p, r);
        return get(repo.save(p).getProductId());   // DB trigger creates the inventory row
    }

    public Map<String, Object> update(int id, ProductRequest r) {
        Product p = repo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product " + id + " not found"));
        apply(p, r);
        repo.save(p);
        return get(id);
    }

    public void delete(int id) {
        if (!repo.existsById(id)) throw new ApiException(HttpStatus.NOT_FOUND, "Product " + id + " not found");
        repo.deleteById(id);
    }

    public List<Map<String, Object>> categories() {
        return jdbc.queryForList("SELECT category_id, category_name FROM categories ORDER BY category_name");
    }

    private void apply(Product p, ProductRequest r) {
        p.setProductName(r.productName().trim());
        p.setCategoryId(r.categoryId());
        p.setSupplierId(r.supplierId());
        p.setUnitPrice(r.unitPrice());
        p.setLeadTimeDays(r.leadTimeDays());
    }
}
