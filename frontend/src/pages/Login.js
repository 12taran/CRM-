import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const Login = () => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const result = await login(formData);
    if (result.success) {
      navigate('/dashboard');
    }

    setLoading(false);
  };

  const handleQuickLogin = async (username, password, role) => {
    setLoading(true);
    const result = await login({ username, password });
    if (result.success) {
      toast.success(`Logged in as ${role}!`);
      navigate('/dashboard');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="text-center">
            <div className="text-6xl mb-4">🏢</div>
            <h2 className="text-3xl font-extrabold text-gray-900">
              Company Operations
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Sign in to access your dashboard
            </p>
          </div>
        </div>

        {/* Quick Login Options */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-medium text-gray-900 mb-4 text-center">
            Quick Login Options
          </h3>
          <div className="space-y-3">
            <button
              onClick={() => handleQuickLogin('admin', 'password123', 'Admin')}
              disabled={loading}
              className="w-full flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center">
                <span className="text-2xl mr-3">👑</span>
                <div className="text-left">
                  <div className="font-medium text-gray-900">Login as Admin</div>
                  <div className="text-sm text-gray-500">Full system access</div>
                </div>
              </div>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <button
              onClick={() => handleQuickLogin('john.doe', 'password123', 'User')}
              disabled={loading}
              className="w-full flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center">
                <span className="text-2xl mr-3">👤</span>
                <div className="text-left">
                  <div className="font-medium text-gray-900">Login as John Doe</div>
                  <div className="text-sm text-gray-500">Regular user access</div>
                </div>
              </div>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <button
              onClick={() => handleQuickLogin('jane.smith', 'password123', 'User')}
              disabled={loading}
              className="w-full flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center">
                <span className="text-2xl mr-3">👤</span>
                <div className="text-left">
                  <div className="font-medium text-gray-900">Login as Jane Smith</div>
                  <div className="text-sm text-gray-500">Regular user access</div>
                </div>
              </div>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Manual Login Form */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-medium text-gray-900 mb-4 text-center">
            Or Login Manually
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter your username"
                value={formData.username}
                onChange={handleChange}
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Demo Credentials */}
        <div className="bg-gray-100 p-4 rounded-lg">
          <h4 className="text-sm font-medium text-gray-800 mb-2">Demo Credentials:</h4>
          <div className="text-xs text-gray-600 space-y-1">
            <div><strong>Admin:</strong> admin / password123</div>
            <div><strong>User 1:</strong> john.doe / password123</div>
            <div><strong>User 2:</strong> jane.smith / password123</div>
          </div>
        </div>

        {/* Features Preview */}
        <div className="bg-blue-50 p-4 rounded-lg">
          <h4 className="text-sm font-medium text-blue-800 mb-2">What you can do:</h4>
          <div className="text-xs text-blue-700 space-y-1">
            <div>👑 <strong>Admin:</strong> Manage all users, approve expenses & leaves</div>
            <div>👤 <strong>User:</strong> Submit expenses, request leaves, manage profile</div>
            <div>📱 <strong>Mobile:</strong> Fully responsive design</div>
            <div>🔒 <strong>Secure:</strong> Role-based access control</div>
          </div>
        </div>

        <div className="text-center">
          <span className="text-sm text-gray-600">
            Don't have an account?{' '}
            <Link to="/register" className="font-medium text-blue-600 hover:text-blue-500">
              Create Account
            </Link>
          </span>
        </div>

        {/* Create Account Button */}
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <div className="text-center">
            <h4 className="text-sm font-medium text-green-800 mb-2">New to our company?</h4>
            <Link
              to="/register"
              className="inline-flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors"
            >
              <span className="mr-2">👤</span>
              Create Your Account
            </Link>
            <p className="text-xs text-green-700 mt-2">
              Join with your own credentials and access all features
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
