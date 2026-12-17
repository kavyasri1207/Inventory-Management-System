# Dynamic Inventory and Demand Analysis System (Advanced SQL)

MySQL 8 does the analytics (views, CTEs, window functions, procedures, triggers) → Spring Boot exposes REST APIs → React dashboard + chatbot.

```mermaid
flowchart LR
  UI["React dashboard + Chatbot (port 5173 dev / 8080 built)"] -->|REST JSON /api| API["Spring Boot: Controller → Service → Repository/JDBC"]
  API -->|SQL, CALL procedures| DB[("MySQL dynamic_inventory<br/>tables · views · procedures · triggers")]
  DB -->|rows| API --> UI
```

**Where the intelligence lives (SQL):** `v_daily_series` (calendar CTE, zero-filled) → `v_moving_average` (7-day window function) → `v_demand_stats` (AVG, STDDEV_POP, growth) → `v_inventory_analysis` (safety stock, reorder point, status, recommended qty, explanation).

## 1. One-time setup (Windows)

Install: **MySQL 8** (+Workbench), **JDK 17+**, **Maven**, **Node.js 18+**. Check in Command Prompt: `java -version`, `mvn -v`, `node -v`, `mysql --version`.

1. **Database** – open Command Prompt in this folder and run `setup_database.bat` (enter your MySQL password 3 times).
   Verify in MySQL Workbench: `SELECT product_name, status FROM dynamic_inventory.v_inventory_analysis;` → 23 rows.
2. **Password** – edit `backend\src\main\resources\application.properties` → set `spring.datasource.password` to your MySQL password.
3. **Backend** – `cd backend` then `mvn spring-boot:run` (first run downloads libraries). Test: open http://localhost:8080/api/dashboard/summary → JSON.
4. **Frontend (two ways)**
   - *Simplest:* the React app is **already built into the backend**, so just open **http://localhost:8080**.
   - *Dev mode:* `cd frontend` → `npm install` → `npm run dev` → http://localhost:5173. After UI edits run `npm run build` to refresh the copy served by Spring Boot.

## 2. Demo script (14 steps)

Open **Demand Analytics** (sidebar) — it is built for this story.

| # | Step | Where |
|---|------|-------|
| 1 | Show dashboard | **Dashboard** page: 8 KPI cards, 5 charts, alert panel |
| 2 | Select a product | Dropdown on **Demand Analytics** (e.g. *Bluetooth Speaker*) |
| 3 | Historical sales | Bar chart, last 90 days |
| 4 | Moving average | Dark line on the same chart (7-day `AVG() OVER ... 6 PRECEDING`) |
| 5 | Demand variation | "Demand variation (σ)" tile = `STDDEV_POP` |
| 6 | Supplier lead time | "Supplier lead time" tile |
| 7 | Safety stock | Tile + formula panel `1.65 × σ × √lead` |
| 8 | Dynamic reorder point | Tile + formula panel |
| 9 | HOLD / MONITOR / REORDER / DEAD STOCK | Status badge + legend. Examples: *Wireless Mouse* HOLD, *USB-C Cable* MONITOR, *Bluetooth Speaker* REORDER, *Webcam HD* DEAD STOCK (also STOCKOUT: *Face Wash*, OVERSTOCK: *Laptop Stand*) |
| 10 | Record a sale | Box ① "Record sale" |
| 11 | Trigger reduced inventory | Log line "stock 18 → 13" |
| 12 | Create purchase order | Box ② "Create PO" (suggested qty pre-filled) |
| 13 | Receive purchase order | Box ③ "Receive PO" |
| 14 | Inventory increased | Log line "stock 13 → 127", status recalculates |

**Chatbot:** click the 💬 button (bottom-right). Try: *"Which products need reorder?"*, *"Stock of Wireless Mouse"*, *"Safety stock for Olive Oil"*, *"Show dead stock"*, *"Pending purchase orders"*, *"How is reorder point calculated?"*. Answers come from live SQL results (rule-based, no API key).

To reset the demo data any time, run `setup_database.bat` again.

## 3. Business rules (all editable in table `settings`)

| Setting | Default | Meaning |
|---|---|---|
| z_factor | 1.65 | ≈95% service level (normal demand assumed) |
| analysis_days | 90 | history window (completed days; today excluded) |
| dead_stock_days | 60 | no sale for this long **and** stock > 0 → DEAD STOCK |
| monitor_buffer_pct | 30 | position within 30% above ROP → MONITOR |
| overstock_cover_days | 90 | position covers > 90 days of demand → OVERSTOCK |
| order_cycle_days | 14 | extra days of demand added to suggested order qty |

* Expected lead-time demand = avg daily demand × lead time  
* Safety stock = Z × σ(daily demand) × √lead time  
* **Reorder point = lead-time demand + safety stock**  
* `available_quantity` = sellable stock; `reserved_quantity` = promised stock; **inventory position = available + pending-PO quantity** (received POs are never counted again because they are no longer PENDING).  
* **Status priority:** STOCKOUT → DEAD STOCK → REORDER → MONITOR → OVERSTOCK → HOLD. Low sales alone never gives DEAD STOCK; it needs ≥ 60 days with no sale.
* **7-row vs 7-day moving average:** a row-based window over only the days that have sales would span more than 7 calendar days; we first build a zero-filled calendar so `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` is a true 7-calendar-day average.

## 4. Folder map

```
database/   01_schema.sql  02_seed_data.sql  03_objects.sql  generate_seed.py
backend/    pom.xml  src/main/java/com/inventory/dynamic/{config,controller,service,repository,entity,dto,exception}
frontend/   src/{App.jsx,api.js,styles.css,components,pages}
docs/       API.md  TESTING.md  INTERVIEW_QA.md  PROJECT_REPORT.md
```

## 5. Troubleshooting
* `Access denied for user` → wrong password in `application.properties`.
* `Communications link failure` → MySQL service not running (Services → MySQL80 → Start).
* Port 8080 busy → set `server.port=8081` and use that port (and in `frontend/vite.config.js` proxy).
* `mysql` not recognised → use the full path in `setup_database.bat` or add MySQL's `bin` folder to PATH.
* Empty dashboard → run `setup_database.bat` again; confirm `SELECT COUNT(*) FROM dynamic_inventory.sales;` ≈ 1800.
