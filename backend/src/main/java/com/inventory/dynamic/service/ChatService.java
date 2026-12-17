package com.inventory.dynamic.service;

import org.springframework.stereotype.Service;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Rule-based support chatbot. It understands keywords (intents) and product names,
 * then answers using LIVE numbers from the SQL views, so answers always match the dashboard.
 */
@Service
public class ChatService {
    private final AnalyticsService analytics;
    private final SupplierService suppliers;
    private final PurchaseOrderService orders;

    public ChatService(AnalyticsService a, SupplierService s, PurchaseOrderService o) { analytics = a; suppliers = s; orders = o; }

    public Map<String, Object> answer(String message) {
        String q = message.toLowerCase().trim();
        List<Map<String, Object>> inv = analytics.inventory(null);
        Map<String, Object> p = findProduct(q, inv);
        String reply;

        if (p != null) reply = productAnswer(q, p);
        else if (has(q, "hello", "help", "what can you") || q.equals("hi") || q.startsWith("hi ") || q.startsWith("hey")) reply = help();
        else if (has(q, "out of stock", "stockout", "stock out", "zero stock", "no stock")) reply = list("Stockout products", inv, "STOCKOUT");
        else if (has(q, "dead stock", "dead-stock", "not selling", "no sales", "slow")) reply = list("Dead stock (no sales in the configured period)", inv, "DEAD STOCK");
        else if (has(q, "overstock", "excess", "too much stock")) reply = list("Overstocked products", inv, "OVERSTOCK");
        else if (has(q, "monitor", "watch")) reply = list("Products to MONITOR", inv, "MONITOR");
        else if (has(q, "reorder", "re-order", "order now", "low stock", "need to order", "alert", "buy")) {
            reply = list("Products to REORDER", inv, "REORDER") + "\n\n" + list("Stockouts (order immediately)", inv, "STOCKOUT");
        }
        else if (has(q, "top", "best sell", "highest sell", "most sold", "popular")) {
            reply = "Top selling products (last 90 days):\n" + analytics.topProducts(5, false).stream()
                .map(r -> "• " + r.get("product_name") + " — " + r.get("units_sold") + " units").collect(Collectors.joining("\n"));
        }
        else if (has(q, "summary", "overview", "dashboard", "status of inventory", "how many products", "total")) {
            Map<String, Object> s = analytics.dashboardSummary();
            reply = "Inventory summary:\n• Products: " + s.get("total_products") + "\n• Units in stock: " + s.get("total_stock")
                + "\n• Revenue: ₹" + s.get("total_revenue") + "\n• Stockouts: " + s.get("stockout_count") + "\n• Reorder alerts: " + s.get("reorder_alerts")
                + "\n• Monitor: " + s.get("monitor_count") + "\n• Overstock: " + s.get("overstock_count") + "\n• Dead stock: " + s.get("dead_stock_count")
                + "\n• Pending purchase orders: " + s.get("pending_orders");
        }
        else if (has(q, "purchase order", "pending order", "delivery", "po ")) {
            List<Map<String, Object>> pend = orders.list("PENDING");
            reply = pend.isEmpty() ? "There are no pending purchase orders." : "Pending purchase orders:\n" + pend.stream()
                .map(o -> "• PO #" + o.get("purchase_order_id") + " from " + o.get("supplier_name") + " — expected " + o.get("expected_delivery_date"))
                .collect(Collectors.joining("\n"));
        }
        else if (has(q, "supplier", "lead time", "vendor")) {
            reply = "Suppliers and average lead times:\n" + suppliers.list().stream()
                .map(s -> "• " + s.get("supplier_name") + " — " + s.get("average_lead_time") + " days (reliability " + s.get("reliability_score") + "%)")
                .collect(Collectors.joining("\n"));
        }
        else if (has(q, "safety stock", "reorder point", "rop", "formula", "how is", "how do you calculate", "calculate")) {
            reply = "How the dynamic reorder point works:\n• Expected demand in lead time = average daily demand × lead time\n"
                + "• Safety stock = Z × std-dev of daily demand × √lead time (Z = 1.65 ≈ 95% service level)\n"
                + "• Reorder point = expected demand in lead time + safety stock\n• Inventory position = available stock + pending purchase-order quantity\n"
                + "• REORDER when position ≤ reorder point; MONITOR when within 30% above it.";
        }
        else if (has(q, "moving average", "ma7", "7-day", "variab", "deviation")) {
            reply = "The 7-day moving average smooths daily sales using AVG() OVER (… ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) on a zero-filled calendar. "
                + "Demand variability is STDDEV_POP of daily sales; higher variability means more safety stock.";
        }
        else if (has(q, "status", "hold", "classif")) {
            reply = "Statuses (priority order): STOCKOUT (available = 0) → DEAD STOCK (no sales for 60+ days with stock) → REORDER (position ≤ reorder point) → "
                + "MONITOR (within 30% above) → OVERSTOCK (covers > 90 days) → HOLD (healthy).";
        }
        else reply = "I'm not sure about that yet. " + help();
        return Map.of("reply", reply);
    }

    private String productAnswer(String q, Map<String, Object> p) {
        String n = (String) p.get("product_name");
        if (has(q, "safety"))
            return n + ": safety stock is " + p.get("safety_stock") + " units (Z 1.65 × std-dev " + p.get("std_daily") + " × √" + p.get("lead_time_days") + " days lead time).";
        if (has(q, "reorder point", "rop"))
            return n + ": dynamic reorder point = " + p.get("reorder_point") + " units (" + p.get("lead_time_demand") + " expected lead-time demand + " + p.get("safety_stock") + " safety stock).";
        if (has(q, "lead time", "supplier", "deliver"))
            return n + " is supplied by " + p.get("supplier_name") + " with a lead time of " + p.get("lead_time_days") + " days.";
        if (has(q, "demand", "sales", "selling", "sold", "average"))
            return n + ": average daily demand " + p.get("avg_daily") + " units (weekly " + p.get("avg_weekly") + "), variability (std-dev) " + p.get("std_daily")
                + ", " + p.get("total_units") + " units sold in 90 days, last sale " + p.get("days_since_last_sale") + " day(s) ago.";
        if (has(q, "stock", "inventory", "how many", "available", "quantity", "left"))
            return n + ": " + p.get("available_quantity") + " available, " + p.get("reserved_quantity") + " reserved, " + p.get("incoming_qty")
                + " incoming on purchase orders. Inventory position = " + p.get("inventory_position") + ". Status: " + p.get("status") + ".";
        return n + " is **" + p.get("status") + "**. " + p.get("explanation") + (((Number) p.get("recommended_order_qty")).intValue() > 0
            ? " Suggested order quantity: " + p.get("recommended_order_qty") + " units." : "");
    }

    private String list(String title, List<Map<String, Object>> inv, String status) {
        List<Map<String, Object>> rows = inv.stream().filter(r -> status.equals(r.get("status"))).toList();
        if (rows.isEmpty()) return title + ": none right now ✅";
        return title + " (" + rows.size() + "):\n" + rows.stream().map(r -> "• " + r.get("product_name") + " — stock " + r.get("available_quantity")
            + ", reorder point " + r.get("reorder_point") + (((Number) r.get("recommended_order_qty")).intValue() > 0 ? ", order " + r.get("recommended_order_qty") : ""))
            .collect(Collectors.joining("\n"));
    }

    private String help() {
        return "Hi! I'm the Inventory Assistant. Try asking:\n• \"Which products need reorder?\"\n• \"Stock of Wireless Mouse\"\n• \"Safety stock for Olive Oil\"\n"
            + "• \"Reorder point of Face Wash\"\n• \"What is dead stock?\" / \"Show dead stock\"\n• \"Top selling products\"\n• \"Pending purchase orders\"\n• \"How is reorder point calculated?\"";
    }

    private Map<String, Object> findProduct(String q, List<Map<String, Object>> inv) {
        Map<String, Object> best = null; int bestScore = 0;
        Set<String> words = new HashSet<>(Arrays.asList(q.split("[^a-z0-9]+")));
        Set<String> skip = Set.of("pack", "duty", "box", "non", "the", "for", "and");
        for (Map<String, Object> r : inv) {
            String name = ((String) r.get("product_name")).toLowerCase();
            int score = q.contains(name) ? 100 : 0;
            if (score == 0) for (String tok : name.split("[^a-z0-9]+"))
                if (tok.length() >= 3 && !skip.contains(tok) && words.contains(tok)) score += tok.length();
            if (score > bestScore) { bestScore = score; best = r; }
        }
        return bestScore >= 3 ? best : null;
    }

    private boolean has(String q, String... keys) { for (String k : keys) if (q.contains(k)) return true; return false; }
}
