import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import UserDocuments from './pages/UserDocuments';
import Projects from './pages/Projects';
import Tasks from './pages/Tasks';
import Users from './pages/Users';
import Departments from './pages/Departments';
import Expenses from './pages/Expenses';
import UserExpenses from './pages/UserExpenses';
import UserLeaves from './pages/UserLeaves';
import Profile from './pages/Profile';
import Attendance from './pages/Attendance';
import AttendanceReport from './pages/AttendanceReport';
import FinancialDashboardTest from './components/FinancialDashboardTest';
import FinancialDashboardComplete from './components/FinancialDashboardComplete';
import FinancialReportsComplete from './components/FinancialReportsComplete';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <div className="App">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/" element={<Layout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="admin" element={<AdminDashboard />} />
                <Route path="admin/user-docs/:userId" element={<UserDocuments />} />
                <Route path="projects" element={<Projects />} />
                <Route path="tasks" element={<Tasks />} />
                <Route path="users" element={<Users />} />
                <Route path="departments" element={<Departments />} />
                <Route path="expenses" element={<UserExpenses />} />
                <Route path="leaves" element={<UserLeaves />} />
                <Route path="attendance" element={<Attendance />} />
                <Route path="attendance-report" element={<AttendanceReport />} />
                <Route path="financial-test" element={<FinancialDashboardTest />} />
                <Route path="financial" element={<FinancialDashboardComplete />} />
                <Route path="financial-reports" element={<FinancialReportsComplete />} />
                <Route path="profile" element={<Profile />} />
              </Route>
            </Routes>
            <Toaster position="top-right" />
          </div>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
