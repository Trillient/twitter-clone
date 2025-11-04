import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

async function migrate() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'stackd_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  try {
    // Check if password_hash column exists
    const [columns] = await pool.execute(
      `SELECT COLUMN_NAME 
       FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? 
       AND TABLE_NAME = 'users' 
       AND COLUMN_NAME = 'password_hash'`,
      [process.env.DB_NAME || 'stackd_db']
    );

    if ((columns as any[]).length === 0) {
      console.log('Adding password_hash column to users table...');
      
      // Add password_hash column (nullable for existing users)
      await pool.execute(
        `ALTER TABLE users 
         ADD COLUMN password_hash VARCHAR(255) NULL AFTER username`
      );

      // Make it NOT NULL after adding
      await pool.execute(
        `ALTER TABLE users 
         MODIFY COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT ''`
      );

      console.log('Migration completed successfully!');
    } else {
      console.log('password_hash column already exists. Skipping migration.');
    }
  } catch (error) {
    console.error('Migration error:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

migrate();
