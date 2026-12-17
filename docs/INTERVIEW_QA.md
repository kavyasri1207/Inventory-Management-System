# Interview Q&A (answers refer to this project)

**SQL joins** – Combine rows from related tables. `v_inventory_analysis` INNER JOINs products→categories/suppliers/inventory (always exist) and LEFT JOINs incoming POs (a product may have none → COALESCE to 0). LEFT JOIN in `v_daily_series` keeps days with no sales.

**CTEs** – Named temporary result sets (`WITH`). A *recursive* CTE builds the calendar of days; others (`agg`, `calc`, `classified`) split the reorder-point maths into readable steps.

**Window functions** – Calculate across related rows without collapsing them. `AVG(qty) OVER (PARTITION BY product_id ORDER BY sale_day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)` gives the moving average per product.

**Moving average** – Smooths noise to show trend. Row-based windows on a table with missing dates average 7 *rows* (possibly weeks); we zero-fill a calendar so 7 rows = 7 days.

**Standard deviation** – Spread of daily demand (`STDDEV_POP`). Two products with the same average can need very different buffers; σ measures that.

**Indexes** – B-tree structures that avoid full scans. `idx_sales_prod_date(product_id, sale_date)` serves per-product date-range queries; FKs are indexed for joins.

**Stored procedures** – Server-side routines. `sp_record_sale` and `sp_receive_po` wrap business actions in transactions; `sp_inventory_analysis` filters the analysis view.

**Triggers** – Run automatically on INSERT/UPDATE. BEFORE INSERT on `sales` rejects overselling; AFTER INSERT reduces stock; AFTER UPDATE on `purchase_orders` adds stock when status becomes RECEIVED. Keeps inventory consistent whichever app writes.

**Transactions** – ACID unit of work. If the trigger raises "Insufficient stock", the handler `ROLLBACK`s so no half-written sale exists. PO creation uses Spring `@Transactional` (header + items together).

**REST APIs** – Stateless HTTP resources: nouns in URLs, verbs as methods, status codes (201 created, 404, 409…), JSON bodies.

**Spring Boot** – Auto-configured Spring app. Layers: controller (HTTP) → service (logic) → repository/JdbcTemplate (data); `@RestControllerAdvice` converts exceptions into clean JSON; JPA for CRUD, JDBC for analytics views/procedures.

**React** – Component UI library. Pages fetch data via a `useApi` hook; a global version counter refreshes every page after a write, so the dashboard updates immediately.

**Dynamic reorder point** – `avg daily demand × lead time + Z·σ·√lead time`. Unlike a fixed "50 units", it adapts to demand, volatility and supplier speed.

**Safety stock** – Buffer against demand/lead-time uncertainty; Z = 1.65 ≈ 95% chance of not stocking out during lead time (assumes roughly normal demand).

**Inventory position** – Available + on order (− backorders). We compare *position*, not on-hand, to the reorder point so we don't reorder what is already coming. Reserved stock is excluded from `available_quantity`; received POs stop being PENDING so nothing is double-counted.

**Dead stock vs slow-moving** – Dead = stock on hand and *no sales for N days* (setting). A low-volume product that sold recently is not dead.

**Why SQL for analytics?** Data stays where it lives, the database is optimised for set operations, and the same numbers feed every client (API, chatbot, reports).
