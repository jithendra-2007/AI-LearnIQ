const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// GET all topics
router.get('/', async (req, res) => {
  try {
    const { subject_id } = req.query;

    let sql = `
      SELECT
        t.id,
        t.user_id,
        t.subject_id,
        t.title,
        t.description,
        t.difficulty,
        t.estimated_minutes,
        t.target_mastery,
        t.created_at,
        s.name AS subject_name,
        s.color AS subject_color
      FROM topics t
      INNER JOIN subjects s ON s.id = t.subject_id
      WHERE t.user_id = ?
    `;

    const params = [req.user.id];

    if (subject_id !== undefined) {
      sql += ' AND t.subject_id = ?';
      params.push(subject_id);
    }

    sql += ' ORDER BY t.created_at DESC';

    const [topics] = await pool.execute(sql, params);

    res.json({ data: { topics } });
  } catch (error) {
    console.error('List topics error:', error.message);
    res.status(500).json({ message: 'Unable to load topics.' });
  }
});

// GET one topic
router.get('/:id', async (req, res) => {
  try {
    const [topics] = await pool.execute(
      `SELECT t.*, s.name AS subject_name, s.color AS subject_color
       FROM topics t
       INNER JOIN subjects s ON s.id = t.subject_id
       WHERE t.id = ? AND t.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (topics.length === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    res.json({ data: { topic: topics[0] } });
  } catch (error) {
    console.error('Get topic error:', error.message);
    res.status(500).json({ message: 'Unable to load topic.' });
  }
});

// CREATE topic
router.post('/', async (req, res) => {
  try {
    const {
      subject_id,
      title,
      description = '',
      difficulty = 3,
      estimated_minutes = 45,
      target_mastery = 85
    } = req.body;

    if (!subject_id || !title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        message: 'Subject ID and topic title are required.'
      });
    }

    if (title.trim().length > 200) {
      return res.status(400).json({ message: 'Topic title is too long.' });
    }

    if (!Number.isInteger(Number(difficulty)) ||
        Number(difficulty) < 1 || Number(difficulty) > 5) {
      return res.status(400).json({
        message: 'Difficulty must be between 1 and 5.'
      });
    }

    if (!Number.isInteger(Number(estimated_minutes)) ||
        Number(estimated_minutes) < 1) {
      return res.status(400).json({
        message: 'Estimated minutes must be a positive integer.'
      });
    }

    if (!Number.isInteger(Number(target_mastery)) ||
        Number(target_mastery) < 0 || Number(target_mastery) > 100) {
      return res.status(400).json({
        message: 'Target mastery must be between 0 and 100.'
      });
    }

    const [subjects] = await pool.execute(
      'SELECT id FROM subjects WHERE id = ? AND user_id = ?',
      [subject_id, req.user.id]
    );

    if (subjects.length === 0) {
      return res.status(404).json({
        message: 'Subject not found.'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO topics
       (user_id, subject_id, title, description, difficulty,
        estimated_minutes, target_mastery)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        subject_id,
        title.trim(),
        description,
        Number(difficulty),
        Number(estimated_minutes),
        Number(target_mastery)
      ]
    );

    res.status(201).json({
      data: {
        topic: {
          id: result.insertId,
          subject_id,
          title: title.trim(),
          description,
          difficulty: Number(difficulty),
          estimated_minutes: Number(estimated_minutes),
          target_mastery: Number(target_mastery)
        }
      }
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This topic already exists in this subject.'
      });
    }

    console.error('Create topic error:', error.message);
    res.status(500).json({ message: 'Unable to create topic.' });
  }
});

// UPDATE topic
router.patch('/:id', async (req, res) => {
  try {
    const allowedFields = [
      'title',
      'description',
      'difficulty',
      'estimated_minutes',
      'target_mastery'
    ];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (req.body[field] === undefined) continue;

      const value = req.body[field];

      if (field === 'title') {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
          return res.status(400).json({ message: 'Invalid topic title.' });
        }
        updates.push('title = ?');
        values.push(value.trim());
      } else if (field === 'description') {
        updates.push('description = ?');
        values.push(value);
      } else {
        const number = Number(value);

        if (!Number.isInteger(number)) {
          return res.status(400).json({ message: `Invalid ${field}.` });
        }

        if (field === 'difficulty' && (number < 1 || number > 5)) {
          return res.status(400).json({ message: 'Difficulty must be between 1 and 5.' });
        }

        if (field === 'estimated_minutes' && number < 1) {
          return res.status(400).json({ message: 'Estimated minutes must be positive.' });
        }

        if (field === 'target_mastery' && (number < 0 || number > 100)) {
          return res.status(400).json({ message: 'Target mastery must be between 0 and 100.' });
        }

        updates.push(`${field} = ?`);
        values.push(number);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields provided.' });
    }

    values.push(req.params.id, req.user.id);

    const [result] = await pool.execute(
      `UPDATE topics SET ${updates.join(', ')}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    res.json({ message: 'Topic updated successfully.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This topic already exists in this subject.'
      });
    }

    console.error('Update topic error:', error.message);
    res.status(500).json({ message: 'Unable to update topic.' });
  }
});

// DELETE topic
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM topics WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    res.json({ message: 'Topic deleted successfully.' });
  } catch (error) {
    console.error('Delete topic error:', error.message);
    res.status(500).json({ message: 'Unable to delete topic.' });
  }
});

module.exports = router;