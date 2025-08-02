const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all holidays
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { year } = req.query;
    
    let query = `
      SELECT h.*, 
             u.first_name || ' ' || u.last_name as created_by_name
      FROM holidays h
      LEFT JOIN users u ON h.created_by = u.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    if (year) {
      paramCount++;
      query += ` AND EXTRACT(YEAR FROM h.date) = $${paramCount}`;
      params.push(year);
    }

    query += ' ORDER BY h.date';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get holidays error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single holiday
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT h.*, 
             u.first_name || ' ' || u.last_name as created_by_name
       FROM holidays h
       LEFT JOIN users u ON h.created_by = u.id
       WHERE h.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get holiday error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create holiday (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, date, isOptional = false, description } = req.body;

    if (!name || !date) {
      return res.status(400).json({ error: 'Holiday name and date are required' });
    }

    const result = await pool.query(
      `INSERT INTO holidays (name, date, is_optional, description, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, date, isOptional, description, req.user.id]
    );

    res.status(201).json({
      message: 'Holiday created successfully',
      holiday: result.rows[0]
    });
  } catch (error) {
    console.error('Create holiday error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update holiday (Admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, date, isOptional, description } = req.body;

    const result = await pool.query(
      `UPDATE holidays 
       SET name = COALESCE($1, name),
           date = COALESCE($2, date),
           is_optional = COALESCE($3, is_optional),
           description = COALESCE($4, description)
       WHERE id = $5
       RETURNING *`,
      [name, date, isOptional, description, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    res.json({
      message: 'Holiday updated successfully',
      holiday: result.rows[0]
    });
  } catch (error) {
    console.error('Update holiday error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete holiday (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query('DELETE FROM holidays WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    res.json({ message: 'Holiday deleted successfully' });
  } catch (error) {
    console.error('Delete holiday error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
