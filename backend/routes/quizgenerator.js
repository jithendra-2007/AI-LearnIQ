const express = require('express');
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// Built-in SQL question bank
const QUESTION_BANKS = {
  sql: [
    {
      prompt: 'Which SQL statement retrieves records from a database table?',
      options: ['INSERT', 'SELECT', 'UPDATE', 'DELETE'],
      correct_option_index: 1,
      explanation: 'SELECT retrieves data from a table.',
      difficulty: 1,
    },
    {
      prompt: 'Which SQL clause filters rows based on a condition?',
      options: ['ORDER BY', 'GROUP BY', 'WHERE', 'DISTINCT'],
      correct_option_index: 2,
      explanation: 'WHERE filters rows based on a condition.',
      difficulty: 1,
    },
    {
      prompt: 'Which SQL function counts the number of rows?',
      options: ['SUM()', 'COUNT()', 'AVG()', 'MAX()'],
      correct_option_index: 1,
      explanation: 'COUNT() counts rows or non-NULL values.',
      difficulty: 1,
    },
    {
      prompt: 'Which clause sorts results in descending order?',
      options: ['GROUP BY', 'ORDER BY column DESC', 'WHERE', 'HAVING'],
      correct_option_index: 1,
      explanation: 'DESC sorts results from highest to lowest.',
      difficulty: 2,
    },
    {
      prompt: 'Which SQL command adds a new record?',
      options: ['CREATE', 'ALTER', 'INSERT INTO', 'DROP'],
      correct_option_index: 2,
      explanation: 'INSERT INTO adds a new row.',
      difficulty: 1,
    },
    {
      prompt: 'Which clause groups rows with the same values?',
      options: ['ORDER BY', 'GROUP BY', 'WHERE', 'LIMIT'],
      correct_option_index: 1,
      explanation: 'GROUP BY groups rows for aggregate calculations.',
      difficulty: 2,
    },
    {
      prompt: 'Which clause filters grouped records?',
      options: ['WHERE', 'ORDER BY', 'HAVING', 'DISTINCT'],
      correct_option_index: 2,
      explanation: 'HAVING filters groups after aggregation.',
      difficulty: 3,
    },
    {
      prompt: 'Which SQL keyword removes duplicate rows from a result?',
      options: ['UNIQUE', 'DISTINCT', 'REMOVE', 'FILTER'],
      correct_option_index: 1,
      explanation: 'DISTINCT returns unique result rows.',
      difficulty: 2,
    },
    {
      prompt: 'Which function calculates the average of numeric values?',
      options: ['COUNT()', 'SUM()', 'AVG()', 'MIN()'],
      correct_option_index: 2,
      explanation: 'AVG() calculates the arithmetic mean.',
      difficulty: 2,
    },
    {
      prompt: 'Which SQL command modifies existing records?',
      options: ['INSERT', 'UPDATE', 'CREATE', 'SELECT'],
      correct_option_index: 1,
      explanation: 'UPDATE modifies existing rows.',
      difficulty: 2,
    },
    {
      prompt: 'Which SQL operation combines matching rows from two tables?',
      options: ['JOIN', 'SORT', 'GROUP', 'ALTER'],
      correct_option_index: 0,
      explanation: 'JOIN combines related rows using a matching condition.',
      difficulty: 3,
    },
    {
      prompt: 'Which constraint uniquely identifies each row in a table?',
      options: ['CHECK', 'DEFAULT', 'PRIMARY KEY', 'NOT NULL'],
      correct_option_index: 2,
      explanation: 'A PRIMARY KEY uniquely identifies each row.',
      difficulty: 3,
    },
    {
      prompt: 'Which command permanently removes a table structure?',
      options: ['DELETE', 'UPDATE', 'DROP TABLE', 'TRUNCATE'],
      correct_option_index: 2,
      explanation: 'DROP TABLE removes the table itself.',
      difficulty: 3,
    },
    {
      prompt: 'What does a FOREIGN KEY establish?',
      options: [
        'A sorting order',
        'A relationship between tables',
        'A duplicate record',
        'A calculated column',
      ],
      correct_option_index: 1,
      explanation: 'A foreign key references a key in another or the same table.',
      difficulty: 4,
    },
    {
      prompt: 'Which database property ensures a transaction is all-or-nothing?',
      options: ['Consistency', 'Isolation', 'Atomicity', 'Durability'],
      correct_option_index: 2,
      explanation: 'Atomicity ensures a transaction completes fully or not at all.',
      difficulty: 4,
    },
    {
      prompt: 'Which SQL command removes all rows while retaining the table structure?',
      options: ['DROP TABLE', 'TRUNCATE TABLE', 'ALTER TABLE', 'CREATE TABLE'],
      correct_option_index: 1,
      explanation: 'TRUNCATE TABLE removes all rows but retains the table structure.',
      difficulty: 4,
    },
    {
      prompt: 'What is the main purpose of an index in a database?',
      options: [
        'Encrypt all records',
        'Speed up data retrieval',
        'Delete duplicate tables',
        'Replace primary keys',
      ],
      correct_option_index: 1,
      explanation: 'An index can improve lookup and query performance.',
      difficulty: 3,
    },
    {
      prompt: 'Which clause limits the number of returned rows in MySQL?',
      options: ['TOP', 'LIMIT', 'RANGE', 'ROWS ONLY'],
      correct_option_index: 1,
      explanation: 'LIMIT restricts how many rows a query returns.',
      difficulty: 2,
    },
    {
      prompt: 'Which normal form removes partial dependencies on a composite key?',
      options: ['1NF', '2NF', '3NF', 'BCNF'],
      correct_option_index: 1,
      explanation: 'Second Normal Form removes partial dependencies.',
      difficulty: 5,
    },
    {
      prompt: 'Which operator checks whether a value matches a pattern?',
      options: ['IN', 'BETWEEN', 'LIKE', 'EXISTS'],
      correct_option_index: 2,
      explanation: 'LIKE performs pattern matching, often with % and _ wildcards.',
      difficulty: 2,
    },
  ],
};

function detectBank(topicTitle, subjectName) {
  const text = `${topicTitle} ${subjectName}`.toLowerCase();

  if (
    text.includes('sql') ||
    text.includes('database') ||
    text.includes('mysql') ||
    text.includes('postgres')
  ) {
    return 'sql';
  }

  return null;
}

function shuffle(items) {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

// POST /api/v1/quiz-generator/generate
router.post('/generate', async (req, res) => {
  try {
    const {
      topic_id,
      question_count = 5,
      difficulty = 3,
    } = req.body;

    const count = Number(question_count);
    const level = Number(difficulty);

    if (!topic_id || !Number.isInteger(count) || ![5, 10, 20].includes(count)) {
      return res.status(400).json({
        message: 'Select a topic and choose 5, 10, or 20 questions.',
      });
    }

    if (!Number.isInteger(level) || level < 1 || level > 5) {
      return res.status(400).json({
        message: 'Difficulty must be between 1 and 5.',
      });
    }

    const [topics] = await pool.execute(
      `SELECT t.id, t.title, t.description, s.name AS subject_name
       FROM topics t
       INNER JOIN subjects s ON s.id = t.subject_id
       WHERE t.id = ? AND t.user_id = ?`,
      [topic_id, req.user.id]
    );

    if (topics.length === 0) {
      return res.status(404).json({ message: 'Topic not found.' });
    }

    const topic = topics[0];
    const bankName = detectBank(topic.title, topic.subject_name);

    if (!bankName) {
      return res.status(422).json({
        message: 'Automatic generation is not available for this topic yet.',
      });
    }

    const bank = QUESTION_BANKS[bankName];

    const matching = bank.filter((question) => question.difficulty <= level);
    const selected = shuffle(matching).slice(0, count);

    if (selected.length < count) {
      return res.status(422).json({
        message: `Only ${selected.length} suitable questions are available for this difficulty. Choose a higher difficulty or fewer questions.`,
      });
    }

    const questions = selected.map((question) => ({
      prompt: question.prompt,
      options: question.options,
      correct_option_index: question.correct_option_index,
      explanation: question.explanation,
    }));

    res.json({
      success: true,
      data: {
        title: `${topic.title} - Practice Quiz`,
        topic_id: topic.id,
        difficulty: level,
        time_limit_seconds: count * 60,
        questions,
        source: 'built_in_question_bank',
      },
    });
  } catch (error) {
    console.error('Quiz generation error:', error.message);
    res.status(500).json({
      message: 'Unable to generate quiz.',
    });
  }
});

module.exports = router;