const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Configure multer for resume uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads/resumes'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'resume-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only PDF, DOC, and DOCX files are allowed'));
    }
  }
});

// Create uploads/resumes directory if it doesn't exist
const fs = require('fs');
const resumesDir = path.join(__dirname, '../uploads/resumes');
if (!fs.existsSync(resumesDir)) {
  fs.mkdirSync(resumesDir, { recursive: true });
}

// Get all recruitment applications (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { stage, department, position } = req.query;
    
    let query = `
      SELECT ra.*, 
             d.name as department_name,
             updater.first_name || ' ' || updater.last_name as updated_by_name
      FROM recruitment_applications ra
      LEFT JOIN departments d ON ra.department_id = d.id
      LEFT JOIN users updater ON ra.updated_by = updater.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;

    if (stage) {
      paramCount++;
      query += ` AND ra.current_stage = $${paramCount}`;
      params.push(stage);
    }

    if (department) {
      paramCount++;
      query += ` AND ra.department_id = $${paramCount}`;
      params.push(department);
    }

    if (position) {
      paramCount++;
      query += ` AND ra.position ILIKE $${paramCount}`;
      params.push(`%${position}%`);
    }

    query += ' ORDER BY ra.applied_at DESC';

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error) {
    console.error('Get recruitment applications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single recruitment application (Admin only)
router.get('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT ra.*, 
             d.name as department_name,
             updater.first_name || ' ' || updater.last_name as updated_by_name
       FROM recruitment_applications ra
       LEFT JOIN departments d ON ra.department_id = d.id
       LEFT JOIN users updater ON ra.updated_by = updater.id
       WHERE ra.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get recruitment application error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create recruitment application (Public endpoint)
router.post('/', upload.single('resume'), async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      position,
      departmentId,
      coverLetter,
      experienceYears,
      expectedSalary
    } = req.body;

    if (!firstName || !lastName || !email || !phone || !position || !departmentId) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    const resumePath = req.file ? req.file.path : null;

    const result = await pool.query(
      `INSERT INTO recruitment_applications 
       (first_name, last_name, email, phone, position, department_id, resume_path, 
        cover_letter, experience_years, expected_salary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [firstName, lastName, email, phone, position, departmentId, resumePath, 
       coverLetter, experienceYears, expectedSalary]
    );

    res.status(201).json({
      message: 'Application submitted successfully',
      application: result.rows[0]
    });
  } catch (error) {
    console.error('Create recruitment application error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update recruitment stage (Admin only)
router.put('/:id/stage', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { stage, notes } = req.body;

    if (!stage) {
      return res.status(400).json({ error: 'Stage is required' });
    }

    const validStages = ['applied', 'screening', 'interview_scheduled', 'interviewed', 'selected', 'rejected', 'hired'];
    if (!validStages.includes(stage)) {
      return res.status(400).json({ error: 'Invalid stage' });
    }

    const result = await pool.query(
      `UPDATE recruitment_applications 
       SET current_stage = $1, stage_notes = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [stage, notes, req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({
      message: 'Application stage updated successfully',
      application: result.rows[0]
    });
  } catch (error) {
    console.error('Update recruitment stage error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete recruitment application (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Get application to delete resume file
    const application = await pool.query('SELECT resume_path FROM recruitment_applications WHERE id = $1', [id]);
    
    if (application.rows.length === 0) {
      return res.status(404).json({ error: 'Application not found' });
    }

    // Delete the resume file if it exists
    if (application.rows[0].resume_path && fs.existsSync(application.rows[0].resume_path)) {
      fs.unlinkSync(application.rows[0].resume_path);
    }

    await pool.query('DELETE FROM recruitment_applications WHERE id = $1', [id]);

    res.json({ message: 'Application deleted successfully' });
  } catch (error) {
    console.error('Delete recruitment application error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get recruitment statistics (Admin only)
router.get('/stats/summary', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total_applications,
        COUNT(CASE WHEN current_stage = 'applied' THEN 1 END) as new_applications,
        COUNT(CASE WHEN current_stage = 'screening' THEN 1 END) as screening_applications,
        COUNT(CASE WHEN current_stage = 'interview_scheduled' THEN 1 END) as interview_scheduled,
        COUNT(CASE WHEN current_stage = 'interviewed' THEN 1 END) as interviewed,
        COUNT(CASE WHEN current_stage = 'selected' THEN 1 END) as selected,
        COUNT(CASE WHEN current_stage = 'rejected' THEN 1 END) as rejected,
        COUNT(CASE WHEN current_stage = 'hired' THEN 1 END) as hired
      FROM recruitment_applications
    `);

    const departmentStats = await pool.query(`
      SELECT d.name as department_name, COUNT(ra.id) as application_count
      FROM departments d
      LEFT JOIN recruitment_applications ra ON d.id = ra.department_id
      GROUP BY d.id, d.name
      ORDER BY application_count DESC
    `);

    const positionStats = await pool.query(`
      SELECT position, COUNT(*) as count
      FROM recruitment_applications
      GROUP BY position
      ORDER BY count DESC
      LIMIT 10
    `);

    res.json({
      summary: stats.rows[0],
      departmentBreakdown: departmentStats.rows,
      topPositions: positionStats.rows
    });
  } catch (error) {
    console.error('Recruitment stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
