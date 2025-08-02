const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('./config/database');

const app = express();
const PORT = 3001;
const JWT_SECRET = 'your-secret-key-here';

// Create uploads directories
const uploadsDir = path.join(__dirname, 'uploads');
const avatarsDir = path.join(uploadsDir, 'avatars');
const receiptsDir = path.join(uploadsDir, 'receipts');

[uploadsDir, avatarsDir, receiptsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer for avatar uploads
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `avatar-${req.user.id}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG files are allowed for avatars'));
    }
  }
});

// Configure multer for receipt uploads
const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, receiptsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `receipt-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const receiptUpload = multer({
  storage: receiptStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
    }
  }
});

// Middleware
app.use(cors({
  origin: ['http://localhost:3002', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));

// Auth middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userResult = await pool.query(
      'SELECT id, username, email, first_name, last_name, role FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = userResult.rows[0];
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid token' });
  }
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Get current user profile
app.get('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role, 
              u.phone, u.address, u.date_of_birth, u.joining_date, u.salary, u.avatar_url,
              d.name as department_name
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
      role: user.role,
      phone: user.phone,
      address: user.address,
      dateOfBirth: user.date_of_birth,
      joiningDate: user.joining_date,
      salary: user.salary,
      avatarUrl: user.avatar_url,
      departmentName: user.department_name
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update profile
app.put('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, phone, address, dateOfBirth } = req.body;

    const result = await pool.query(
      `UPDATE users 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           phone = COALESCE($3, phone),
           address = COALESCE($4, address),
           date_of_birth = COALESCE($5, date_of_birth),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, username, email, first_name, last_name, phone, address, date_of_birth`,
      [firstName, lastName, phone, address, dateOfBirth, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      message: 'Profile updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload avatar
app.post('/api/auth/avatar', authenticateToken, avatarUpload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No avatar file provided' });
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    // Delete old avatar if exists
    const oldAvatar = await pool.query('SELECT avatar_url FROM users WHERE id = $1', [req.user.id]);
    if (oldAvatar.rows[0]?.avatar_url) {
      const oldPath = path.join(__dirname, oldAvatar.rows[0].avatar_url);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    // Update user with new avatar URL
    await pool.query(
      'UPDATE users SET avatar_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [avatarUrl, req.user.id]
    );

    res.json({
      message: 'Avatar uploaded successfully',
      avatarUrl: avatarUrl
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// Get all departments (public endpoint for registration)
app.get('/api/departments', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, description FROM departments ORDER BY name'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get departments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Register new user (Admin only for creating users, public for self-registration)
app.post('/api/auth/register', async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      firstName,
      lastName,
      role = 'user',
      departmentId,
      phone,
      salary,
      isAdminCreating = false
    } = req.body;

    // If admin is creating user, verify admin token
    if (isAdminCreating) {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      
      if (!token) {
        return res.status(401).json({ error: 'Admin access required' });
      }

      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const adminResult = await pool.query(
          'SELECT role FROM users WHERE id = $1',
          [decoded.userId]
        );

        if (adminResult.rows.length === 0 || adminResult.rows[0].role !== 'admin') {
          return res.status(403).json({ error: 'Admin access required' });
        }
      } catch (error) {
        return res.status(403).json({ error: 'Invalid admin token' });
      }
    }

    if (!username || !email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE username = $1 OR email = $2',
      [username, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Insert new user
    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, first_name, last_name, role, department_id, phone, salary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, username, email, first_name, last_name, role, department_id`,
      [username, email, passwordHash, firstName, lastName, role, departmentId, phone, salary]
    );

    const newUser = result.rows[0];

    res.status(201).json({
      message: 'User created successfully',
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        firstName: newUser.first_name,
        lastName: newUser.last_name,
        role: newUser.role,
        departmentId: newUser.department_id
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await pool.query(
      'SELECT id, username, email, password_hash, first_name, last_name, role FROM users WHERE username = $1',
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

    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create expense request (Users can create, Admin can see all)
app.post('/api/expenses', authenticateToken, receiptUpload.single('receipt'), async (req, res) => {
  try {
    const { title, description, amount, category, requestType = 'expense' } = req.body;

    if (!title || !amount || !category) {
      return res.status(400).json({ error: 'Title, amount, and category are required' });
    }

    const receiptPath = req.file ? `/uploads/receipts/${req.file.filename}` : null;

    const result = await pool.query(
      `INSERT INTO expense_requests (user_id, title, description, amount, category, request_type, receipt_path)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.user.id, title, description, parseFloat(amount), category, requestType, receiptPath]
    );

    res.status(201).json({
      message: 'Expense request submitted successfully',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update expense request (only pending requests by the user)
app.put('/api/expenses/:id', authenticateToken, receiptUpload.single('receipt'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, amount, category, requestType } = req.body;

    // Check if expense exists and belongs to user (or user is admin)
    let checkQuery = 'SELECT * FROM expense_requests WHERE id = $1';
    const checkParams = [id];

    if (req.user.role !== 'admin') {
      checkQuery += ' AND user_id = $2';
      checkParams.push(req.user.id);
    }

    const existingExpense = await pool.query(checkQuery, checkParams);

    if (existingExpense.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    const expense = existingExpense.rows[0];

    // Only allow updates to pending requests
    if (expense.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be updated' });
    }

    const receiptPath = req.file ? `/uploads/receipts/${req.file.filename}` : expense.receipt_path;

    const result = await pool.query(
      `UPDATE expense_requests 
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           amount = COALESCE($3, amount),
           category = COALESCE($4, category),
           request_type = COALESCE($5, request_type),
           receipt_path = COALESCE($6, receipt_path),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [title, description, amount ? parseFloat(amount) : null, category, requestType, receiptPath, id]
    );

    res.json({
      message: 'Expense request updated successfully',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('Update expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete expense request (only pending requests by the user)
app.delete('/api/expenses/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if expense exists and belongs to user (or user is admin)
    let checkQuery = 'SELECT * FROM expense_requests WHERE id = $1';
    const checkParams = [id];

    if (req.user.role !== 'admin') {
      checkQuery += ' AND user_id = $2';
      checkParams.push(req.user.id);
    }

    const existingExpense = await pool.query(checkQuery, checkParams);

    if (existingExpense.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    const expense = existingExpense.rows[0];

    // Only allow deletion of pending requests
    if (expense.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be deleted' });
    }

    // Delete the file if it exists
    if (expense.receipt_path) {
      const filePath = path.join(__dirname, expense.receipt_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await pool.query('DELETE FROM expense_requests WHERE id = $1', [id]);

    res.json({ message: 'Expense request deleted successfully' });
  } catch (error) {
    console.error('Delete expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// Get all expenses (Admin sees all, users see only their own)
app.get('/api/expenses', authenticateToken, async (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    
    let query = `
      SELECT er.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM expense_requests er
      JOIN users u ON er.user_id = u.id
      LEFT JOIN users approver ON er.approved_by = approver.id
    `;
    
    const params = [];
    let paramCount = 0;
    
    // RBAC: Users can only see their own expenses
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` WHERE er.user_id = $${paramCount}`;
      params.push(req.user.id);
    } else {
      query += ' WHERE 1=1';
    }
    
    // Add status filter
    if (status) {
      paramCount++;
      query += ` AND er.status = $${paramCount}`;
      params.push(status);
    }
    
    // Add date filters
    if (startDate) {
      paramCount++;
      query += ` AND DATE(er.submitted_at) >= $${paramCount}`;
      params.push(startDate);
    }
    
    if (endDate) {
      paramCount++;
      query += ` AND DATE(er.submitted_at) <= $${paramCount}`;
      params.push(endDate);
    }
    
    query += ' ORDER BY er.submitted_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Get expenses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve expense (Admin only)
app.put('/api/expenses/:id/approve', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    
    // First check if expense exists and is pending
    const checkResult = await pool.query(
      'SELECT * FROM expense_requests WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    const expense = checkResult.rows[0];
    
    if (expense.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be approved' });
    }

    // Update expense status
    const result = await pool.query(
      `UPDATE expense_requests 
       SET status = 'approved', 
           approved_by = $1, 
           approved_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [req.user.id, id]
    );

    // Get updated expense with user details
    const updatedExpense = await pool.query(
      `SELECT er.*, 
              u.first_name || ' ' || u.last_name as user_name,
              u.username,
              approver.first_name || ' ' || approver.last_name as approved_by_name
       FROM expense_requests er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN users approver ON er.approved_by = approver.id
       WHERE er.id = $1`,
      [id]
    );

    res.json({
      message: 'Expense approved successfully',
      expense: updatedExpense.rows[0]
    });
  } catch (error) {
    console.error('Approve expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject expense (Admin only)
app.put('/api/expenses/:id/reject', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason || rejectionReason.trim() === '') {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    // First check if expense exists and is pending
    const checkResult = await pool.query(
      'SELECT * FROM expense_requests WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    const expense = checkResult.rows[0];
    
    if (expense.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be rejected' });
    }

    // Update expense status
    const result = await pool.query(
      `UPDATE expense_requests 
       SET status = 'rejected', 
           approved_by = $1, 
           approved_at = CURRENT_TIMESTAMP,
           rejection_reason = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [req.user.id, rejectionReason.trim(), id]
    );

    // Get updated expense with user details
    const updatedExpense = await pool.query(
      `SELECT er.*, 
              u.first_name || ' ' || u.last_name as user_name,
              u.username,
              approver.first_name || ' ' || approver.last_name as approved_by_name
       FROM expense_requests er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN users approver ON er.approved_by = approver.id
       WHERE er.id = $1`,
      [id]
    );

    res.json({
      message: 'Expense rejected successfully',
      expense: updatedExpense.rows[0]
    });
  } catch (error) {
    console.error('Reject expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create leave request (Users can create, Admin can see all)
app.post('/api/leaves', authenticateToken, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;

    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'Leave type, start date, end date, and reason are required' });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (start < today) {
      return res.status(400).json({ error: 'Start date cannot be in the past' });
    }

    if (end < start) {
      return res.status(400).json({ error: 'End date cannot be before start date' });
    }

    // Calculate total days
    const timeDiff = end.getTime() - start.getTime();
    const totalDays = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;

    // Check for overlapping leave requests
    const overlapCheck = await pool.query(
      `SELECT id FROM leave_requests 
       WHERE user_id = $1 AND status = 'approved' 
       AND ((start_date <= $2 AND end_date >= $2) OR (start_date <= $3 AND end_date >= $3) 
            OR (start_date >= $2 AND end_date <= $3))`,
      [req.user.id, startDate, endDate]
    );

    if (overlapCheck.rows.length > 0) {
      return res.status(400).json({ error: 'You already have approved leave for overlapping dates' });
    }

    const result = await pool.query(
      `INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, total_days, reason)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.user.id, leaveType, startDate, endDate, totalDays, reason]
    );

    res.status(201).json({
      message: 'Leave request submitted successfully',
      leaveRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Create leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update leave request (only pending requests by the user)
app.put('/api/leaves/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { leaveType, startDate, endDate, reason } = req.body;

    // Check if leave request exists and belongs to user
    const existingLeave = await pool.query(
      'SELECT * FROM leave_requests WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (existingLeave.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = existingLeave.rows[0];

    // Only allow updates to pending requests
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending leave requests can be updated' });
    }

    // Validate dates if provided
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (start < today) {
        return res.status(400).json({ error: 'Start date cannot be in the past' });
      }

      if (end < start) {
        return res.status(400).json({ error: 'End date cannot be before start date' });
      }
    }

    // Calculate total days if dates are being updated
    let totalDays = leave.total_days;
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const timeDiff = end.getTime() - start.getTime();
      totalDays = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
    }

    const result = await pool.query(
      `UPDATE leave_requests 
       SET leave_type = COALESCE($1, leave_type),
           start_date = COALESCE($2, start_date),
           end_date = COALESCE($3, end_date),
           total_days = $4,
           reason = COALESCE($5, reason),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [leaveType, startDate, endDate, totalDays, reason, id]
    );

    res.json({
      message: 'Leave request updated successfully',
      leaveRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Update leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete leave request (only pending requests by the user)
app.delete('/api/leaves/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if leave request exists and belongs to user
    const existingLeave = await pool.query(
      'SELECT * FROM leave_requests WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (existingLeave.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = existingLeave.rows[0];

    // Only allow deletion of pending requests
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending leave requests can be deleted' });
    }

    await pool.query('DELETE FROM leave_requests WHERE id = $1', [id]);

    res.json({ message: 'Leave request deleted successfully' });
  } catch (error) {
    console.error('Delete leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// Get all leave requests (Admin sees all, users see only their own)
app.get('/api/leaves', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;
    
    let query = `
      SELECT lr.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.id
      LEFT JOIN users approver ON lr.approved_by = approver.id
    `;
    
    const params = [];
    let paramCount = 0;
    
    // RBAC: Users can only see their own leave requests
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` WHERE lr.user_id = $${paramCount}`;
      params.push(req.user.id);
    } else {
      query += ' WHERE 1=1';
    }
    
    // Add status filter
    if (status) {
      paramCount++;
      query += ` AND lr.status = $${paramCount}`;
      params.push(status);
    }
    
    query += ' ORDER BY lr.applied_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Get leaves error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve leave (Admin only)
app.put('/api/leaves/:id/approve', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    
    // First check if leave request exists and is pending
    const checkResult = await pool.query(
      'SELECT * FROM leave_requests WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = checkResult.rows[0];
    
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be approved' });
    }

    // Update leave status
    const result = await pool.query(
      `UPDATE leave_requests 
       SET status = 'approved', 
           approved_by = $1, 
           approved_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [req.user.id, id]
    );

    // Get updated leave with user details
    const updatedLeave = await pool.query(
      `SELECT lr.*, 
              u.first_name || ' ' || u.last_name as user_name,
              u.username,
              approver.first_name || ' ' || approver.last_name as approved_by_name
       FROM leave_requests lr
       JOIN users u ON lr.user_id = u.id
       LEFT JOIN users approver ON lr.approved_by = approver.id
       WHERE lr.id = $1`,
      [id]
    );

    res.json({
      message: 'Leave approved successfully',
      leave: updatedLeave.rows[0]
    });
  } catch (error) {
    console.error('Approve leave error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject leave (Admin only)
app.put('/api/leaves/:id/reject', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason || rejectionReason.trim() === '') {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    // First check if leave request exists and is pending
    const checkResult = await pool.query(
      'SELECT * FROM leave_requests WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = checkResult.rows[0];
    
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be rejected' });
    }

    // Update leave status
    const result = await pool.query(
      `UPDATE leave_requests 
       SET status = 'rejected', 
           approved_by = $1, 
           approved_at = CURRENT_TIMESTAMP,
           rejection_reason = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [req.user.id, rejectionReason.trim(), id]
    );

    // Get updated leave with user details
    const updatedLeave = await pool.query(
      `SELECT lr.*, 
              u.first_name || ' ' || u.last_name as user_name,
              u.username,
              approver.first_name || ' ' || approver.last_name as approved_by_name
       FROM leave_requests lr
       JOIN users u ON lr.user_id = u.id
       LEFT JOIN users approver ON lr.approved_by = approver.id
       WHERE lr.id = $1`,
      [id]
    );

    res.json({
      message: 'Leave rejected successfully',
      leave: updatedLeave.rows[0]
    });
  } catch (error) {
    console.error('Reject leave error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all users (Admin only)
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const result = await pool.query(`
      SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role, 
             u.phone, u.salary, u.is_active, u.joining_date,
             d.name as department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      ORDER BY u.first_name, u.last_name
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all tasks
app.get('/api/tasks', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;
    
    let query = `
      SELECT t.*, 
             assigned_user.first_name || ' ' || assigned_user.last_name as assigned_to_name,
             assigned_user.username as assigned_to_username,
             assigner.first_name || ' ' || assigner.last_name as assigned_by_name,
             assigner.username as assigned_by_username
      FROM tasks t
      LEFT JOIN users assigned_user ON t.assigned_to = assigned_user.id
      LEFT JOIN users assigner ON t.assigned_by = assigner.id
    `;
    
    const params = [];
    let paramCount = 0;
    
    // RBAC: Users can only see tasks assigned to them
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` WHERE t.assigned_to = $${paramCount}`;
      params.push(req.user.id);
    } else {
      query += ' WHERE 1=1';
    }
    
    // Add status filter
    if (status) {
      paramCount++;
      query += ` AND t.status = $${paramCount}`;
      params.push(status);
    }
    
    query += ' ORDER BY t.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create task (Admin only)
app.post('/api/tasks', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { title, description, priority, assignedTo, dueDate } = req.body;

    const result = await pool.query(
      `INSERT INTO tasks (title, description, priority, assigned_to, assigned_by, due_date)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [title, description, priority, assignedTo, req.user.id, dueDate]
    );

    res.status(201).json({ message: 'Task created successfully', task: result.rows[0] });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task (Users can update their assigned tasks, Admin can update any task)
app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, title, description, priority, dueDate } = req.body;

    // Check if task exists and user has permission to update it
    let checkQuery = 'SELECT * FROM tasks WHERE id = $1';
    const checkParams = [id];

    if (req.user.role !== 'admin') {
      checkQuery += ' AND assigned_to = $2';
      checkParams.push(req.user.id);
    }

    const existingTask = await pool.query(checkQuery, checkParams);

    if (existingTask.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found or access denied' });
    }

    // Build update query dynamically based on provided fields
    const updateFields = [];
    const updateValues = [];
    let paramCount = 1;

    if (status !== undefined) {
      updateFields.push(`status = $${paramCount}`);
      updateValues.push(status);
      paramCount++;
    }

    if (title !== undefined && req.user.role === 'admin') {
      updateFields.push(`title = $${paramCount}`);
      updateValues.push(title);
      paramCount++;
    }

    if (description !== undefined && req.user.role === 'admin') {
      updateFields.push(`description = $${paramCount}`);
      updateValues.push(description);
      paramCount++;
    }

    if (priority !== undefined && req.user.role === 'admin') {
      updateFields.push(`priority = $${paramCount}`);
      updateValues.push(priority);
      paramCount++;
    }

    if (dueDate !== undefined && req.user.role === 'admin') {
      updateFields.push(`due_date = $${paramCount}`);
      updateValues.push(dueDate);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    // Add completed_at timestamp if status is being set to completed
    if (status === 'completed') {
      updateFields.push(`completed_at = CURRENT_TIMESTAMP`);
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    updateValues.push(id);

    const updateQuery = `
      UPDATE tasks 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(updateQuery, updateValues);

    res.json({
      message: 'Task updated successfully',
      task: result.rows[0]
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Dashboard stats
app.get('/api/reports/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    const stats = {};

    if (req.user.role === 'admin') {
      // Admin stats
      const [userStats, expenseStats, taskStats, leaveStats] = await Promise.all([
        pool.query('SELECT COUNT(*) as total_users, COUNT(CASE WHEN is_active = true THEN 1 END) as active_users FROM users'),
        pool.query('SELECT COUNT(*) as total_requests, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_requests, COALESCE(SUM(CASE WHEN status = \'approved\' THEN amount ELSE 0 END), 0) as approved_amount FROM expense_requests'),
        pool.query('SELECT COUNT(*) as total_tasks, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_tasks, COUNT(CASE WHEN status = \'completed\' THEN 1 END) as completed_tasks FROM tasks'),
        pool.query('SELECT COUNT(*) as total_requests, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_requests FROM leave_requests')
      ]);

      stats.users = userStats.rows[0];
      stats.expenses = expenseStats.rows[0];
      stats.tasks = taskStats.rows[0];
      stats.leaves = leaveStats.rows[0];
    } else {
      // User stats
      const [expenseStats, taskStats, leaveStats] = await Promise.all([
        pool.query('SELECT COUNT(*) as total_requests, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_requests, COALESCE(SUM(CASE WHEN status = \'approved\' THEN amount ELSE 0 END), 0) as approved_amount FROM expense_requests WHERE user_id = $1', [req.user.id]),
        pool.query('SELECT COUNT(*) as total_tasks, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_tasks, COUNT(CASE WHEN status = \'completed\' THEN 1 END) as completed_tasks FROM tasks WHERE assigned_to = $1', [req.user.id]),
        pool.query('SELECT COUNT(*) as total_requests, COUNT(CASE WHEN status = \'pending\' THEN 1 END) as pending_requests FROM leave_requests WHERE user_id = $1', [req.user.id])
      ]);

      stats.expenses = expenseStats.rows[0];
      stats.tasks = taskStats.rows[0];
      stats.leaves = leaveStats.rows[0];
    }

    res.json(stats);
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Simple Backend running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
});

module.exports = app;
