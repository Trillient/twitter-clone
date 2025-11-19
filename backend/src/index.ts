import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import morgan from 'morgan';
import helmet from 'helmet';
import compression from 'compression';
import { existsSync } from 'fs';
import { Pool } from 'mysql2/promise';
import { createPool } from './db/connection';
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import postsRouter from './routes/posts';
import pollsRouter from './routes/polls';
import messagesRouter from './routes/messages';
import uploadRouter from './routes/upload';
import minioClient, { BUCKET_NAME } from './utils/storage';

import { runMigrations } from './db/migrate';

// Load .env.local if it exists (for local development), otherwise load .env
if (existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
} else {
  dotenv.config();
}

const app: Express = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(helmet());
app.use(compression());
app.use(morgan('dev'));
app.use(express.json());

// Initialize database connection
const pool: Pool = createPool();

// Run migration on startup
runMigrations().catch(err => {
  console.error('Failed to run migrations:', err);
});

// Image proxy endpoint - serves images from MinIO
app.get('/api/media/:folder/:filename', async (req: Request, res: Response) => {
  try {
    const { folder, filename } = req.params;
    const objectName = `${folder}/${filename}`;

    // Validate folder to prevent path traversal
    if (folder !== 'avatars' && folder !== 'posts' && folder !== 'messages') {
      return res.status(400).json({ error: 'Invalid folder' });
    }

    // Determine content type from file extension
    const getContentType = (filename: string): string => {
      const ext = filename.split('.').pop()?.toLowerCase();
      const contentTypes: Record<string, string> = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'svg': 'image/svg+xml',
      };
      return contentTypes[ext || ''] || 'image/jpeg';
    };

    // Get object from MinIO
    const dataStream = await minioClient.getObject(BUCKET_NAME, objectName);

    // Set appropriate headers
    res.setHeader('Content-Type', getContentType(filename));
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year

    // Pipe the stream to response
    dataStream.pipe(res);

    dataStream.on('error', (error: any) => {
      console.error('Error streaming file from MinIO:', error);
      if (!res.headersSent) {
        res.status(404).json({ error: 'Image not found' });
      }
    });
  } catch (error: any) {
    console.error('Error serving image:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to serve image' });
    }
  }
});

import { errorHandler } from './middleware/error';

// Routes
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/posts', postsRouter);
app.use('/api/polls', pollsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/upload', uploadRouter);

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
