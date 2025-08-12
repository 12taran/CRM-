import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import axios from 'axios';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const FinancialDashboard = () => {
  const [financialData, setFinancialData] = useState(null);
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedYear, setSelectedYear] = useState(2024);
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchAllFinancialData();
  }, [selectedYear, selectedPeriod]);

  const fetchAllFinancialData = async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        fetchFinancialData(),
        fetchTrends()
      ]);
    } catch (error) {
      console.error('Error fetching financial data:', error);
      setError('Failed to load financial data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFinancialData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/reports/comprehensive-financial', {
        headers: { Authorization: `Bearer ${token}` },
        params: { year: selectedYear }
      });
      setFinancialData(response.data);
    } catch (error) {
      console.error('Error fetching comprehensive financial data:', error);
      throw error;
    }
  };

  const fetchTrends = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/reports/profit-loss-trends`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { 
          period: selectedPeriod, 
          year: selectedYear 
        }
      });
      setTrends(response.data);
    } catch (error) {
      console.error('Error fetching trends:', error);
      throw error;
    }
  };

  const refreshData = async () => {
    setRefreshing(true);
    await fetchAllFinancialData();
    setRefreshing(false);
  };

  const downloadComprehensiveReport = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/reports/export/comprehensive-excel', {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `comprehensive_financial_report_${selectedYear}_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading report:', error);
      alert('Failed to download report. Please try again.');
    }
  };

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return '$0';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatPercentage = (value) => {
    if (value === null || value === undefined) return '0.0%';
    return `${parseFloat(value).toFixed(1)}%`;
  };

  const getStatusColor = (value) => {
    if (value >= 0) return 'text-green-600';
    return 'text-red-600';
  };

  const getStatusBgColor = (value) => {
    if (value >= 0) return 'bg-green-50 border-green-200';
    return 'bg-red-50 border-red-200';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        <div className="ml-4 text-lg text-gray-600">Loading financial data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <div className="text-red-600 text-lg mb-4">{error}</div>
          <button 
            onClick={fetchAllFinancialData}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Prepare dynamic chart data
  const profitLossChartData = trends && trends.trends ? {
    labels: trends.trends.map(t => selectedPeriod === 'monthly' ? t.monthName || `Month ${t.month}` : t.period || t.year),
    datasets: [
      {
        label: 'Revenue',
        data: trends.trends.map(t => parseFloat(t.revenue) || 0),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.2)',
        tension: 0.1,
        fill: false,
      },
      {
        label: 'Expenses',
        data: trends.trends.map(t => parseFloat(t.expenses) || 0),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.2)',
        tension: 0.1,
        fill: false,
      },
      {
        label: 'Net Profit/Loss',
        data: trends.trends.map(t => parseFloat(t.netProfitLoss) || 0),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        tension: 0.1,
        fill: false,
      }
    ],
  } : null;

  const profitMarginChartData = trends && trends.trends ? {
    labels: trends.trends.map(t => selectedPeriod === 'monthly' ? t.monthName || `Month ${t.month}` : t.period || t.year),
    datasets: [
      {
        label: 'Profit Margin (%)',
        data: trends.trends.map(t => parseFloat(t.profitMargin) || 0),
        backgroundColor: trends.trends.map(t => (parseFloat(t.profitMargin) || 0) >= 0 ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)'),
        borderColor: trends.trends.map(t => (parseFloat(t.profitMargin) || 0) >= 0 ? 'rgb(34, 197, 94)' : 'rgb(239, 68, 68)'),
        borderWidth: 1,
      }
    ],
  } : null;

  const categoryChartData = financialData && financialData.summary && financialData.summary.currentYear && financialData.summary.currentYear.revenueByCategory ? {
    labels: Object.keys(financialData.summary.currentYear.revenueByCategory),
    datasets: [
      {
        label: 'Revenue by Category',
        data: Object.values(financialData.summary.currentYear.revenueByCategory).map(v => parseFloat(v) || 0),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', 
          '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'
        ],
        borderWidth: 2,
        borderColor: '#fff',
      }
    ],
  } : null;

  // Calculate totals from actual data
  const currentYearData = financialData?.summary?.currentYear || {};
  const totalRevenue = parseFloat(currentYearData.totalRevenue) || 0;
  const totalExpenses = parseFloat(currentYearData.totalExpenses) || 0;
  const netProfitLoss = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((netProfitLoss / totalRevenue) * 100) : 0;

  // Previous year comparison
  const previousYearData = financialData?.summary?.previousYear || {};
  const prevTotalRevenue = parseFloat(previousYearData.totalRevenue) || 0;
  const prevTotalExpenses = parseFloat(previousYearData.totalExpenses) || 0;
  const prevNetProfitLoss = prevTotalRevenue - prevTotalExpenses;

  const revenueGrowth = prevTotalRevenue > 0 ? (((totalRevenue - prevTotalRevenue) / prevTotalRevenue) * 100) : 0;
  const expenseGrowth = prevTotalExpenses > 0 ? (((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100) : 0;
  const profitGrowth = prevNetProfitLoss !== 0 ? (((netProfitLoss - prevNetProfitLoss) / Math.abs(prevNetProfitLoss)) * 100) : 0;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Financial Dashboard</h1>
            <p className="text-gray-600 mt-2">Real-time profit/loss analysis with dynamic data visualization</p>
          </div>
          <div className="flex space-x-4">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value="monthly">Monthly View</option>
              <option value="yearly">Yearly View</option>
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value={2024}>2024</option>
              <option value={2023}>2023</option>
              <option value={2022}>2022</option>
            </select>
            <button
              onClick={refreshData}
              disabled={refreshing}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              onClick={downloadComprehensiveReport}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Download Report
            </button>
          </div>
        </div>

        {/* Key Metrics Cards - Dynamic Data */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className={`p-6 rounded-lg shadow-md border-2 bg-white border-green-200`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total Revenue ({selectedYear})</h3>
            <p className="text-3xl font-bold text-green-600 mt-2">
              {formatCurrency(totalRevenue)}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Growth: <span className={getStatusColor(revenueGrowth)}>{formatPercentage(revenueGrowth)}</span>
            </p>
          </div>

          <div className={`p-6 rounded-lg shadow-md border-2 bg-white border-red-200`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total Expenses ({selectedYear})</h3>
            <p className="text-3xl font-bold text-red-600 mt-2">
              {formatCurrency(totalExpenses)}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Growth: <span className={getStatusColor(-expenseGrowth)}>{formatPercentage(expenseGrowth)}</span>
            </p>
          </div>

          <div className={`p-6 rounded-lg shadow-md border-2 ${getStatusBgColor(netProfitLoss)} bg-white`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">
              {netProfitLoss >= 0 ? 'Net Profit' : 'Net Loss'} ({selectedYear})
            </h3>
            <p className={`text-3xl font-bold mt-2 ${getStatusColor(netProfitLoss)}`}>
              {formatCurrency(Math.abs(netProfitLoss))}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Margin: <span className={getStatusColor(profitMargin)}>{formatPercentage(profitMargin)}</span>
            </p>
          </div>

          <div className={`p-6 rounded-lg shadow-md border-2 ${getStatusBgColor(profitGrowth)} bg-white`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Profit Growth</h3>
            <p className={`text-3xl font-bold mt-2 ${getStatusColor(profitGrowth)}`}>
              {formatPercentage(profitGrowth)}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              vs Previous Year
            </p>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Profit/Loss Trend Chart */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Revenue vs Expenses vs Profit/Loss Trend
            </h3>
            {profitLossChartData ? (
              <Line
                data={profitLossChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'top',
                    },
                    title: {
                      display: true,
                      text: `${selectedPeriod === 'monthly' ? 'Monthly' : 'Yearly'} Financial Performance (${selectedYear})`,
                    },
                    tooltip: {
                      callbacks: {
                        label: function(context) {
                          return `${context.dataset.label}: ${formatCurrency(context.parsed.y)}`;
                        }
                      }
                    }
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: {
                        callback: function(value) {
                          return formatCurrency(value);
                        }
                      }
                    }
                  },
                  interaction: {
                    intersect: false,
                    mode: 'index',
                  },
                }}
                height={300}
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <div>No trend data available for {selectedYear}</div>
                  <div className="text-sm mt-2">Data may still be loading or unavailable for this period</div>
                </div>
              </div>
            )}
          </div>

          {/* Profit Margin Chart */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Profit Margin Trend</h3>
            {profitMarginChartData ? (
              <Bar
                data={profitMarginChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      display: false,
                    },
                    title: {
                      display: true,
                      text: `Profit Margin by ${selectedPeriod === 'monthly' ? 'Month' : 'Year'}`,
                    },
                    tooltip: {
                      callbacks: {
                        label: function(context) {
                          return `Profit Margin: ${context.parsed.y.toFixed(1)}%`;
                        }
                      }
                    }
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: {
                        callback: function(value) {
                          return value + '%';
                        }
                      }
                    }
                  }
                }}
                height={300}
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <div>No margin data available for {selectedYear}</div>
                  <div className="text-sm mt-2">Data may still be loading or unavailable for this period</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Revenue by Category and Financial Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Revenue by Category */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Category ({selectedYear})</h3>
            {categoryChartData && categoryChartData.labels.length > 0 ? (
              <Doughnut
                data={categoryChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'bottom',
                    },
                    tooltip: {
                      callbacks: {
                        label: function(context) {
                          const label = context.label || '';
                          const value = formatCurrency(context.parsed);
                          const total = context.dataset.data.reduce((a, b) => a + b, 0);
                          const percentage = ((context.parsed / total) * 100).toFixed(1);
                          return `${label}: ${value} (${percentage}%)`;
                        }
                      }
                    }
                  },
                }}
                height={300}
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <div>No category data available for {selectedYear}</div>
                  <div className="text-sm mt-2">Revenue categories will appear when data is available</div>
                </div>
              </div>
            )}
          </div>

          {/* Financial Summary */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Financial Summary ({selectedYear})</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-4 bg-green-50 rounded-lg border border-green-200">
                <span className="font-medium text-green-800">Total Revenue</span>
                <span className="font-bold text-green-600 text-lg">
                  {formatCurrency(totalRevenue)}
                </span>
              </div>
              <div className="flex justify-between items-center p-4 bg-red-50 rounded-lg border border-red-200">
                <span className="font-medium text-red-800">Total Expenses</span>
                <span className="font-bold text-red-600 text-lg">
                  {formatCurrency(totalExpenses)}
                </span>
              </div>
              <div className={`flex justify-between items-center p-4 rounded-lg border-2 ${getStatusBgColor(netProfitLoss)}`}>
                <span className={`font-medium ${netProfitLoss >= 0 ? 'text-green-800' : 'text-red-800'}`}>
                  {netProfitLoss >= 0 ? 'Net Profit' : 'Net Loss'}
                </span>
                <span className={`font-bold text-xl ${getStatusColor(netProfitLoss)}`}>
                  {formatCurrency(Math.abs(netProfitLoss))}
                </span>
              </div>
              <div className="flex justify-between items-center p-4 bg-blue-50 rounded-lg border border-blue-200">
                <span className="font-medium text-blue-800">Profit Margin</span>
                <span className={`font-bold text-lg ${getStatusColor(profitMargin)}`}>
                  {formatPercentage(profitMargin)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Year-over-Year Comparison */}
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Year-over-Year Comparison</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900 mb-2">Revenue Growth</div>
              <div className={`text-3xl font-bold ${getStatusColor(revenueGrowth)}`}>
                {formatPercentage(revenueGrowth)}
              </div>
              <div className="text-sm text-gray-600 mt-1">
                {formatCurrency(prevTotalRevenue)} → {formatCurrency(totalRevenue)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900 mb-2">Expense Growth</div>
              <div className={`text-3xl font-bold ${getStatusColor(-expenseGrowth)}`}>
                {formatPercentage(expenseGrowth)}
              </div>
              <div className="text-sm text-gray-600 mt-1">
                {formatCurrency(prevTotalExpenses)} → {formatCurrency(totalExpenses)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900 mb-2">Profit Growth</div>
              <div className={`text-3xl font-bold ${getStatusColor(profitGrowth)}`}>
                {formatPercentage(profitGrowth)}
              </div>
              <div className="text-sm text-gray-600 mt-1">
                {formatCurrency(Math.abs(prevNetProfitLoss))} → {formatCurrency(Math.abs(netProfitLoss))}
              </div>
            </div>
          </div>
        </div>

        {/* Status Footer */}
        <div className="bg-white p-4 rounded-lg shadow-md text-center">
          <p className="text-sm text-gray-600">
            Last updated: {new Date().toLocaleString()} | 
            Data for {selectedYear} | 
            <span className={`font-semibold ${getStatusColor(netProfitLoss)}`}>
              {netProfitLoss >= 0 ? 'Profitable' : 'Loss-making'} Year
            </span>
            {financialData?.monthlyBreakdown && (
              <span> | {financialData.monthlyBreakdown.length} months of data available</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default FinancialDashboard;
