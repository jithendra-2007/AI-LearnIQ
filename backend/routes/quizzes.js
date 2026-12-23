const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// GET all quizzes
router.get('/', async (req, res) => {
  try {
    const [quizzes] = await pool.execute(
      `SELECT
         q.id,
         q.topic_id,
         q.title,
         q.difficulty,
         q.time_limit_seconds,
         t.title AS topic_title,
         COUNT(DISTINCT qq.id) AS question_count,
         COUNT(DISTINCT qa.id) AS attempt_count,
         MAX(qa.score_percent) AS best_score
       FROM quizzes q
       INNER JOIN topics t ON t.id = q.topic_id
       LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
       LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id
       WHERE q.user_id = ?
       GROUP BY q.id, t.title
       ORDER BY q.created_at DESC`,
      [req.user.id]
    );

    res.json({ data: { quizzes } });
  } catch (error) {
    console.error('List quizzes error:', error.message);
    res.status(500).json({ message: 'Unable to load quizzes.' });
  }
});

// CREATE quiz with questions
router.post('/', async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const {
      topic_id,
      title,
      difficulty = 3,
      time_limit_seconds = 300,
      questions
    } = req.body;

    if (!topic_id || typeof title !== 'string' ||
        !title.trim() || title.trim().length > 200) {
      return res.status(400).json({
        message: 'A valid topic ID and quiz title are required.'
      });
    }

    if (!Number.isInteger(Number(difficulty)) ||
        Number(difficulty) < 1 || Number(difficulty) > 5) {
      return res.status(400).json({
        message: 'Difficulty must be between 1 and 5.'
      });
    }

    if (!Number.isInteger(Number(time_limit_seconds)) ||
        Number(time_limit_seconds) < 1) {
      return res.status(400).json({
        message: 'Time limit must be a positive integer.'
      });
    }

    if (!Array.isArray(questions) || questions.length < 1) {
      return res.status(400).json({
        message: 'At least one question is required.'
      });
    }

    for (const question of questions) {
      if (
        typeof question.prompt !== 'string' ||
        !question.prompt.trim() ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        question.options.some(option =>
          typeof option !== 'string' || !option.trim()
        ) ||
        !Number.isInteger(question.correct_option_index) ||
        question.correct_option_index < 0 ||
        question.correct_option_index > 3
      ) {
        return res.status(400).json({
          message: 'Each question needs a prompt, four options and a valid correct answer.'
        });
      }
    }

    const [topics] = await connection.execute(
      'SELECT id FROM topics WHERE id = ? AND user_id = ?',
      [topic_id, req.user.id]
    );

    if (topics.length === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    await connection.beginTransaction();

    const [quizResult] = await connection.execute(
      `INSERT INTO quizzes
       (user_id, topic_id, title, difficulty, time_limit_seconds)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.user.id,
        topic_id,
        title.trim(),
        Number(difficulty),
        Number(time_limit_seconds)
      ]
    );

    const quizId = quizResult.insertId;

    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];

      await connection.execute(
        `INSERT INTO quiz_questions
         (quiz_id, prompt, option_a, option_b, option_c, option_d,
          correct_option_index, explanation, question_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          quizId,
          question.prompt.trim(),
          ...question.options,
          question.correct_option_index,
          question.explanation || null,
          i + 1
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      data: {
        quiz: {
          id: quizId,
          topic_id,
          title: title.trim(),
          difficulty: Number(difficulty),
          time_limit_seconds: Number(time_limit_seconds),
          question_count: questions.length
        }
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create quiz error:', error.message);
    res.status(500).json({ message: 'Unable to create quiz.' });
  } finally {
    connection.release();
  }
});

// GET one quiz and its questions
router.get('/:id', async (req, res) => {
  try {
    const [quizzes] = await pool.execute(
      `SELECT q.id, q.title, q.topic_id, q.difficulty,
              q.time_limit_seconds, t.title AS topic_title
       FROM quizzes q
       INNER JOIN topics t ON t.id = q.topic_id
       WHERE q.id = ? AND q.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (quizzes.length === 0) {
      return res.status(404).json({ message: 'Quiz not found.' });
    }

    const [questions] = await pool.execute(
      `SELECT id, prompt, option_a, option_b, option_c, option_d,
              question_order
       FROM quiz_questions
       WHERE quiz_id = ?
       ORDER BY question_order ASC`,
      [req.params.id]
    );

    const formattedQuestions = questions.map(question => ({
      id: question.id,
      prompt: question.prompt,
      options: [
        question.option_a,
        question.option_b,
        question.option_c,
        question.option_d
      ]
    }));

    res.json({
      data: {
        quiz: {
          ...quizzes[0],
          questions: formattedQuestions
        }
      }
    });
  } catch (error) {
    console.error('Get quiz error:', error.message);
    res.status(500).json({ message: 'Unable to load quiz.' });
  }
});

// DELETE quiz
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM quizzes WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Quiz not found.' });
    }

    res.json({ message: 'Quiz deleted successfully.' });
  } catch (error) {
    console.error('Delete quiz error:', error.message);
    res.status(500).json({ message: 'Unable to delete quiz.' });
  }
});

// SUBMIT quiz attempt
router.post('/:id/attempts', async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const { answers, duration_seconds = 0 } = req.body;

    if (!Array.isArray(answers)) {
      return res.status(400).json({ message: 'Answers must be an array.' });
    }

    if (!Number.isInteger(Number(duration_seconds)) ||
        Number(duration_seconds) < 0) {
      return res.status(400).json({ message: 'Invalid duration.' });
    }

    const [quizzes] = await connection.execute(
      'SELECT id FROM quizzes WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (quizzes.length === 0) {
      return res.status(404).json({ message: 'Quiz not found.' });
    }

    const [questions] = await connection.execute(
      `SELECT id, correct_option_index, explanation
       FROM quiz_questions
       WHERE quiz_id = ?
       ORDER BY question_order ASC`,
      [req.params.id]
    );

    if (questions.length === 0) {
      return res.status(400).json({ message: 'This quiz has no questions.' });
    }

    const questionMap = new Map(
      questions.map(question => [String(question.id), question])
    );

    const answerMap = new Map();

    for (const answer of answers) {
      const questionId = String(answer.question_id);

      if (
        !questionMap.has(questionId) ||
        answerMap.has(questionId) ||
        !Number.isInteger(answer.selected_option_index) ||
        answer.selected_option_index < -1 ||
        answer.selected_option_index > 3
      ) {
        return res.status(400).json({
          message: 'Invalid or duplicate answer.'
        });
      }

      answerMap.set(questionId, answer.selected_option_index);
    }

    const feedback = questions.map(question => {
      const selected = answerMap.has(String(question.id))
        ? answerMap.get(String(question.id))
        : -1;

      return {
        question_id: question.id,
        selected_option_index: selected,
        is_correct: selected === question.correct_option_index,
        correct_option_index: question.correct_option_index,
        explanation: question.explanation
      };
    });

    const correctCount = feedback.filter(item => item.is_correct).length;
    const totalQuestions = questions.length;
    const scorePercent = Number(
      ((correctCount / totalQuestions) * 100).toFixed(2)
    );

    await connection.beginTransaction();

    const [attemptResult] = await connection.execute(
      `INSERT INTO quiz_attempts
       (user_id, quiz_id, score_percent, correct_count,
        total_questions, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.params.id,
        scorePercent,
        correctCount,
        totalQuestions,
        Number(duration_seconds)
      ]
    );

    for (const item of feedback) {
      await connection.execute(
        `INSERT INTO quiz_attempt_answers
         (attempt_id, question_id, selected_option_index, is_correct)
         VALUES (?, ?, ?, ?)`,
        [
          attemptResult.insertId,
          item.question_id,
          item.selected_option_index,
          item.is_correct
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      data: {
        attempt: {
          id: attemptResult.insertId,
          score_percent: scorePercent,
          correct_count: correctCount,
          total_questions: totalQuestions,
          duration_seconds: Number(duration_seconds)
        },
        feedback
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Submit quiz error:', error.message);
    res.status(500).json({ message: 'Unable to submit quiz.' });
  } finally {
    connection.release();
  }
});

module.exports = router;