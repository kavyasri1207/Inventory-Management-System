package com.inventory.dynamic.service;

import com.inventory.dynamic.dto.Requests.*;
import com.inventory.dynamic.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.*;

@Service
public class PurchaseOrderService {
    private final JdbcTemplate jdbc;
    public PurchaseOrderService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<Map<String, Object>> list(String status) {
        List<Map<String, Object>> pos = jdbc.queryForList("""
            SELECT po.*, s.supplier_name FROM purchase_orders po JOIN suppliers s ON s.supplier_id=po.supplier_id
            WHERE ? IS NULL OR po.status = ? ORDER BY po.purchase_order_id DESC""", status, status);
        for (Map<String, Object> po : pos) po.put("items", items((Integer) po.get("purchase_order_id")));
        return pos;
    }

    public Map<String, Object> get(int id) {
        List<Map<String, Object>> r = jdbc.queryForList("""
            SELECT po.*, s.supplier_name FROM purchase_orders po JOIN suppliers s ON s.supplier_id=po.supplier_id
            WHERE po.purchase_order_id=?""", id);
        if (r.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Purchase order " + id + " not found");
        r.get(0).put("items", items(id));
        return r.get(0);
    }

    private List<Map<String, Object>> items(int poId) {
        return jdbc.queryForList("""
            SELECT i.item_id, i.product_id, p.product_name, i.ordered_quantity, i.received_quantity, i.unit_cost
            FROM purchase_order_items i JOIN products p ON p.product_id=i.product_id
            WHERE i.purchase_order_id=? ORDER BY p.product_name""", poId);
    }

    /** One transaction: header + all items are saved together or not at all. */
    @Transactional
    public Map<String, Object> create(PurchaseOrderRequest r) {
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM suppliers WHERE supplier_id=?", Integer.class, r.supplierId());
        if (n == null || n == 0) throw new ApiException(HttpStatus.NOT_FOUND, "Supplier not found");
        Set<Integer> seen = new HashSet<>();
        int maxLead = 1;
        for (PoItem it : r.items()) {
            if (!seen.add(it.productId())) throw new ApiException(HttpStatus.BAD_REQUEST, "Duplicate product in order");
            List<Map<String, Object>> p = jdbc.queryForList(
                "SELECT supplier_id, lead_time_days FROM products WHERE product_id=?", it.productId());
            if (p.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Product " + it.productId() + " not found");
            if (!r.supplierId().equals(p.get(0).get("supplier_id")))
                throw new ApiException(HttpStatus.BAD_REQUEST, "Product " + it.productId() + " is not supplied by supplier " + r.supplierId());
            maxLead = Math.max(maxLead, (Integer) p.get(0).get("lead_time_days"));
        }
        final int lead = maxLead;
        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(c -> {
            PreparedStatement ps = c.prepareStatement(
                "INSERT INTO purchase_orders(supplier_id, order_date, expected_delivery_date, status) " +
                "VALUES (?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL ? DAY), 'PENDING')", Statement.RETURN_GENERATED_KEYS);
            ps.setInt(1, r.supplierId());
            ps.setInt(2, lead);
            return ps;
        }, kh);
        int poId = kh.getKey().intValue();
        for (PoItem it : r.items()) {
            jdbc.update("""
                INSERT INTO purchase_order_items(purchase_order_id, product_id, ordered_quantity, unit_cost)
                VALUES (?, ?, ?, COALESCE(?, (SELECT ROUND(unit_price*0.6,2) FROM products WHERE product_id=?)))""",
                poId, it.productId(), it.quantity(), it.unitCost(), it.productId());
        }
        return get(poId);
    }

    /** Calls the stored procedure; the SQL trigger adds the stock. Returns stock before/after per item. */
    public Map<String, Object> receive(int id) {
        Map<String, Object> po = get(id);
        List<Map<String, Object>> items = (List<Map<String, Object>>) po.get("items");
        Map<Integer, Integer> before = new HashMap<>();
        for (Map<String, Object> it : items) before.put((Integer) it.get("product_id"), stock((Integer) it.get("product_id")));
        jdbc.execute("CALL sp_receive_po(" + id + ")");
        Map<String, Object> out = get(id);
        for (Map<String, Object> it : (List<Map<String, Object>>) out.get("items")) {
            Integer pid = (Integer) it.get("product_id");
            it.put("stock_before", before.get(pid));
            it.put("stock_after", stock(pid));
        }
        return out;
    }

    private Integer stock(int pid) {
        return jdbc.queryForObject("SELECT available_quantity FROM inventory WHERE product_id=?", Integer.class, pid);
    }
}
