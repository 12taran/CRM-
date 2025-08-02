const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get leave requests (Admin sees all, users see only their own)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { userId, status, leaveType, startDate, endDate } = req.query;
    
    let query = `
      SELECT lr.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.id
      LEFT JOIN users approver ON lr.approved_by = approver.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    // If not admin, only show user's own leave requests
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` AND lr.user_id = $${paramCount}`;
      params.push(req.user.id);
    } else if (userId) {
      paramCount++;
      query += ` AND lr.user_id = $${paramCount}`;
      params.push(userId);
    }

    // Add filters
    if (status) {
      paramCount++;
      query += ` AND lr.status = $${paramCount}`;
      params.push(status);
    }

    if (leaveType) {
      paramCount++;
      query += ` AND lr.leave_type = $${paramCount}`;
      params.push(leaveType);
    }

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

    query += ' ORDER BY lr.applied_at DESC';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get leave requests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single leave request
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    let query = `
      SELECT lr.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username,
             approver.first_name || ' ' || approver.last_name as approved_by_name
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.id
      LEFT JOIN users approver ON lr.approved_by = approver.id
      WHERE lr.id = $1
    `;

    const params = [id];

    // If not admin, only allow access to own leave requests
    if (req.user.role !== 'admin') {
      query += ' AND lr.user_id = $2';
      params.push(req.user.id);
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new leave request
router.post('/', authenticateToken, async (req, res) => {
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
router.put('/:id', authenticateToken, async (req, res) => {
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
router.delete('/:id', authenticateToken, async (req, res) => {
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

// Approve leave request (Admin only)
router.put('/:id/approve', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE leave_requests 
       SET status = 'approved', approved_by = $1, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND status = 'pending'
       RETURNING *`,
      [req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending leave request not found' });
    }

    const leave = result.rows[0];

    // Mark attendance as leave for the approved dates
    const startDate = new Date(leave.start_date);
    const endDate = new Date(leave.end_date);
    
    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const dateStr = date.toISOString().split('T')[0];
      
      // Insert or update attendance record
      await pool.query(
        `INSERT INTO attendance (user_id, date, status) 
         VALUES ($1, $2, 'leave')
         ON CONFLICT (user_id, date) 
         DO UPDATE SET status = 'leave', updated_at = CURRENT_TIMESTAMP`,
        [leave.user_id, dateStr]
      );
    }

    res.json({
      message: 'Leave request approved successfully',
      leaveRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Approve leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject leave request (Admin only)
router.put('/:id/reject', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    const result = await pool.query(
      `UPDATE leave_requests 
       SET status = 'rejected', approved_by = $1, approved_at = CURRENT_TIMESTAMP, 
           rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND status = 'pending'
       RETURNING *`,
      [req.user.id, rejectionReason, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending leave request not found' });
    }

    res.json({
      message: 'Leave request rejected successfully',
      leaveRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Reject leave request error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leave balance for user
router.get('/balance/:userId?', authenticateToken, async (req, res) => {
  try {
    const userId = req.params.userId || req.user.id;

    // If not admin and trying to access another user's balance
    if (req.user.role !== 'admin' && parseInt(userId) !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const currentYear = new Date().getFullYear();

    // Get approved leave days for current year
    const leaveStats = await pool.query(
      `SELECT 
         leave_type,
         SUM(total_days) as used_days
       FROM leave_requests 
       WHERE user_id = $1 AND status = 'approved' 
       AND EXTRACT(YEAR FROM start_date) = $2
       GROUP BY leave_type`,
      [userId, currentYear]
    );

    // Define leave entitlements (this could be moved to a configuration table)
    const entitlements = {
      annual: 21,
      sick: 12,
      casual: 12,
      maternity: 180,
      paternity: 15,
      emergency: 5
    };

    const balance = {};
    Object.keys(entitlements).forEach(leaveType => {
      const used = leaveStats.rows.find(row => row.leave_type === leaveType)?.used_days || 0;
      balance[leaveType] = {
        entitled: entitlements[leaveType],
        used: parseInt(used),
        remaining: entitlements[leaveType] - parseInt(used)
      };
    });

    res.json({
      year: currentYear,
      balance
    });
  } catch (error) {
    console.error('Get leave balance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leave statistics
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    const { userId, year = new Date().getFullYear() } = req.query;
    
    let query = `
      SELECT 
        COUNT(*) as total_requests,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_requests,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_requests,
        SUM(CASE WHEN status = 'approved' THEN total_days ELSE 0 END) as total_approved_days
      FROM leave_requests
      WHERE EXTRACT(YEAR FROM start_date) = $1
    `;
    
    const params = [year];
    let paramCount = 1;

    // If not admin, only show user's own stats
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` AND user_id = $${paramCount}`;
      params.push(req.user.id);
    } else if (userId) {
      paramCount++;
      query += ` AND user_id = $${paramCount}`;
      params.push(userId);
    }

    const stats = await pool.query(query, params);

    // Get leave type breakdown
    let typeQuery = `
      SELECT leave_type, COUNT(*) as count, SUM(total_days) as total_days
      FROM leave_requests
      WHERE EXTRACT(YEAR FROM start_date) = $1 AND status = 'approved'
    `;

    const typeParams = [year];
    let typeParamCount = 1;

    if (req.user.role !== 'admin') {
      typeParamCount++;
      typeQuery += ` AND user_id = $${typeParamCount}`;
      typeParams.push(req.user.id);
    } else if (userId) {
      typeParamCount++;
      typeQuery += ` AND user_id = $${typeParamCount}`;
      typeParams.push(userId);
    }

    typeQuery += ' GROUP BY leave_type ORDER BY total_days DESC';

    const typeStats = await pool.query(typeQuery, typeParams);

    res.json({
      summary: stats.rows[0],
      leaveTypeBreakdown: typeStats.rows
    });
  } catch (error) {
    console.error('Leave stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
