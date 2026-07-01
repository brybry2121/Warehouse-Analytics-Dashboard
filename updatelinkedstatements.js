// ============================
// AUTO-UPDATE LINKED STATEMENTS
// This file provides automatic synchronization between
// inventory changes and all financial statements
// ============================

function updateLinkedStatements() {
  if (!businessData) return;
  
  // Ensure data structures exist
  businessData.sales = businessData.sales || [];
  businessData.incomeStatement = businessData.incomeStatement || {};
  businessData.incomeStatement.revenues = businessData.incomeStatement.revenues || [];
  businessData.incomeStatement.purchases = businessData.incomeStatement.purchases || [];
  
  // Update inventory value in balance sheet
  syncInventoryToBalanceSheet();
  
  // Update retained earnings from net income
  syncRetainedEarnings();
  
  saveData();
}

function syncInventoryToBalanceSheet() {
  if (!businessData.inventory || !businessData.balanceSheet) return;
  
  // Calculate total inventory value
  const totalInventoryValue = businessData.inventory.reduce((sum, item) => 
    sum + (Number(item.unitCost || 0) * Number(item.availableQty || 0)), 0
  );
  
  // Find or create inventory asset in balance sheet
  const existingInventoryAsset = businessData.balanceSheet.currentAssets.findIndex(
    asset => asset.name === 'Inventory'
  );
  
  if (existingInventoryAsset >= 0) {
    businessData.balanceSheet.currentAssets[existingInventoryAsset].amount = totalInventoryValue;
  } else if (totalInventoryValue > 0) {
    businessData.balanceSheet.currentAssets.push({
      name: 'Inventory',
      amount: totalInventoryValue
    });
  }
}

function syncRetainedEarnings() {
  if (!businessData.incomeStatement || !businessData.balanceSheet) return;
  
  // Calculate net income
  const totalRevenue = (businessData.incomeStatement.revenues || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  const totalCOGS = (businessData.incomeStatement.purchases || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  const totalOperatingExpenses = (businessData.incomeStatement.operatingExpenses || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  const totalOtherIncome = (businessData.incomeStatement.otherIncome || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  const totalOtherExpenses = (businessData.incomeStatement.otherExpenses || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  const totalTaxes = (businessData.incomeStatement.taxes || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );
  
  const grossProfit = totalRevenue - totalCOGS;
  const operatingIncome = grossProfit - totalOperatingExpenses;
  const netIncome = operatingIncome + totalOtherIncome - totalOtherExpenses - totalTaxes;
  
  // Update retained earnings
  businessData.balanceSheet.retainedEarnings = netIncome;
}