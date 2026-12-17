-- =====================================================================
-- 03_objects.sql | Function, views (CTEs + window functions), stored
-- procedures (with transactions) and triggers.
-- Run AFTER 01_schema.sql and 02_seed_data.sql
-- =====================================================================
USE dynamic_inventory;

DROP VIEW IF EXISTS v_inventory_analysis; DROP VIEW IF EXISTS v_demand_stats;
DROP VIEW IF EXISTS v_moving_average;     DROP VIEW IF EXISTS v_daily_series;
DROP VIEW IF EXISTS v_incoming_po;
DROP PROCEDURE IF EXISTS sp_record_sale;  DROP PROCEDURE IF EXISTS sp_receive_po;
DROP PROCEDURE IF EXISTS sp_inventory_analysis; DROP PROCEDURE IF EXISTS sp_reorder_recommendations;
DROP FUNCTION  IF EXISTS fn_setting;
DROP TRIGGER IF EXISTS trg_sales_before_insert; DROP TRIGGER IF EXISTS trg_sales_after_insert;
DROP TRIGGER IF EXISTS trg_po_after_update;     DROP TRIGGER IF EXISTS trg_products_after_insert;

DELIMITER $$
CREATE FUNCTION fn_setting(p_key VARCHAR(50)) RETURNS DECIMAL(12,4) READS SQL DATA
BEGIN
  DECLARE v DECIMAL(12,4);
  SELECT setting_value INTO v FROM settings WHERE setting_key = p_key;
  RETURN v;
END$$
DELIMITER ;

-- ---------------------------------------------------------------------
-- VIEW 1: zero-filled daily sales (calendar CTE) for the last N COMPLETED days (today's partial day is excluded). Days without sales = 0,
-- so averages / std-dev / moving averages are TRUE calendar-day values.
-- ---------------------------------------------------------------------
CREATE VIEW v_daily_series AS
WITH RECURSIVE cal AS (
  SELECT DATE_SUB(CURDATE(), INTERVAL CAST(fn_setting('analysis_days') AS SIGNED) DAY) AS d
  UNION ALL
  SELECT DATE_ADD(d, INTERVAL 1 DAY) FROM cal WHERE d < DATE_SUB(CURDATE(), INTERVAL 1 DAY)
)
SELECT p.product_id, cal.d AS sale_day, CAST(COALESCE(SUM(s.quantity_sold),0) AS SIGNED) AS qty
FROM products p
CROSS JOIN cal
LEFT JOIN sales s ON s.product_id = p.product_id AND s.sale_date = cal.d
GROUP BY p.product_id, cal.d;

-- VIEW 2: 7-day moving average (window function over the calendar series)
CREATE VIEW v_moving_average AS
SELECT product_id, sale_day, qty,
       ROUND(AVG(qty) OVER (PARTITION BY product_id ORDER BY sale_day
                            ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS ma7
FROM v_daily_series;

-- VIEW 3: demand statistics per product (avg, std-dev, growth, last sale)
CREATE VIEW v_demand_stats AS
WITH agg AS (
  SELECT product_id,
         SUM(qty)                  AS total_units,
         AVG(qty)                  AS avg_daily,
         STDDEV_POP(qty)           AS std_daily,
         COUNT(*)                  AS days_counted,
         AVG(CASE WHEN sale_day >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN qty END) AS recent30,
         AVG(CASE WHEN sale_day <  DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                   AND sale_day >= DATE_SUB(CURDATE(), INTERVAL 60 DAY) THEN qty END) AS prev30
  FROM v_daily_series GROUP BY product_id
), last_sale AS (
  SELECT product_id, MAX(sale_date) AS last_sale_date FROM sales GROUP BY product_id
)
SELECT p.product_id,
       COALESCE(a.total_units,0)          AS total_units,
       COALESCE(a.avg_daily,0)            AS avg_daily,
       COALESCE(a.avg_daily,0)*7          AS avg_weekly,
       COALESCE(a.std_daily,0)            AS std_daily,
       COALESCE(a.days_counted,0)         AS days_counted,
       COALESCE(a.recent30,0)             AS recent30_avg,
       COALESCE(a.prev30,0)               AS prev30_avg,
       CASE WHEN COALESCE(a.prev30,0) > 0 THEN ROUND((a.recent30 - a.prev30)/a.prev30*100,1) END AS growth_pct,
       l.last_sale_date,
       DATEDIFF(CURDATE(), COALESCE(l.last_sale_date, DATE(p.created_at))) AS days_since_last_sale
FROM products p
LEFT JOIN agg a ON a.product_id = p.product_id
LEFT JOIN last_sale l ON l.product_id = p.product_id;

-- VIEW 4: stock already ordered but not yet received (counted once, no double counting)
CREATE VIEW v_incoming_po AS
SELECT i.product_id, SUM(i.ordered_quantity - i.received_quantity) AS incoming_qty
FROM purchase_order_items i
JOIN purchase_orders po ON po.purchase_order_id = i.purchase_order_id
WHERE po.status = 'PENDING'
GROUP BY i.product_id;

-- VIEW 5: THE MAIN ANALYTICS ENGINE: ROP, safety stock, status, recommendation
--   Expected demand in lead time = avg_daily * lead_time
--   Safety stock  = Z * std_daily * SQRT(lead_time)
--   Reorder point = expected demand in lead time + safety stock
--   Inventory position = available_quantity + incoming PO qty
--   (reserved stock is NOT part of available_quantity, so it is never double-subtracted)
--   Status priority: STOCKOUT > DEAD STOCK > REORDER > MONITOR > OVERSTOCK > HOLD
CREATE VIEW v_inventory_analysis AS
WITH calc AS (
  SELECT p.product_id, p.product_name, c.category_name, s.supplier_id, s.supplier_name,
         p.unit_price, p.lead_time_days,
         i.available_quantity, i.reserved_quantity,
         i.available_quantity + i.reserved_quantity AS on_hand,
         COALESCE(inc.incoming_qty,0)               AS incoming_qty,
         i.available_quantity + COALESCE(inc.incoming_qty,0) AS inventory_position,
         d.total_units, d.avg_daily, d.avg_weekly, d.std_daily, d.growth_pct,
         d.last_sale_date, d.days_since_last_sale,
         d.avg_daily * p.lead_time_days                                   AS lead_time_demand,
         fn_setting('z_factor') * d.std_daily * SQRT(p.lead_time_days)    AS safety_stock,
         d.avg_daily * p.lead_time_days
           + fn_setting('z_factor') * d.std_daily * SQRT(p.lead_time_days) AS reorder_point
  FROM products p
  JOIN categories c ON c.category_id = p.category_id
  JOIN suppliers  s ON s.supplier_id = p.supplier_id
  JOIN inventory  i ON i.product_id  = p.product_id
  JOIN v_demand_stats d ON d.product_id = p.product_id
  LEFT JOIN v_incoming_po inc ON inc.product_id = p.product_id
), classified AS (
  SELECT calc.*,
    CASE
      WHEN available_quantity <= 0                                           THEN 'STOCKOUT'
      WHEN days_since_last_sale >= fn_setting('dead_stock_days')             THEN 'DEAD STOCK'
      WHEN inventory_position <= reorder_point                               THEN 'REORDER'
      WHEN inventory_position <= reorder_point * (1 + fn_setting('monitor_buffer_pct')/100) THEN 'MONITOR'
      WHEN avg_daily > 0 AND inventory_position / avg_daily > fn_setting('overstock_cover_days') THEN 'OVERSTOCK'
      ELSE 'HOLD'
    END AS status
  FROM calc
)
SELECT product_id, product_name, category_name, supplier_id, supplier_name, unit_price, lead_time_days,
       available_quantity, reserved_quantity, on_hand, incoming_qty, inventory_position,
       total_units, ROUND(avg_daily,2) AS avg_daily, ROUND(avg_weekly,2) AS avg_weekly,
       ROUND(std_daily,2) AS std_daily, growth_pct, last_sale_date, days_since_last_sale,
       ROUND(lead_time_demand,2) AS lead_time_demand,
       ROUND(safety_stock,2)     AS safety_stock,
       ROUND(reorder_point,2)    AS reorder_point,
       CASE WHEN avg_daily > 0 THEN ROUND(inventory_position/avg_daily,1) END AS days_of_cover,
       status,
       CASE WHEN status IN ('STOCKOUT','REORDER')
            THEN GREATEST(0, CEIL(reorder_point + avg_daily*fn_setting('order_cycle_days') - inventory_position))
            ELSE 0 END AS recommended_order_qty,
       CASE status
         WHEN 'STOCKOUT'   THEN CONCAT('No sellable stock left (available = 0). Order now; ', lead_time_days, '-day lead time means customers wait.')
         WHEN 'DEAD STOCK' THEN CONCAT('No sales for ', days_since_last_sale, ' days (limit ', CAST(fn_setting('dead_stock_days') AS SIGNED), '). Do not reorder; consider discount or clearance.')
         WHEN 'REORDER'    THEN CONCAT('Inventory position ', inventory_position, ' <= reorder point ', ROUND(reorder_point,1), ' (', ROUND(lead_time_demand,1), ' demand in ', lead_time_days, ' days + ', ROUND(safety_stock,1), ' safety stock). Order now.')
         WHEN 'MONITOR'    THEN CONCAT('Inventory position ', inventory_position, ' is within ', CAST(fn_setting('monitor_buffer_pct') AS SIGNED), '% above reorder point ', ROUND(reorder_point,1), '. Watch closely.')
         WHEN 'OVERSTOCK'  THEN CONCAT('Stock covers ', ROUND(inventory_position/avg_daily,0), ' days of demand (limit ', CAST(fn_setting('overstock_cover_days') AS SIGNED), '). Pause purchasing.')
         ELSE CONCAT('Inventory position ', inventory_position, ' is comfortably above reorder point ', ROUND(reorder_point,1), '. No action.')
       END AS explanation
FROM classified;

DELIMITER $$

-- Returns the analysis, optionally filtered by status (NULL = all)
CREATE PROCEDURE sp_inventory_analysis(IN p_status VARCHAR(20))
BEGIN
  SELECT * FROM v_inventory_analysis
  WHERE p_status IS NULL OR status = p_status
  ORDER BY FIELD(status,'STOCKOUT','REORDER','MONITOR','DEAD STOCK','OVERSTOCK','HOLD'), product_name;
END$$

-- Purchase list: everything that must be ordered now
CREATE PROCEDURE sp_reorder_recommendations()
BEGIN
  SELECT product_id, product_name, supplier_name, status, inventory_position, reorder_point,
         recommended_order_qty, ROUND(recommended_order_qty*unit_price*0.6,2) AS estimated_cost
  FROM v_inventory_analysis
  WHERE status IN ('STOCKOUT','REORDER') AND recommended_order_qty > 0
  ORDER BY FIELD(status,'STOCKOUT','REORDER'), product_name;
END$$

-- TRANSACTION: record a sale. Trigger validates stock and reduces inventory.
CREATE PROCEDURE sp_record_sale(IN p_product_id INT, IN p_qty INT)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
  START TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM products WHERE product_id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;
  INSERT INTO sales(product_id, quantity_sold, sale_date, unit_price)
    SELECT product_id, p_qty, CURDATE(), unit_price FROM products WHERE product_id = p_product_id;
  SELECT LAST_INSERT_ID() AS sale_id;
  COMMIT;
END$$

-- TRANSACTION: receive a purchase order. Trigger adds stock to inventory.
CREATE PROCEDURE sp_receive_po(IN p_po_id INT)
BEGIN
  DECLARE v_status VARCHAR(20);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
  START TRANSACTION;
  SELECT status INTO v_status FROM purchase_orders WHERE purchase_order_id = p_po_id FOR UPDATE;
  IF v_status IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found'; END IF;
  IF v_status <> 'PENDING' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order is not PENDING (already received or cancelled)'; END IF;
  UPDATE purchase_orders SET status='RECEIVED', actual_delivery_date=CURDATE() WHERE purchase_order_id = p_po_id;
  COMMIT;
END$$

-- TRIGGERS ------------------------------------------------------------
CREATE TRIGGER trg_sales_before_insert BEFORE INSERT ON sales FOR EACH ROW
BEGIN
  DECLARE v_avail INT;
  SELECT available_quantity INTO v_avail FROM inventory WHERE product_id = NEW.product_id FOR UPDATE;
  IF v_avail IS NULL OR v_avail < NEW.quantity_sold THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock: sale rejected';
  END IF;
END$$

CREATE TRIGGER trg_sales_after_insert AFTER INSERT ON sales FOR EACH ROW
BEGIN
  UPDATE inventory SET available_quantity = available_quantity - NEW.quantity_sold, last_updated = NOW()
  WHERE product_id = NEW.product_id;
END$$

CREATE TRIGGER trg_po_after_update AFTER UPDATE ON purchase_orders FOR EACH ROW
BEGIN
  IF OLD.status = 'PENDING' AND NEW.status = 'RECEIVED' THEN
    UPDATE inventory inv
      JOIN purchase_order_items it ON it.product_id = inv.product_id
      SET inv.available_quantity = inv.available_quantity + (it.ordered_quantity - it.received_quantity),
          inv.last_updated = NOW()
      WHERE it.purchase_order_id = NEW.purchase_order_id;
    UPDATE purchase_order_items SET received_quantity = ordered_quantity
      WHERE purchase_order_id = NEW.purchase_order_id;
  END IF;
END$$

CREATE TRIGGER trg_products_after_insert AFTER INSERT ON products FOR EACH ROW
BEGIN
  INSERT INTO inventory(product_id, available_quantity, reserved_quantity) VALUES (NEW.product_id, 0, 0);
END$$
DELIMITER ;
