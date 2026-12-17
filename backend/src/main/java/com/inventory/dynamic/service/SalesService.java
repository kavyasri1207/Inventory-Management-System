package com.inventory.dynamic.service;

import com.inventory.dynamic.dto.Requests.SaleRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
public class SalesService {
    private final JdbcTemplate jdbc;
    private final AnalyticsService analytics;
    public SalesService(JdbcTemplate jdbc, AnalyticsService analytics) { this.jdbc = jdbc; this.analytics = analytics; }

    public List<Map<String, Object>> recent(int limit) {
        return jdbc.queryForList("""
            SELECT s.sale_id, s.product_id, p.product_name, s.quantity_sold, s.sale_date, s.unit_price,
                   s.quantity_sold*s.unit_price AS total
            FROM sales s JOIN products p ON p.product_id=s.product_id ORDER BY s.sale_id DESC LIMIT ?""", limit);
    }

    /** Calls the stored procedure; the SQL trigger reduces inventory. We read stock before/after to prove it. */
    public Map<String, Object> record(SaleRequest r) {
        Integer before = stock(r.productId());
        Long saleId = jdbc.queryForObject("CALL sp_record_sale(?, ?)", Long.class, r.productId(), r.quantity());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sale_id", saleId);
        out.put("product_id", r.productId());
        out.put("quantity_sold", r.quantity());
        out.put("stock_before", before);
        out.put("stock_after", stock(r.productId()));
        out.put("analysis", analytics.recommendation(r.productId()));
        return out;
    }

    private Integer stock(int productId) {
        List<Integer> l = jdbc.queryForList("SELECT available_quantity FROM inventory WHERE product_id=?", Integer.class, productId);
        return l.isEmpty() ? null : l.get(0);
    }
}
