const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/database');
const { authenticateToken, requireAdmin, requireAdminOrOwner } = require('../middleware/auth');

const router = express.Router();

// Configure multer for KYC document uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads/kyc'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${req.body.documentType}-${uniqueSuffix}${path.extname(file.originalname)}`);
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

// Create uploads/kyc directory if it doesn't exist
const fs = require('fs');
const kycDir = path.join(__dirname, '../uploads/kyc');
if (!fs.existsSync(kycDir)) {
  fs.mkdirSync(kycDir, { recursive: true });
}

// Get KYC documents for a user
router.get('/user/:userId', authenticateToken, requireAdminOrOwner('userId'), async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `SELECT kd.*, 
             verifier.first_name || ' ' || verifier.last_name as verified_by_name
       FROM kyc_documents kd
       LEFT JOIN users verifier ON kd.verified_by = verifier.id
       WHERE kd.user_id = $1
       ORDER BY kd.document_type, kd.uploaded_at DESC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Get KYC documents error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload KYC document
router.post('/upload', authenticateToken, upload.single('document'), async (req, res) => {
  try {
    const { documentType, userId } = req.body;

    if (!documentType || !req.file) {
      return res.status(400).json({ error: 'Document type and file are required' });
    }

    const validTypes = ['aadhaar', 'pan', 'bank_details', 'photo'];
    if (!validTypes.includes(documentType)) {
      return res.status(400).json({ error: 'Invalid document type' });
    }

    // If userId is provided and user is admin, allow uploading for other users
    const targetUserId = (userId && req.user.role === 'admin') ? userId : req.user.id;

    // Check if document type already exists for user
    const existingDoc = await pool.query(
      'SELECT id, file_path FROM kyc_documents WHERE user_id = $1 AND document_type = $2',
      [targetUserId, documentType]
    );

    if (existingDoc.rows.length > 0) {
      // Delete old file
      const oldFilePath = existingDoc.rows[0].file_path;
      if (fs.existsSync(oldFilePath)) {
        fs.unlinkSync(oldFilePath);
      }

      // Update existing record
      const result = await pool.query(
        `UPDATE kyc_documents 
         SET file_name = $1, file_path = $2, file_size = $3, mime_type = $4, 
             is_verified = false, verified_by = NULL, verified_at = NULL, uploaded_at = CURRENT_TIMESTAMP
         WHERE id = $5
         RETURNING *`,
        [req.file.originalname, req.file.path, req.file.size, req.file.mimetype, existingDoc.rows[0].id]
      );

      return res.json({
        message: 'KYC document updated successfully',
        document: result.rows[0]
      });
    } else {
      // Create new record
      const result = await pool.query(
        `INSERT INTO kyc_documents (user_id, document_type, file_name, file_path, file_size, mime_type)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [targetUserId, documentType, req.file.originalname, req.file.path, req.file.size, req.file.mimetype]
      );

      res.status(201).json({
        message: 'KYC document uploaded successfully',
        document: result.rows[0]
      });
    }
  } catch (error) {
    console.error('Upload KYC document error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify KYC document (Admin only)
router.put('/:id/verify', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isVerified } = req.body;

    const result = await pool.query(
      `UPDATE kyc_documents 
       SET is_verified = $1, verified_by = $2, verified_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [isVerified, req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'KYC document not found' });
    }

    res.json({
      message: `KYC document ${isVerified ? 'verified' : 'rejected'} successfully`,
      document: result.rows[0]
    });
  } catch (error) {
    console.error('Verify KYC document error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete KYC document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Get document details
    let query = 'SELECT * FROM kyc_documents WHERE id = $1';
    const params = [id];

    // If not admin, only allow deletion of own documents
    if (req.user.role !== 'admin') {
      query += ' AND user_id = $2';
      params.push(req.user.id);
    }

    const document = await pool.query(query, params);

    if (document.rows.length === 0) {
      return res.status(404).json({ error: 'KYC document not found' });
    }

    // Delete the file
    if (fs.existsSync(document.rows[0].file_path)) {
      fs.unlinkSync(document.rows[0].file_path);
    }

    await pool.query('DELETE FROM kyc_documents WHERE id = $1', [id]);

    res.json({ message: 'KYC document deleted successfully' });
  } catch (error) {
    console.error('Delete KYC document error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get KYC verification status for all users (Admin only)
router.get('/verification-status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        u.id,
        u.first_name || ' ' || u.last_name as user_name,
        u.username,
        COUNT(kd.id) as total_documents,
        COUNT(CASE WHEN kd.is_verified = true THEN 1 END) as verified_documents,
        COUNT(CASE WHEN kd.document_type = 'aadhaar' AND kd.is_verified = true THEN 1 END) > 0 as aadhaar_verified,
        COUNT(CASE WHEN kd.document_type = 'pan' AND kd.is_verified = true THEN 1 END) > 0 as pan_verified,
        COUNT(CASE WHEN kd.document_type = 'bank_details' AND kd.is_verified = true THEN 1 END) > 0 as bank_verified,
        COUNT(CASE WHEN kd.document_type = 'photo' AND kd.is_verified = true THEN 1 END) > 0 as photo_verified
      FROM users u
      LEFT JOIN kyc_documents kd ON u.id = kd.user_id
      WHERE u.is_active = true
      GROUP BY u.id, u.first_name, u.last_name, u.username
      ORDER BY u.first_name, u.last_name
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Get KYC verification status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
