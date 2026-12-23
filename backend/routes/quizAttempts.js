const express = require('express');
const router = express.Router();

const pool = require('../db');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// GET all quiz attempts for the logged-in user
router.get('/', async (req, res) => {
  try {
    const [attempts] = await pool.execute(
      `SELECT
          qa.id,
          q.title AS quiz_title,
          t.title AS topic_title,
          qa.score_percent,
          qa.correct_count,
          qa.total_questions,
          qa.duration_seconds,
          qa.completed_at
       FROM quiz_attempts qa
       INNER JOIN quizzes q ON q.id = qa.quiz_id
       INNER JOIN topics t ON t.id = q.topic_id
       WHERE qa.user_id = ?
       ORDER BY qa.completed_at DESC, qa.id DESC`,
      [req.user.id]
    );

    res.json({
      data: {
        attempts
      }
    });
  } catch (error) {
    console.error('Quiz attempts error:', error.message);
    res.status(500).json({
      message: 'Unable to load quiz history.'
    });
  }
});

module.exports = router;