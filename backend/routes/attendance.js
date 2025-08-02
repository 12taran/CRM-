const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get attendance records (Admin sees all, users see only their own)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { userId, startDate, endDate, status } = req.query;
    
    let query = `
      SELECT a.*, 
             u.first_name || ' ' || u.last_name as user_name,
             u.username
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    // If not admin, only show user's own attendance
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` AND a.user_id = $${paramCount}`;
      params.push(req.user.id);
    } else if (userId) {
      paramCount++;
      query += ` AND a.user_id = $${paramCount}`;
      params.push(userId);
    }

    // Add date filters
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

    if (status) {
      paramCount++;
      query += ` AND a.status = $${paramCount}`;
      params.push(status);
    }

    query += ' ORDER BY a.date DESC, a.user_id';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get today's attendance for current user
router.get('/today', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const result = await pool.query(
      'SELECT * FROM attendance WHERE user_id = $1 AND date = $2',
      [req.user.id, today]
    );

    if (result.rows.length === 0) {
      return res.json({ 
        date: today,
        status: 'not_marked',
        check_in_time: null,
        check_out_time: null,
        total_hours: 0
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get today attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check in
router.post('/check-in', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    // Check if already checked in today
    const existingAttendance = await pool.query(
      'SELECT * FROM attendance WHERE user_id = $1 AND date = $2',
      [req.user.id, today]
    );

    if (existingAttendance.rows.length > 0) {
      const attendance = existingAttendance.rows[0];
      if (attendance.check_in_time) {
        return res.status(400).json({ error: 'Already checked in today' });
      }
    }

    // Check if it's a holiday
    const holidayCheck = await pool.query(
      'SELECT * FROM holidays WHERE date = $1',
      [today]
    );

    let status = 'present';
    if (holidayCheck.rows.length > 0) {
      status = 'holiday';
    }

    let result;
    if (existingAttendance.rows.length > 0) {
      // Update existing record
      result = await pool.query(
        `UPDATE attendance 
         SET check_in_time = $1, status = $2, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $3 AND date = $4
         RETURNING *`,
        [now, status, req.user.id, today]
      );
    } else {
      // Create new record
      result = await pool.query(
        `INSERT INTO attendance (user_id, date, check_in_time, status)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [req.user.id, today, now, status]
      );
    }

    res.json({
      message: 'Checked in successfully',
      attendance: result.rows[0]
    });
  } catch (error) {
    console.error('Check in error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check out
router.post('/check-out', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    // Get today's attendance
    const attendanceResult = await pool.query(
      'SELECT * FROM attendance WHERE user_id = $1 AND date = $2',
      [req.user.id, today]
    );

    if (attendanceResult.rows.length === 0 || !attendanceResult.rows[0].check_in_time) {
      return res.status(400).json({ error: 'Must check in first' });
    }

    const attendance = attendanceResult.rows[0];

    if (attendance.check_out_time) {
      return res.status(400).json({ error: 'Already checked out today' });
    }

    // Calculate total hours
    const checkInTime = new Date(attendance.check_in_time);
    const totalMilliseconds = now - checkInTime;
    const totalHours = Math.round((totalMilliseconds / (1000 * 60 * 60)) * 100) / 100;

    const result = await pool.query(
      `UPDATE attendance 
       SET check_out_time = $1, total_hours = $2, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $3 AND date = $4
       RETURNING *`,
      [now, totalHours, req.user.id, today]
    );

    res.json({
      message: 'Checked out successfully',
      attendance: result.rows[0]
    });
  } catch (error) {
    console.error('Check out error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark attendance manually (Admin only)
router.post('/mark', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId, date, checkInTime, checkOutTime, status, notes } = req.body;

    if (!userId || !date || !status) {
      return res.status(400).json({ error: 'User ID, date, and status are required' });
    }

    // Verify user exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      return res.status(400).json({ error: 'User not found' });
    }

    // Calculate total hours if both check-in and check-out times are provided
    let totalHours = 0;
    if (checkInTime && checkOutTime) {
      const checkIn = new Date(`${date}T${checkInTime}`);
      const checkOut = new Date(`${date}T${checkOutTime}`);
      const totalMilliseconds = checkOut - checkIn;
      totalHours = Math.round((totalMilliseconds / (1000 * 60 * 60)) * 100) / 100;
    }

    // Check if attendance already exists for this date
    const existingAttendance = await pool.query(
      'SELECT id FROM attendance WHERE user_id = $1 AND date = $2',
      [userId, date]
    );

    let result;
    if (existingAttendance.rows.length > 0) {
      // Update existing record
      result = await pool.query(
        `UPDATE attendance 
         SET check_in_time = $1, check_out_time = $2, total_hours = $3, 
             status = $4, notes = $5, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $6 AND date = $7
         RETURNING *`,
        [
          checkInTime ? `${date}T${checkInTime}` : null,
          checkOutTime ? `${date}T${checkOutTime}` : null,
          totalHours,
          status,
          notes,
          userId,
          date
        ]
      );
    } else {
      // Create new record
      result = await pool.query(
        `INSERT INTO attendance (user_id, date, check_in_time, check_out_time, total_hours, status, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          userId,
          date,
          checkInTime ? `${date}T${checkInTime}` : null,
          checkOutTime ? `${date}T${checkOutTime}` : null,
          totalHours,
          status,
          notes
        ]
      );
    }

    res.json({
      message: 'Attendance marked successfully',
      attendance: result.rows[0]
    });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get attendance statistics
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    const { userId, month, year } = req.query;
    
    let query = `
      SELECT 
        COUNT(*) as total_days,
        COUNT(CASE WHEN status = 'present' THEN 1 END) as present_days,
        COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_days,
        COUNT(CASE WHEN status = 'half_day' THEN 1 END) as half_days,
        COUNT(CASE WHEN status = 'holiday' THEN 1 END) as holiday_days,
        COUNT(CASE WHEN status = 'leave' THEN 1 END) as leave_days,
        COALESCE(AVG(total_hours), 0) as avg_hours_per_day,
        COALESCE(SUM(total_hours), 0) as total_hours
      FROM attendance
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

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

    // Add month/year filters
    if (month && year) {
      paramCount++;
      query += ` AND EXTRACT(MONTH FROM date) = $${paramCount}`;
      params.push(month);
      
      paramCount++;
      query += ` AND EXTRACT(YEAR FROM date) = $${paramCount}`;
      params.push(year);
    }

    const stats = await pool.query(query, params);

    // Get daily attendance for the month (if month/year specified)
    let dailyStats = [];
    if (month && year) {
      let dailyQuery = `
        SELECT date, status, total_hours
        FROM attendance
        WHERE EXTRACT(MONTH FROM date) = $1 AND EXTRACT(YEAR FROM date) = $2
      `;
      
      const dailyParams = [month, year];
      
      if (req.user.role !== 'admin') {
        dailyQuery += ' AND user_id = $3';
        dailyParams.push(req.user.id);
      } else if (userId) {
        dailyQuery += ' AND user_id = $3';
        dailyParams.push(userId);
      }
      
      dailyQuery += ' ORDER BY date';
      
      const dailyResult = await pool.query(dailyQuery, dailyParams);
      dailyStats = dailyResult.rows;
    }

    res.json({
      summary: stats.rows[0],
      dailyAttendance: dailyStats
    });
  } catch (error) {
    console.error('Attendance stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
