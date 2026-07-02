# 🏪 Retail Business Financial Dashboard

Full-stack retail analytics dashboard connecting Node.js + Express backend to Microsoft SQL Server (SSMS).

## Quick Start

### Step 1 — Create the Database in SSMS
1. Open **SQL Server Management Studio (SSMS)**
2. Connect to your SQL Server instance
3. Open `retail_business_db.sql`
4. Press **F5** to execute — this creates `RetailBusinessDB` with all tables and sample data
5. Verify: run the VERIFY queries at the bottom of the script

### Step 2 — Configure Environment
```bash
cp .env.example .env
```
Edit `.env` with your SQL Server credentials:
- `DB_SERVER` — your SQL Server hostname (usually `localhost` or `.\SQLEXPRESS`)
- `DB_PASSWORD` — your `sa` password or Windows auth user password

### Step 3 — Install & Run Backend
```bash
npm install
npm start
```
Backend runs on http://localhost:3000

### Step 4 — Open the Dashboard
Open `index.html` in your browser (double-click or use Live Server in VS Code).

## API Endpoints

| Endpoint | Description |
|---|---|
| GET /api/reports/trial-balance | Trial balance (existing) |
| GET /api/reports/income-statement | Income statement (existing) |
| GET /api/reports/balance-sheet | Balance sheet (existing) |
| GET /api/reports/cash-flow | Cash flow statement (existing) |
| GET /api/reports/general-ledger | General ledger log (existing) |
| GET /api/reports/inventory-management | Inventory subledger (existing) |
| GET /api/reports/inventory-movement | Inventory movement log (existing) |
| GET /api/retail/kpi-summary | Revenue, Orders, Profit KPIs |
| GET /api/retail/revenue-by-month | Monthly revenue trend (2024) |
| GET /api/retail/revenue-by-country | Geographic revenue with ranking |
| GET /api/retail/revenue-by-city | Top 10 cities by sales volume |
| GET /api/retail/revenue-by-continent | Continent-level revenue share |
| GET /api/retail/top-sales-reps | Top 5 performing sales reps |
| GET /api/retail/revenue-by-channel | Revenue by sales channel |
| GET /api/retail/top-customers | Top 10 customers by lifetime value |
| GET /api/retail/revenue-by-segment | Revenue by customer segment |
| GET /api/retail/top-products | Top 10 best-selling products |
| GET /api/retail/revenue-by-category | Category margin analysis |
| GET /api/retail/low-stock | Low stock alerts |
| GET /api/retail/outstanding-invoices | Unpaid/overdue invoices |
| GET /api/retail/payments-by-method | Payment method breakdown |
| GET /api/retail/quarterly-revenue | Quarterly P&L summary |
| GET /api/retail/fulfillment-time | Average shipping time by city |
| GET /api/retail/returns-by-product | Returns and refund analysis |
| GET /api/retail/production-vs-sold | Production vs sales (sell-through %) |
| GET /api/retail/regional-growth | Quarter-over-quarter regional growth |
| GET /api/retail/supplier-performance | Supplier purchasing analysis |

## Database Schema

The `RetailBusinessDB` contains 19 relational tables:

```
countries → regions → cities
categories (self-referencing for subcategories)
products (linked to categories)
customer_segments → customers (linked to cities + segments)
departments → employees (linked to cities + departments, self-ref manager)
suppliers (linked to cities)
purchase_orders → purchase_order_items (linked to suppliers + products)
production_batches (linked to products)
orders → order_items (linked to customers, employees, cities, products, batches)
invoices (linked to orders, with computed totals)
payments (linked to invoices + employees)
returns → return_items (linked to orders + products)
```

## Dashboard Tabs

| Tab | Content |
|---|---|
| 📊 Overview | 6 KPI cards + Monthly Revenue bar chart + Channel doughnut chart |
| 🌍 Geography | Revenue by country (ranked) + Top 10 cities + Continent bar chart |
| 👥 Sales Team | Top 5 reps with revenue bars + Channel breakdown table |
| 🛒 Products | Top 10 products + Category margins + Low stock alerts |
| 👤 Customers | Top 10 by LTV + Customer segment analysis |
| 💰 Finance | Outstanding invoices + Payments by method + Quarterly P&L |
| 🏭 Operations | Fulfillment time + Returns + Production vs Sold + Supplier performance |

## Tech Stack
- **Frontend:** Vanilla JS, Chart.js, HTML5, CSS3
- **Backend:** Node.js, Express.js
- **Database:** Microsoft SQL Server (SSMS)
- **Driver:** mssql (node-mssql)
