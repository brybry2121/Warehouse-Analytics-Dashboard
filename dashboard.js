const API_URL = 'http://localhost:3000/api';

// ============================================================
// Tab switching
// ============================================================
document.querySelectorAll('.navbar button').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.navbar button').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
    });
});

// ============================================================
// Utilities
// ============================================================
async function fetchSafely(url) {
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } catch (err) {
        return [];
    }
}

function safeRender(name, fn) {
    try { fn(); } catch (err) { console.error(`❌ UI Render Crash [${name}]:`, err); }
}

function fmt(n) {
    return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtInt(n) {
    return Number(n || 0).toLocaleString('en-US');
}

function rankBadge(rank) {
    if (rank === 1) return `<span class="rank-badge gold">#1</span>`;
    if (rank === 2) return `<span class="rank-badge silver">#2</span>`;
    if (rank === 3) return `<span class="rank-badge bronze">#3</span>`;
    return `<span class="rank-badge">#${rank}</span>`;
}

// ============================================================
// Chart instances (kept for destroy/recreate)
// ============================================================
let monthlyChart, channelChart, continentChart;

// ============================================================
// RENDER FUNCTIONS
// ============================================================

function renderKpiCards(data) {
    const container = document.getElementById('kpi-cards');
    if (!container) return;
    const d = data[0] || {};
    const cards = [
        { label: 'Total Revenue',   value: '$' + fmt(d.total_revenue),   sub: 'All delivered orders' },
        { label: 'Total Orders',    value: fmtInt(d.total_orders),         sub: 'Delivered & confirmed' },
        { label: 'Total Customers', value: fmtInt(d.total_customers),      sub: 'Active buyers' },
        { label: 'Gross Profit',    value: '$' + fmt(d.gross_profit),      sub: 'Revenue minus COGS' },
        { label: 'Gross Margin %',  value: fmt(d.gross_margin_pct) + '%',  sub: 'Margin on revenue' },
        { label: 'Avg Order Value', value: '$' + fmt(d.avg_order_value),   sub: 'Per order' },
    ];
    container.innerHTML = cards.map(c => `
        <div class="kpi-card">
            <div class="kpi-label">${c.label}</div>
            <div class="kpi-value">${c.value}</div>
            <div class="kpi-sub">${c.sub}</div>
        </div>
    `).join('');
}

function renderMonthlyRevenueChart(data) {
    const ctx = document.getElementById('monthly-chart');
    if (!ctx) return;
    if (monthlyChart) monthlyChart.destroy();
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const labels = data.map(d => months[(d.month_num || 1) - 1] + ' ' + (d.yr || ''));
    const values = data.map(d => parseFloat(d.total_revenue || 0));
    monthlyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Revenue ($)',
                data: values,
                backgroundColor: 'rgba(41,81,151,0.75)',
                borderRadius: 6,
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { ticks: { callback: v => '$' + (v/1000).toFixed(0) + 'k' } }
            }
        }
    });
}

function renderChannelChart(data) {
    const ctx = document.getElementById('channel-chart');
    if (!ctx) return;
    if (channelChart) channelChart.destroy();
    const colors = ['#295197','#42a5f5','#66bb6a','#ffa726','#ef5350'];
    channelChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(d => d.channel),
            datasets: [{
                data: data.map(d => parseFloat(d.revenue || 0)),
                backgroundColor: colors,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' },
                tooltip: {
                    callbacks: {
                        label: ctx => ` $${fmt(ctx.raw)} (${data[ctx.dataIndex]?.revenue_pct || 0}%)`
                    }
                }
            }
        }
    });
}

function renderRevenueByCountry(data) {
    const container = document.getElementById('country-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Rank</th><th>Country</th><th>Continent</th><th style="text-align:right;">Orders</th><th style="text-align:right;">Revenue</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td>${rankBadge(d.revenue_rank)}</td>
            <td>${d.country_name}</td>
            <td>${d.continent}</td>
            <td style="text-align:right;">${fmtInt(d.total_orders)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.total_revenue)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderRevenueByCity(data) {
    const container = document.getElementById('city-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>#</th><th>City</th><th>Country</th><th style="text-align:right;">Units</th><th style="text-align:right;">Revenue</th></tr></thead>
        <tbody>${data.map((d, i) => `<tr>
            <td><strong>${i + 1}</strong></td>
            <td>${d.city_name}<br><small style="color:#999;">${d.region_name}</small></td>
            <td>${d.country_name}</td>
            <td style="text-align:right;">${fmtInt(d.units_sold)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.revenue)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderContinentChart(data) {
    const ctx = document.getElementById('continent-chart');
    if (!ctx) return;
    if (continentChart) continentChart.destroy();
    const colors = ['#295197','#42a5f5','#66bb6a','#ffa726','#ab47bc'];
    continentChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => d.continent),
            datasets: [{
                label: 'Revenue ($)',
                data: data.map(d => parseFloat(d.revenue || 0)),
                backgroundColor: colors,
                borderRadius: 6,
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { callback: v => '$' + (v/1000).toFixed(0) + 'k' } }
            }
        }
    });
}

function renderTopSalesReps(data) {
    const container = document.getElementById('sales-reps-table');
    if (!container) return;
    const maxRev = Math.max(...data.map(d => parseFloat(d.revenue_generated || 0)), 1);
    container.innerHTML = `<table>
        <thead><tr><th>#</th><th>Name</th><th>Title</th><th>City</th><th style="text-align:right;">Orders</th><th>Revenue</th></tr></thead>
        <tbody>${data.map((d, i) => {
            const pct = Math.round(parseFloat(d.revenue_generated || 0) / maxRev * 100);
            return `<tr>
                <td><strong>${i + 1}</strong></td>
                <td style="font-weight:600;">${d.employee_name}</td>
                <td style="font-size:0.85rem; color:#888;">${d.job_title}</td>
                <td>${d.base_city}</td>
                <td style="text-align:right;">${fmtInt(d.orders_closed)}</td>
                <td>
                    <span style="font-weight:700; color:#295197;">$${fmt(d.revenue_generated)}</span>
                    <div class="rev-bar-wrap" title="${pct}%"><div class="rev-bar" style="width:${pct}%"></div></div>
                </td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

function renderChannelTable(data) {
    const container = document.getElementById('channel-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Channel</th><th style="text-align:right;">Orders</th><th style="text-align:right;">Revenue</th><th style="text-align:right;">Share</th><th style="text-align:right;">AOV</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td><strong>${d.channel}</strong></td>
            <td style="text-align:right;">${fmtInt(d.orders)}</td>
            <td style="text-align:right; color:#295197; font-weight:700;">$${fmt(d.revenue)}</td>
            <td style="text-align:right;">${fmt(d.revenue_pct)}%</td>
            <td style="text-align:right;">$${fmt(d.avg_order_value)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderTopProducts(data) {
    const container = document.getElementById('top-products-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Rank</th><th>SKU</th><th>Product</th><th>Category</th><th style="text-align:right;">Units</th><th style="text-align:right;">Revenue</th><th style="text-align:right;">Profit</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td>${rankBadge(d.rnk)}</td>
            <td style="font-family:monospace; font-size:0.82rem; color:#555;">${d.sku}</td>
            <td style="font-weight:600;">${d.product_name}</td>
            <td>${d.category_name}</td>
            <td style="text-align:right;">${fmtInt(d.units_sold)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.revenue)}</td>
            <td style="text-align:right; color:#2e7d32; font-weight:700;">$${fmt(d.gross_profit)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderCategoryMargins(data) {
    const container = document.getElementById('category-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Category</th><th style="text-align:right;">Units</th><th style="text-align:right;">Revenue</th><th style="text-align:right;">COGS</th><th style="text-align:right;">Margin %</th></tr></thead>
        <tbody>${data.map(d => {
            const m = parseFloat(d.margin_pct || 0);
            const cls = m >= 40 ? 'margin-high' : m >= 20 ? 'margin-mid' : 'margin-low';
            return `<tr>
                <td><strong>${d.category_name}</strong></td>
                <td style="text-align:right;">${fmtInt(d.units_sold)}</td>
                <td style="text-align:right; color:#295197; font-weight:700;">$${fmt(d.revenue)}</td>
                <td style="text-align:right; color:#c62828;">$${fmt(d.cogs)}</td>
                <td style="text-align:right;" class="${cls}">${fmt(m)}%</td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

function renderLowStock(data) {
    const container = document.getElementById('low-stock-panel');
    if (!container) return;
    if (!data.length) {
        container.innerHTML = '<p style="color:#2e7d32; padding:1rem;">✅ All products are adequately stocked.</p>';
        return;
    }
    container.innerHTML = `<div class="low-stock-grid">${data.map(d => {
        const gap = parseInt(d.stock_gap || 0);
        const isCritical = gap >= parseInt(d.reorder_level || 0) * 0.5;
        return `<div class="low-stock-item${isCritical ? ' critical' : ''}">
            <div class="stock-sku">${d.sku}</div>
            <div class="stock-name">${d.product_name} <span class="low-stock-badge">⚠️ LOW</span></div>
            <div class="stock-qty">Stock: <strong>${fmtInt(d.stock_qty)}</strong> / Reorder at: ${fmtInt(d.reorder_level)}</div>
            <div style="font-size:0.82rem; color:#888; margin-top:2px;">Gap: ${fmtInt(gap)} units — Est. cost $${fmt(d.estimated_reorder_cost)}</div>
        </div>`;
    }).join('')}</div>`;
}

function renderTopCustomers(data) {
    const container = document.getElementById('top-customers-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>#</th><th>Customer</th><th>Company</th><th>Segment</th><th>Country</th><th style="text-align:right;">Orders</th><th style="text-align:right;">LTV</th><th style="text-align:right;">Last Order</th></tr></thead>
        <tbody>${data.map((d, i) => `<tr>
            <td><strong>${i + 1}</strong></td>
            <td style="font-weight:600;">${d.customer_name}</td>
            <td style="font-size:0.85rem; color:#888;">${d.company_name}</td>
            <td>${d.segment_name}</td>
            <td>${d.country_name}</td>
            <td style="text-align:right;">${fmtInt(d.total_orders)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.lifetime_value)}</td>
            <td style="text-align:right; font-size:0.85rem;">${d.last_order_date ? String(d.last_order_date).slice(0,10) : '-'}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderSegments(data) {
    const container = document.getElementById('segments-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Segment</th><th style="text-align:right;">Orders</th><th style="text-align:right;">Customers</th><th style="text-align:right;">Revenue</th><th style="text-align:right;">AOV</th><th style="text-align:right;">Rev/Customer</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td><strong>${d.segment_name}</strong></td>
            <td style="text-align:right;">${fmtInt(d.total_orders)}</td>
            <td style="text-align:right;">${fmtInt(d.unique_customers)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.total_revenue)}</td>
            <td style="text-align:right;">$${fmt(d.avg_order_value)}</td>
            <td style="text-align:right; color:#2e7d32; font-weight:700;">$${fmt(d.revenue_per_customer)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderOutstandingInvoices(data) {
    const container = document.getElementById('invoices-table');
    if (!container) return;
    if (!data.length) {
        container.innerHTML = '<p style="color:#2e7d32; padding:1rem;">✅ No outstanding invoices.</p>';
        return;
    }
    container.innerHTML = `<table>
        <thead><tr><th>Customer</th><th>Company</th><th>Country</th><th style="text-align:right;">Invoices</th><th style="text-align:right;">Outstanding</th><th>Earliest Due</th><th style="text-align:right;">Days Overdue</th></tr></thead>
        <tbody>${data.map(d => {
            const overdue = parseInt(d.max_days_overdue || 0) > 0;
            return `<tr class="${overdue ? 'overdue-row' : ''}">
                <td style="font-weight:600;">${d.customer_name}</td>
                <td style="font-size:0.85rem; color:#888;">${d.company_name}</td>
                <td>${d.country_name}</td>
                <td style="text-align:right;">${fmtInt(d.unpaid_invoices)}</td>
                <td style="text-align:right; font-weight:700; color:#c62828;">$${fmt(d.total_outstanding)}</td>
                <td>${d.earliest_due_date ? String(d.earliest_due_date).slice(0,10) : '-'}</td>
                <td style="text-align:right;">${overdue ? `<span style="color:#c62828; font-weight:700;">${fmtInt(d.max_days_overdue)}d</span>` : '-'}</td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

function renderPaymentMethods(data) {
    const container = document.getElementById('payments-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Method</th><th style="text-align:right;">Txns</th><th style="text-align:right;">Collected</th><th style="text-align:right;">Avg Txn</th><th style="text-align:right;">Share</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td><strong>${d.payment_method}</strong></td>
            <td style="text-align:right;">${fmtInt(d.transactions)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.total_collected)}</td>
            <td style="text-align:right;">$${fmt(d.avg_transaction)}</td>
            <td style="text-align:right;">${fmt(d.pct_of_total)}%</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderQuarterlyRevenue(data) {
    const container = document.getElementById('quarterly-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Year</th><th>Quarter</th><th style="text-align:right;">Orders</th><th style="text-align:right;">Revenue</th><th style="text-align:right;">COGS</th><th style="text-align:right;">Gross Profit</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td>${d.yr}</td>
            <td style="font-weight:700; color:#295197;">${d.quarter}</td>
            <td style="text-align:right;">${fmtInt(d.orders)}</td>
            <td style="text-align:right; font-weight:700;">$${fmt(d.revenue)}</td>
            <td style="text-align:right; color:#c62828;">$${fmt(d.cogs)}</td>
            <td style="text-align:right; color:#2e7d32; font-weight:700;">$${fmt(d.gross_profit)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderFulfillmentTime(data) {
    const container = document.getElementById('fulfillment-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>City</th><th>Country</th><th style="text-align:right;">Shipped</th><th style="text-align:right;">Avg Days</th><th style="text-align:right;">Min</th><th style="text-align:right;">Max</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td>${d.city_name}</td>
            <td>${d.country_name}</td>
            <td style="text-align:right;">${fmtInt(d.shipped_orders)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">${d.avg_days_to_ship}</td>
            <td style="text-align:right; color:#2e7d32;">${d.min_days}</td>
            <td style="text-align:right; color:#c62828;">${d.max_days}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderReturns(data) {
    const container = document.getElementById('returns-table');
    if (!container) return;
    if (!data.length) {
        container.innerHTML = '<p style="color:#2e7d32; padding:1rem;">✅ No returns recorded.</p>';
        return;
    }
    container.innerHTML = `<table>
        <thead><tr><th>Product</th><th>Category</th><th style="text-align:right;">Returned</th><th style="text-align:right;">Refund Value</th><th style="text-align:right;">Transactions</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td style="font-weight:600;">${d.product_name}</td>
            <td>${d.category_name}</td>
            <td style="text-align:right; color:#c62828; font-weight:700;">${fmtInt(d.total_returned)}</td>
            <td style="text-align:right; font-weight:700;">$${fmt(d.total_refund_value)}</td>
            <td style="text-align:right;">${fmtInt(d.return_transactions)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderProductionVsSold(data) {
    const container = document.getElementById('production-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Product</th><th>Category</th><th style="text-align:right;">Produced</th><th style="text-align:right;">Sold</th><th style="text-align:right;">Stock</th><th>Sell-Through</th></tr></thead>
        <tbody>${data.map(d => {
            const pct = parseFloat(d.sell_through_pct || 0);
            return `<tr>
                <td style="font-weight:600;">${d.product_name}</td>
                <td>${d.category_name}</td>
                <td style="text-align:right; color:#1976D2;">${fmtInt(d.total_produced)}</td>
                <td style="text-align:right; color:#2e7d32;">${fmtInt(d.total_sold)}</td>
                <td style="text-align:right;">${fmtInt(d.current_stock)}</td>
                <td>
                    <span style="font-size:0.85rem; font-weight:700;">${fmt(pct)}%</span>
                    <span class="sell-bar-wrap"><span class="sell-bar" style="width:${Math.min(pct,100)}%"></span></span>
                </td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

function renderRegionalGrowth(data) {
    const container = document.getElementById('growth-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Region</th><th>Country</th><th style="text-align:right;">Curr Qtr</th><th style="text-align:right;">Prev Qtr</th><th style="text-align:right;">Growth</th></tr></thead>
        <tbody>${data.map(d => {
            const g = d.growth_pct;
            const cls = g === null ? 'growth-neutral' : parseFloat(g) >= 0 ? 'growth-pos' : 'growth-neg';
            const arrow = g === null ? '—' : parseFloat(g) >= 0 ? `▲ ${fmt(g)}%` : `▼ ${fmt(Math.abs(parseFloat(g)))}%`;
            return `<tr>
                <td style="font-weight:600;">${d.region_name}</td>
                <td>${d.country_name}</td>
                <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.current_qtr_revenue)}</td>
                <td style="text-align:right; color:#888;">$${fmt(d.prev_qtr_revenue)}</td>
                <td style="text-align:right;" class="${cls}">${arrow}</td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

function renderSuppliers(data) {
    const container = document.getElementById('supplier-table');
    if (!container) return;
    container.innerHTML = `<table>
        <thead><tr><th>Supplier</th><th>City</th><th>Country</th><th style="text-align:right;">Products</th><th style="text-align:right;">POs</th><th style="text-align:right;">Purchase Value</th><th>Last Order</th></tr></thead>
        <tbody>${data.map(d => `<tr>
            <td style="font-weight:600;">${d.supplier_name}</td>
            <td>${d.supplier_city}</td>
            <td>${d.country_name}</td>
            <td style="text-align:right;">${fmtInt(d.products_supplied)}</td>
            <td style="text-align:right;">${fmtInt(d.purchase_orders)}</td>
            <td style="text-align:right; font-weight:700; color:#295197;">$${fmt(d.total_purchase_value)}</td>
            <td style="font-size:0.85rem;">${d.last_order_date ? String(d.last_order_date).slice(0,10) : '-'}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

// ============================================================
// MAIN LOAD
// ============================================================
async function loadDashboard() {
    console.log('🔄 Loading Retail Business Dashboard...');

    const [
        kpiData, monthlyData, countryData, cityData, continentData,
        salesRepData, channelData, topCustData, segmentData, topProdData,
        categoryData, lowStockData, invoiceData, paymentData, quarterlyData,
        fulfillData, returnsData, productionData, growthData, supplierData
    ] = await Promise.allSettled([
        fetchSafely(`${API_URL}/retail/kpi-summary`),
        fetchSafely(`${API_URL}/retail/revenue-by-month`),
        fetchSafely(`${API_URL}/retail/revenue-by-country`),
        fetchSafely(`${API_URL}/retail/revenue-by-city`),
        fetchSafely(`${API_URL}/retail/revenue-by-continent`),
        fetchSafely(`${API_URL}/retail/top-sales-reps`),
        fetchSafely(`${API_URL}/retail/revenue-by-channel`),
        fetchSafely(`${API_URL}/retail/top-customers`),
        fetchSafely(`${API_URL}/retail/revenue-by-segment`),
        fetchSafely(`${API_URL}/retail/top-products`),
        fetchSafely(`${API_URL}/retail/revenue-by-category`),
        fetchSafely(`${API_URL}/retail/low-stock`),
        fetchSafely(`${API_URL}/retail/outstanding-invoices`),
        fetchSafely(`${API_URL}/retail/payments-by-method`),
        fetchSafely(`${API_URL}/retail/quarterly-revenue`),
        fetchSafely(`${API_URL}/retail/fulfillment-time`),
        fetchSafely(`${API_URL}/retail/returns-by-product`),
        fetchSafely(`${API_URL}/retail/production-vs-sold`),
        fetchSafely(`${API_URL}/retail/regional-growth`),
        fetchSafely(`${API_URL}/retail/supplier-performance`),
    ]).then(results => results.map(r => r.value || []));

    safeRender('KPI Cards',            () => renderKpiCards(kpiData));
    safeRender('Monthly Revenue Chart',() => renderMonthlyRevenueChart(monthlyData));
    safeRender('Channel Chart',        () => renderChannelChart(channelData));
    safeRender('Revenue by Country',   () => renderRevenueByCountry(countryData));
    safeRender('Revenue by City',      () => renderRevenueByCity(cityData));
    safeRender('Continent Chart',      () => renderContinentChart(continentData));
    safeRender('Top Sales Reps',       () => renderTopSalesReps(salesRepData));
    safeRender('Channel Table',        () => renderChannelTable(channelData));
    safeRender('Top Products',         () => renderTopProducts(topProdData));
    safeRender('Category Margins',     () => renderCategoryMargins(categoryData));
    safeRender('Low Stock',            () => renderLowStock(lowStockData));
    safeRender('Top Customers',        () => renderTopCustomers(topCustData));
    safeRender('Segments',             () => renderSegments(segmentData));
    safeRender('Outstanding Invoices', () => renderOutstandingInvoices(invoiceData));
    safeRender('Payment Methods',      () => renderPaymentMethods(paymentData));
    safeRender('Quarterly Revenue',    () => renderQuarterlyRevenue(quarterlyData));
    safeRender('Fulfillment Time',     () => renderFulfillmentTime(fulfillData));
    safeRender('Returns by Product',   () => renderReturns(returnsData));
    safeRender('Production vs Sold',   () => renderProductionVsSold(productionData));
    safeRender('Regional Growth',      () => renderRegionalGrowth(growthData));
    safeRender('Supplier Performance', () => renderSuppliers(supplierData));

    console.log('✅ Dashboard loaded.');
}

window.addEventListener('DOMContentLoaded', loadDashboard);
