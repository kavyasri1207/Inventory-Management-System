-- =====================================================================
-- 01_schema.sql  |  Dynamic Inventory and Demand Analysis System
-- Creates the database, tables, constraints and indexes.
-- =====================================================================
DROP DATABASE IF EXISTS dynamic_inventory;
CREATE DATABASE dynamic_inventory CHARACTER SET utf8mb4;
USE dynamic_inventory;

-- Lookup table: product groups (1 category -> many products)
CREATE TABLE categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(80) NOT NULL UNIQUE
);

-- Who supplies the goods (1 supplier -> many products / purchase orders)
CREATE TABLE suppliers (
  supplier_id       INT AUTO_INCREMENT PRIMARY KEY,
  supplier_name     VARCHAR(120) NOT NULL UNIQUE,
  contact_details   VARCHAR(255),
  average_lead_time INT NOT NULL CHECK (average_lead_time > 0),
  reliability_score DECIMAL(5,2) NOT NULL DEFAULT 90.00 CHECK (reliability_score BETWEEN 0 AND 100)
);

CREATE TABLE products (
  product_id     INT AUTO_INCREMENT PRIMARY KEY,
  product_name   VARCHAR(120) NOT NULL UNIQUE,
  category_id    INT NOT NULL,
  supplier_id    INT NOT NULL,
  unit_price     DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
  lead_time_days INT NOT NULL CHECK (lead_time_days > 0),
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prod_cat FOREIGN KEY (category_id) REFERENCES categories(category_id),
  CONSTRAINT fk_prod_sup FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  INDEX idx_prod_category (category_id),
  INDEX idx_prod_supplier (supplier_id)
);

-- 1 row per product. available_quantity = free stock that can be sold,
-- reserved_quantity = stock promised to customers. Physical on hand = available + reserved.
CREATE TABLE inventory (
  inventory_id       INT AUTO_INCREMENT PRIMARY KEY,
  product_id         INT NOT NULL UNIQUE,
  available_quantity INT NOT NULL DEFAULT 0 CHECK (available_quantity >= 0),
  reserved_quantity  INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  last_updated       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_prod FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

-- One row per sale transaction (many per product per day is allowed)
CREATE TABLE sales (
  sale_id       BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id    INT NOT NULL,
  quantity_sold INT NOT NULL CHECK (quantity_sold > 0),
  sale_date     DATE NOT NULL,
  unit_price    DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
  CONSTRAINT fk_sales_prod FOREIGN KEY (product_id) REFERENCES products(product_id),
  INDEX idx_sales_prod_date (product_id, sale_date),
  INDEX idx_sales_date (sale_date)
);

CREATE TABLE purchase_orders (
  purchase_order_id      INT AUTO_INCREMENT PRIMARY KEY,
  supplier_id            INT NOT NULL,
  order_date             DATE NOT NULL,
  expected_delivery_date DATE NOT NULL,
  actual_delivery_date   DATE NULL,
  status                 ENUM('PENDING','RECEIVED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  CONSTRAINT fk_po_sup FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  INDEX idx_po_status (status)
);

CREATE TABLE purchase_order_items (
  item_id           INT AUTO_INCREMENT PRIMARY KEY,
  purchase_order_id INT NOT NULL,
  product_id        INT NOT NULL,
  ordered_quantity  INT NOT NULL CHECK (ordered_quantity > 0),
  received_quantity INT NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
  unit_cost         DECIMAL(10,2) NOT NULL CHECK (unit_cost >= 0),
  CONSTRAINT fk_poi_po   FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id) ON DELETE CASCADE,
  CONSTRAINT fk_poi_prod FOREIGN KEY (product_id) REFERENCES products(product_id),
  UNIQUE KEY uq_po_product (purchase_order_id, product_id),
  INDEX idx_poi_prod (product_id)
);

-- Tunable business rules (change a value -> every status recalculates)
CREATE TABLE settings (
  setting_key   VARCHAR(50) PRIMARY KEY,
  setting_value DECIMAL(12,4) NOT NULL,
  description   VARCHAR(255)
);
INSERT INTO settings VALUES
 ('z_factor',            1.65, 'Service factor Z (1.65 = ~95% service level, normal demand assumed)'),
 ('analysis_days',       90,   'History window (days) used for demand statistics'),
 ('dead_stock_days',     60,   'No sales for this many days (with stock on hand) = DEAD STOCK'),
 ('monitor_buffer_pct',  30,   'MONITOR when position is within this % above the reorder point'),
 ('overstock_cover_days',90,   'OVERSTOCK when stock covers more than this many days of demand'),
 ('order_cycle_days',    14,   'Extra days of demand added to suggested order quantity');
