-- ============================================================
-- Retail Business Financial Database
-- Execute in SSMS: File > Open > retail_business_db.sql > F5
-- ============================================================

USE master;
GO

IF EXISTS (SELECT name FROM sys.databases WHERE name = N'RetailBusinessDB')
BEGIN
    ALTER DATABASE RetailBusinessDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE RetailBusinessDB;
END
GO

CREATE DATABASE RetailBusinessDB;
GO

USE RetailBusinessDB;
GO

-- ============================================================
-- TABLE DEFINITIONS
-- ============================================================

-- 1. countries
CREATE TABLE countries (
    country_id   INT IDENTITY(1,1) PRIMARY KEY,
    country_code CHAR(2)       NOT NULL,
    country_name NVARCHAR(100) NOT NULL,
    continent    NVARCHAR(50)  NOT NULL,
    CONSTRAINT UQ_countries_code UNIQUE (country_code)
);
GO

-- 2. regions
CREATE TABLE regions (
    region_id   INT IDENTITY(1,1) PRIMARY KEY,
    country_id  INT           NOT NULL REFERENCES countries(country_id),
    region_name NVARCHAR(100) NOT NULL,
    CONSTRAINT UQ_regions_country_region UNIQUE (country_id, region_name)
);
GO

-- 3. cities
CREATE TABLE cities (
    city_id     INT IDENTITY(1,1) PRIMARY KEY,
    region_id   INT            NOT NULL REFERENCES regions(region_id),
    city_name   NVARCHAR(100)  NOT NULL,
    postal_code NVARCHAR(20)   NULL,
    latitude    DECIMAL(9,6)   NULL,
    longitude   DECIMAL(9,6)   NULL
);
GO

-- 4. categories
CREATE TABLE categories (
    category_id   INT IDENTITY(1,1) PRIMARY KEY,
    category_name NVARCHAR(100) NOT NULL,
    parent_cat_id INT           NULL REFERENCES categories(category_id),
    CONSTRAINT UQ_categories_name UNIQUE (category_name)
);
GO

-- 5. products
CREATE TABLE products (
    product_id    INT IDENTITY(1,1) PRIMARY KEY,
    category_id   INT            NOT NULL REFERENCES categories(category_id),
    sku           NVARCHAR(50)   NOT NULL,
    product_name  NVARCHAR(200)  NOT NULL,
    unit_cost     DECIMAL(12,2)  NOT NULL CONSTRAINT CHK_product_unit_cost CHECK (unit_cost >= 0),
    unit_price    DECIMAL(12,2)  NOT NULL CONSTRAINT CHK_product_unit_price CHECK (unit_price >= 0),
    reorder_level INT            NOT NULL DEFAULT 50,
    stock_qty     INT            NOT NULL DEFAULT 0,
    is_active     BIT            NOT NULL DEFAULT 1,
    created_at    DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT UQ_products_sku UNIQUE (sku)
);
GO

-- 6. customer_segments
CREATE TABLE customer_segments (
    segment_id   INT IDENTITY(1,1) PRIMARY KEY,
    segment_name NVARCHAR(100) NOT NULL,
    CONSTRAINT UQ_customer_segments_name UNIQUE (segment_name)
);
GO

-- 7. customers
CREATE TABLE customers (
    customer_id  INT IDENTITY(1,1) PRIMARY KEY,
    city_id      INT            NOT NULL REFERENCES cities(city_id),
    segment_id   INT            NOT NULL REFERENCES customer_segments(segment_id),
    first_name   NVARCHAR(100)  NOT NULL,
    last_name    NVARCHAR(100)  NOT NULL,
    company_name NVARCHAR(200)  NULL,
    email        NVARCHAR(200)  NOT NULL,
    phone        NVARCHAR(50)   NULL,
    credit_limit DECIMAL(12,2)  NOT NULL DEFAULT 5000,
    is_active    BIT            NOT NULL DEFAULT 1,
    created_at   DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT UQ_customers_email UNIQUE (email)
);
GO

-- 8. departments
CREATE TABLE departments (
    department_id   INT IDENTITY(1,1) PRIMARY KEY,
    department_name NVARCHAR(100) NOT NULL,
    CONSTRAINT UQ_departments_name UNIQUE (department_name)
);
GO

-- 9. employees
CREATE TABLE employees (
    employee_id   INT IDENTITY(1,1) PRIMARY KEY,
    city_id       INT            NOT NULL REFERENCES cities(city_id),
    department_id INT            NOT NULL REFERENCES departments(department_id),
    first_name    NVARCHAR(100)  NOT NULL,
    last_name     NVARCHAR(100)  NOT NULL,
    email         NVARCHAR(200)  NOT NULL,
    hire_date     DATE           NOT NULL,
    job_title     NVARCHAR(100)  NOT NULL,
    salary        DECIMAL(12,2)  NOT NULL,
    manager_id    INT            NULL REFERENCES employees(employee_id),
    is_active     BIT            NOT NULL DEFAULT 1,
    CONSTRAINT UQ_employees_email UNIQUE (email)
);
GO

-- 10. suppliers
CREATE TABLE suppliers (
    supplier_id    INT IDENTITY(1,1) PRIMARY KEY,
    city_id        INT            NOT NULL REFERENCES cities(city_id),
    supplier_name  NVARCHAR(200)  NOT NULL,
    contact_email  NVARCHAR(200)  NULL,
    contact_phone  NVARCHAR(50)   NULL,
    is_active      BIT            NOT NULL DEFAULT 1,
    created_at     DATETIME2      NOT NULL DEFAULT GETUTCDATE()
);
GO

-- 11. purchase_orders
CREATE TABLE purchase_orders (
    po_id         INT IDENTITY(1,1) PRIMARY KEY,
    supplier_id   INT            NOT NULL REFERENCES suppliers(supplier_id),
    po_number     NVARCHAR(50)   NOT NULL,
    order_date    DATE           NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
    expected_date DATE           NULL,
    received_date DATE           NULL,
    status        NVARCHAR(20)   NOT NULL DEFAULT 'pending'
                  CONSTRAINT CHK_po_status CHECK (status IN ('pending','received','partial','cancelled')),
    total_amount  DECIMAL(14,2)  NOT NULL DEFAULT 0,
    CONSTRAINT UQ_purchase_orders_number UNIQUE (po_number)
);
GO

-- 12. purchase_order_items
CREATE TABLE purchase_order_items (
    poi_id       INT IDENTITY(1,1) PRIMARY KEY,
    po_id        INT           NOT NULL REFERENCES purchase_orders(po_id),
    product_id   INT           NOT NULL REFERENCES products(product_id),
    qty_ordered  INT           NOT NULL CONSTRAINT CHK_poi_qty_ordered CHECK (qty_ordered > 0),
    qty_received INT           NOT NULL DEFAULT 0,
    unit_cost    DECIMAL(12,2) NOT NULL,
    CONSTRAINT UQ_poi_po_product UNIQUE (po_id, product_id)
);
GO

-- 13. production_batches
CREATE TABLE production_batches (
    batch_id        INT IDENTITY(1,1) PRIMARY KEY,
    product_id      INT           NOT NULL REFERENCES products(product_id),
    batch_number    NVARCHAR(50)  NOT NULL,
    qty_produced    INT           NOT NULL CONSTRAINT CHK_batch_qty CHECK (qty_produced > 0),
    production_date DATE          NOT NULL,
    expiry_date     DATE          NULL,
    unit_cost       DECIMAL(12,2) NOT NULL,
    status          NVARCHAR(20)  NOT NULL DEFAULT 'in_stock'
                    CONSTRAINT CHK_batch_status CHECK (status IN ('in_stock','depleted','quarantine')),
    CONSTRAINT UQ_production_batches_number UNIQUE (batch_number)
);
GO

-- 14. orders
CREATE TABLE orders (
    order_id      INT IDENTITY(1,1) PRIMARY KEY,
    customer_id   INT            NOT NULL REFERENCES customers(customer_id),
    employee_id   INT            NOT NULL REFERENCES employees(employee_id),
    city_id       INT            NOT NULL REFERENCES cities(city_id),
    order_number  NVARCHAR(50)   NOT NULL,
    order_date    DATE           NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
    required_date DATE           NULL,
    shipped_date  DATE           NULL,
    channel       NVARCHAR(20)   NOT NULL DEFAULT 'in_store'
                  CONSTRAINT CHK_orders_channel CHECK (channel IN ('in_store','online','wholesale','phone')),
    status        NVARCHAR(20)   NOT NULL DEFAULT 'pending'
                  CONSTRAINT CHK_orders_status CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled','returned')),
    discount_pct  DECIMAL(5,2)   NOT NULL DEFAULT 0
                  CONSTRAINT CHK_orders_discount CHECK (discount_pct BETWEEN 0 AND 100),
    notes         NVARCHAR(MAX)  NULL,
    created_at    DATETIME2      NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT UQ_orders_number UNIQUE (order_number)
);
GO

-- 15. order_items
CREATE TABLE order_items (
    order_item_id INT IDENTITY(1,1) PRIMARY KEY,
    order_id      INT           NOT NULL REFERENCES orders(order_id),
    product_id    INT           NOT NULL REFERENCES products(product_id),
    batch_id      INT           NULL REFERENCES production_batches(batch_id),
    qty           INT           NOT NULL CONSTRAINT CHK_oi_qty CHECK (qty > 0),
    unit_price    DECIMAL(12,2) NOT NULL,
    discount_pct  DECIMAL(5,2)  NOT NULL DEFAULT 0,
    line_total    AS (ROUND(qty * unit_price * (1 - discount_pct / 100.0), 2)) PERSISTED,
    CONSTRAINT UQ_order_items_order_product UNIQUE (order_id, product_id)
);
GO

-- 16. invoices
CREATE TABLE invoices (
    invoice_id      INT IDENTITY(1,1) PRIMARY KEY,
    order_id        INT            NOT NULL REFERENCES orders(order_id),
    invoice_number  NVARCHAR(50)   NOT NULL,
    issue_date      DATE           NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
    due_date        DATE           NOT NULL,
    subtotal        DECIMAL(14,2)  NOT NULL DEFAULT 0,
    tax_pct         DECIMAL(5,2)   NOT NULL DEFAULT 12,
    tax_amount      DECIMAL(14,2)  NOT NULL DEFAULT 0,
    discount_amount DECIMAL(14,2)  NOT NULL DEFAULT 0,
    total_amount    DECIMAL(14,2)  NOT NULL DEFAULT 0,
    status          NVARCHAR(20)   NOT NULL DEFAULT 'unpaid'
                    CONSTRAINT CHK_invoices_status CHECK (status IN ('unpaid','partial','paid','overdue','void')),
    CONSTRAINT UQ_invoices_order    UNIQUE (order_id),
    CONSTRAINT UQ_invoices_number   UNIQUE (invoice_number)
);
GO

-- 17. payments
CREATE TABLE payments (
    payment_id     INT IDENTITY(1,1) PRIMARY KEY,
    invoice_id     INT            NOT NULL REFERENCES invoices(invoice_id),
    payment_date   DATE           NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
    amount_paid    DECIMAL(14,2)  NOT NULL CONSTRAINT CHK_payments_amount CHECK (amount_paid > 0),
    payment_method NVARCHAR(30)   NOT NULL DEFAULT 'cash'
                   CONSTRAINT CHK_payments_method CHECK (payment_method IN ('cash','credit_card','bank_transfer','check','digital_wallet')),
    reference_no   NVARCHAR(100)  NULL,
    recorded_by    INT            NOT NULL REFERENCES employees(employee_id)
);
GO

-- 18. returns
CREATE TABLE returns (
    return_id    INT IDENTITY(1,1) PRIMARY KEY,
    order_id     INT            NOT NULL REFERENCES orders(order_id),
    return_date  DATE           NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
    reason       NVARCHAR(255)  NOT NULL,
    total_refund DECIMAL(14,2)  NOT NULL DEFAULT 0,
    status       NVARCHAR(20)   NOT NULL DEFAULT 'pending'
                 CONSTRAINT CHK_returns_status CHECK (status IN ('pending','approved','rejected','refunded'))
);
GO

-- 19. return_items
CREATE TABLE return_items (
    return_item_id INT IDENTITY(1,1) PRIMARY KEY,
    return_id      INT           NOT NULL REFERENCES returns(return_id),
    product_id     INT           NOT NULL REFERENCES products(product_id),
    qty_returned   INT           NOT NULL CONSTRAINT CHK_ri_qty CHECK (qty_returned > 0),
    refund_amount  DECIMAL(12,2) NOT NULL DEFAULT 0
);
GO

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IX_orders_customer  ON orders(customer_id);
CREATE INDEX IX_orders_employee  ON orders(employee_id);
CREATE INDEX IX_orders_date      ON orders(order_date DESC);
CREATE INDEX IX_orders_city      ON orders(city_id);
CREATE INDEX IX_order_items_product ON order_items(product_id);
CREATE INDEX IX_invoices_status_due ON invoices(status, due_date);
CREATE INDEX IX_payments_invoice ON payments(invoice_id);
CREATE INDEX IX_customers_city_seg ON customers(city_id, segment_id);
CREATE INDEX IX_products_category  ON products(category_id);
GO

-- ============================================================
-- SEED DATA
-- ============================================================

-- countries
INSERT INTO countries (country_code, country_name, continent) VALUES
('US', 'United States',   'North America'),
('PH', 'Philippines',     'Asia'),
('GB', 'United Kingdom',  'Europe'),
('AU', 'Australia',       'Oceania'),
('SG', 'Singapore',       'Asia');
GO

-- regions
INSERT INTO regions (country_id, region_name) VALUES
(1, 'California'),
(1, 'New York'),
(1, 'Texas'),
(2, 'Metro Manila'),
(2, 'Cebu'),
(2, 'Davao'),
(3, 'England'),
(4, 'New South Wales'),
(5, 'Central Region');
GO

-- cities
INSERT INTO cities (region_id, city_name, postal_code, latitude, longitude) VALUES
(1, 'Los Angeles',   '90001',  34.052235, -118.243683),
(1, 'San Francisco', '94102',  37.774929, -122.419416),
(2, 'New York City', '10001',  40.712776, -74.005974),
(3, 'Houston',       '77001',  29.760427, -95.369804),
(3, 'Dallas',        '75201',  32.776664, -96.796988),
(4, 'Makati City',   '1200',   14.554729, 121.016890),
(5, 'Cebu City',     '6000',   10.315616, 123.885437),
(6, 'Davao City',    '8000',    7.190708, 125.455341),
(7, 'London',        'EC1A',   51.507351, -0.127758),
(8, 'Sydney',        '2000',  -33.868820, 151.209290),
(9, 'Singapore',     '018960',  1.352083, 103.819836);
GO

-- departments
INSERT INTO departments (department_name) VALUES
('Sales'),
('Finance'),
('Operations'),
('Marketing'),
('Logistics');
GO

-- employees (city refs: 1=LA, 3=NYC, 6=Makati, 9=London, 10=Sydney, 11=Singapore)
INSERT INTO employees (city_id, department_id, first_name, last_name, email, hire_date, job_title, salary, manager_id) VALUES
(6,  1, 'Maria',   'Santos',   'maria.santos@retailbiz.com',    '2020-03-15', 'Sales Manager',       85000.00, NULL),
(1,  1, 'James',   'Carter',   'james.carter@retailbiz.com',    '2021-06-01', 'Sales Representative',55000.00, 1),
(3,  1, 'Olivia',  'Brown',    'olivia.brown@retailbiz.com',    '2021-09-10', 'Sales Representative',55000.00, 1),
(9,  2, 'Liam',    'Wilson',   'liam.wilson@retailbiz.com',     '2019-11-20', 'Finance Manager',     92000.00, NULL),
(10, 2, 'Emma',    'Taylor',   'emma.taylor@retailbiz.com',     '2022-01-05', 'Accountant',          62000.00, 4),
(11, 3, 'Noah',    'Lee',      'noah.lee@retailbiz.com',        '2020-07-14', 'Operations Manager',  80000.00, NULL),
(6,  1, 'Sofia',   'Garcia',   'sofia.garcia@retailbiz.com',    '2022-04-18', 'Sales Representative',54000.00, 1),
(1,  3, 'Ethan',   'Martinez', 'ethan.martinez@retailbiz.com',  '2021-12-01', 'Logistics Coordinator',50000.00, 6);
GO

-- customer_segments
INSERT INTO customer_segments (segment_name) VALUES
('Retail'),
('Wholesale'),
('VIP'),
('Online'),
('Corporate');
GO

-- customers
INSERT INTO customers (city_id, segment_id, first_name, last_name, company_name, email, phone, credit_limit) VALUES
(1,  3, 'Alice',    'Johnson',  NULL,                      'alice.johnson@gmail.com',      '+1-213-555-0101', 10000.00),
(3,  5, 'Robert',   'Chen',     'TechNova Corp',           'robert.chen@technova.com',     '+1-212-555-0202', 50000.00),
(6,  2, 'Ana',      'Reyes',    'Reyes Trading Co.',       'ana.reyes@reyestrading.ph',    '+63-917-555-0303', 30000.00),
(7,  1, 'Miguel',   'Cruz',     NULL,                      'miguel.cruz@gmail.com',        '+63-932-555-0404', 5000.00),
(9,  3, 'Sophie',   'Williams', 'Williams & Associates',   'sophie.w@williamsassoc.co.uk', '+44-20-555-0505', 25000.00),
(10, 5, 'Jack',     'Thompson', 'Pacific Rim Enterprises', 'jack.t@pacificrim.com.au',     '+61-2-555-0606',  40000.00),
(11, 2, 'Mei',      'Tan',      'Tan Brothers Wholesale',  'mei.tan@tanbrothers.sg',       '+65-555-0707',    35000.00),
(4,  4, 'Carlos',   'Rivera',   NULL,                      'carlos.r@outlook.com',         '+1-713-555-0808', 5000.00),
(2,  1, 'Priya',    'Sharma',   NULL,                      'priya.sharma@icloud.com',      '+1-415-555-0909', 7500.00),
(8,  1, 'Diego',    'Lopez',    NULL,                      'diego.lopez@yahoo.com',        '+63-82-555-1010', 5000.00);
GO

-- categories (parents first)
INSERT INTO categories (category_name, parent_cat_id) VALUES
('Electronics',     NULL),
('Appliances',      NULL),
('Clothing',        NULL),
('Food & Bev',      NULL),
('Office Supply',   NULL),
('Smartphones',     1),
('Laptops',         1),
('Kitchen',         2),
('Men''s Wear',     3),
('Women''s Wear',   3);
GO

-- products
INSERT INTO products (category_id, sku, product_name, unit_cost, unit_price, reorder_level, stock_qty) VALUES
(6,  'PHONE-IPHONE15PRO',  'iPhone 15 Pro',        799.00,  1199.00, 20,  85),
(6,  'PHONE-SAMSUNGS24',   'Samsung Galaxy S24',   650.00,   999.00, 20,  60),
(7,  'LAPTOP-MACBOOKM3',   'MacBook Pro M3',      1200.00,  1999.00, 10,  40),
(7,  'LAPTOP-DELLXPS15',   'Dell XPS 15',          850.00,  1349.00, 10,  35),
(8,  'APPL-NESPRESSO',     'Nespresso Machine',    120.00,   249.00, 30, 110),
(8,  'APPL-DYSONVAC',      'Dyson V15 Vacuum',     280.00,   549.00, 15,  45),
(9,  'CLTH-MENCHINOPANT',  'Men''s Chino Pants',    18.00,    49.99, 50, 200),
(10, 'CLTH-WOMENBLAZER',   'Women''s Blazer',       35.00,    89.99, 50, 150),
(4,  'FOOD-COFFEEBEANS1KG','Coffee Beans 1kg',       8.00,    24.99, 80, 300),
(5,  'OFFC-ERGOCHAIR',     'Ergonomic Office Chair',110.00,  299.00, 25,  70);
GO

-- suppliers
INSERT INTO suppliers (city_id, supplier_name, contact_email, contact_phone) VALUES
(11, 'Asia Pacific Electronics Ltd',    'procurement@apelec.sg',       '+65-6220-0011'),
(1,  'West Coast Distribution Inc.',    'orders@westcoastdist.com',    '+1-213-555-1122'),
(9,  'UK Premium Goods Ltd',            'supply@ukpremium.co.uk',      '+44-20-555-3344'),
(10, 'Southern Cross Suppliers',        'info@southerncross.com.au',   '+61-2-555-5566'),
(6,  'Manila Global Traders',           'trade@manilaglobal.ph',       '+63-2-555-7788');
GO

-- purchase_orders
INSERT INTO purchase_orders (supplier_id, po_number, order_date, expected_date, received_date, status, total_amount) VALUES
(1, 'PO-2024-0001', '2024-01-10', '2024-01-25', '2024-01-24', 'received', 79900.00),
(2, 'PO-2024-0002', '2024-02-05', '2024-02-20', '2024-02-19', 'received', 65000.00),
(3, 'PO-2024-0003', '2024-03-12', '2024-03-28', '2024-03-27', 'received', 33600.00),
(4, 'PO-2024-0004', '2024-04-08', '2024-04-22', '2024-04-21', 'received', 27500.00),
(5, 'PO-2024-0005', '2024-05-15', '2024-05-30', '2024-05-29', 'received', 18000.00);
GO

-- purchase_order_items
INSERT INTO purchase_order_items (po_id, product_id, qty_ordered, qty_received, unit_cost) VALUES
(1, 1, 100, 100, 799.00),
(1, 2,  50,  50, 650.00),
(2, 3,  50,  50, 1200.00),
(2, 4,  20,  20, 850.00),
(3, 5, 100, 100, 120.00),
(3, 6,  80,  80, 280.00),
(4, 7, 200, 200,  18.00),
(4, 8, 150, 150,  35.00),
(5, 9, 500, 500,   8.00),
(5, 10, 50,  50, 110.00);
GO

-- production_batches (for food/clothing items)
INSERT INTO production_batches (product_id, batch_number, qty_produced, production_date, expiry_date, unit_cost, status) VALUES
(9,  'BATCH-COFFEE-240101', 500, '2024-01-01', '2025-01-01',  8.00, 'in_stock'),
(9,  'BATCH-COFFEE-240601', 400, '2024-06-01', '2025-06-01',  8.50, 'in_stock'),
(7,  'BATCH-CHINO-240201',  300, '2024-02-01', NULL,          18.00, 'in_stock'),
(8,  'BATCH-BLAZER-240301', 200, '2024-03-01', NULL,          35.00, 'in_stock'),
(7,  'BATCH-CHINO-240701',  250, '2024-07-01', NULL,          18.50, 'in_stock');
GO

-- orders (15 orders across 2024)
INSERT INTO orders (customer_id, employee_id, city_id, order_number, order_date, required_date, shipped_date, channel, status, discount_pct) VALUES
( 1, 2,  1, 'ORD-2024-0001', '2024-01-15', '2024-01-22', '2024-01-20', 'in_store',  'delivered',  0.00),
( 2, 3,  3, 'ORD-2024-0002', '2024-01-28', '2024-02-05', '2024-02-03', 'online',    'delivered',  5.00),
( 3, 7,  6, 'ORD-2024-0003', '2024-02-10', '2024-02-20', '2024-02-18', 'wholesale', 'delivered', 10.00),
( 4, 7,  7, 'ORD-2024-0004', '2024-02-25', '2024-03-05', '2024-03-03', 'in_store',  'delivered',  0.00),
( 5, 2,  9, 'ORD-2024-0005', '2024-03-08', '2024-03-18', '2024-03-15', 'online',    'delivered',  0.00),
( 6, 3, 10, 'ORD-2024-0006', '2024-03-20', '2024-03-30', '2024-03-28', 'wholesale', 'delivered',  8.00),
( 7, 7, 11, 'ORD-2024-0007', '2024-04-05', '2024-04-15', '2024-04-12', 'wholesale', 'delivered',  5.00),
( 8, 2,  4, 'ORD-2024-0008', '2024-04-18', '2024-04-28', '2024-04-25', 'phone',     'delivered',  0.00),
( 9, 3,  2, 'ORD-2024-0009', '2024-05-02', '2024-05-12', '2024-05-09', 'online',    'delivered',  0.00),
(10, 7,  8, 'ORD-2024-0010', '2024-05-20', '2024-05-30', '2024-05-27', 'in_store',  'delivered',  0.00),
( 1, 2,  1, 'ORD-2024-0011', '2024-06-10', '2024-06-20', '2024-06-17', 'in_store',  'delivered',  0.00),
( 2, 3,  3, 'ORD-2024-0012', '2024-07-08', '2024-07-18', '2024-07-15', 'online',    'delivered',  5.00),
( 3, 7,  6, 'ORD-2024-0013', '2024-08-14', '2024-08-24', '2024-08-21', 'wholesale', 'delivered', 10.00),
( 5, 2,  9, 'ORD-2024-0014', '2024-09-22', '2024-10-02', '2024-09-28', 'online',    'delivered',  0.00),
( 6, 3, 10, 'ORD-2024-0015', '2024-10-15', '2024-10-25', NULL,         'wholesale', 'confirmed',  8.00);
GO

-- order_items (2 items per order = 30 rows)
INSERT INTO order_items (order_id, product_id, qty, unit_price, discount_pct) VALUES
-- Order 1
(1,  1, 2, 1199.00, 0.00),
(1,  9, 5,   24.99, 0.00),
-- Order 2
(2,  3, 1, 1999.00, 5.00),
(2,  9, 3,   24.99, 5.00),
-- Order 3
(3,  7,10,   49.99,10.00),
(3,  8, 5,   89.99,10.00),
-- Order 4
(4,  1, 1, 1199.00, 0.00),
(4,  5, 2,  249.00, 0.00),
-- Order 5
(5,  3, 1, 1999.00, 0.00),
(5,  6, 1,  549.00, 0.00),
-- Order 6
(6,  2, 3,  999.00, 8.00),
(6,  4, 2, 1349.00, 8.00),
-- Order 7
(7,  7,20,   49.99, 5.00),
(7,  8,15,   89.99, 5.00),
-- Order 8
(8,  5, 1,  249.00, 0.00),
(8, 10, 2,  299.00, 0.00),
-- Order 9
(9,  1, 1, 1199.00, 0.00),
(9,  9,10,   24.99, 0.00),
-- Order 10
(10, 2, 2,  999.00, 0.00),
(10, 5, 1,  249.00, 0.00),
-- Order 11
(11, 4, 1, 1349.00, 0.00),
(11, 9, 8,   24.99, 0.00),
-- Order 12
(12, 3, 2, 1999.00, 5.00),
(12, 6, 1,  549.00, 5.00),
-- Order 13
(13, 7,15,   49.99,10.00),
(13, 8,10,   89.99,10.00),
-- Order 14
(14, 1, 2, 1199.00, 0.00),
(14,10, 1,  299.00, 0.00),
-- Order 15
(15, 2, 4,  999.00, 8.00),
(15, 4, 2, 1349.00, 8.00);
GO

-- invoices (generated from orders)
INSERT INTO invoices (order_id, invoice_number, issue_date, due_date, subtotal, tax_pct, tax_amount, discount_amount, total_amount, status)
SELECT
    o.order_id,
    'INV-' + RIGHT('0000' + CAST(o.order_id AS VARCHAR(4)), 4) AS invoice_number,
    o.order_date AS issue_date,
    DATEADD(DAY, 30, o.order_date) AS due_date,
    ROUND(SUM(oi.line_total), 2) AS subtotal,
    12.00 AS tax_pct,
    ROUND(SUM(oi.line_total) * 0.12, 2) AS tax_amount,
    0.00 AS discount_amount,
    ROUND(SUM(oi.line_total) * 1.12, 2) AS total_amount,
    CASE o.status
        WHEN 'delivered' THEN 'paid'
        WHEN 'confirmed' THEN 'unpaid'
        ELSE 'unpaid'
    END AS status
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY o.order_id, o.order_date, o.status;
GO

-- payments (for all paid invoices)
INSERT INTO payments (invoice_id, payment_date, amount_paid, payment_method, reference_no, recorded_by)
SELECT
    i.invoice_id,
    i.due_date AS payment_date,
    i.total_amount,
    CASE (i.invoice_id % 5)
        WHEN 0 THEN 'cash'
        WHEN 1 THEN 'credit_card'
        WHEN 2 THEN 'bank_transfer'
        WHEN 3 THEN 'digital_wallet'
        ELSE 'check'
    END AS payment_method,
    'REF-' + RIGHT('00000' + CAST(i.invoice_id AS VARCHAR(5)), 5) AS reference_no,
    4 AS recorded_by  -- Liam Wilson, Finance Manager
FROM invoices i
WHERE i.status = 'paid';
GO

-- returns
INSERT INTO returns (order_id, return_date, reason, total_refund, status) VALUES
(2, '2024-02-15', 'Customer received wrong color variant', 1999.00 * 0.95, 'refunded');
GO

-- return_items
INSERT INTO return_items (return_id, product_id, qty_returned, refund_amount) VALUES
(1, 3, 1, ROUND(1999.00 * 0.95, 2));
GO

-- ============================================================
-- VERIFY: Row counts
-- ============================================================
SELECT 'countries'       AS tbl, COUNT(*) AS rows FROM countries     UNION ALL
SELECT 'regions',                COUNT(*)          FROM regions       UNION ALL
SELECT 'cities',                 COUNT(*)          FROM cities        UNION ALL
SELECT 'customers',              COUNT(*)          FROM customers     UNION ALL
SELECT 'products',               COUNT(*)          FROM products      UNION ALL
SELECT 'orders',                 COUNT(*)          FROM orders        UNION ALL
SELECT 'order_items',            COUNT(*)          FROM order_items   UNION ALL
SELECT 'invoices',               COUNT(*)          FROM invoices      UNION ALL
SELECT 'payments',               COUNT(*)          FROM payments;

-- VERIFY: Total Revenue (non-cancelled orders)
SELECT SUM(oi.line_total) AS total_revenue
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
WHERE o.status NOT IN ('cancelled');
GO
