import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'mysql2/promise';
import { createPool } from './db/connection';
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import postsRouter from './routes/posts';
import pollsRouter from './routes/polls';
import messagesRouter from './routes/messages';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database connection
const pool: Pool = createPool();

// Run migration on startup
(async () => {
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
          \`read\` BOOLEAN DEFAULT FALSE,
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
    } else {
      console.log('Messages table already exists');
    }
  } catch (error: any) {
    console.error('Migration error:', error);
    if (error.code !== 'ER_DUP_FIELDNAME' && error.code !== 'ER_DUP_TABLE') {
      throw error;
    }
  }
})();

// Routes
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/posts', postsRouter);
app.use('/api/polls', pollsRouter);
app.use('/api/messages', messagesRouter);

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
