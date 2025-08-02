const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads/receipts'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'receipt-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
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

// Create uploads/receipts directory if it doesn't exist
const fs = require('fs');
const receiptsDir = path.join(__dirname, '../uploads/receipts');
if (!fs.existsSync(receiptsDir)) {
  fs.mkdirSync(receiptsDir, { recursive: true });
}

// Get all expense requests (Admin sees all, users see only their own)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, category, startDate, endDate } = req.query;
    
    let query = `
      SELECT er.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM expense_requests er
      JOIN users u ON er.user_id = u.id
      LEFT JOIN users approver ON er.approved_by = approver.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    // If not admin, only show user's own requests
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` AND er.user_id = $${paramCount}`;
      params.push(req.user.id);
    }

    // Add filters
    if (status) {
      paramCount++;
      query += ` AND er.status = $${paramCount}`;
      params.push(status);
    }

    if (category) {
      paramCount++;
      query += ` AND er.category = $${paramCount}`;
      params.push(category);
    }

    if (startDate) {
      paramCount++;
      query += ` AND er.submitted_at >= $${paramCount}`;
      params.push(startDate);
    }

    if (endDate) {
      paramCount++;
      query += ` AND er.submitted_at <= $${paramCount}`;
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

// Get single expense request
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    let query = `
      SELECT er.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM expense_requests er
      JOIN users u ON er.user_id = u.id
      LEFT JOIN users approver ON er.approved_by = approver.id
      WHERE er.id = $1
    `;

    const params = [id];

    // If not admin, only allow access to own requests
    if (req.user.role !== 'admin') {
      query += ' AND er.user_id = $2';
      params.push(req.user.id);
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Expense request not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new expense request
router.post('/', authenticateToken, upload.single('receipt'), async (req, res) => {
  try {
    const { title, description, amount, category, requestType = 'expense' } = req.body;

    if (!title || !amount || !category) {
      return res.status(400).json({ error: 'Title, amount, and category are required' });
    }

    const receiptPath = req.file ? req.file.path : null;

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
router.put('/:id', authenticateToken, upload.single('receipt'), async (req, res) => {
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

    const receiptPath = req.file ? req.file.path : expense.receipt_path;

    const result = await pool.query(
      `UPDATE expense_requests 
       SET title = $1, description = $2, amount = $3, category = $4, 
           request_type = $5, receipt_path = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [title, description, parseFloat(amount), category, requestType, receiptPath, id]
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
router.delete('/:id', authenticateToken, async (req, res) => {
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
    if (expense.receipt_path && fs.existsSync(expense.receipt_path)) {
      fs.unlinkSync(expense.receipt_path);
    }

    await pool.query('DELETE FROM expense_requests WHERE id = $1', [id]);

    res.json({ message: 'Expense request deleted successfully' });
  } catch (error) {
    console.error('Delete expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve expense request (Admin only)
router.put('/:id/approve', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE expense_requests 
       SET status = 'approved', approved_by = $1, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND status = 'pending'
       RETURNING *`,
      [req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending expense request not found' });
    }

    const expense = result.rows[0];

    // Send notification to user
    await createNotification(
      expense.user_id,
      'Expense Approved',
      `Your expense request "${expense.title}" for ₹${expense.amount} has been approved.`,
      'expense_approved',
      expense.id,
      'expense'
    );

    res.json({
      message: 'Expense request approved successfully',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('Approve expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject expense request (Admin only)
router.put('/:id/reject', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    const result = await pool.query(
      `UPDATE expense_requests 
       SET status = 'rejected', approved_by = $1, approved_at = CURRENT_TIMESTAMP, 
           rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND status = 'pending'
       RETURNING *`,
      [req.user.id, rejectionReason, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending expense request not found' });
    }

    const expense = result.rows[0];

    // Send notification to user
    await createNotification(
      expense.user_id,
      'Expense Rejected',
      `Your expense request "${expense.title}" for ₹${expense.amount} has been rejected. Reason: ${rejectionReason}`,
      'expense_rejected',
      expense.id,
      'expense'
    );

    res.json({
      message: 'Expense request rejected successfully',
      expense: result.rows[0]
    });
  } catch (error) {
    console.error('Reject expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get expense statistics (Admin only)
router.get('/stats/summary', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total_requests,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_requests,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_requests,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) as total_approved_amount,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) as pending_amount
      FROM expense_requests
    `);

    const categoryStats = await pool.query(`
      SELECT category, COUNT(*) as count, SUM(amount) as total_amount
      FROM expense_requests
      WHERE status = 'approved'
      GROUP BY category
      ORDER BY total_amount DESC
    `);

    res.json({
      summary: stats.rows[0],
      categoryBreakdown: categoryStats.rows
    });
  } catch (error) {
    console.error('Expense stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
