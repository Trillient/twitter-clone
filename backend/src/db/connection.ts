import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { existsSync } from 'fs';

// Load .env.local if it exists (for local development), otherwise load .env
if (existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
} else {
  dotenv.config();
}

export function createPool() {
  return mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'stackd_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
}
