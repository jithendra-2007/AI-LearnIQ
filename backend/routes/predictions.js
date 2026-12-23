const express = require('express');
const router = express.Router();

const pool = require('../db');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

const DECAY_CONSTANT_DAYS = 7;
const REVISION_THRESHOLD = 70;

function calculateRetention(lastStudiedAt) {
  if (!lastStudiedAt) return null;

  const elapsedMs = Date.now() - new Date(lastStudiedAt).getTime();
  const elapsedDays = Math.max(0, elapsedMs / (1000 * 60 * 60 * 24));

  return Math.round(
    100 * Math.exp(-elapsedDays / DECAY_CONSTANT_DAYS) * 100
  ) / 100;
}

function getNextRevisionDate(lastStudiedAt) {
  const date = new Date(lastStudiedAt);

  const daysUntilRevision =
    -DECAY_CONSTANT_DAYS * Math.log(REVISION_THRESHOLD / 100);

  date.setTime(
    date.getTime() + daysUntilRevision * 24 * 60 * 60 * 1000
  );

  return date;
}

function getPriority(retention) {
  if (retention === null || retention <= 50) return 'high';
  if (retention <= REVISION_THRESHOLD) return 'medium';
  return 'low';
}

// Get topic activity and measured quiz performance
async function getTopicActivity(userId) {
  const [topics] = await pool.execute(
    `SELECT
        t.id,
        t.title,
        t.description,
        t.difficulty,
        t.target_mastery,
        s.name AS subject_name,
        activity.last_studied_at,
        COALESCE(activity.revision_count, 0) AS revision_count,
        quiz.avg_quiz_score
     FROM topics t
     INNER JOIN subjects s ON s.id = t.subject_id
     LEFT JOIN (
       SELECT
         activity_data.topic_id,
         MAX(activity_data.studied_at) AS last_studied_at,
         SUM(activity_data.activity_count) AS revision_count
       FROM (
         SELECT
           q.topic_id,
           MAX(qa.completed_at) AS studied_at,
           COUNT(*) AS activity_count
         FROM quiz_attempts qa
         INNER JOIN quizzes q ON q.id = qa.quiz_id
         WHERE qa.user_id = ?
         GROUP BY q.topic_id

         UNION ALL

         SELECT
           ss.topic_id,
           MAX(ss.actual_end) AS studied_at,
           COUNT(*) AS activity_count
         FROM study_sessions ss
         WHERE ss.user_id = ?
           AND ss.status = 'completed'
           AND ss.topic_id IS NOT NULL
           AND ss.actual_end IS NOT NULL
         GROUP BY ss.topic_id
       ) activity_data
       GROUP BY activity_data.topic_id
     ) activity ON activity.topic_id = t.id
     LEFT JOIN (
       SELECT q.topic_id, AVG(qa.score_percent) AS avg_quiz_score
       FROM quizzes q
       INNER JOIN quiz_attempts qa ON qa.quiz_id = q.id
       WHERE q.user_id = ?
       GROUP BY q.topic_id
     ) quiz ON quiz.topic_id = t.id
     WHERE t.user_id = ?
     ORDER BY t.title`,
    [userId, userId, userId, userId]
  );

  return topics.map(topic => {
    const retention = calculateRetention(topic.last_studied_at);

    const hoursSinceLastRevision = topic.last_studied_at
      ? Math.max(
          0,
          (Date.now() - new Date(topic.last_studied_at).getTime()) /
            (1000 * 60 * 60)
        )
      : null;

    return {
      ...topic,
      avg_quiz_score: topic.avg_quiz_score === null
        ? null
        : Number(Number(topic.avg_quiz_score).toFixed(2)),
      retention_percent: retention,
      hours_since_last_revision: hoursSinceLastRevision
    };
  });
}

// GET model information
router.get('/model-info', (req, res) => {
  res.json({
    data: {
      model_info: {
        model_type: 'Ebbinghaus forgetting-curve baseline',
        prediction_source: 'baseline',
        is_trained: false,
        decay_constant_days: DECAY_CONSTANT_DAYS,
        revision_threshold: REVISION_THRESHOLD,
        description:
          'Mathematical baseline estimate based on recorded completed learning activity. Not a trained machine learning model.'
      }
    }
  });
});

// GET retention overview
router.get('/overview', async (req, res) => {
  try {
    const topics = await getTopicActivity(req.user.id);

    const studiedTopics = topics.filter(
      topic => topic.last_studied_at
    );

    const averageRetention = studiedTopics.length
      ? studiedTopics.reduce(
          (sum, topic) => sum + topic.retention_percent,
          0
        ) / studiedTopics.length
      : null;

    res.json({
      data: {
        model_info: {
          model_type: 'Ebbinghaus baseline',
          prediction_source: 'baseline',
          is_trained: false
        },
        total_topics: topics.length,
        studied_topics: studiedTopics.length,
        average_retention: averageRetention === null
          ? null
          : Number(averageRetention.toFixed(2)),
        topics_due_for_revision: studiedTopics.filter(
          topic => topic.retention_percent <= REVISION_THRESHOLD
        ).length
      }
    });
  } catch (error) {
    console.error('Prediction overview error:', error.message);
    res.status(500).json({
      message: 'Unable to load retention overview.'
    });
  }
});

// GET weak topics
router.get('/weak-topics', async (req, res) => {
  try {
    const topics = await getTopicActivity(req.user.id);

    const weakTopics = topics
      .filter(topic =>
        !topic.last_studied_at ||
        topic.retention_percent <= REVISION_THRESHOLD
      )
      .map(topic => ({
        topic_id: topic.id,
        title: topic.title,
        subject_name: topic.subject_name,
        avg_quiz_score: topic.avg_quiz_score,
        estimated_retention: topic.retention_percent,
        baseline_retention: topic.retention_percent,
        source: 'baseline',
        hours_since_last_revision: topic.hours_since_last_revision,
        recommended_priority: getPriority(topic.retention_percent),
        revision_count: topic.revision_count
      }))
      .sort((a, b) => {
        const first = a.estimated_retention ?? 0;
        const second = b.estimated_retention ?? 0;
        return first - second;
      });

    res.json({
      data: {
        topics: weakTopics
      }
    });
  } catch (error) {
    console.error('Weak topics error:', error.message);
    res.status(500).json({
      message: 'Unable to load weak topics.'
    });
  }
});

// GET personalized revision recommendations
router.get('/recommendations', async (req, res) => {
  try {
    const topics = await getTopicActivity(req.user.id);

    const recommendations = topics
      .map(topic => ({
        topic_id: topic.id,
        topic_title: topic.title,
        subject_name: topic.subject_name,
        retention_percent: topic.retention_percent,
        last_studied_at: topic.last_studied_at,
        priority: getPriority(topic.retention_percent),
        reason: !topic.last_studied_at
          ? 'No completed study session or quiz attempt recorded.'
          : topic.retention_percent <= REVISION_THRESHOLD
            ? 'Estimated retention has reached the revision threshold.'
            : 'Estimated retention is currently above the revision threshold.'
      }))
      .sort((a, b) =>
        (a.retention_percent ?? 0) - (b.retention_percent ?? 0)
      );

    res.json({
      data: {
        recommendations
      }
    });
  } catch (error) {
    console.error('Recommendations error:', error.message);
    res.status(500).json({
      message: 'Unable to generate revision recommendations.'
    });
  }
});

// POST refresh and save baseline predictions
router.post('/refresh', async (req, res) => {
  try {
    const topics = await getTopicActivity(req.user.id);
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      let savedCount = 0;

      for (const topic of topics) {
        if (!topic.last_studied_at) continue;

        await connection.execute(
          `INSERT INTO retention_records
           (user_id, topic_id, retention_percent,
            prediction_source, next_revision_at)
           VALUES (?, ?, ?, 'baseline', ?)`,
          [
            req.user.id,
            topic.id,
            topic.retention_percent,
            getNextRevisionDate(topic.last_studied_at)
          ]
        );

        savedCount++;
      }

      await connection.commit();

      res.json({
        data: {
          message: 'Baseline predictions refreshed successfully.',
          saved_count: savedCount
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Prediction refresh error:', error.message);
    res.status(500).json({
      message: 'Unable to refresh predictions.'
    });
  }
});

module.exports = router;