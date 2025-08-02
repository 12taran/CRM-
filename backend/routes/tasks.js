const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all tasks (Admin sees all, users see assigned tasks)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, priority, projectId, assignedTo } = req.query;
    
    let query = `
      SELECT t.*, 
             p.name as project_name,
             assigned_user.first_name || ' ' || assigned_user.last_name as assigned_to_name,
             assigned_user.username as assigned_to_username,
             creator.first_name || ' ' || creator.last_name as assigned_by_name
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      LEFT JOIN users assigned_user ON t.assigned_to = assigned_user.id
      LEFT JOIN users creator ON t.assigned_by = creator.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    // If not admin, only show tasks assigned to the user
    if (req.user.role !== 'admin') {
      paramCount++;
      query += ` AND t.assigned_to = $${paramCount}`;
      params.push(req.user.id);
    }

    // Add filters
    if (status) {
      paramCount++;
      query += ` AND t.status = $${paramCount}`;
      params.push(status);
    }

    if (priority) {
      paramCount++;
      query += ` AND t.priority = $${paramCount}`;
      params.push(priority);
    }

    if (projectId) {
      paramCount++;
      query += ` AND t.project_id = $${paramCount}`;
      params.push(projectId);
    }

    if (assignedTo && req.user.role === 'admin') {
      paramCount++;
      query += ` AND t.assigned_to = $${paramCount}`;
      params.push(assignedTo);
    }

    query += ' ORDER BY t.created_at DESC';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single task
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    let query = `
      SELECT t.*, 
             p.name as project_name,
             assigned_user.first_name || ' ' || assigned_user.last_name as assigned_to_name,
             assigned_user.username as assigned_to_username,
             creator.first_name || ' ' || creator.last_name as assigned_by_name
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      LEFT JOIN users assigned_user ON t.assigned_to = assigned_user.id
      LEFT JOIN users creator ON t.assigned_by = creator.id
      WHERE t.id = $1
    `;

    const params = [id];

    // If not admin, only allow access to assigned tasks
    if (req.user.role !== 'admin') {
      query += ' AND t.assigned_to = $2';
      params.push(req.user.id);
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Get task updates
    const updatesResult = await pool.query(
      `SELECT tu.*, u.first_name || ' ' || u.last_name as user_name
       FROM task_updates tu
       JOIN users u ON tu.user_id = u.id
       WHERE tu.task_id = $1
       ORDER BY tu.created_at DESC`,
      [id]
    );

    const task = result.rows[0];
    task.updates = updatesResult.rows;

    res.json(task);
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new task (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { title, description, priority = 'medium', assignedTo, projectId, dueDate } = req.body;

    if (!title || !assignedTo) {
      return res.status(400).json({ error: 'Title and assigned user are required' });
    }

    // Verify assigned user exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1 AND is_active = true', [assignedTo]);
    if (userCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Assigned user not found or inactive' });
    }

    // Verify project exists if provided
    if (projectId) {
      const projectCheck = await pool.query('SELECT id FROM projects WHERE id = $1', [projectId]);
      if (projectCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Project not found' });
      }
    }

    const result = await pool.query(
      `INSERT INTO tasks (title, description, priority, assigned_to, assigned_by, project_id, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [title, description, priority, assignedTo, req.user.id, projectId, dueDate]
    );

    // Add initial task update
    await pool.query(
      'INSERT INTO task_updates (task_id, user_id, status, comment) VALUES ($1, $2, $3, $4)',
      [result.rows[0].id, req.user.id, 'pending', 'Task created and assigned']
    );

    res.status(201).json({
      message: 'Task created successfully',
      task: result.rows[0]
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task (Admin can update all fields, users can only update status and add comments)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, priority, assignedTo, projectId, dueDate, status, comment } = req.body;

    // Check if task exists
    let checkQuery = 'SELECT * FROM tasks WHERE id = $1';
    const checkParams = [id];

    if (req.user.role !== 'admin') {
      checkQuery += ' AND assigned_to = $2';
      checkParams.push(req.user.id);
    }

    const existingTask = await pool.query(checkQuery, checkParams);

    if (existingTask.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const task = existingTask.rows[0];

    if (req.user.role === 'admin') {
      // Admin can update all fields
      const result = await pool.query(
        `UPDATE tasks 
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             priority = COALESCE($3, priority),
             assigned_to = COALESCE($4, assigned_to),
             project_id = COALESCE($5, project_id),
             due_date = COALESCE($6, due_date),
             status = COALESCE($7, status),
             completed_at = CASE WHEN $7 = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $8
         RETURNING *`,
        [title, description, priority, assignedTo, projectId, dueDate, status, id]
      );

      // Add update record if status changed or comment provided
      if (status && status !== task.status) {
        await pool.query(
          'INSERT INTO task_updates (task_id, user_id, status, comment) VALUES ($1, $2, $3, $4)',
          [id, req.user.id, status, comment || `Status changed to ${status}`]
        );
      } else if (comment) {
        await pool.query(
          'INSERT INTO task_updates (task_id, user_id, status, comment) VALUES ($1, $2, $3, $4)',
          [id, req.user.id, task.status, comment]
        );
      }

      res.json({
        message: 'Task updated successfully',
        task: result.rows[0]
      });
    } else {
      // Users can only update status and add comments
      if (!status && !comment) {
        return res.status(400).json({ error: 'Status or comment is required' });
      }

      let result;
      if (status) {
        result = await pool.query(
          `UPDATE tasks 
           SET status = $1,
               completed_at = CASE WHEN $1 = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2
           RETURNING *`,
          [status, id]
        );
      } else {
        result = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
      }

      // Add update record
      await pool.query(
        'INSERT INTO task_updates (task_id, user_id, status, comment) VALUES ($1, $2, $3, $4)',
        [id, req.user.id, status || task.status, comment || `Status updated to ${status}`]
      );

      res.json({
        message: 'Task updated successfully',
        task: result.rows[0]
      });
    }
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete task (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Delete task updates first (due to foreign key constraint)
    await pool.query('DELETE FROM task_updates WHERE task_id = $1', [id]);
    
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get task statistics
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT 
        COUNT(*) as total_tasks,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_tasks,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_tasks,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_tasks,
        COUNT(CASE WHEN priority = 'high' OR priority = 'urgent' THEN 1 END) as high_priority_tasks,
        COUNT(CASE WHEN due_date < CURRENT_DATE AND status != 'completed' THEN 1 END) as overdue_tasks
      FROM tasks
    `;

    const params = [];

    // If not admin, only show stats for assigned tasks
    if (req.user.role !== 'admin') {
      query += ' WHERE assigned_to = $1';
      params.push(req.user.id);
    }

    const stats = await pool.query(query, params);

    let priorityQuery = `
      SELECT priority, COUNT(*) as count
      FROM tasks
    `;

    if (req.user.role !== 'admin') {
      priorityQuery += ' WHERE assigned_to = $1';
    }

    priorityQuery += ' GROUP BY priority ORDER BY count DESC';

    const priorityStats = await pool.query(priorityQuery, params);

    res.json({
      summary: stats.rows[0],
      priorityBreakdown: priorityStats.rows
    });
  } catch (error) {
    console.error('Task stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
