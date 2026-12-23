const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const router = express.Router();

// REGISTER
router.post('/register', async (req, res) => {
  try {
    const {
      full_name,
      email,
      password,
      daily_study_goal_mins = 60
    } = req.body;

    if (
      !full_name ||
      full_name.trim().length < 2 ||
      !email ||
      !password ||
      password.length < 8
    ) {
      return res.status(400).json({
        message: 'Please provide a valid name, email and password of at least 8 characters.'
      });
    }

    const studyGoal = Number(daily_study_goal_mins);

    if (!Number.isInteger(studyGoal) || studyGoal < 15 || studyGoal > 480) {
      return res.status(400).json({
        message: 'Daily study goal must be between 15 and 480 minutes.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      `INSERT INTO users
       (full_name, email, password_hash, daily_study_goal_mins)
       VALUES (?, ?, ?, ?)`,
      [full_name.trim(), normalizedEmail, passwordHash, studyGoal]
    );

    const user = {
      id: result.insertId,
      full_name: full_name.trim(),
      email: normalizedEmail,
      daily_study_goal_mins: studyGoal
    };

    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      data: { token, user }
    });
  } catch (error) {
    console.error('Registration error:', error.code, error.message, error.stack);
    return res.status(500).json({
      message: 'Unable to create account. Please try again.'
    });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [users] = await pool.execute(
      'SELECT id, full_name, email, password_hash, daily_study_goal_mins FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const dbUser = users[0];
    const passwordMatches = await bcrypt.compare(
      password,
      dbUser.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const user = {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      daily_study_goal_mins: dbUser.daily_study_goal_mins
    };

    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({
      data: { token, user }
    });
  } catch (error) {
    console.error('Login error:', error.code, error.message, error.stack);
    return res.status(500).json({
      message: 'Unable to sign in. Please try again.'
    });
  }
});

module.exports = router;