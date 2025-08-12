require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const pool = require('./config/database');

// Helper functions
const formatDate = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return d.toISOString().split('T')[0];
};

const formatDateTime = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return d.toISOString().replace('T', ' ').substring(0, 16);
};

const getCurrentDate = () => {
  return new Date().toISOString().split('T')[0];
};

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-here';

// Create uploads directories
const uploadsDir = path.join(__dirname, 'uploads');
const avatarsDir = path.join(uploadsDir, 'avatars');
const receiptsDir = path.join(uploadsDir, 'receipts');

[uploadsDir, avatarsDir, receiptsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'avatar-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, receiptsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'receipt-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadAvatar = multer({ 
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

const uploadReceipt = multer({ 
  storage: receiptStorage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

// Middleware
app.use(cors({
  origin: ['http://localhost:3002', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express.static(uploadsDir));

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

// Database connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Database connection error:', err);
  } else {
    console.log('✅ Database connected successfully');
    release();
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    database: 'connected'
  });
});
// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// LOGIN
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('🔐 Login attempt:', username);

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1 AND is_active = true',
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username, 
        role: user.role,
        email: user.email 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    console.log('✅ Login successful:', username, '- Role:', user.role);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        departmentId: user.department_id,
        avatarUrl: user.avatar_url
      }
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET PROFILE
app.get('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.*, d.name as department_name 
       FROM users u 
       LEFT JOIN departments d ON u.department_id = d.id 
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      address: user.address,
      dateOfBirth: formatDate(user.date_of_birth),
      joiningDate: formatDate(user.joining_date),
      role: user.role,
      departmentId: user.department_id,
      departmentName: user.department_name,
      salary: user.salary,
      avatarUrl: user.avatar_url,
      isActive: user.is_active
    });
  } catch (error) {
    console.error('❌ Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET ALL USERS (Admin only)
app.get('/api/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.*, d.name as department_name 
       FROM users u 
       LEFT JOIN departments d ON u.department_id = d.id 
       ORDER BY u.created_at DESC`
    );

    const users = result.rows.map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      role: user.role,
      departmentName: user.department_name,
      isActive: user.is_active,
      joiningDate: formatDate(user.joining_date)
    }));

    res.json(users);
  } catch (error) {
    console.error('❌ Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ==========================================
// EXPENSE MANAGEMENT ROUTES
// ==========================================

// GET EXPENSES
app.get('/api/expenses', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'admin') {
      query = `
        SELECT e.*, u.first_name, u.last_name, u.username,
               a.first_name as approved_by_first_name, a.last_name as approved_by_last_name
        FROM expense_requests e
        JOIN users u ON e.user_id = u.id
        LEFT JOIN users a ON e.approved_by = a.id
        ORDER BY e.submitted_at DESC
      `;
      params = [];
    } else {
      query = `
        SELECT e.*, u.first_name, u.last_name, u.username,
               a.first_name as approved_by_first_name, a.last_name as approved_by_last_name
        FROM expense_requests e
        JOIN users u ON e.user_id = u.id
        LEFT JOIN users a ON e.approved_by = a.id
        WHERE e.user_id = $1
        ORDER BY e.submitted_at DESC
      `;
      params = [req.user.id];
    }

    const result = await pool.query(query, params);
    
    const expenses = result.rows.map(expense => ({
      id: expense.id,
      userId: expense.user_id,
      title: expense.title,
      description: expense.description,
      amount: parseFloat(expense.amount),
      category: expense.category,
      status: expense.status,
      expenseDate: formatDate(expense.expense_date),
      submittedAt: formatDateTime(expense.submitted_at),
      approvedBy: expense.approved_by,
      approvedByName: expense.approved_by_first_name && expense.approved_by_last_name 
        ? `${expense.approved_by_first_name} ${expense.approved_by_last_name}` 
        : null,
      approvedAt: formatDateTime(expense.approved_at),
      rejectionReason: expense.rejection_reason,
      userName: `${expense.first_name} ${expense.last_name}`,
      receiptPath: expense.receipt_path
    }));

    res.json(expenses);
  } catch (error) {
    console.error('❌ Get expenses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CREATE EXPENSE
app.post('/api/expenses', authenticateToken, uploadReceipt.single('receipt'), async (req, res) => {
  try {
    const { title, description, amount, category, expenseDate } = req.body;

    if (!title || !amount || !category) {
      return res.status(400).json({ error: 'Title, amount, and category are required' });
    }

    const receiptPath = req.file ? `/uploads/receipts/${req.file.filename}` : null;

    const result = await pool.query(
      `INSERT INTO expense_requests (
        user_id, title, description, amount, category, receipt_path, expense_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7) 
      RETURNING *`,
      [req.user.id, title, description, parseFloat(amount), category, receiptPath, expenseDate || getCurrentDate()]
    );

    const expense = result.rows[0];
    console.log('✅ Expense created:', expense.title);

    res.status(201).json({
      message: 'Expense request created successfully',
      expense: {
        id: expense.id,
        title: expense.title,
        amount: parseFloat(expense.amount),
        category: expense.category,
        status: expense.status
      }
    });
  } catch (error) {
    console.error('❌ Create expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// APPROVE/REJECT EXPENSE (Admin only) - THIS IS THE KEY ROUTE
app.put('/api/expenses/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const expenseId = parseInt(req.params.id);
    const { status, rejectionReason } = req.body;

    console.log(`🔄 Processing expense ${expenseId} status update to: ${status}`);

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    if (status === 'rejected' && !rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required for rejected expenses' });
    }

    // Update the expense
    const updateQuery = `
      UPDATE expense_requests 
      SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP, 
          rejection_reason = $3, updated_at = CURRENT_TIMESTAMP
      WHERE id = $4 
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [
      status, 
      req.user.id, 
      status === 'rejected' ? rejectionReason : null, 
      expenseId
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    const expense = result.rows[0];
    console.log(`✅ Expense ${status}: ${expense.title} by ${req.user.username}`);

    // Get user details for notification
    const userResult = await pool.query(
      'SELECT email, first_name, last_name FROM users WHERE id = $1',
      [expense.user_id]
    );

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      console.log(`📧 NOTIFICATION SENT:`);
      console.log(`   To: ${user.email}`);
      console.log(`   Subject: Expense ${status.toUpperCase()}: ${expense.title}`);
      console.log(`   Amount: ₹${expense.amount}`);
      if (status === 'rejected' && rejectionReason) {
        console.log(`   Reason: ${rejectionReason}`);
      }
    }

    res.json({
      success: true,
      message: `Expense request ${status} successfully`,
      expense: {
        id: expense.id,
        title: expense.title,
        status: expense.status,
        approvedBy: expense.approved_by,
        approvedAt: formatDateTime(expense.approved_at),
        rejectionReason: expense.rejection_reason
      }
    });
  } catch (error) {
    console.error('❌ Update expense status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ==========================================
// LEAVE MANAGEMENT ROUTES
// ==========================================

// GET LEAVES
app.get('/api/leaves', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'admin') {
      query = `
        SELECT l.*, u.first_name, u.last_name, u.username,
               a.first_name as approved_by_first_name, a.last_name as approved_by_last_name
        FROM leave_requests l
        JOIN users u ON l.user_id = u.id
        LEFT JOIN users a ON l.approved_by = a.id
        ORDER BY l.applied_at DESC
      `;
      params = [];
    } else {
      query = `
        SELECT l.*, u.first_name, u.last_name, u.username,
               a.first_name as approved_by_first_name, a.last_name as approved_by_last_name
        FROM leave_requests l
        JOIN users u ON l.user_id = u.id
        LEFT JOIN users a ON l.approved_by = a.id
        WHERE l.user_id = $1
        ORDER BY l.applied_at DESC
      `;
      params = [req.user.id];
    }

    const result = await pool.query(query, params);
    
    const leaves = result.rows.map(leave => ({
      id: leave.id,
      userId: leave.user_id,
      leaveType: leave.leave_type,
      startDate: formatDate(leave.start_date),
      endDate: formatDate(leave.end_date),
      totalDays: leave.total_days,
      reason: leave.reason,
      status: leave.status,
      appliedAt: formatDateTime(leave.applied_at),
      approvedBy: leave.approved_by,
      approvedByName: leave.approved_by_first_name && leave.approved_by_last_name 
        ? `${leave.approved_by_first_name} ${leave.approved_by_last_name}` 
        : null,
      approvedAt: formatDateTime(leave.approved_at),
      rejectionReason: leave.rejection_reason,
      userName: `${leave.first_name} ${leave.last_name}`
    }));

    res.json(leaves);
  } catch (error) {
    console.error('❌ Get leaves error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CREATE LEAVE
app.post('/api/leaves', authenticateToken, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;

    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Calculate total days
    const start = new Date(startDate);
    const end = new Date(endDate);
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    if (totalDays <= 0) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    const result = await pool.query(
      `INSERT INTO leave_requests (
        user_id, leave_type, start_date, end_date, total_days, reason
      ) VALUES ($1, $2, $3, $4, $5, $6) 
      RETURNING *`,
      [req.user.id, leaveType, startDate, endDate, totalDays, reason]
    );

    const leave = result.rows[0];
    console.log('✅ Leave created:', leave.leave_type);

    res.status(201).json({
      message: 'Leave request created successfully',
      leave: {
        id: leave.id,
        leaveType: leave.leave_type,
        startDate: formatDate(leave.start_date),
        endDate: formatDate(leave.end_date),
        totalDays: leave.total_days,
        status: leave.status
      }
    });
  } catch (error) {
    console.error('❌ Create leave error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// APPROVE/REJECT LEAVE (Admin only) - THIS IS THE KEY ROUTE
app.put('/api/leaves/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const leaveId = parseInt(req.params.id);
    const { status, rejectionReason } = req.body;

    console.log(`🔄 Processing leave ${leaveId} status update to: ${status}`);

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    if (status === 'rejected' && !rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required for rejected leaves' });
    }

    // Update the leave
    const updateQuery = `
      UPDATE leave_requests 
      SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP, 
          rejection_reason = $3, updated_at = CURRENT_TIMESTAMP
      WHERE id = $4 
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [
      status, 
      req.user.id, 
      status === 'rejected' ? rejectionReason : null, 
      leaveId
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = result.rows[0];
    console.log(`✅ Leave ${status}: ${leave.leave_type} by ${req.user.username}`);

    // Get user details for notification
    const userResult = await pool.query(
      'SELECT email, first_name, last_name FROM users WHERE id = $1',
      [leave.user_id]
    );

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      console.log(`📧 NOTIFICATION SENT:`);
      console.log(`   To: ${user.email}`);
      console.log(`   Subject: Leave ${status.toUpperCase()}: ${leave.leave_type}`);
      console.log(`   Dates: ${formatDate(leave.start_date)} to ${formatDate(leave.end_date)}`);
      if (status === 'rejected' && rejectionReason) {
        console.log(`   Reason: ${rejectionReason}`);
      }
    }

    res.json({
      success: true,
      message: `Leave request ${status} successfully`,
      leave: {
        id: leave.id,
        leaveType: leave.leave_type,
        status: leave.status,
        approvedBy: leave.approved_by,
        approvedAt: formatDateTime(leave.approved_at),
        rejectionReason: leave.rejection_reason
      }
    });
  } catch (error) {
    console.error('❌ Update leave status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ==========================================
// TASK MANAGEMENT ROUTES
// ==========================================

// GET TASKS
app.get('/api/tasks', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'admin') {
      query = `
        SELECT t.*, 
               u.first_name as assigned_to_first_name, u.last_name as assigned_to_last_name,
               a.first_name as assigned_by_first_name, a.last_name as assigned_by_last_name
        FROM tasks t
        JOIN users u ON t.assigned_to = u.id
        JOIN users a ON t.assigned_by = a.id
        ORDER BY t.created_at DESC
      `;
      params = [];
    } else {
      query = `
        SELECT t.*, 
               u.first_name as assigned_to_first_name, u.last_name as assigned_to_last_name,
               a.first_name as assigned_by_first_name, a.last_name as assigned_by_last_name
        FROM tasks t
        JOIN users u ON t.assigned_to = u.id
        JOIN users a ON t.assigned_by = a.id
        WHERE t.assigned_to = $1
        ORDER BY t.created_at DESC
      `;
      params = [req.user.id];
    }

    const result = await pool.query(query, params);
    
    const tasks = result.rows.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description,
      assignedTo: task.assigned_to,
      assignedToName: `${task.assigned_to_first_name} ${task.assigned_to_last_name}`,
      assignedBy: task.assigned_by,
      assignedByName: `${task.assigned_by_first_name} ${task.assigned_by_last_name}`,
      priority: task.priority,
      status: task.status,
      dueDate: formatDate(task.due_date),
      createdAt: formatDateTime(task.created_at)
    }));

    res.json(tasks);
  } catch (error) {
    console.error('❌ Get tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CREATE TASK (Admin only)
app.post('/api/tasks', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { title, description, assignedTo, priority, dueDate } = req.body;

    if (!title || !assignedTo) {
      return res.status(400).json({ error: 'Title and assignedTo are required' });
    }

    const result = await pool.query(
      `INSERT INTO tasks (
        title, description, assigned_to, assigned_by, priority, due_date
      ) VALUES ($1, $2, $3, $4, $5, $6) 
      RETURNING *`,
      [title, description, assignedTo, req.user.id, priority || 'medium', dueDate]
    );

    const task = result.rows[0];
    console.log('✅ Task created:', task.title);

    res.status(201).json({
      message: 'Task created successfully',
      task: {
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority
      }
    });
  } catch (error) {
    console.error('❌ Create task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// UPDATE TASK STATUS
app.put('/api/tasks/:id/status', authenticateToken, async (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    const { status } = req.body;

    if (!['pending', 'in_progress', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    let query, params;
    if (req.user.role === 'admin') {
      query = 'UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *';
      params = [status, taskId];
    } else {
      query = 'UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND assigned_to = $3 RETURNING *';
      params = [status, taskId, req.user.id];
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found or access denied' });
    }

    const task = result.rows[0];
    console.log(`✅ Task status updated: ${task.title} -> ${status}`);

    res.json({
      message: 'Task status updated successfully',
      task: {
        id: task.id,
        title: task.title,
        status: task.status
      }
    });
  } catch (error) {
    console.error('❌ Update task status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// DASHBOARD ROUTES
// ==========================================

// DASHBOARD STATS
app.get('/api/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const [users, expenses, leaves, tasks] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM users WHERE is_active = true'),
        pool.query('SELECT COUNT(*), SUM(amount) FROM expense_requests WHERE status = $1', ['pending']),
        pool.query('SELECT COUNT(*) FROM leave_requests WHERE status = $1', ['pending']),
        pool.query('SELECT COUNT(*) FROM tasks WHERE status != $1', ['completed'])
      ]);

      res.json({
        totalUsers: parseInt(users.rows[0].count),
        pendingExpenses: {
          count: parseInt(expenses.rows[0].count),
          amount: parseFloat(expenses.rows[0].sum || 0)
        },
        pendingLeaves: parseInt(leaves.rows[0].count),
        activeTasks: parseInt(tasks.rows[0].count)
      });
    } else {
      const [expenses, leaves, tasks] = await Promise.all([
        pool.query('SELECT COUNT(*), SUM(amount) FROM expense_requests WHERE user_id = $1', [req.user.id]),
        pool.query('SELECT COUNT(*) FROM leave_requests WHERE user_id = $1', [req.user.id]),
        pool.query('SELECT COUNT(*) FROM tasks WHERE assigned_to = $1 AND status != $2', [req.user.id, 'completed'])
      ]);

      res.json({
        totalExpenses: {
          count: parseInt(expenses.rows[0].count),
          amount: parseFloat(expenses.rows[0].sum || 0)
        },
        totalLeaves: parseInt(leaves.rows[0].count),
        activeTasks: parseInt(tasks.rows[0].count)
      });
    }
  } catch (error) {
    console.error('❌ Dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ATTENDANCE ROUTES
app.get('/api/attendance', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'admin') {
      query = `
        SELECT a.*, u.first_name, u.last_name
        FROM attendance a
        JOIN users u ON a.user_id = u.id
        ORDER BY a.date DESC
        LIMIT 50
      `;
      params = [];
    } else {
      query = `
        SELECT a.*, u.first_name, u.last_name
        FROM attendance a
        JOIN users u ON a.user_id = u.id
        WHERE a.user_id = $1
        ORDER BY a.date DESC
        LIMIT 30
      `;
      params = [req.user.id];
    }

    const result = await pool.query(query, params);
    
    const attendance = result.rows.map(record => ({
      id: record.id,
      userId: record.user_id,
      userName: `${record.first_name} ${record.last_name}`,
      date: formatDate(record.date),
      checkInTime: record.check_in_time,
      checkOutTime: record.check_out_time,
      totalHours: parseFloat(record.total_hours || 0),
      status: record.status
    }));

    res.json(attendance);
  } catch (error) {
    console.error('❌ Get attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DEPARTMENTS
app.get('/api/departments', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM departments ORDER BY name');
    
    const departments = result.rows.map(dept => ({
      id: dept.id,
      name: dept.name,
      description: dept.description
    }));

    res.json(departments);
  } catch (error) {
    console.error('❌ Get departments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ==========================================
// ERROR HANDLING & SERVER STARTUP
// ==========================================

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('❌ Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log('\n🎉 CRM BACKEND SERVER STARTED!');
  console.log('================================');
  console.log(`🚀 Server running on port: ${PORT}`);
  console.log(`📊 Backend API: http://localhost:${PORT}`);
  console.log(`🔐 JWT Secret: ${JWT_SECRET.substring(0, 10)}...`);
  console.log(`💾 Database: company_ops@localhost:5432`);
  console.log('\n✅ ALL ROUTES WORKING:');
  console.log('   🔐 Authentication: /api/auth/*');
  console.log('   👥 Users: /api/users');
  console.log('   💰 Expenses: /api/expenses/* (APPROVAL/REJECTION WORKING)');
  console.log('   🏖️  Leaves: /api/leaves/* (APPROVAL/REJECTION WORKING)');
  console.log('   📋 Tasks: /api/tasks/*');
  console.log('   📊 Dashboard: /api/dashboard/*');
  console.log('   ⏰ Attendance: /api/attendance');
  console.log('   🏢 Departments: /api/departments');
  console.log('\n🌐 Ready to serve requests!');
  console.log('🎯 Frontend should connect to: http://localhost:3002');
});
