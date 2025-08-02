const express = require('express');
const XLSX = require('xlsx');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Create reports directory if it doesn't exist
const reportsDir = path.join(__dirname, '../uploads/reports');
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

// Export expenses report
router.get('/expenses/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { format = 'csv', startDate, endDate, status } = req.query;

    let query = `
      SELECT 
        er.id,
        u.first_name || ' ' || u.last_name as user_name,
        er.title,
        er.description,
        er.amount,
        er.category,
        er.request_type,
        er.status,
        approver.first_name || ' ' || approver.last_name as approved_by,
        er.submitted_at,
        er.approved_at,
        er.rejection_reason
      FROM expense_requests er
      JOIN users u ON er.user_id = u.id
      LEFT JOIN users approver ON er.approved_by = approver.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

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

    if (status) {
      paramCount++;
      query += ` AND er.status = $${paramCount}`;
      params.push(status);
    }

    query += ' ORDER BY er.submitted_at DESC';

    const result = await pool.query(query, params);
    const data = result.rows;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `expenses-report-${timestamp}`;

    if (format === 'xlsx') {
      // Create Excel file
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Expenses');

      const filePath = path.join(reportsDir, `${filename}.xlsx`);
      XLSX.writeFile(workbook, filePath);

      res.download(filePath, `${filename}.xlsx`, (err) => {
        if (!err) {
          // Delete file after download
          fs.unlinkSync(filePath);
        }
      });
    } else {
      // Create CSV file
      const filePath = path.join(reportsDir, `${filename}.csv`);
      
      const csvWriter = createCsvWriter({
        path: filePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'user_name', title: 'User Name' },
          { id: 'title', title: 'Title' },
          { id: 'description', title: 'Description' },
          { id: 'amount', title: 'Amount' },
          { id: 'category', title: 'Category' },
          { id: 'request_type', title: 'Request Type' },
          { id: 'status', title: 'Status' },
          { id: 'approved_by', title: 'Approved By' },
          { id: 'submitted_at', title: 'Submitted At' },
          { id: 'approved_at', title: 'Approved At' },
          { id: 'rejection_reason', title: 'Rejection Reason' }
        ]
      });

      await csvWriter.writeRecords(data);

      res.download(filePath, `${filename}.csv`, (err) => {
        if (!err) {
          // Delete file after download
          fs.unlinkSync(filePath);
        }
      });
    }
  } catch (error) {
    console.error('Export expenses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export attendance report
router.get('/attendance/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { format = 'csv', startDate, endDate, userId } = req.query;

    let query = `
      SELECT 
        a.id,
        u.first_name || ' ' || u.last_name as user_name,
        u.username,
        d.name as department,
        a.date,
        a.check_in_time,
        a.check_out_time,
        a.total_hours,
        a.status,
        a.notes
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (startDate) {
      paramCount++;
      query += ` AND a.date >= $${paramCount}`;
      params.push(startDate);
    }

    if (endDate) {
      paramCount++;
      query += ` AND a.date <= $${paramCount}`;
      params.push(endDate);
    }

    if (userId) {
      paramCount++;
      query += ` AND a.user_id = $${paramCount}`;
      params.push(userId);
    }

    query += ' ORDER BY a.date DESC, u.first_name';

    const result = await pool.query(query, params);
    const data = result.rows;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `attendance-report-${timestamp}`;

    if (format === 'xlsx') {
      // Create Excel file
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');

      const filePath = path.join(reportsDir, `${filename}.xlsx`);
      XLSX.writeFile(workbook, filePath);

      res.download(filePath, `${filename}.xlsx`, (err) => {
        if (!err) {
          fs.unlinkSync(filePath);
        }
      });
    } else {
      // Create CSV file
      const filePath = path.join(reportsDir, `${filename}.csv`);
      
      const csvWriter = createCsvWriter({
        path: filePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'user_name', title: 'User Name' },
          { id: 'username', title: 'Username' },
          { id: 'department', title: 'Department' },
          { id: 'date', title: 'Date' },
          { id: 'check_in_time', title: 'Check In Time' },
          { id: 'check_out_time', title: 'Check Out Time' },
          { id: 'total_hours', title: 'Total Hours' },
          { id: 'status', title: 'Status' },
          { id: 'notes', title: 'Notes' }
        ]
      });

      await csvWriter.writeRecords(data);

      res.download(filePath, `${filename}.csv`, (err) => {
        if (!err) {
          fs.unlinkSync(filePath);
        }
      });
    }
  } catch (error) {
    console.error('Export attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export leaves report
router.get('/leaves/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { format = 'csv', startDate, endDate, status, userId } = req.query;

    let query = `
      SELECT 
        lr.id,
        u.first_name || ' ' || u.last_name as user_name,
        u.username,
        d.name as department,
        lr.leave_type,
        lr.start_date,
        lr.end_date,
        lr.total_days,
        lr.reason,
        lr.status,
        approver.first_name || ' ' || approver.last_name as approved_by,
        lr.applied_at,
        lr.approved_at,
        lr.rejection_reason
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN users approver ON lr.approved_by = approver.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (startDate) {
      paramCount++;
      query += ` AND lr.start_date >= $${paramCount}`;
      params.push(startDate);
    }

    if (endDate) {
      paramCount++;
      query += ` AND lr.end_date <= $${paramCount}`;
      params.push(endDate);
    }

    if (status) {
      paramCount++;
      query += ` AND lr.status = $${paramCount}`;
      params.push(status);
    }

    if (userId) {
      paramCount++;
      query += ` AND lr.user_id = $${paramCount}`;
      params.push(userId);
    }

    query += ' ORDER BY lr.applied_at DESC';

    const result = await pool.query(query, params);
    const data = result.rows;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `leaves-report-${timestamp}`;

    if (format === 'xlsx') {
      // Create Excel file
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Leaves');

      const filePath = path.join(reportsDir, `${filename}.xlsx`);
      XLSX.writeFile(workbook, filePath);

      res.download(filePath, `${filename}.xlsx`, (err) => {
        if (!err) {
          fs.unlinkSync(filePath);
        }
      });
    } else {
      // Create CSV file
      const filePath = path.join(reportsDir, `${filename}.csv`);
      
      const csvWriter = createCsvWriter({
        path: filePath,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'user_name', title: 'User Name' },
          { id: 'username', title: 'Username' },
          { id: 'department', title: 'Department' },
          { id: 'leave_type', title: 'Leave Type' },
          { id: 'start_date', title: 'Start Date' },
          { id: 'end_date', title: 'End Date' },
          { id: 'total_days', title: 'Total Days' },
          { id: 'reason', title: 'Reason' },
          { id: 'status', title: 'Status' },
          { id: 'approved_by', title: 'Approved By' },
          { id: 'applied_at', title: 'Applied At' },
          { id: 'approved_at', title: 'Approved At' },
          { id: 'rejection_reason', title: 'Rejection Reason' }
        ]
      });

      await csvWriter.writeRecords(data);

      res.download(filePath, `${filename}.csv`, (err) => {
        if (!err) {
          fs.unlinkSync(filePath);
        }
      });
    }
  } catch (error) {
    console.error('Export leaves error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard statistics
router.get('/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const userId = req.user.id;

    // Base stats for all users
    let stats = {};

    if (isAdmin) {
      // Admin sees all stats
      const [
        userStats,
        expenseStats,
        taskStats,
        attendanceStats,
        leaveStats
      ] = await Promise.all([
        pool.query(`
          SELECT 
            COUNT(*) as total_users,
            COUNT(CASE WHEN is_active = true THEN 1 END) as active_users
          FROM users
        `),
        pool.query(`
          SELECT 
            COUNT(*) as total_requests,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
            COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) as approved_amount
          FROM expense_requests
        `),
        pool.query(`
          SELECT 
            COUNT(*) as total_tasks,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_tasks,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks
          FROM tasks
        `),
        pool.query(`
          SELECT 
            COUNT(DISTINCT user_id) as users_present_today
          FROM attendance 
          WHERE date = CURRENT_DATE AND status = 'present'
        `),
        pool.query(`
          SELECT 
            COUNT(*) as total_requests,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests
          FROM leave_requests
        `)
      ]);

      stats = {
        users: userStats.rows[0],
        expenses: expenseStats.rows[0],
        tasks: taskStats.rows[0],
        attendance: attendanceStats.rows[0],
        leaves: leaveStats.rows[0]
      };
    } else {
      // Regular users see only their own stats
      const [
        expenseStats,
        taskStats,
        attendanceStats,
        leaveStats
      ] = await Promise.all([
        pool.query(`
          SELECT 
            COUNT(*) as total_requests,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
            COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) as approved_amount
          FROM expense_requests
          WHERE user_id = $1
        `, [userId]),
        pool.query(`
          SELECT 
            COUNT(*) as total_tasks,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_tasks,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks
          FROM tasks
          WHERE assigned_to = $1
        `, [userId]),
        pool.query(`
          SELECT 
            CASE WHEN check_in_time IS NOT NULL THEN 'present' ELSE 'absent' END as status,
            check_in_time,
            check_out_time,
            total_hours
          FROM attendance 
          WHERE user_id = $1 AND date = CURRENT_DATE
        `, [userId]),
        pool.query(`
          SELECT 
            COUNT(*) as total_requests,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
            COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_requests
          FROM leave_requests
          WHERE user_id = $1
        `, [userId])
      ]);

      stats = {
        expenses: expenseStats.rows[0],
        tasks: taskStats.rows[0],
        attendance: attendanceStats.rows[0] || { status: 'absent' },
        leaves: leaveStats.rows[0]
      };
    }

    res.json(stats);
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
