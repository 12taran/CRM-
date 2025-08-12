// Enhanced Financial Reporting Endpoints
// Add these endpoints to your server-simple.js file

const XLSX = require('xlsx');
const moment = require('moment');

// ===== ENHANCED FINANCIAL REPORTING ENDPOINTS =====

// Get comprehensive financial summary with real profit/loss calculations
app.get('/api/reports/comprehensive-financial', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const previousYear = currentYear - 1;
    const yearBeforePrevious = currentYear - 2;

    // Get revenue data for all three years
    const revenueQuery = `
      SELECT 
        EXTRACT(YEAR FROM revenue_date) as year,
        EXTRACT(MONTH FROM revenue_date) as month,
        SUM(amount) as total_revenue,
        COUNT(*) as revenue_count,
        category,
        revenue_type
      FROM revenue_records 
      WHERE EXTRACT(YEAR FROM revenue_date) IN ($1, $2, $3)
      GROUP BY EXTRACT(YEAR FROM revenue_date), EXTRACT(MONTH FROM revenue_date), category, revenue_type
      ORDER BY year, month
    `;

    // Get expense data for all three years
    const expenseQuery = `
      SELECT 
        EXTRACT(YEAR FROM expense_date) as year,
        EXTRACT(MONTH FROM expense_date) as month,
        SUM(amount) as total_expenses,
        COUNT(*) as expense_count,
        category
      FROM expense_requests 
      WHERE status = 'approved' 
        AND EXTRACT(YEAR FROM expense_date) IN ($1, $2, $3)
      GROUP BY EXTRACT(YEAR FROM expense_date), EXTRACT(MONTH FROM expense_date), category
      ORDER BY year, month
    `;

    // Get monthly summaries
    const summaryQuery = `
      SELECT * FROM monthly_financial_summary 
      WHERE year IN ($1, $2, $3)
      ORDER BY year, month
    `;

    const [revenueResult, expenseResult, summaryResult] = await Promise.all([
      pool.query(revenueQuery, [yearBeforePrevious, previousYear, currentYear]),
      pool.query(expenseQuery, [yearBeforePrevious, previousYear, currentYear]),
      pool.query(summaryQuery, [yearBeforePrevious, previousYear, currentYear])
    ]);

    // Process data by year
    const processYearData = (year) => {
      const yearRevenue = revenueResult.rows.filter(r => r.year === year);
      const yearExpenses = expenseResult.rows.filter(e => e.year === year);
      const yearSummary = summaryResult.rows.filter(s => s.year === year);

      const totalRevenue = yearRevenue.reduce((sum, r) => sum + parseFloat(r.total_revenue), 0);
      const totalExpenses = yearExpenses.reduce((sum, e) => sum + parseFloat(e.total_expenses), 0);
      const netProfitLoss = totalRevenue - totalExpenses;

      return {
        year,
        totalRevenue,
        totalExpenses,
        netProfitLoss,
        profitMargin: totalRevenue > 0 ? ((netProfitLoss / totalRevenue) * 100).toFixed(2) : 0,
        monthlyData: yearSummary,
        revenueByCategory: yearRevenue.reduce((acc, r) => {
          acc[r.category] = (acc[r.category] || 0) + parseFloat(r.total_revenue);
          return acc;
        }, {}),
        expensesByCategory: yearExpenses.reduce((acc, e) => {
          acc[e.category] = (acc[e.category] || 0) + parseFloat(e.total_expenses);
          return acc;
        }, {})
      };
    };

    const currentYearData = processYearData(currentYear);
    const previousYearData = processYearData(previousYear);
    const yearBeforePreviousData = processYearData(yearBeforePrevious);

    // Calculate year-over-year changes
    const revenueGrowth = previousYearData.totalRevenue > 0 
      ? (((currentYearData.totalRevenue - previousYearData.totalRevenue) / previousYearData.totalRevenue) * 100).toFixed(2)
      : 0;

    const expenseGrowth = previousYearData.totalExpenses > 0 
      ? (((currentYearData.totalExpenses - previousYearData.totalExpenses) / previousYearData.totalExpenses) * 100).toFixed(2)
      : 0;

    // Calculate projections for next year
    const avgRevenueGrowth = yearBeforePreviousData.totalRevenue > 0 
      ? (((currentYearData.totalRevenue - yearBeforePreviousData.totalRevenue) / yearBeforePreviousData.totalRevenue) / 2) * 100
      : parseFloat(revenueGrowth);

    const avgExpenseGrowth = yearBeforePreviousData.totalExpenses > 0 
      ? (((currentYearData.totalExpenses - yearBeforePreviousData.totalExpenses) / yearBeforePreviousData.totalExpenses) / 2) * 100
      : parseFloat(expenseGrowth);

    const projectedRevenue = currentYearData.totalRevenue * (1 + (avgRevenueGrowth / 100));
    const projectedExpenses = currentYearData.totalExpenses * (1 + (avgExpenseGrowth / 100));
    const projectedNetProfitLoss = projectedRevenue - projectedExpenses;

    const comprehensiveReport = {
      reportDate: new Date().toISOString(),
      summary: {
        currentYear: currentYearData,
        previousYear: previousYearData,
        yearBeforePrevious: yearBeforePreviousData
      },
      trends: {
        revenueGrowth: parseFloat(revenueGrowth),
        expenseGrowth: parseFloat(expenseGrowth),
        profitGrowth: previousYearData.netProfitLoss !== 0 
          ? (((currentYearData.netProfitLoss - previousYearData.netProfitLoss) / Math.abs(previousYearData.netProfitLoss)) * 100).toFixed(2)
          : 0
      },
      projections: {
        nextYear: currentYear + 1,
        projectedRevenue: Math.round(projectedRevenue),
        projectedExpenses: Math.round(projectedExpenses),
        projectedNetProfitLoss: Math.round(projectedNetProfitLoss),
        projectedProfitMargin: projectedRevenue > 0 ? ((projectedNetProfitLoss / projectedRevenue) * 100).toFixed(2) : 0
      },
      insights: {
        bestRevenueMonth: currentYearData.monthlyData.reduce((max, month) => 
          parseFloat(month.total_revenue) > parseFloat(max.total_revenue || 0) ? month : max, {}),
        worstExpenseMonth: currentYearData.monthlyData.reduce((max, month) => 
          parseFloat(month.total_expenses) > parseFloat(max.total_expenses || 0) ? month : max, {}),
        averageMonthlyRevenue: Math.round(currentYearData.totalRevenue / 12),
        averageMonthlyExpenses: Math.round(currentYearData.totalExpenses / 12)
      }
    };

    res.json(comprehensiveReport);
  } catch (error) {
    console.error('Comprehensive financial report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export comprehensive financial report to Excel
app.get('/api/reports/export/comprehensive-excel', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const previousYear = currentYear - 1;
    const yearBeforePrevious = currentYear - 2;

    // Get all financial data
    const [revenueData, expenseData, monthlyData] = await Promise.all([
      pool.query(`
        SELECT 
          r.*,
          EXTRACT(YEAR FROM revenue_date) as year,
          EXTRACT(MONTH FROM revenue_date) as month
        FROM revenue_records r 
        WHERE EXTRACT(YEAR FROM revenue_date) IN ($1, $2, $3)
        ORDER BY revenue_date DESC
      `, [yearBeforePrevious, previousYear, currentYear]),
      
      pool.query(`
        SELECT 
          er.*,
          u.first_name || ' ' || u.last_name as employee_name,
          u.username,
          EXTRACT(YEAR FROM expense_date) as year,
          EXTRACT(MONTH FROM expense_date) as month
        FROM expense_requests er
        JOIN users u ON er.user_id = u.id
        WHERE er.status = 'approved' 
          AND EXTRACT(YEAR FROM expense_date) IN ($1, $2, $3)
        ORDER BY expense_date DESC
      `, [yearBeforePrevious, previousYear, currentYear]),
      
      pool.query(`
        SELECT * FROM monthly_financial_summary 
        WHERE year IN ($1, $2, $3)
        ORDER BY year, month
      `, [yearBeforePrevious, previousYear, currentYear])
    ]);

    // Create workbook
    const wb = XLSX.utils.book_new();

    // 1. Executive Summary Sheet
    const summaryData = [];
    [yearBeforePrevious, previousYear, currentYear].forEach(year => {
      const yearRevenue = revenueData.rows.filter(r => r.year === year).reduce((sum, r) => sum + parseFloat(r.amount), 0);
      const yearExpenses = expenseData.rows.filter(e => e.year === year).reduce((sum, e) => sum + parseFloat(e.amount), 0);
      const netProfitLoss = yearRevenue - yearExpenses;
      const profitMargin = yearRevenue > 0 ? ((netProfitLoss / yearRevenue) * 100).toFixed(2) : 0;

      summaryData.push({
        'Year': year,
        'Total Revenue': yearRevenue,
        'Total Expenses': yearExpenses,
        'Net Profit/Loss': netProfitLoss,
        'Profit Margin (%)': profitMargin,
        'Revenue Count': revenueData.rows.filter(r => r.year === year).length,
        'Expense Count': expenseData.rows.filter(e => e.year === year).length
      });
    });

    const summaryWs = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Executive Summary');

    // 2. Monthly Breakdown Sheet
    const monthlyBreakdown = monthlyData.rows.map(row => ({
      'Year': row.year,
      'Month': moment().month(row.month - 1).format('MMMM'),
      'Month Number': row.month,
      'Total Revenue': parseFloat(row.total_revenue),
      'Total Expenses': parseFloat(row.total_expenses),
      'Net Profit/Loss': parseFloat(row.net_profit_loss),
      'Profit Margin (%)': row.total_revenue > 0 ? ((row.net_profit_loss / row.total_revenue) * 100).toFixed(2) : 0
    }));

    const monthlyWs = XLSX.utils.json_to_sheet(monthlyBreakdown);
    XLSX.utils.book_append_sheet(wb, monthlyWs, 'Monthly Breakdown');

    // 3. Revenue Details Sheet
    const revenueDetails = revenueData.rows.map(row => ({
      'Date': moment(row.revenue_date).format('YYYY-MM-DD'),
      'Year': row.year,
      'Month': moment().month(row.month - 1).format('MMMM'),
      'Title': row.title,
      'Description': row.description,
      'Amount': parseFloat(row.amount),
      'Category': row.category,
      'Revenue Type': row.revenue_type,
      'Client Name': row.client_name,
      'Invoice Number': row.invoice_number,
      'Payment Status': row.payment_status
    }));

    const revenueWs = XLSX.utils.json_to_sheet(revenueDetails);
    XLSX.utils.book_append_sheet(wb, revenueWs, 'Revenue Details');

    // 4. Expense Details Sheet
    const expenseDetails = expenseData.rows.map(row => ({
      'Date': moment(row.expense_date).format('YYYY-MM-DD'),
      'Year': row.year,
      'Month': moment().month(row.month - 1).format('MMMM'),
      'Employee': row.employee_name,
      'Username': row.username,
      'Title': row.title,
      'Description': row.description,
      'Amount': parseFloat(row.amount),
      'Category': row.category,
      'Status': row.status,
      'Approved Date': row.approved_at ? moment(row.approved_at).format('YYYY-MM-DD HH:mm') : ''
    }));

    const expenseWs = XLSX.utils.json_to_sheet(expenseDetails);
    XLSX.utils.book_append_sheet(wb, expenseWs, 'Expense Details');

    // 5. Category Analysis Sheet
    const categoryAnalysis = [];
    
    // Revenue by category
    const revenueByCategory = {};
    revenueData.rows.forEach(row => {
      const key = `${row.year}-${row.category}`;
      if (!revenueByCategory[key]) {
        revenueByCategory[key] = { year: row.year, category: row.category, amount: 0, type: 'Revenue' };
      }
      revenueByCategory[key].amount += parseFloat(row.amount);
    });

    // Expenses by category
    const expensesByCategory = {};
    expenseData.rows.forEach(row => {
      const key = `${row.year}-${row.category}`;
      if (!expensesByCategory[key]) {
        expensesByCategory[key] = { year: row.year, category: row.category, amount: 0, type: 'Expense' };
      }
      expensesByCategory[key].amount += parseFloat(row.amount);
    });

    // Combine for analysis
    Object.values(revenueByCategory).forEach(item => categoryAnalysis.push(item));
    Object.values(expensesByCategory).forEach(item => categoryAnalysis.push(item));

    const categoryWs = XLSX.utils.json_to_sheet(categoryAnalysis.map(item => ({
      'Year': item.year,
      'Category': item.category,
      'Type': item.type,
      'Amount': item.amount
    })));
    XLSX.utils.book_append_sheet(wb, categoryWs, 'Category Analysis');

    // 6. Projections Sheet
    const currentYearRevenue = revenueData.rows.filter(r => r.year === currentYear).reduce((sum, r) => sum + parseFloat(r.amount), 0);
    const currentYearExpenses = expenseData.rows.filter(e => e.year === currentYear).reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const previousYearRevenue = revenueData.rows.filter(r => r.year === previousYear).reduce((sum, r) => sum + parseFloat(r.amount), 0);
    const previousYearExpenses = expenseData.rows.filter(e => e.year === previousYear).reduce((sum, e) => sum + parseFloat(e.amount), 0);

    const revenueGrowth = previousYearRevenue > 0 ? ((currentYearRevenue - previousYearRevenue) / previousYearRevenue) : 0;
    const expenseGrowth = previousYearExpenses > 0 ? ((currentYearExpenses - previousYearExpenses) / previousYearExpenses) : 0;

    const projectedRevenue = currentYearRevenue * (1 + revenueGrowth);
    const projectedExpenses = currentYearExpenses * (1 + expenseGrowth);

    const projectionsData = [
      { 'Metric': 'Current Year Revenue', 'Value': currentYearRevenue },
      { 'Metric': 'Current Year Expenses', 'Value': currentYearExpenses },
      { 'Metric': 'Current Year Net Profit/Loss', 'Value': currentYearRevenue - currentYearExpenses },
      { 'Metric': '', 'Value': '' },
      { 'Metric': 'Revenue Growth Rate (%)', 'Value': (revenueGrowth * 100).toFixed(2) },
      { 'Metric': 'Expense Growth Rate (%)', 'Value': (expenseGrowth * 100).toFixed(2) },
      { 'Metric': '', 'Value': '' },
      { 'Metric': `Projected ${currentYear + 1} Revenue`, 'Value': Math.round(projectedRevenue) },
      { 'Metric': `Projected ${currentYear + 1} Expenses`, 'Value': Math.round(projectedExpenses) },
      { 'Metric': `Projected ${currentYear + 1} Net Profit/Loss`, 'Value': Math.round(projectedRevenue - projectedExpenses) },
      { 'Metric': `Projected ${currentYear + 1} Profit Margin (%)`, 'Value': projectedRevenue > 0 ? (((projectedRevenue - projectedExpenses) / projectedRevenue) * 100).toFixed(2) : 0 }
    ];

    const projectionsWs = XLSX.utils.json_to_sheet(projectionsData);
    XLSX.utils.book_append_sheet(wb, projectionsWs, 'Projections');

    // Generate buffer and send
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    
    const filename = `comprehensive_financial_report_${yearBeforePrevious}-${currentYear}_${moment().format('YYYY-MM-DD')}.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);

  } catch (error) {
    console.error('Comprehensive Excel export error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get profit/loss trends for dashboard charts
app.get('/api/reports/profit-loss-trends', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { period = 'monthly', year = new Date().getFullYear() } = req.query;
    
    let query, params;
    
    if (period === 'monthly') {
      query = `
        SELECT 
          year,
          month,
          total_revenue,
          total_expenses,
          net_profit_loss,
          CASE 
            WHEN total_revenue > 0 THEN (net_profit_loss / total_revenue) * 100 
            ELSE 0 
          END as profit_margin
        FROM monthly_financial_summary 
        WHERE year = $1
        ORDER BY month
      `;
      params = [year];
    } else {
      // Yearly trends
      query = `
        SELECT 
          year,
          SUM(total_revenue) as total_revenue,
          SUM(total_expenses) as total_expenses,
          SUM(net_profit_loss) as net_profit_loss,
          CASE 
            WHEN SUM(total_revenue) > 0 THEN (SUM(net_profit_loss) / SUM(total_revenue)) * 100 
            ELSE 0 
          END as profit_margin
        FROM monthly_financial_summary 
        WHERE year >= $1 - 2
        GROUP BY year
        ORDER BY year
      `;
      params = [year];
    }

    const result = await pool.query(query, params);
    
    const trends = result.rows.map(row => ({
      period: period === 'monthly' ? `${row.year}-${String(row.month).padStart(2, '0')}` : row.year.toString(),
      revenue: parseFloat(row.total_revenue) || 0,
      expenses: parseFloat(row.total_expenses) || 0,
      netProfitLoss: parseFloat(row.net_profit_loss) || 0,
      profitMargin: parseFloat(row.profit_margin) || 0,
      ...(period === 'monthly' && { 
        monthName: moment().month(row.month - 1).format('MMMM'),
        year: row.year 
      })
    }));

    res.json({
      period,
      year: parseInt(year),
      trends,
      summary: {
        totalRevenue: trends.reduce((sum, t) => sum + t.revenue, 0),
        totalExpenses: trends.reduce((sum, t) => sum + t.expenses, 0),
        totalNetProfitLoss: trends.reduce((sum, t) => sum + t.netProfitLoss, 0),
        averageProfitMargin: trends.length > 0 ? (trends.reduce((sum, t) => sum + t.profitMargin, 0) / trends.length).toFixed(2) : 0
      }
    });

  } catch (error) {
    console.error('Profit/loss trends error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = {
  // Export functions if needed for testing
};
