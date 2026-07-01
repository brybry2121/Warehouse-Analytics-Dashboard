// ============================
// LINK STATUS CHECKER
// Verifies that all financial statements are properly
// connected to inventory and each other
// ============================

function checkLinkStatus() {
  if (!businessData) return '<div>No data available</div>';
  
  // Income Statement links
  const hasRevenues = businessData.incomeStatement.revenues && businessData.incomeStatement.revenues.length > 0;
  const hasCOGS = businessData.incomeStatement.purchases && businessData.incomeStatement.purchases.length > 0;
  const hasOperExpenses = businessData.incomeStatement.operatingExpenses && businessData.incomeStatement.operatingExpenses.length > 0;
  const hasTaxes = businessData.incomeStatement.taxes && businessData.incomeStatement.taxes.length > 0;
  const hasSales = businessData.sales && businessData.sales.length > 0;
  
  // Balance Sheet links
  const hasInventoryAsset = businessData.balanceSheet.currentAssets && 
    businessData.balanceSheet.currentAssets.some(asset => asset.name === 'Inventory');
  const hasEquity = (businessData.balanceSheet.contributionCapital && businessData.balanceSheet.contributionCapital.length > 0) ||
    (businessData.balanceSheet.otherCapital && businessData.balanceSheet.otherCapital.length > 0) ||
    businessData.balanceSheet.retainedEarnings !== 0;
  const hasLiabilities = (businessData.balanceSheet.currentLiabilities && businessData.balanceSheet.currentLiabilities.length > 0) ||
    (businessData.balanceSheet.longLiabilities && businessData.balanceSheet.longLiabilities.length > 0);
  
  // Cash Flow links
  const hasCashFlowOper = (businessData.cashFlow.operIn && businessData.cashFlow.operIn.length > 0) ||
    (businessData.cashFlow.operOut && businessData.cashFlow.operOut.length > 0);
  const hasCashFlowInv = (businessData.cashFlow.invIn && businessData.cashFlow.invIn.length > 0) ||
    (businessData.cashFlow.invOut && businessData.cashFlow.invOut.length > 0);
  const hasCashFlowFin = (businessData.cashFlow.finIn && businessData.cashFlow.finIn.length > 0) ||
    (businessData.cashFlow.finOut && businessData.cashFlow.finOut.length > 0);
  
  // Inventory
  const hasInventory = businessData.inventory && businessData.inventory.length > 0;
  
  // Check if inventory is linked to balance sheet
  const inventoryLinkedToBS = hasInventory && hasInventoryAsset;
  
  // Overall status
  const allLinked = hasRevenues && hasCOGS && hasOperExpenses && inventoryLinkedToBS && 
    hasEquity && hasCashFlowOper;
  
  let status = `<div style="margin:10px 0 0 0; font-size:13px; padding:5px 8px; border-radius:5px; background:#f3f6fa; border:1px solid #e0e4ea;">
    <b>🔗 Link Status:</b> ${allLinked ? '<span style="color:#187a27;">All major statements are linked ✔</span>' : '<span style="color:#c00;">Some links missing ✖</span>'}
    <ul style="margin:6px 0 0 18px; padding:0; list-style: none;">
      <li>${hasRevenues ? '✔' : '✖'} Revenue entries in Income Statement</li>
      <li>${hasCOGS ? '✔' : '✖'} COGS entries in Income Statement</li>
      <li>${hasOperExpenses ? '✔' : '✖'} Operating Expenses present</li>
      <li>${hasTaxes ? '✔' : '✖'} Tax information present</li>
      <li>${hasSales ? '✔' : '✖'} Sales transactions recorded</li>
      <li>${inventoryLinkedToBS ? '✔' : '✖'} Inventory linked to Balance Sheet Assets</li>
      <li>${hasEquity ? '✔' : '✖'} Equity information present</li>
      <li>${hasLiabilities ? '✔' : '✖'} Liabilities information present</li>
      <li>${hasCashFlowOper ? '✔' : '✖'} Operating Cash Flow activities present</li>
      <li>${hasCashFlowInv ? '✔' : '✖'} Investing Cash Flow activities present</li>
      <li>${hasCashFlowFin ? '✔' : '✖'} Financing Cash Flow activities present</li>
      <li>${hasInventory ? '✔' : '✖'} Inventory items present</li>
    </ul>
  </div>`;
  
  return status;
}

function refreshAllLinkStatus() {
  // This can be called after any data change to update link status displays
  const statusHTML = checkLinkStatus();
  
  // If there's a status display element, update it
  const statusElements = document.querySelectorAll('.link-status-display');
  statusElements.forEach(el => {
    el.innerHTML = statusHTML;
  });
}