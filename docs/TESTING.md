# Testing record

Honest status. **Verified** = actually run in the build environment (MySQL 8.0.46 CLI, and the React UI in headless Chromium).
**Spring Boot was NOT compiled or run there** (Maven Central was unreachable from the build sandbox), so API rows are **to be executed by you** — fill the "Actual" column in Postman.

## A. SQL / procedures / triggers — VERIFIED
| ID | Scenario | Input | Expected | Actual |
|---|---|---|---|---|
| SQL-01 | All 6 statuses appear in sample data | `SELECT status,COUNT(*) FROM v_inventory_analysis GROUP BY status` | HOLD, MONITOR, REORDER, OVERSTOCK, DEAD STOCK, STOCKOUT all > 0 | HOLD 5, MONITOR 5, REORDER 7, OVERSTOCK 2, DEAD STOCK 2, STOCKOUT 2 ✔ |
| SQL-02 | Moving average on zero-filled calendar | `v_moving_average` product 1 | one row per day, 90 days | ✔ ma7 values returned for every day |
| TRG-01 | Sale reduces stock | `CALL sp_record_sale(3,5)` | stock 18 → 13 | 18 → 13 ✔ |
| TRG-02 | Oversell rejected + rolled back | `CALL sp_record_sale(3,9999)` | error, no sales row, stock unchanged | "Insufficient stock: sale rejected"; sales count & stock unchanged ✔ |
| TRG-03 | Zero quantity | `CALL sp_record_sale(3,0)` | rejected | CHECK constraint violated ✔ |
| TRG-04 | Unknown product | `CALL sp_record_sale(999,1)` | error | "Product not found" ✔ |
| TRG-05 | Receive PO adds stock | `CALL sp_receive_po(4)` (120 units, product 20) | stock 100 → 220 | 100 → 220 ✔ |
| TRG-06 | Double receive blocked | `CALL sp_receive_po(4)` again | error, no change | "not PENDING" error ✔ |
| TRG-07 | Unknown PO | `CALL sp_receive_po(999)` | error | "Purchase order not found" ✔ |
| TRG-08 | New product gets inventory row | INSERT product | inventory row qty 0, status STOCKOUT | ✔ |
| BIZ-01 | Incoming PO counted once | receive PO 5 (Basmati Rice, 250) | position stays 250 (incoming → stock), status STOCKOUT → HOLD | stock 0 → 250, HOLD ✔ |
| BIZ-02 | Sale flips status | sell 60 Wireless Mouse (160) | HOLD → REORDER | 100, REORDER ✔ |
| BIZ-03 | Settings drive rules | `dead_stock_days` 60 → 100 | dead-stock count falls | 2 → 0 ✔ |

## B. React UI against the real MySQL data — VERIFIED (via a throw-away stand-in API, not Spring Boot)
All 8 pages load without runtime errors; the Demand Analytics demo flow ran end-to-end: sale (18→13, REORDER), PO created (114 units), PO received (13→127). Dashboard, charts and alert panel render. (Only recharts `defaultProps` deprecation warnings appear in the console.)

## C. Spring Boot API — TO RUN BY YOU (Postman)
| ID | Scenario | Request | Expected | Actual |
|---|---|---|---|---|
| API-01 | Summary | GET /api/dashboard/summary | 200, 23 products, stockout 2 | |
| API-02 | Product CRUD | POST then PUT then DELETE /api/products | 201 → 200 → 204 | |
| API-03 | Invalid product | POST with `unit_price:-5` | 400 error JSON | |
| API-04 | Missing product | GET /api/products/9999 | 404 | |
| API-05 | Delete product with sales | DELETE /api/products/1 | 409 | |
| API-06 | Record sale | POST /api/sales `{"product_id":3,"quantity":5}` | 201, stock_before 18, after 13 | |
| API-07 | Oversell (rollback) | POST /api/sales qty 9999 | 400 "Insufficient stock" | |
| API-08 | Create PO | POST /api/purchase-orders supplier 1, product 3 | 201 PENDING; recommendation `incoming_qty` rises | |
| API-09 | Wrong supplier | PO with product of another supplier | 400 | |
| API-10 | Receive PO | POST /api/purchase-orders/{id}/receive | 200, stock increased | |
| API-11 | Receive twice | repeat API-10 | 400 | |
| API-12 | Empty items | POST PO `items:[]` | 400 | |
| API-13 | Chatbot | POST /api/chat `{"message":"stock of wireless mouse"}` | reply with stock numbers | |
| API-14 | Dead stock / overstock | GET /api/analytics/dead-stock, /overstock | Webcam HD, Stapler / Laptop Stand, Desk Organizer (on fresh data) | |
