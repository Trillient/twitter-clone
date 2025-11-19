import { Pool } from 'mysql2/promise';
import { createPool } from './connection';

export async function runMigrations() {
  console.log('Running database migrations...');
  const pool: Pool = createPool();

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
      // Add password_hash column (nullable first)
      await pool.execute(
        `ALTER TABLE users
         ADD COLUMN password_hash VARCHAR(255) NULL AFTER username`
      );

      // Make it NOT NULL (with default for existing rows)
      await pool.execute(
        `ALTER TABLE users
         MODIFY COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT ''`
      );
    }

    // Fix expires_at column in polls table to allow NULL
    const [pollsColumns] = await pool.execute(
      `SELECT IS_NULLABLE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ?
       AND TABLE_NAME = 'polls'
       AND COLUMN_NAME = 'expires_at'`,
      [process.env.DB_NAME || 'stackd_db']
    );

    if ((pollsColumns as any[]).length > 0) {
      const column = (pollsColumns as any[])[0];
      if (column.IS_NULLABLE === 'NO') {
        await pool.execute(
          `ALTER TABLE polls
           MODIFY COLUMN expires_at TIMESTAMP NULL`
        );
      }
    }

    // Create messages table if it doesn't exist
    const [tables] = await pool.execute(
      `SELECT TABLE_NAME
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ?
       AND TABLE_NAME = 'messages'`,
      [process.env.DB_NAME || 'stackd_db']
    );

    if ((tables as any[]).length === 0) {
      console.log('Creating messages table...');
      await pool.execute(`
        CREATE TABLE messages (
          id VARCHAR(36) PRIMARY KEY,
          sender_id VARCHAR(36) NOT NULL,
          receiver_id VARCHAR(36) NOT NULL,
          content TEXT NOT NULL,
          seen BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
          INDEX idx_sender_id (sender_id),
          INDEX idx_receiver_id (receiver_id),
          INDEX idx_conversation (sender_id, receiver_id),
          INDEX idx_created_at (created_at DESC)
        )
      `);
      console.log('Messages table created successfully');
    }

    // Add image_url column to posts table if it doesn't exist
    const [postColumns] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ?
       AND TABLE_NAME = 'posts'
       AND COLUMN_NAME = 'image_url'`,
      [process.env.DB_NAME || 'stackd_db']
    );

    if ((postColumns as any[]).length === 0) {
      console.log('Adding image_url column to posts table...');
      await pool.execute(
        `ALTER TABLE posts ADD COLUMN image_url VARCHAR(500) NULL AFTER content`
      );
    }

    // Add image_url column to messages table if it doesn't exist
    const [messageColumns] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ?
       AND TABLE_NAME = 'messages'
       AND COLUMN_NAME = 'image_url'`,
      [process.env.DB_NAME || 'stackd_db']
    );

    if ((messageColumns as any[]).length === 0) {
      console.log('Adding image_url column to messages table...');
      await pool.execute(
        `ALTER TABLE messages ADD COLUMN image_url VARCHAR(500) NULL AFTER content`
      );
    }

    // GAMIFICATION MIGRATIONS

    // 1. Add stackd_points to users
    const [pointsColumn] = await pool.execute(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'stackd_points'`,
        [process.env.DB_NAME || 'stackd_db']
    );
    if ((pointsColumn as any[]).length === 0) {
        console.log('Adding stackd_points to users...');
        await pool.execute(`ALTER TABLE users ADD COLUMN stackd_points DECIMAL(15, 2) DEFAULT 1000.00`); // Start with 1000 SP
    }

    // 2. Create rug_pulls table
    const [rugTable] = await pool.execute(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'rug_pulls'`,
        [process.env.DB_NAME || 'stackd_db']
    );
    if ((rugTable as any[]).length === 0) {
        console.log('Creating rug_pulls table...');
        await pool.execute(`
            CREATE TABLE rug_pulls (
                id VARCHAR(36) PRIMARY KEY,
                post_id VARCHAR(36) NOT NULL,
                user_id VARCHAR(36) NOT NULL,
                wager_amount DECIMAL(15, 2) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
    }

    console.log('Migrations completed successfully');
  } catch (error: any) {
    console.error('Migration error:', error);
    if (error.code !== 'ER_DUP_FIELDNAME' && error.code !== 'ER_DUP_TABLE') {
      throw error;
    }
  }
}
