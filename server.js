import express from 'express';
import sql from 'mssql';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'accounting_reporting_dashboard',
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