package com.inventory.dynamic.service;

import com.inventory.dynamic.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

/** Reads results computed by SQL (views + stored procedures). Java only passes data along. */
@Service
public class AnalyticsService {
    private final JdbcTemplate jdbc;
    public AnalyticsService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Map<String, Object> dashboardSummary() {
        Map<String, Object> m = new LinkedHashMap<>(jdbc.queryForMap("""
            SELECT (SELECT COUNT(*) FROM products)                                   AS total_products,
                   (SELECT COALESCE(SUM(available_quantity),0) FROM inventory)       AS total_stock,
                   (SELECT COALESCE(SUM(quantity_sold),0) FROM sales)                AS total_units_sold,
                   (SELECT COALESCE(SUM(quantity_sold*unit_price),0) FROM sales)     AS total_revenue,
                   (SELECT COUNT(*) FROM purchase_orders WHERE status='PENDING')     AS pending_orders"""));
        Map<String, Long> counts = new HashMap<>();
        jdbc.query("SELECT status, COUNT(*) c FROM v_inventory_analysis GROUP BY status",
            rs -> { counts.put(rs.getString(1), rs.getLong(2)); });
        m.put("stockout_count",   counts.getOrDefault("STOCKOUT", 0L));
        m.put("reorder_alerts",   counts.getOrDefault("REORDER", 0L));
        m.put("monitor_count",    counts.getOrDefault("MONITOR", 0L));
        m.put("overstock_count",  counts.getOrDefault("OVERSTOCK", 0L));
        m.put("dead_stock_count", counts.getOrDefault("DEAD STOCK", 0L));
        m.put("hold_count",       counts.getOrDefault("HOLD", 0L));
        return m;
    }

    public List<Map<String, Object>> inventory(String status) {
        return jdbc.queryForList("CALL sp_inventory_analysis(?)", status);
    }

    public List<Map<String, Object>> alerts() {
        List<Map<String, Object>> all = inventory(null);
        all.removeIf(r -> !List.of("STOCKOUT", "REORDER", "MONITOR").contains(r.get("status")));
        return all;
    }

    public List<Map<String, Object>> purchaseList() {
        return jdbc.queryForList("CALL sp_reorder_recommendations()");
    }

    public Map<String, Object> recommendation(int productId) {
        List<Map<String, Object>> r = jdbc.queryForList(
            "SELECT * FROM v_inventory_analysis WHERE product_id = ?", productId);
        if (r.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Product " + productId + " not found");
        return r.get(0);
    }

    /** Stats + daily history + 7-day moving average for one product. */
    public Map<String, Object> demand(int productId) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", recommendation(productId));
        out.put("series", jdbc.queryForList(
            "SELECT sale_day, qty, ma7 FROM v_moving_average WHERE product_id = ? ORDER BY sale_day", productId));
        return out;
    }

    public List<Map<String, Object>> topProducts(int limit, boolean ascending) {
        return jdbc.queryForList("SELECT p.product_id, p.product_name, c.category_name, " +
            "COALESCE(SUM(s.quantity_sold),0) AS units_sold, COALESCE(SUM(s.quantity_sold*s.unit_price),0) AS revenue " +
            "FROM products p JOIN categories c ON c.category_id=p.category_id " +
            "LEFT JOIN sales s ON s.product_id=p.product_id AND s.sale_date > DATE_SUB(CURDATE(), INTERVAL fn_setting('analysis_days') DAY) " +
            "GROUP BY p.product_id, p.product_name, c.category_name " +
            "ORDER BY units_sold " + (ascending ? "ASC" : "DESC") + ", p.product_name LIMIT ?", limit);
    }

    public List<Map<String, Object>> salesTrend() {
        return jdbc.queryForList("""
            SELECT sale_day AS sale_date, SUM(qty) AS units,
                   ROUND(AVG(SUM(qty)) OVER (ORDER BY sale_day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW),2) AS ma7
            FROM v_daily_series GROUP BY sale_day ORDER BY sale_day""");
    }

    public List<Map<String, Object>> categoryInventory() {
        return jdbc.queryForList("""
            SELECT c.category_name, SUM(i.available_quantity) AS stock,
                   SUM(i.available_quantity * p.unit_price) AS stock_value
            FROM categories c JOIN products p ON p.category_id=c.category_id
            JOIN inventory i ON i.product_id=p.product_id GROUP BY c.category_name ORDER BY stock DESC""");
    }

    public List<Map<String, Object>> settings() {
        return jdbc.queryForList("SELECT * FROM settings ORDER BY setting_key");
    }
}
