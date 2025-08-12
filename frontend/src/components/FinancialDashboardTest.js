import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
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

const FinancialDashboardTest = () => {
  const [selectedYear, setSelectedYear] = useState(2024);
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');

  // Sample dynamic data based on the database
  const financialData = {
    2024: {
      monthlyData: [
        { month: 1, monthName: 'January', revenue: 157000, expenses: 28500, netProfitLoss: 128500 },
        { month: 2, monthName: 'February', revenue: 125000, expenses: 50000, netProfitLoss: 75000 },
        { month: 3, monthName: 'March', revenue: 90000, expenses: 9500, netProfitLoss: 80500 },
        { month: 4, monthName: 'April', revenue: 143000, expenses: 31000, netProfitLoss: 112000 },
        { month: 5, monthName: 'May', revenue: 100000, expenses: 15000, netProfitLoss: 85000 },
        { month: 6, monthName: 'June', revenue: 120000, expenses: 16000, netProfitLoss: 104000 },
        { month: 7, monthName: 'July', revenue: 136000, expenses: 29000, netProfitLoss: 107000 },
        { month: 8, monthName: 'August', revenue: 101000, expenses: 18700, netProfitLoss: 82300 },
      ],
      revenueByCategory: {
        'AI Services': 85000,
        'Blockchain': 72000,
        'IoT Services': 58000,
        'DevOps': 34000,
        'Architecture': 67000,
        'QA Services': 23000,
        'Digital Services': 95000,
        'Security': 48000,
        'Data Science': 61000,
        'Mobile Services': 39000,
        'Cloud Services': 44000,
        'Integration': 76000,
        'Automation': 82000,
        'Analytics': 54000,
        'Portal Services': 47000
      }
    },
    2023: {
      monthlyData: [
        { month: 1, monthName: 'January', revenue: 73000, expenses: 23500, netProfitLoss: 49500 },
        { month: 2, monthName: 'February', revenue: 80000, expenses: 37000, netProfitLoss: 43000 },
        { month: 3, monthName: 'March', revenue: 60000, expenses: 6500, netProfitLoss: 53500 },
        { month: 4, monthName: 'April', revenue: 70000, expenses: 24800, netProfitLoss: 45200 },
        { month: 5, monthName: 'May', revenue: 47000, expenses: 10700, netProfitLoss: 36300 },
        { month: 6, monthName: 'June', revenue: 67000, expenses: 11000, netProfitLoss: 56000 },
        { month: 7, monthName: 'July', revenue: 106000, expenses: 23900, netProfitLoss: 82100 },
        { month: 8, monthName: 'August', revenue: 47000, expenses: 10000, netProfitLoss: 37000 },
        { month: 9, monthName: 'September', revenue: 49000, expenses: 3200, netProfitLoss: 45800 },
        { month: 10, monthName: 'October', revenue: 68000, expenses: 15000, netProfitLoss: 53000 },
        { month: 11, monthName: 'November', revenue: 70000, expenses: 0, netProfitLoss: 70000 },
        { month: 12, monthName: 'December', revenue: 92000, expenses: 40000, netProfitLoss: 52000 },
      ],
      revenueByCategory: {
        'Software Services': 45000,
        'Web Services': 28000,
        'Mobile Services': 65000,
        'Consulting': 15000,
        'E-commerce': 38000,
        'Database Services': 22000,
        'Cloud Services': 52000,
        'Security Services': 18000,
        'API Services': 35000,
        'Training': 12000,
        'Maintenance': 25000,
        'Analytics': 42000
      }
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

  // Calculate dynamic data for selected year
  const currentYearData = financialData[selectedYear] || financialData[2024];
  const previousYearData = financialData[selectedYear - 1] || financialData[2023];

  const totalRevenue = currentYearData.monthlyData.reduce((sum, m) => sum + m.revenue, 0);
  const totalExpenses = currentYearData.monthlyData.reduce((sum, m) => sum + m.expenses, 0);
  const netProfitLoss = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((netProfitLoss / totalRevenue) * 100) : 0;

  const prevTotalRevenue = previousYearData.monthlyData.reduce((sum, m) => sum + m.revenue, 0);
  const prevTotalExpenses = previousYearData.monthlyData.reduce((sum, m) => sum + m.expenses, 0);
  const prevNetProfitLoss = prevTotalRevenue - prevTotalExpenses;

  const revenueGrowth = prevTotalRevenue > 0 ? (((totalRevenue - prevTotalRevenue) / prevTotalRevenue) * 100) : 0;
  const expenseGrowth = prevTotalExpenses > 0 ? (((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100) : 0;
  const profitGrowth = prevNetProfitLoss !== 0 ? (((netProfitLoss - prevNetProfitLoss) / Math.abs(prevNetProfitLoss)) * 100) : 0;

  // Prepare chart data
  const profitLossChartData = {
    labels: currentYearData.monthlyData.map(m => m.monthName),
    datasets: [
      {
        label: 'Revenue',
        data: currentYearData.monthlyData.map(m => m.revenue),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.2)',
        tension: 0.1,
        fill: false,
      },
      {
        label: 'Expenses',
        data: currentYearData.monthlyData.map(m => m.expenses),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.2)',
        tension: 0.1,
        fill: false,
      },
      {
        label: 'Net Profit/Loss',
        data: currentYearData.monthlyData.map(m => m.netProfitLoss),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        tension: 0.1,
        fill: false,
      }
    ],
  };

  const profitMarginChartData = {
    labels: currentYearData.monthlyData.map(m => m.monthName),
    datasets: [
      {
        label: 'Profit Margin (%)',
        data: currentYearData.monthlyData.map(m => {
          const margin = m.revenue > 0 ? ((m.netProfitLoss / m.revenue) * 100) : 0;
          return margin;
        }),
        backgroundColor: currentYearData.monthlyData.map(m => {
          const margin = m.revenue > 0 ? ((m.netProfitLoss / m.revenue) * 100) : 0;
          return margin >= 0 ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)';
        }),
        borderColor: currentYearData.monthlyData.map(m => {
          const margin = m.revenue > 0 ? ((m.netProfitLoss / m.revenue) * 100) : 0;
          return margin >= 0 ? 'rgb(34, 197, 94)' : 'rgb(239, 68, 68)';
        }),
        borderWidth: 1,
      }
    ],
  };

  const categoryChartData = {
    labels: Object.keys(currentYearData.revenueByCategory),
    datasets: [
      {
        label: 'Revenue by Category',
        data: Object.values(currentYearData.revenueByCategory),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', 
          '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384',
          '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'
        ],
        borderWidth: 2,
        borderColor: '#fff',
      }
    ],
  };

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
            </select>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Key Metrics Cards - Dynamic Data */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className={`p-6 rounded-lg shadow-md border-2 ${getStatusBgColor(totalRevenue)} bg-white`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total Revenue ({selectedYear})</h3>
            <p className="text-3xl font-bold text-green-600 mt-2">
              {formatCurrency(totalRevenue)}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Growth: <span className={getStatusColor(revenueGrowth)}>{formatPercentage(revenueGrowth)}</span>
            </p>
          </div>

          <div className={`p-6 rounded-lg shadow-md border-2 ${getStatusBgColor(-totalExpenses)} bg-white`}>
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
                    text: `Monthly Financial Performance (${selectedYear})`,
                  },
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
          </div>

          {/* Profit Margin Chart */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Profit Margin Trend</h3>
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
                    text: 'Profit Margin by Month',
                  },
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
          </div>
        </div>

        {/* Revenue by Category and Financial Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Revenue by Category */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Category ({selectedYear})</h3>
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
          </p>
        </div>
      </div>
    </div>
  );
};

export default FinancialDashboardTest;
