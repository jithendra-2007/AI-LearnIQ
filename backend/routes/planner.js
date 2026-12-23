const express = require('express');
const router = express.Router();

const pool = require('../db');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

function formatSession(session) {
  const start = session.scheduled_start
    ? new Date(session.scheduled_start)
    : null;

  const end = session.scheduled_end
    ? new Date(session.scheduled_end)
    : null;

  const durationMinutes = start && end
    ? Math.max(0, Math.round((end - start) / 60000))
    : 0;

  return {
    ...session,
    planned_for: session.scheduled_start,
    duration_minutes: durationMinutes,
    session_type: session.status === 'planned'
      ? 'revision'
      : session.status,
    topic_title: session.topic_title || null
  };
}

// GET all study sessions
router.get('/sessions', async (req, res) => {
  try {
    const { status } = req.query;

    let sql = `
      SELECT
        ss.*,
        t.title AS topic_title
      FROM study_sessions ss
      LEFT JOIN topics t
        ON t.id = ss.topic_id
       AND t.user_id = ss.user_id
      WHERE ss.user_id = ?
    `;

    const params = [req.user.id];

    if (status) {
      const allowedStatuses = [
        'planned',
        'in_progress',
        'completed',
        'cancelled'
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: 'Invalid session status.'
        });
      }

      sql += ' AND ss.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY ss.scheduled_start ASC';

    const [sessions] = await pool.execute(sql, params);

    res.json({
      data: {
        sessions: sessions.map(formatSession)
      }
    });
  } catch (error) {
    console.error('Planner list error:', error.message);

    res.status(500).json({
      message: 'Unable to load study sessions.'
    });
  }
});

// CREATE a study session
router.post('/sessions', async (req, res) => {
  try {
    const {
      topic_id = null,
      title,
      description = null,
      scheduled_start,
      scheduled_end,
      notes = null
    } = req.body;

    if (
      !title ||
      !String(title).trim() ||
      !scheduled_start ||
      !scheduled_end
    ) {
      return res.status(400).json({
        message: 'Title, scheduled start and scheduled end are required.'
      });
    }

    const start = new Date(scheduled_start);
    const end = new Date(scheduled_end);
    const mysqlStart = start.toISOString().slice(0, 19).replace('T', ' ');
const mysqlEnd = end.toISOString().slice(0, 19).replace('T', ' ');

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        message: 'Please provide valid session dates. End must be after start.'
      });
    }

    if (topic_id !== null) {
      const [topics] = await pool.execute(
        'SELECT id FROM topics WHERE id = ? AND user_id = ?',
        [topic_id, req.user.id]
      );

      if (topics.length === 0) {
        return res.status(404).json({
          message: 'Topic not found.'
        });
      }
    }

    const [result] = await pool.execute(
      `INSERT INTO study_sessions
       (user_id, topic_id, title, description,
        scheduled_start, scheduled_end, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        topic_id,
        String(title).trim(),
        description,
        mysqlStart,
        mysqlEnd,
        notes
      ]
    );

    const session = {
      id: result.insertId,
      title: String(title).trim(),
      topic_id,
      description,
      scheduled_start,
      scheduled_end,
      status: 'planned',
      notes
    };

    res.status(201).json({
      data: {
        session: formatSession(session)
      }
    });
  } catch (error) {
    console.error('Planner create error:', error.message);

    res.status(500).json({
      message: 'Unable to create study session.'
    });
  }
});

// UPDATE a study session
router.patch('/sessions/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const allowedFields = [
      'topic_id',
      'title',
      'description',
      'scheduled_start',
      'scheduled_end',
      'actual_start',
      'actual_end',
      'status',
      'notes'
    ];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updates.push(`${field} = ?`);
        values.push(req.body[field]);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({
        message: 'No valid fields provided for update.'
      });
    }

    if (req.body.topic_id !== undefined && req.body.topic_id !== null) {
      const [topics] = await pool.execute(
        'SELECT id FROM topics WHERE id = ? AND user_id = ?',
        [req.body.topic_id, req.user.id]
      );

      if (topics.length === 0) {
        return res.status(404).json({
          message: 'Topic not found.'
        });
      }
    }

    if (req.body.status !== undefined) {
      const allowedStatuses = [
        'planned',
        'in_progress',
        'completed',
        'cancelled'
      ];

      if (!allowedStatuses.includes(req.body.status)) {
        return res.status(400).json({
          message: 'Invalid session status.'
        });
      }

      if (req.body.status === 'in_progress' &&
          req.body.actual_start === undefined) {
        updates.push('actual_start = COALESCE(actual_start, NOW())');
      }

      if (req.body.status === 'completed' &&
          req.body.actual_end === undefined) {
        updates.push('actual_end = NOW()');

        if (req.body.actual_start === undefined) {
          updates.push('actual_start = COALESCE(actual_start, NOW())');
        }
      }
    }

    values.push(id, req.user.id);

    const [result] = await pool.execute(
      `UPDATE study_sessions
       SET ${updates.join(', ')}
       WHERE id = ? AND user_id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Study session not found.'
      });
    }

    res.json({
      data: {
        message: 'Study session updated successfully.'
      }
    });
  } catch (error) {
    console.error('Planner update error:', error.message);

    res.status(500).json({
      message: 'Unable to update study session.'
    });
  }
});

// DELETE a study session
router.delete('/sessions/:id', async (req, res) => {
  try {
    const [result] = await pool.execute(
      `DELETE FROM study_sessions
       WHERE id = ? AND user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Study session not found.'
      });
    }

    res.json({
      data: {
        message: 'Study session deleted successfully.'
      }
    });
  } catch (error) {
    console.error('Planner delete error:', error.message);

    res.status(500).json({
      message: 'Unable to delete study session.'
    });
  }
});

module.exports = router;