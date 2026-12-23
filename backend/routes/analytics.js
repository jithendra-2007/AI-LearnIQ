const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// 1. Analytics summary
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user.id;

    const [[topicData]] = await pool.execute(
      `SELECT COUNT(*) AS total_topics
       FROM topics
       WHERE user_id = ?`,
      [userId]
    );

    const [[materialData]] = await pool.execute(
      `SELECT COUNT(*) AS total_materials
       FROM learning_materials
       WHERE user_id = ?`,
      [userId]
    );

    const [[quizData]] = await pool.execute(
      `SELECT COUNT(*) AS total_attempts,
              AVG(score_percent) AS avg_quiz_score
       FROM quiz_attempts
       WHERE user_id = ?`,
      [userId]
    );

    const [[studyData]] = await pool.execute(
      `SELECT
         COALESCE(SUM(
           CASE
             WHEN status = 'completed'
             AND DATE(actual_end) = CURDATE()
             THEN TIMESTAMPDIFF(MINUTE, actual_start, actual_end)
             ELSE 0
           END
         ), 0) AS study_minutes_today,
         SUM(CASE WHEN status = 'planned' THEN 1 ELSE 0 END)
           AS upcoming_sessions
       FROM study_sessions
       WHERE user_id = ?`,
      [userId]
    );

    const [[retentionData]] = await pool.execute(
      `SELECT AVG(retention_percent) AS avg_retention,
              COUNT(*) AS predicted_topics
       FROM (
         SELECT topic_id, MAX(predicted_at) AS latest_prediction
         FROM retention_records
         WHERE user_id = ?
         GROUP BY topic_id
       ) latest
       JOIN retention_records rr
         ON rr.topic_id = latest.topic_id
        AND rr.user_id = ?
        AND rr.predicted_at = latest.latest_prediction`,
      [userId, userId]
    );

    const [[weakData]] = await pool.execute(
      `SELECT COUNT(*) AS weak_topic_count
       FROM (
         SELECT t.id,
                COALESCE(
                  (SELECT rr.retention_percent
                   FROM retention_records rr
                   WHERE rr.user_id = t.user_id
                     AND rr.topic_id = t.id
                   ORDER BY rr.predicted_at DESC
                   LIMIT 1),
                  0
                ) AS retention
         FROM topics t
         WHERE t.user_id = ?
       ) topic_retention
       WHERE retention <= 70`,
      [userId]
    );

    res.json({
      data: {
        measured: {
          total_topics: Number(topicData.total_topics),
          total_materials: Number(materialData.total_materials),
          total_attempts: Number(quizData.total_attempts),
          avg_quiz_score: quizData.avg_quiz_score === null
            ? null
            : Number(quizData.avg_quiz_score),
          study_minutes_today: Number(studyData.study_minutes_today),
          upcoming_sessions: Number(studyData.upcoming_sessions || 0)
        },
        estimated: {
          avg_retention: retentionData.avg_retention === null
            ? null
            : Number(retentionData.avg_retention),
          predicted_topics: Number(retentionData.predicted_topics),
          weak_topic_count: Number(weakData.weak_topic_count),
          source: 'baseline'
        }
      }
    });
  } catch (error) {
    console.error('Analytics summary error:', error.message);
    res.status(500).json({
      message: 'Unable to load analytics summary.'
    });
  }
});

// 2. Measured quiz performance trends
router.get('/trends', async (req, res) => {
  try {
    const days = Math.min(
      Math.max(Number(req.query.days) || 30, 1),
      365
    );

    const [rows] = await pool.execute(
      `SELECT DATE(completed_at) AS date,
              ROUND(AVG(score_percent), 2) AS avg_score
       FROM quiz_attempts
       WHERE user_id = ?
         AND completed_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(completed_at)
       ORDER BY DATE(completed_at) ASC`,
      [req.user.id, days]
    );

    res.json({
      data: {
        points: rows.map(row => ({
          label: new Date(row.date).toISOString().slice(5, 10),
          avg_score: Number(row.avg_score)
        }))
      }
    });
  } catch (error) {
    console.error('Analytics trends error:', error.message);
    res.status(500).json({
      message: 'Unable to load quiz performance trends.'
    });
  }
});

// 3. Retention comparison
router.get('/retention-comparison', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
         t.id AS topic_id,
         t.title,
         COALESCE(q.avg_quiz_score, NULL) AS avg_quiz_score,
         COALESCE(r.retention_percent, NULL) AS estimated_retention
       FROM topics t
       LEFT JOIN (
         SELECT q.topic_id, AVG(qa.score_percent) AS avg_quiz_score
         FROM quizzes q
         JOIN quiz_attempts qa ON qa.quiz_id = q.id
         WHERE q.user_id = ?
         GROUP BY q.topic_id
       ) q ON q.topic_id = t.id
       LEFT JOIN (
         SELECT rr.topic_id, rr.retention_percent
         FROM retention_records rr
         JOIN (
           SELECT topic_id, MAX(predicted_at) AS latest
           FROM retention_records
           WHERE user_id = ?
           GROUP BY topic_id
         ) latest ON latest.topic_id = rr.topic_id
                 AND latest.latest = rr.predicted_at
         WHERE rr.user_id = ?
       ) r ON r.topic_id = t.id
       WHERE t.user_id = ?
       ORDER BY t.title`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    );

    res.json({
      data: {
        comparisons: rows.map(row => ({
          topic_id: row.topic_id,
          title: row.title,
          avg_quiz_score: row.avg_quiz_score === null
            ? null
            : Number(row.avg_quiz_score),
          estimated_retention: row.estimated_retention === null
            ? null
            : Number(row.estimated_retention),
          source: 'baseline'
        }))
      }
    });
  } catch (error) {
    console.error('Retention comparison error:', error.message);
    res.status(500).json({
      message: 'Unable to load retention comparison.'
    });
  }
});

module.exports = router;