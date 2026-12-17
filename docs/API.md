# REST API (base URL `http://localhost:8080`)

JSON field names are **snake_case**. Errors return `{"error":"message"}`. Codes: 200 OK, 201 Created, 204 No Content, 400 invalid input / rule violated (e.g. insufficient stock), 404 not found, 409 conflict (duplicate or product has history).

| # | Method & URL | Purpose | Body | Codes |
|---|---|---|---|---|
| 1 | GET `/api/dashboard/summary` | KPI cards | – | 200 |
| 2 | GET `/api/products` | list with category, supplier, stock | – | 200 |
| 3 | GET `/api/products/{id}` | one product | – | 200, 404 |
| 4 | POST `/api/products` | add (DB trigger creates inventory row) | product | 201, 400, 409 |
| 5 | PUT `/api/products/{id}` | edit | product | 200, 400, 404, 409 |
| 6 | DELETE `/api/products/{id}` | delete (409 if it has sales/PO history) | – | 204, 404, 409 |
| 7 | GET `/api/inventory[?status=REORDER]` | full analysis (view via procedure `sp_inventory_analysis`) | – | 200 |
| 8 | GET `/api/inventory/alerts` | STOCKOUT + REORDER + MONITOR | – | 200 |
| 9 | GET `/api/products/{id}/recommendation` | one product's analysis + explanation | – | 200, 404 |
| 10 | GET `/api/sales?limit=50` | recent sales | – | 200 |
| 11 | POST `/api/sales` | record sale (procedure `sp_record_sale` + triggers) | sale | 201, 400 |
| 12 | GET `/api/sales/trend` | daily units + 7-day MA (all products) | – | 200 |
| 13 | GET `/api/products/{id}/demand` | `summary` + daily `series` with `ma7` | – | 200, 404 |
| 14 | GET `/api/analytics/top-products?limit=5&order=desc` | best (desc) / worst (asc) sellers | – | 200 |
| 15 | GET `/api/analytics/dead-stock` | status = DEAD STOCK | – | 200 |
| 16 | GET `/api/analytics/overstock` | status = OVERSTOCK | – | 200 |
| 17 | GET `/api/suppliers` | suppliers + product list | – | 200 |
| 18 | POST `/api/suppliers` | add supplier | supplier | 201, 400, 409 |
| 19 | GET `/api/purchase-orders[?status=PENDING]` | POs with items | – | 200 |
| 20 | POST `/api/purchase-orders` | create PO (one transaction) | po | 201, 400, 404 |
| 21 | POST `/api/purchase-orders/{id}/receive` | receive PO (procedure + trigger add stock) | – | 200, 400, 404 |
| extra | GET `/api/inventory/purchase-list` | procedure `sp_reorder_recommendations` | – | 200 |
| extra | GET `/api/analytics/category-inventory`, `/api/categories`, `/api/settings`, `/api/purchase-orders/{id}` | chart / lookup data | – | 200 |
| extra | POST `/api/chat` | chatbot `{"message":"..."}` → `{"reply":"..."}` | – | 200, 400 |

## Request bodies
```json
// product (4,5)
{"product_name":"USB Hub","category_id":1,"supplier_id":1,"unit_price":699,"lead_time_days":7}
// sale (11)
{"product_id":3,"quantity":5}
// supplier (18)
{"supplier_name":"Metro Traders","contact_details":"a@b.in","average_lead_time":6,"reliability_score":88}
// purchase order (20) – every product must belong to supplier_id; unit_cost optional (defaults to 60% of price)
{"supplier_id":1,"items":[{"product_id":3,"quantity":120}]}
```

## Sample responses
`GET /api/dashboard/summary`
```json
{"total_products":23,"total_stock":4043,"total_units_sold":29000,"total_revenue":13200000,"pending_orders":2,
 "stockout_count":2,"reorder_alerts":7,"monitor_count":5,"overstock_count":2,"dead_stock_count":2,"hold_count":5}
```
`POST /api/sales` → 201
```json
{"sale_id":1803,"product_id":3,"quantity_sold":5,"stock_before":18,"stock_after":13,"analysis":{"status":"REORDER","reorder_point":48.92,"...":"..."}}
```
`POST /api/sales` with too large quantity → 400 `{"error":"Insufficient stock: sale rejected"}`

`GET /api/products/3/recommendation`
```json
{"product_id":3,"product_name":"Bluetooth Speaker","available_quantity":18,"incoming_qty":0,"inventory_position":18,
 "avg_daily":5.53,"std_daily":2.33,"lead_time_days":7,"lead_time_demand":38.71,"safety_stock":10.17,"reorder_point":48.92,
 "status":"REORDER","recommended_order_qty":109,"explanation":"Inventory position 18 <= reorder point 48.9 (...). Order now."}
```
`POST /api/purchase-orders/6/receive` → 200: PO with `items[].stock_before / stock_after`.

## Postman
New request → set method + URL → for POST choose Body → raw → JSON and paste the body above. Check status code and JSON. Suggested order: GET summary → GET inventory → POST sale → GET recommendation → POST purchase-orders → POST receive → GET summary again (numbers change).
