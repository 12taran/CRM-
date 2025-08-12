import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import axios from 'axios';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const Reports = () => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedYear, setSelectedYear] = useState(2024);
  const [reportType, setReportType] = useState('comprehensive');
  const [refreshing, setRefreshing] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  useEffect(() => {
    fetchReportData();
  }, [selectedYear, reportType]);

  const fetchReportData = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      let endpoint = '/api/reports/comprehensive-financial';
      
      if (reportType === 'financial-summary') {
        endpoint = '/api/reports/financial-summary';
      }

      const response = await axios.get(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        params: { year: selectedYear }
      });
      
      setReportData(response.data);
    } catch (error) {
      console.error('Error fetching report data:', error);
      setError('Failed to load report data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const refreshData = async () => {
    setRefreshing(true);
    await fetchReportData();
    setRefreshing(false);
  };

  const handleFileUpload = async (event) => {
    event.preventDefault();
    if (!uploadFile) {
      alert('Please select a file to upload');
      return;
    }

    setUploading(true);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append('file', uploadFile);

      const token = localStorage.getItem('token');
      const response = await axios.post('/api/reports/upload', formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      setUploadSuccess(true);
      setUploadFile(null);
      
      // Refresh data after successful upload
      setTimeout(() => {
        fetchReportData();
        setUploadSuccess(false);
      }, 2000);

    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Failed to upload file. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const downloadReport = async (format) => {
    try {
      const token = localStorage.getItem('token');
      let endpoint = '';
      let filename = '';
      
      switch (format) {
        case 'excel':
          endpoint = '/api/reports/export/comprehensive-excel';
          filename = `comprehensive_financial_report_${selectedYear}.xlsx`;
          break;
        case 'csv':
          endpoint = '/api/reports/export/csv';
          filename = `financial_report_${selectedYear}.csv`;
          break;
        case 'pdf':
          endpoint = '/api/reports/export/pdf';
          filename = `financial_report_${selectedYear}.pdf`;
          break;
        default:
          return;
      }

      const response = await axios.get(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        params: { year: selectedYear },
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading report:', error);
      alert(`Failed to download ${format.toUpperCase()} report. Please try again.`);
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

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        <div className="ml-4 text-lg text-gray-600">Loading report data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <div className="text-red-600 text-lg mb-4">{error}</div>
          <button 
            onClick={fetchReportData}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Calculate dynamic data
  const currentYearData = reportData?.summary?.currentYear || {};
  const previousYearData = reportData?.summary?.previousYear || {};
  
  const totalRevenue = parseFloat(currentYearData.totalRevenue) || 0;
  const totalExpenses = parseFloat(currentYearData.totalExpenses) || 0;
  const netProfitLoss = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((netProfitLoss / totalRevenue) * 100) : 0;

  const prevTotalRevenue = parseFloat(previousYearData.totalRevenue) || 0;
  const prevTotalExpenses = parseFloat(previousYearData.totalExpenses) || 0;
  const prevNetProfitLoss = prevTotalRevenue - prevTotalExpenses;

  // Prepare chart data
  const monthlyData = reportData?.monthlyBreakdown || [];
  const monthlyChartData = {
    labels: monthlyData.map(item => item.monthName || `Month ${item.month}`),
    datasets: [
      {
        label: 'Revenue',
        data: monthlyData.map(item => parseFloat(item.revenue) || 0),
        backgroundColor: 'rgba(34, 197, 94, 0.8)',
        borderColor: 'rgb(34, 197, 94)',
        borderWidth: 1,
      },
      {
        label: 'Expenses',
        data: monthlyData.map(item => parseFloat(item.expenses) || 0),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgb(239, 68, 68)',
        borderWidth: 1,
      }
    ],
  };

  const profitLossLineData = {
    labels: monthlyData.map(item => item.monthName || `Month ${item.month}`),
    datasets: [
      {
        label: 'Net Profit/Loss',
        data: monthlyData.map(item => {
          const revenue = parseFloat(item.revenue) || 0;
          const expenses = parseFloat(item.expenses) || 0;
          return revenue - expenses;
        }),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        tension: 0.1,
        fill: true,
      }
    ],
  };

  const categoryData = currentYearData.revenueByCategory || {};
  const categoryChartData = {
    labels: Object.keys(categoryData),
    datasets: [
      {
        data: Object.values(categoryData).map(v => parseFloat(v) || 0),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', 
          '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'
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
            <h1 className="text-3xl font-bold text-gray-900">Financial Reports</h1>
            <p className="text-gray-600 mt-2">Comprehensive financial analysis and reporting with dynamic data visualization</p>
          </div>
          <div className="flex space-x-4">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value="comprehensive">Comprehensive Report</option>
              <option value="financial-summary">Financial Summary</option>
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
          </div>
        </div>

        {/* File Upload Section */}
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Financial Data</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <form onSubmit={handleFileUpload} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Upload CSV or Excel File
                  </label>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={(e) => setUploadFile(e.target.files[0])}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploading ? 'Uploading...' : 'Upload Financial Data'}
                </button>
                {uploadSuccess && (
                  <div className="text-green-600 text-sm font-medium">
                    ✅ File uploaded successfully! Data will be refreshed automatically.
                  </div>
                )}
              </form>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">Upload Instructions:</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Supported formats: CSV, Excel (.xlsx, .xls)</li>
                <li>• Include columns: Date, Amount, Category, Type</li>
                <li>• Type should be 'revenue' or 'expense'</li>
                <li>• Date format: YYYY-MM-DD or MM/DD/YYYY</li>
                <li>• Amount should be positive numbers</li>
                <li>• Data will be processed and charts updated automatically</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Key Metrics Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-md border-l-4 border-green-500">
            <h3 className="text-sm font-medium text-gray-500 uppercase">Total Revenue</h3>
            <p className="text-2xl font-bold text-green-600 mt-2">{formatCurrency(totalRevenue)}</p>
            <p className="text-xs text-gray-500 mt-1">Year {selectedYear}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md border-l-4 border-red-500">
            <h3 className="text-sm font-medium text-gray-500 uppercase">Total Expenses</h3>
            <p className="text-2xl font-bold text-red-600 mt-2">{formatCurrency(totalExpenses)}</p>
            <p className="text-xs text-gray-500 mt-1">Year {selectedYear}</p>
          </div>
          <div className={`bg-white p-6 rounded-lg shadow-md border-l-4 ${netProfitLoss >= 0 ? 'border-blue-500' : 'border-orange-500'}`}>
            <h3 className="text-sm font-medium text-gray-500 uppercase">
              {netProfitLoss >= 0 ? 'Net Profit' : 'Net Loss'}
            </h3>
            <p className={`text-2xl font-bold mt-2 ${getStatusColor(netProfitLoss)}`}>
              {formatCurrency(Math.abs(netProfitLoss))}
            </p>
            <p className="text-xs text-gray-500 mt-1">Year {selectedYear}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md border-l-4 border-purple-500">
            <h3 className="text-sm font-medium text-gray-500 uppercase">Profit Margin</h3>
            <p className={`text-2xl font-bold mt-2 ${getStatusColor(profitMargin)}`}>
              {formatPercentage(profitMargin)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Year {selectedYear}</p>
          </div>
        </div>

        {/* Dynamic Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Monthly Revenue vs Expenses */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Monthly Revenue vs Expenses ({selectedYear})
            </h3>
            {monthlyData.length > 0 ? (
              <Bar
                data={monthlyChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'top',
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
                  }
                }}
                height={300}
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                No monthly data available for {selectedYear}
                <br />
                <span className="text-sm">Upload financial data to see dynamic charts</span>
              </div>
            )}
          </div>

          {/* Profit/Loss Trend */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Monthly Profit/Loss Trend ({selectedYear})
            </h3>
            {monthlyData.length > 0 ? (
              <Line
                data={profitLossLineData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'top',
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
                  }
                }}
                height={300}
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                No trend data available for {selectedYear}
                <br />
                <span className="text-sm">Upload financial data to see dynamic trends</span>
              </div>
            )}
          </div>
        </div>

        {/* Revenue by Category and Export Options */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Revenue by Category */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Revenue by Category ({selectedYear})
            </h3>
            {Object.keys(categoryData).length > 0 ? (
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
                No category data available for {selectedYear}
                <br />
                <span className="text-sm">Upload categorized financial data to see breakdown</span>
              </div>
            )}
          </div>

          {/* Export Options */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Export Reports</h3>
            <div className="space-y-4">
              <div className="text-sm text-gray-600 mb-4">
                Download comprehensive financial reports in various formats
              </div>
              <button
                onClick={() => downloadReport('excel')}
                className="w-full px-4 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors flex items-center justify-center"
              >
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                Download Excel Report
              </button>
              <button
                onClick={() => downloadReport('csv')}
                className="w-full px-4 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center justify-center"
              >
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                Download CSV Report
              </button>
              <button
                onClick={() => downloadReport('pdf')}
                className="w-full px-4 py-3 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors flex items-center justify-center"
              >
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                Download PDF Report
              </button>
            </div>
          </div>
        </div>

        {/* Detailed Financial Table */}
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Monthly Financial Breakdown ({selectedYear})
          </h3>
          {monthlyData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Month
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Revenue
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Expenses
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Net Profit/Loss
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Margin %
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {monthlyData.map((month, index) => {
                    const revenue = parseFloat(month.revenue) || 0;
                    const expenses = parseFloat(month.expenses) || 0;
                    const profit = revenue - expenses;
                    const margin = revenue > 0 ? ((profit / revenue) * 100) : 0;
                    
                    return (
                      <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {month.monthName || `Month ${month.month}`}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 font-semibold">
                          {formatCurrency(revenue)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-semibold">
                          {formatCurrency(expenses)}
                        </td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm font-semibold ${getStatusColor(profit)}`}>
                          {formatCurrency(Math.abs(profit))}
                        </td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm font-semibold ${getStatusColor(margin)}`}>
                          {formatPercentage(margin)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <div className="mb-4">No monthly breakdown data available for {selectedYear}</div>
              <div className="text-sm">Upload financial data using the form above to see detailed breakdowns</div>
            </div>
          )}
        </div>

        {/* Status Footer */}
        <div className="bg-white p-4 rounded-lg shadow-md text-center">
          <p className="text-sm text-gray-600">
            Report generated: {new Date().toLocaleString()} | 
            Data for {selectedYear} | 
            <span className={`font-semibold ${getStatusColor(netProfitLoss)}`}>
              {netProfitLoss >= 0 ? 'Profitable' : 'Loss-making'} Year
            </span>
            {monthlyData.length > 0 && (
              <span> | {monthlyData.length} months of data available</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Reports;
