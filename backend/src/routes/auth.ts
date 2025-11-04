import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { createPool } from '../db/connection';

const router: Router = express.Router();
const pool: Pool = createPool();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Sign up
router.post('/signup', async (req, res) => {
  try {
    const { username, password, displayName } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if username already exists
    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if ((existing as any[]).length > 0) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);
    const userId = randomUUID();

    // Create user
    await pool.execute(
      'INSERT INTO users (id, username, password_hash, display_name) VALUES (?, ?, ?, ?)',
      [userId, username, passwordHash, displayName || username]
    );

    // Generate JWT token
    const token = jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '7d' });

    // Get created user
    const [userRows] = await pool.execute(
      'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
      [userId]
    );

    const user = (userRows as any[])[0];

    res.status(201).json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        avatar: user.avatar,
        netWorth: parseFloat(user.net_worth),
        cryptoVerified: Boolean(user.crypto_verified),
        btcAddress: user.btc_address,
      },
    });
  } catch (error) {
    console.error('Error signing up:', error);
    res.status(500).json({ error: 'Failed to sign up' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user
    const [userRows] = await pool.execute(
      'SELECT id, username, password_hash, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE username = ?',
      [username]
    );

    if ((userRows as any[]).length === 0) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const user = (userRows as any[])[0];

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Generate JWT token
    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        avatar: user.avatar,
        netWorth: parseFloat(user.net_worth),
        cryptoVerified: Boolean(user.crypto_verified),
        btcAddress: user.btc_address,
      },
    });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ error: 'Failed to log in' });
  }
});

// Verify token
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; username: string };

    const [userRows] = await pool.execute(
      'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
      [decoded.userId]
    );

    if ((userRows as any[]).length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = (userRows as any[])[0];

    res.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        avatar: user.avatar,
        netWorth: parseFloat(user.net_worth),
        cryptoVerified: Boolean(user.crypto_verified),
        btcAddress: user.btc_address,
      },
    });
  } catch (error) {
    console.error('Error verifying token:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
});

export default router;
