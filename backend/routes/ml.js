const express = require('express');

const router = express.Router();

const ML_SERVICE_URL = 'http://127.0.0.1:8000';

router.get('/health', async (req, res) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/health`);

    if (!response.ok) {
      throw new Error('Python ML service returned an error');
    }

    const data = await response.json();

    res.json({
      success: true,
      data
    });

  } catch (error) {
    console.error('ML service connection error:', error.message);

    res.status(503).json({
      success: false,
      message: 'Python ML service is unavailable.'
    });
  }
});

module.exports = router;