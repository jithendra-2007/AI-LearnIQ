require('dotenv').config();

const express = require('express');
const cors = require('cors');
const pool = require('./db');

// Route imports
const authRoutes = require('./routes/auth');
const subjectRoutes = require('./routes/subjects');
const topicRoutes = require('./routes/topics');
const materialRoutes = require('./routes/materials');
const quizRoutes = require('./routes/quizzes');
const quizAttemptRoutes = require('./routes/quizAttempts');
const plannerRoutes = require('./routes/planner');
const predictionRoutes = require('./routes/predictions');
const analyticsRoutes = require('./routes/analytics');
const mlRoutes = require('./routes/ml');
const quizGeneratorRoutes = require('./routes/quizgenerator');
// Middleware
const authenticateToken = require('./middleware/auth');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Global middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/v1/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');

    res.json({
      success: true,
      message: 'AI LearnIQ API and MySQL are connected.'
    });
  } catch (error) {
    console.error('Health check error:', error.message);

    res.status(500).json({
      success: false,
      message: 'Database connection failed.'
    });
  }
});

// Authentication routes
app.use('/api/v1/auth', authRoutes);

// User profile
app.get('/api/v1/auth/me', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.execute(
      `SELECT id, full_name, email, daily_study_goal_mins
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        message: 'User not found.'
      });
    }

    res.json({
      data: {
        user: users[0]
      }
    });
  } catch (error) {
    console.error('Profile error:', error.message);

    res.status(500).json({
      message: 'Unable to load user profile.'
    });
  }
});

// Subject routes
app.use('/api/v1/subjects', subjectRoutes);

// Topic routes
app.use('/api/v1/topics', topicRoutes);

// Learning material routes
app.use('/api/v1/materials', materialRoutes);

// Quiz routes
app.use('/api/v1/quizzes', quizRoutes);

// Quiz attempt history routes
app.use('/api/v1/quiz-attempts', quizAttemptRoutes);

// Study planner routes
app.use('/api/v1/planner', plannerRoutes);

// Retention and prediction routes
app.use('/api/v1/predictions', predictionRoutes);

// Analytics routes
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/ml', mlRoutes);
app.use('/api/v1/quiz-generator', quizGeneratorRoutes);

// Unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    message: 'API endpoint not found.'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(
    `AI LearnIQ backend running on http://localhost:${PORT}`
  );
});