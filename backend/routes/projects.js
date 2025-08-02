const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all projects
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, departmentId } = req.query;
    
    let query = `
      SELECT p.*, 
             d.name as department_name,
             creator.first_name || ' ' || creator.last_name as created_by_name,
             assigned.first_name || ' ' || assigned.last_name as assigned_to_name,
             COUNT(t.id) as task_count
      FROM projects p
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN users creator ON p.created_by = creator.id
      LEFT JOIN users assigned ON p.assigned_to = assigned.id
      LEFT JOIN tasks t ON p.id = t.project_id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    if (status) {
      paramCount++;
      query += ` AND p.status = $${paramCount}`;
      params.push(status);
    }

    if (departmentId) {
      paramCount++;
      query += ` AND p.department_id = $${paramCount}`;
      params.push(departmentId);
    }

    query += ' GROUP BY p.id, d.name, creator.first_name, creator.last_name, assigned.first_name, assigned.last_name ORDER BY p.created_at DESC';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single project
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT p.*, 
             d.name as department_name,
             creator.first_name || ' ' || creator.last_name as created_by_name,
             assigned.first_name || ' ' || assigned.last_name as assigned_to_name
       FROM projects p
       LEFT JOIN departments d ON p.department_id = d.id
       LEFT JOIN users creator ON p.created_by = creator.id
       LEFT JOIN users assigned ON p.assigned_to = assigned.id
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get project tasks
    const tasksResult = await pool.query(
      `SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
       FROM tasks t
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.project_id = $1
       ORDER BY t.created_at DESC`,
      [id]
    );

    const project = result.rows[0];
    project.tasks = tasksResult.rows;

    res.json(project);
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create project (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, description, startDate, endDate, budget, departmentId, assignedTo } = req.body;

    if (!name || !departmentId) {
      return res.status(400).json({ error: 'Project name and department are required' });
    }

    const result = await pool.query(
      `INSERT INTO projects (name, description, start_date, end_date, budget, department_id, created_by, assigned_to)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [name, description, startDate, endDate, budget, departmentId, req.user.id, assignedTo]
    );

    res.status(201).json({
      message: 'Project created successfully',
      project: result.rows[0]
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update project (Admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, startDate, endDate, budget, status, departmentId, assignedTo } = req.body;

    const result = await pool.query(
      `UPDATE projects 
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           budget = COALESCE($5, budget),
           status = COALESCE($6, status),
           department_id = COALESCE($7, department_id),
           assigned_to = COALESCE($8, assigned_to),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [name, description, startDate, endDate, budget, status, departmentId, assignedTo, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json({
      message: 'Project updated successfully',
      project: result.rows[0]
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete project (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if project has tasks
    const taskCheck = await pool.query('SELECT COUNT(*) FROM tasks WHERE project_id = $1', [id]);
    if (parseInt(taskCheck.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete project with existing tasks' });
    }

    const result = await pool.query('DELETE FROM projects WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
