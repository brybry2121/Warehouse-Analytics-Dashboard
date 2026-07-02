import express from 'express';
import sql from 'mssql';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'RetailBusinessDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

let pool;
async function connectDB() {
    try {
        pool = await sql.connect(dbConfig);
        console.log('🔌 Connected to Microsoft SQL Server Successfully.');
    } catch (err) {
        console.error('❌ SQL Server Connection Failed:', err.message);
    }
}
connectDB();

const reportsLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/reports', reportsLimiter);

// 1. Trial Balance (Fixed Aggregation Layout)
app.get('/api/reports/trial-balance', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                coa.account_name,
                coa.account_type,
                CASE 
                    WHEN SUM(ISNULL(jl.debit, 0) - ISNULL(jl.credit, 0)) > 0 THEN SUM(ISNULL(jl.debit, 0) - ISNULL(jl.credit, 0))
                    ELSE 0 
                END AS total_debit,
                CASE 
                    WHEN SUM(ISNULL(jl.credit, 0) - ISNULL(jl.debit, 0)) > 0 THEN SUM(ISNULL(jl.credit, 0) - ISNULL(jl.debit, 0))
                    ELSE 0 
                END AS total_credit
            FROM chart_of_accounts coa
            LEFT JOIN journal_lines jl ON jl.account_id = coa.account_id
            GROUP BY coa.account_name, coa.account_type;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Income Statement
app.get('/api/reports/income-statement', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                coa.account_name AS line_item,
                coa.account_type,
                SUM(jl.credit - jl.debit) AS net_impact
            FROM journal_lines jl
            JOIN chart_of_accounts coa ON jl.account_id = coa.account_id
            WHERE coa.statement_type = 'Income Statement'
            GROUP BY coa.account_name, coa.account_type;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. Balance Sheet 
app.get('/api/reports/balance-sheet', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                coa.account_name,
                coa.account_type,
                SUM(jl.debit - jl.credit) AS balance
            FROM chart_of_accounts coa
            LEFT JOIN journal_lines jl ON jl.account_id = coa.account_id
            WHERE coa.statement_type = 'Balance Sheet'
            GROUP BY coa.account_name, coa.account_type;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 4. Statement of Cash Flows
app.get('/api/reports/cash-flow', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                ISNULL(jl.cash_flow_category, 'Operating') AS cash_flow_category,
                SUM(jl.debit - jl.credit) AS net_cash_movement
            FROM journal_lines jl
            JOIN chart_of_accounts coa ON jl.account_id = coa.account_id
            WHERE coa.account_name LIKE '%Cash%'
            GROUP BY jl.cash_flow_category;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 5. General Ledger Log
app.get('/api/reports/general-ledger', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                je.entry_id, je.entry_date, je.reference_source,
                coa.account_name, coa.account_type, jl.debit, jl.credit
            FROM journal_lines jl
            JOIN journal_entries je ON jl.entry_id = je.entry_id
            JOIN chart_of_accounts coa ON jl.account_id = coa.account_id
            ORDER BY je.entry_id ASC, jl.debit DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 6. Inventory Subledger Management
app.get('/api/reports/inventory-management', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT 
                sku,
                ISNULL(SUM(CASE WHEN movement_type = 'IN' THEN quantity ELSE 0 END), 0) AS purchased,
                ISNULL(SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE 0 END), 0) AS sold,
                ISNULL(SUM(CASE WHEN movement_type = 'IN' THEN quantity ELSE -quantity END), 0) AS ending_inventory_quantity,
                ISNULL(SUM(CASE WHEN movement_type = 'IN' THEN quantity * unit_cost ELSE -(quantity * unit_cost) END), 0) AS ending_inventory_valuation
            FROM inventory_movements
            GROUP BY sku;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 7. Inventory Movement Log
app.get('/api/reports/inventory-movement', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT id, movement_date, sku, movement_type, quantity, unit_cost, reference_source, description 
            FROM inventory_movements 
            ORDER BY movement_date ASC, id ASC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 ERP Backend active on port ${PORT}`));

// ============================================================
// RETAIL BUSINESS API ENDPOINTS
// ============================================================

const retailLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/retail', retailLimiter);

// 1. KPI Summary
app.get('/api/retail/kpi-summary', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                ROUND(SUM(oi.line_total), 2)                                       AS total_revenue,
                COUNT(DISTINCT o.order_id)                                          AS total_orders,
                COUNT(DISTINCT o.customer_id)                                       AS total_customers,
                ROUND(SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS gross_profit,
                ROUND(
                    (SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)))
                    / NULLIF(SUM(oi.line_total), 0) * 100, 2
                )                                                                   AS gross_margin_pct,
                ROUND(SUM(oi.line_total) / NULLIF(COUNT(DISTINCT o.order_id), 0), 2) AS avg_order_value
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN products p     ON p.product_id = oi.product_id
            WHERE o.status NOT IN ('cancelled', 'returned');
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Revenue by Month
app.get('/api/retail/revenue-by-month', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                MONTH(o.order_date)      AS month_num,
                YEAR(o.order_date)       AS yr,
                ROUND(SUM(oi.line_total), 2) AS total_revenue,
                COUNT(DISTINCT o.order_id)   AS total_orders,
                SUM(oi.qty)                  AS units_sold
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
              AND YEAR(o.order_date) = 2024
            GROUP BY YEAR(o.order_date), MONTH(o.order_date)
            ORDER BY yr, month_num;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. Revenue by Country
app.get('/api/retail/revenue-by-country', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                co.country_name,
                co.continent,
                COUNT(DISTINCT o.order_id)   AS total_orders,
                ROUND(SUM(oi.line_total), 2) AS total_revenue,
                RANK() OVER (ORDER BY SUM(oi.line_total) DESC) AS revenue_rank
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN cities ci      ON ci.city_id = o.city_id
            JOIN regions r      ON r.region_id = ci.region_id
            JOIN countries co   ON co.country_id = r.country_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY co.country_name, co.continent
            ORDER BY total_revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 4. Revenue by City (TOP 10)
app.get('/api/retail/revenue-by-city', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 10
                ci.city_name,
                r.region_name,
                co.country_name,
                COUNT(DISTINCT o.order_id)   AS orders,
                SUM(oi.qty)                  AS units_sold,
                ROUND(SUM(oi.line_total), 2) AS revenue
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN cities ci      ON ci.city_id = o.city_id
            JOIN regions r      ON r.region_id = ci.region_id
            JOIN countries co   ON co.country_id = r.country_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY ci.city_name, r.region_name, co.country_name
            ORDER BY revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 5. Revenue by Continent
app.get('/api/retail/revenue-by-continent', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                co.continent,
                COUNT(DISTINCT o.order_id)   AS orders,
                COUNT(DISTINCT o.customer_id) AS customers,
                ROUND(SUM(oi.line_total), 2) AS revenue,
                ROUND(SUM(oi.line_total) * 100.0 / SUM(SUM(oi.line_total)) OVER (), 2) AS revenue_share_pct
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN cities ci      ON ci.city_id = o.city_id
            JOIN regions r      ON r.region_id = ci.region_id
            JOIN countries co   ON co.country_id = r.country_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY co.continent
            ORDER BY revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 6. Top Sales Reps (TOP 5)
app.get('/api/retail/top-sales-reps', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 5
                e.employee_id,
                e.first_name + ' ' + e.last_name       AS employee_name,
                e.job_title,
                ci.city_name                            AS base_city,
                COUNT(DISTINCT o.order_id)              AS orders_closed,
                ROUND(SUM(oi.line_total), 2)            AS revenue_generated,
                ROUND(SUM(oi.line_total) / NULLIF(COUNT(DISTINCT o.order_id), 0), 2) AS avg_order_value
            FROM employees e
            JOIN orders o      ON o.employee_id = e.employee_id
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN cities ci     ON ci.city_id = e.city_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY e.employee_id, e.first_name, e.last_name, e.job_title, ci.city_name
            ORDER BY revenue_generated DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 7. Revenue by Channel
app.get('/api/retail/revenue-by-channel', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                o.channel,
                COUNT(DISTINCT o.order_id)   AS orders,
                ROUND(SUM(oi.line_total), 2) AS revenue,
                ROUND(SUM(oi.line_total) * 100.0 / SUM(SUM(oi.line_total)) OVER (), 2) AS revenue_pct,
                ROUND(SUM(oi.line_total) / NULLIF(COUNT(DISTINCT o.order_id), 0), 2) AS avg_order_value
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY o.channel
            ORDER BY revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 8. Top Customers (TOP 10)
app.get('/api/retail/top-customers', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 10
                c.customer_id,
                c.first_name + ' ' + c.last_name       AS customer_name,
                ISNULL(c.company_name, '-')             AS company_name,
                cs.segment_name,
                ci.city_name,
                co.country_name,
                COUNT(DISTINCT o.order_id)              AS total_orders,
                ROUND(SUM(oi.line_total), 2)            AS lifetime_value,
                MAX(o.order_date)                       AS last_order_date,
                DATEDIFF(DAY, MAX(o.order_date), CAST(GETUTCDATE() AS DATE)) AS days_since_last_order
            FROM customers c
            JOIN customer_segments cs ON cs.segment_id = c.segment_id
            JOIN cities ci            ON ci.city_id = c.city_id
            JOIN regions r            ON r.region_id = ci.region_id
            JOIN countries co         ON co.country_id = r.country_id
            JOIN orders o             ON o.customer_id = c.customer_id
            JOIN order_items oi       ON oi.order_id = o.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY c.customer_id, c.first_name, c.last_name, c.company_name,
                     cs.segment_name, ci.city_name, co.country_name
            ORDER BY lifetime_value DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 9. Revenue by Segment
app.get('/api/retail/revenue-by-segment', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                cs.segment_name,
                COUNT(DISTINCT o.order_id)   AS total_orders,
                COUNT(DISTINCT c.customer_id) AS unique_customers,
                ROUND(SUM(oi.line_total), 2) AS total_revenue,
                ROUND(SUM(oi.line_total) / NULLIF(COUNT(DISTINCT o.order_id), 0), 2) AS avg_order_value,
                ROUND(SUM(oi.line_total) / NULLIF(COUNT(DISTINCT c.customer_id), 0), 2) AS revenue_per_customer
            FROM customer_segments cs
            JOIN customers c       ON c.segment_id = cs.segment_id
            JOIN orders o          ON o.customer_id = c.customer_id
            JOIN order_items oi    ON oi.order_id = o.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY cs.segment_name
            ORDER BY total_revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 10. Top Products (TOP 10)
app.get('/api/retail/top-products', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 10
                p.sku,
                p.product_name,
                cat.category_name,
                SUM(oi.qty)                  AS units_sold,
                ROUND(SUM(oi.line_total), 2) AS revenue,
                ROUND(SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS gross_profit,
                RANK() OVER (ORDER BY SUM(oi.line_total) DESC) AS rnk
            FROM order_items oi
            JOIN products p  ON p.product_id = oi.product_id
            JOIN categories cat ON cat.category_id = p.category_id
            JOIN orders o    ON o.order_id = oi.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY p.sku, p.product_name, cat.category_name
            ORDER BY revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 11. Revenue by Category
app.get('/api/retail/revenue-by-category', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                cat.category_name,
                SUM(oi.qty)                  AS units_sold,
                ROUND(SUM(oi.line_total), 2) AS revenue,
                ROUND(SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS cogs,
                ROUND(SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS gross_profit,
                ROUND(
                    (SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)))
                    / NULLIF(SUM(oi.line_total), 0) * 100, 2
                ) AS margin_pct
            FROM order_items oi
            JOIN products p     ON p.product_id = oi.product_id
            JOIN categories cat ON cat.category_id = p.category_id
            JOIN orders o       ON o.order_id = oi.order_id
            WHERE o.status NOT IN ('cancelled', 'returned')
              AND cat.parent_cat_id IS NOT NULL
            GROUP BY cat.category_name
            ORDER BY revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 12. Low Stock
app.get('/api/retail/low-stock', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                p.sku,
                p.product_name,
                cat.category_name,
                p.stock_qty,
                p.reorder_level,
                (p.reorder_level - p.stock_qty)  AS stock_gap,
                ROUND((p.reorder_level - p.stock_qty) * p.unit_cost, 2) AS estimated_reorder_cost
            FROM products p
            JOIN categories cat ON cat.category_id = p.category_id
            WHERE p.stock_qty <= p.reorder_level
              AND p.is_active = 1
            ORDER BY stock_gap DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 13. Outstanding Invoices
app.get('/api/retail/outstanding-invoices', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                c.first_name + ' ' + c.last_name        AS customer_name,
                ISNULL(c.company_name, '-')              AS company_name,
                co.country_name,
                COUNT(i.invoice_id)                      AS unpaid_invoices,
                ROUND(SUM(i.total_amount), 2)            AS total_outstanding,
                MIN(i.due_date)                          AS earliest_due_date,
                MAX(DATEDIFF(DAY, i.due_date, CAST(GETUTCDATE() AS DATE))) AS max_days_overdue
            FROM invoices i
            JOIN orders o       ON o.order_id = i.order_id
            JOIN customers c    ON c.customer_id = o.customer_id
            JOIN cities ci      ON ci.city_id = c.city_id
            JOIN regions r      ON r.region_id = ci.region_id
            JOIN countries co   ON co.country_id = r.country_id
            WHERE i.status IN ('unpaid', 'overdue', 'partial')
            GROUP BY c.first_name, c.last_name, c.company_name, co.country_name
            ORDER BY total_outstanding DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 14. Payments by Method
app.get('/api/retail/payments-by-method', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                py.payment_method,
                COUNT(*)                                  AS transactions,
                ROUND(SUM(py.amount_paid), 2)             AS total_collected,
                ROUND(AVG(py.amount_paid), 2)             AS avg_transaction,
                ROUND(SUM(py.amount_paid) * 100.0 / SUM(SUM(py.amount_paid)) OVER (), 2) AS pct_of_total
            FROM payments py
            GROUP BY py.payment_method
            ORDER BY total_collected DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 15. Quarterly Revenue
app.get('/api/retail/quarterly-revenue', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                YEAR(o.order_date)  AS yr,
                'Q' + CAST(DATEPART(QUARTER, o.order_date) AS VARCHAR) AS quarter,
                COUNT(DISTINCT o.order_id)   AS orders,
                ROUND(SUM(oi.line_total), 2) AS revenue,
                ROUND(SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS cogs,
                ROUND(SUM(oi.line_total) - SUM(oi.qty * p.unit_cost * (1 - oi.discount_pct/100.0)), 2) AS gross_profit
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.order_id
            JOIN products p     ON p.product_id = oi.product_id
            WHERE o.status NOT IN ('cancelled', 'returned')
            GROUP BY YEAR(o.order_date), DATEPART(QUARTER, o.order_date)
            ORDER BY yr, DATEPART(QUARTER, o.order_date);
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 16. Fulfillment Time
app.get('/api/retail/fulfillment-time', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                ci.city_name,
                co.country_name,
                COUNT(o.order_id)  AS shipped_orders,
                ROUND(AVG(CAST(DATEDIFF(DAY, o.order_date, o.shipped_date) AS FLOAT)), 1) AS avg_days_to_ship,
                MIN(DATEDIFF(DAY, o.order_date, o.shipped_date)) AS min_days,
                MAX(DATEDIFF(DAY, o.order_date, o.shipped_date)) AS max_days
            FROM orders o
            JOIN cities ci    ON ci.city_id = o.city_id
            JOIN regions r    ON r.region_id = ci.region_id
            JOIN countries co ON co.country_id = r.country_id
            WHERE o.shipped_date IS NOT NULL
            GROUP BY ci.city_name, co.country_name
            ORDER BY avg_days_to_ship ASC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 17. Returns by Product
app.get('/api/retail/returns-by-product', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                p.product_name,
                cat.category_name,
                SUM(ri.qty_returned)               AS total_returned,
                ROUND(SUM(ri.refund_amount), 2)    AS total_refund_value,
                COUNT(DISTINCT r.return_id)        AS return_transactions
            FROM return_items ri
            JOIN returns r      ON r.return_id = ri.return_id
            JOIN products p     ON p.product_id = ri.product_id
            JOIN categories cat ON cat.category_id = p.category_id
            WHERE r.status IN ('approved', 'refunded')
            GROUP BY p.product_name, cat.category_name
            ORDER BY total_refund_value DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 18. Production vs Sold
app.get('/api/retail/production-vs-sold', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                p.product_name,
                cat.category_name,
                ISNULL(SUM(pb.qty_produced), 0)    AS total_produced,
                ISNULL(SUM(sold.units_sold), 0)    AS total_sold,
                p.stock_qty                        AS current_stock,
                CASE
                    WHEN ISNULL(SUM(pb.qty_produced), 0) = 0 THEN 0
                    ELSE ROUND(ISNULL(SUM(sold.units_sold), 0) * 100.0 / NULLIF(SUM(pb.qty_produced), 0), 2)
                END AS sell_through_pct
            FROM products p
            JOIN categories cat ON cat.category_id = p.category_id
            LEFT JOIN production_batches pb ON pb.product_id = p.product_id
            LEFT JOIN (
                SELECT oi.product_id, SUM(oi.qty) AS units_sold
                FROM order_items oi
                JOIN orders o ON o.order_id = oi.order_id
                WHERE o.status NOT IN ('cancelled', 'returned')
                GROUP BY oi.product_id
            ) sold ON sold.product_id = p.product_id
            GROUP BY p.product_name, cat.category_name, p.stock_qty
            ORDER BY sell_through_pct DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 19. Regional Growth (current vs previous quarter)
app.get('/api/retail/regional-growth', async (req, res) => {
    try {
        const result = await pool.request().query(`
            WITH quarterly AS (
                SELECT
                    r.region_name,
                    co.country_name,
                    YEAR(o.order_date)              AS yr,
                    DATEPART(QUARTER, o.order_date) AS qtr,
                    ROUND(SUM(oi.line_total), 2)    AS revenue
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.order_id
                JOIN cities ci      ON ci.city_id = o.city_id
                JOIN regions r      ON r.region_id = ci.region_id
                JOIN countries co   ON co.country_id = r.country_id
                WHERE o.status NOT IN ('cancelled', 'returned')
                GROUP BY r.region_name, co.country_name,
                         YEAR(o.order_date), DATEPART(QUARTER, o.order_date)
            ),
            ranked AS (
                SELECT *,
                    RANK() OVER (PARTITION BY region_name ORDER BY yr DESC, qtr DESC) AS rn
                FROM quarterly
            ),
            current_qtr  AS (SELECT * FROM ranked WHERE rn = 1),
            previous_qtr AS (SELECT * FROM ranked WHERE rn = 2)
            SELECT
                c.region_name,
                c.country_name,
                c.revenue  AS current_qtr_revenue,
                ISNULL(p.revenue, 0) AS prev_qtr_revenue,
                CASE
                    WHEN ISNULL(p.revenue, 0) = 0 THEN NULL
                    ELSE ROUND((c.revenue - p.revenue) / p.revenue * 100, 2)
                END AS growth_pct
            FROM current_qtr c
            LEFT JOIN previous_qtr p ON p.region_name = c.region_name
            ORDER BY current_qtr_revenue DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 20. Supplier Performance
app.get('/api/retail/supplier-performance', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT
                s.supplier_name,
                ci.city_name         AS supplier_city,
                co.country_name,
                COUNT(DISTINCT poi.product_id)  AS products_supplied,
                COUNT(DISTINCT po.po_id)        AS purchase_orders,
                ROUND(SUM(poi.qty_received * poi.unit_cost), 2) AS total_purchase_value,
                MAX(po.received_date)           AS last_order_date
            FROM suppliers s
            JOIN cities ci           ON ci.city_id = s.city_id
            JOIN regions r           ON r.region_id = ci.region_id
            JOIN countries co        ON co.country_id = r.country_id
            JOIN purchase_orders po  ON po.supplier_id = s.supplier_id
            JOIN purchase_order_items poi ON poi.po_id = po.po_id
            WHERE po.status IN ('received', 'partial')
            GROUP BY s.supplier_name, ci.city_name, co.country_name
            ORDER BY total_purchase_value DESC;
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});