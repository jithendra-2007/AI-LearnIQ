const pool = require('./db');

async function testConnection() {
  try {
    const connection = await pool.getConnection();

    console.log('SUCCESS: MySQL connected!');
    console.log('Database: ai_learniq');

    connection.release();
    await pool.end();
  } catch (error) {
    console.error('MySQL connection failed:', error.message);
    process.exitCode = 1;
  }
}

testConnection();