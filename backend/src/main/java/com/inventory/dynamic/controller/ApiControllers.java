package com.inventory.dynamic.controller;

import com.inventory.dynamic.dto.Requests.*;
import com.inventory.dynamic.entity.Supplier;
import com.inventory.dynamic.service.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.*;

/** All REST endpoints. Each controller only forwards to a service (thin controller layer). */
public class ApiControllers {

    @RestController @RequestMapping("/api")
    public static class AnalyticsController {
        private final AnalyticsService a;
        public AnalyticsController(AnalyticsService a) { this.a = a; }

        @GetMapping("/dashboard/summary") public Map<String, Object> summary() { return a.dashboardSummary(); }
        @GetMapping("/inventory") public List<Map<String, Object>> inventory(@RequestParam(required = false) String status) { return a.inventory(status); }
        @GetMapping("/inventory/alerts") public List<Map<String, Object>> alerts() { return a.alerts(); }
        @GetMapping("/inventory/purchase-list") public List<Map<String, Object>> purchaseList() { return a.purchaseList(); }
        @GetMapping("/products/{id}/recommendation") public Map<String, Object> recommendation(@PathVariable int id) { return a.recommendation(id); }
        @GetMapping("/products/{id}/demand") public Map<String, Object> demand(@PathVariable int id) { return a.demand(id); }
        @GetMapping("/sales/trend") public List<Map<String, Object>> trend() { return a.salesTrend(); }
        @GetMapping("/analytics/top-products")
        public List<Map<String, Object>> top(@RequestParam(defaultValue = "5") int limit, @RequestParam(defaultValue = "desc") String order) {
            return a.topProducts(limit, "asc".equalsIgnoreCase(order));
        }
        @GetMapping("/analytics/dead-stock") public List<Map<String, Object>> dead() { return a.inventory("DEAD STOCK"); }
        @GetMapping("/analytics/overstock") public List<Map<String, Object>> over() { return a.inventory("OVERSTOCK"); }
        @GetMapping("/analytics/category-inventory") public List<Map<String, Object>> cat() { return a.categoryInventory(); }
        @GetMapping("/settings") public List<Map<String, Object>> settings() { return a.settings(); }
    }

    @RestController @RequestMapping("/api")
    public static class ProductController {
        private final ProductService s;
        public ProductController(ProductService s) { this.s = s; }

        @GetMapping("/products") public List<Map<String, Object>> list() { return s.list(); }
        @GetMapping("/products/{id}") public Map<String, Object> get(@PathVariable int id) { return s.get(id); }
        @PostMapping("/products") @ResponseStatus(HttpStatus.CREATED)
        public Map<String, Object> create(@Valid @RequestBody ProductRequest r) { return s.create(r); }
        @PutMapping("/products/{id}") public Map<String, Object> update(@PathVariable int id, @Valid @RequestBody ProductRequest r) { return s.update(id, r); }
        @DeleteMapping("/products/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable int id) { s.delete(id); }
        @GetMapping("/categories") public List<Map<String, Object>> categories() { return s.categories(); }
    }

    @RestController @RequestMapping("/api/sales")
    public static class SalesController {
        private final SalesService s;
        public SalesController(SalesService s) { this.s = s; }

        @GetMapping public List<Map<String, Object>> recent(@RequestParam(defaultValue = "50") int limit) { return s.recent(limit); }
        @PostMapping @ResponseStatus(HttpStatus.CREATED)
        public Map<String, Object> record(@Valid @RequestBody SaleRequest r) { return s.record(r); }
    }

    @RestController @RequestMapping("/api/suppliers")
    public static class SupplierController {
        private final SupplierService s;
        public SupplierController(SupplierService s) { this.s = s; }

        @GetMapping public List<Map<String, Object>> list() { return s.list(); }
        @PostMapping @ResponseStatus(HttpStatus.CREATED)
        public Supplier create(@Valid @RequestBody SupplierRequest r) { return s.create(r); }
    }

    @RestController @RequestMapping("/api/purchase-orders")
    public static class PurchaseOrderController {
        private final PurchaseOrderService s;
        public PurchaseOrderController(PurchaseOrderService s) { this.s = s; }

        @GetMapping public List<Map<String, Object>> list(@RequestParam(required = false) String status) { return s.list(status); }
        @GetMapping("/{id}") public Map<String, Object> get(@PathVariable int id) { return s.get(id); }
        @PostMapping @ResponseStatus(HttpStatus.CREATED)
        public Map<String, Object> create(@Valid @RequestBody PurchaseOrderRequest r) { return s.create(r); }
        @PostMapping("/{id}/receive") public Map<String, Object> receive(@PathVariable int id) { return s.receive(id); }
    }

    @RestController @RequestMapping("/api/chat")
    public static class ChatController {
        private final ChatService c;
        public ChatController(ChatService c) { this.c = c; }

        @PostMapping public Map<String, Object> chat(@Valid @RequestBody ChatRequest r) { return c.answer(r.message()); }
    }
}
