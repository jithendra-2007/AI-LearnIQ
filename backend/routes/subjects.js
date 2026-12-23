const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// GET all subjects
router.get('/', async (req, res) => {
  try {
    const [subjects] = await pool.execute(
      `SELECT s.id, s.name, s.color, s.description, s.created_at,
              COUNT(t.id) AS topic_count
       FROM subjects s
       LEFT JOIN topics t ON t.subject_id = s.id
       WHERE s.user_id = ?
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );

    res.json({ data: { subjects } });
  } catch (error) {
    console.error('List subjects error:', error.message);
    res.status(500).json({ message: 'Unable to load subjects.' });
  }
});

// CREATE subject
router.post('/', async (req, res) => {
  try {
    const { name, color = '#8b5cf6', description = '' } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Subject name is required.' });
    }

    if (name.trim().length > 150) {
      return res.status(400).json({ message: 'Subject name is too long.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO subjects (user_id, name, color, description)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, name.trim(), color, description]
    );

    res.status(201).json({
      data: {
        subject: {
          id: result.insertId,
          name: name.trim(),
          color,
          description,
          topic_count: 0
        }
      }
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This subject already exists.'
      });
    }

    console.error('Create subject error:', error.message);
    res.status(500).json({ message: 'Unable to create subject.' });
  }
});

// UPDATE subject
router.patch('/:id', async (req, res) => {
  try {
    const { name, color, description } = req.body;
    const updates = [];
    const values = [];

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 150) {
        return res.status(400).json({ message: 'Invalid subject name.' });
      }
      updates.push('name = ?');
      values.push(name.trim());
    }

    if (color !== undefined) {
      if (typeof color !== 'string' || color.length > 20) {
        return res.status(400).json({ message: 'Invalid subject color.' });
      }
      updates.push('color = ?');
      values.push(color);
    }

    if (description !== undefined) {
      updates.push('description = ?');
      values.push(description);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields provided.' });
    }

    values.push(req.params.id, req.user.id);

    const [result] = await pool.execute(
      `UPDATE subjects SET ${updates.join(', ')}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Subject not found.' });
    }

    res.json({ message: 'Subject updated successfully.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This subject already exists.' });
    }

    console.error('Update subject error:', error.message);
    res.status(500).json({ message: 'Unable to update subject.' });
  }
});

// DELETE subject
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM subjects WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Subject not found.' });
    }

    res.json({ message: 'Subject deleted successfully.' });
  } catch (error) {
    console.error('Delete subject error:', error.message);
    res.status(500).json({ message: 'Unable to delete subject.' });
  }
});

module.exports = router;