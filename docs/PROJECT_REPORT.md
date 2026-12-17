# Project report — Dynamic Inventory and Demand Analysis System Using Advanced SQL

## Abstract
A full-stack platform that replaces fixed reorder thresholds with a dynamic reorder point computed in MySQL from 90 days of sales, demand variability, supplier lead time, stock and pending purchase orders. Products are classified HOLD / MONITOR / REORDER / OVERSTOCK / DEAD STOCK / STOCKOUT. Spring Boot exposes REST APIs; a React dashboard with a rule-based chatbot presents analytics and drives sales and purchase-order workflows.

## Problem statement
Static thresholds cause stockouts for fast/volatile items and overstock or dead stock for slow ones, because they ignore demand patterns and supplier lead times.

## Objectives
Reduce stockouts; avoid overstock; identify dead stock; make replenishment data-driven; keep inventory automatically consistent with sales and receipts.

## Existing vs proposed system
*Existing:* manual or fixed-threshold reorder levels; no variability or lead-time awareness. *Proposed:* SQL-computed ROP = lead-time demand + safety stock, inventory-position based, with explanations and automation.

## Scope
Single warehouse; daily demand; one supplier per product; rule-based analytics (no ML). Out of scope: multi-warehouse, authentication, forecasting models.

## Functional requirements
Manage products/suppliers; record sales; auto-update inventory; analyse demand (average, σ, 7-day MA, growth); compute safety stock/ROP/status; create and receive POs; dashboard, alerts, recommendations; chatbot answering inventory queries.

## Non-functional requirements
Consistency (transactions/triggers), clarity of explanation, response < 1 s on sample data, modular layered code, configurable business rules (`settings`).

## Requirements
Software: MySQL 8, JDK 17+, Maven 3.8+, Node 18+, any modern browser. Hardware: 4 GB RAM, dual-core CPU.

## ER diagram
```mermaid
erDiagram
  categories ||--o{ products : has
  suppliers ||--o{ products : supplies
  products ||--|| inventory : stocked_as
  products ||--o{ sales : sold_in
  suppliers ||--o{ purchase_orders : receives
  purchase_orders ||--o{ purchase_order_items : contains
  products ||--o{ purchase_order_items : ordered_as
```

## Relational schema
`categories(category_id PK, category_name UQ)` · `suppliers(supplier_id PK, supplier_name UQ, contact_details, average_lead_time, reliability_score)` · `products(product_id PK, product_name UQ, category_id FK, supplier_id FK, unit_price, lead_time_days, created_at)` · `inventory(inventory_id PK, product_id UQ FK, available_quantity, reserved_quantity, last_updated)` · `sales(sale_id PK, product_id FK, quantity_sold, sale_date, unit_price)` · `purchase_orders(purchase_order_id PK, supplier_id FK, order_date, expected_delivery_date, actual_delivery_date, status)` · `purchase_order_items(item_id PK, purchase_order_id FK, product_id FK, ordered_quantity, received_quantity, unit_cost, UQ(po,product))` · `settings(setting_key PK, setting_value)`. CHECK constraints guard quantities/prices; indexes on FK columns, `(product_id, sale_date)`, `status`.

## Data flow
Sale → `sp_record_sale` → trigger lowers inventory → views recompute demand/ROP/status → API → dashboard. Alert → PO created → incoming counted in position → PO received → trigger raises inventory → views recompute → dashboard refresh.

## Limitations
Normal-demand assumption for Z; lead time treated as constant; single warehouse; chatbot is keyword-based; no login; Spring Boot code not compiled in the authoring sandbox (see TESTING.md).

## Future enhancements
Lead-time variability in safety stock; seasonality/forecast models; multi-warehouse; user roles; email alerts; LLM-backed chatbot; auto-generated POs.

## Screenshots checklist
Dashboard · Demand Analytics (chart + formula) · Inventory table · Reorder Advice · Products (add/edit) · Sales (record) · Purchase Orders (create/receive) · Suppliers · Chatbot · MySQL Workbench views/triggers · Postman calls.

## Conclusion
SQL can be the analytical engine of an inventory system: window functions, CTEs, views, procedures and triggers together deliver dynamic, explainable replenishment decisions with automatic inventory consistency.
