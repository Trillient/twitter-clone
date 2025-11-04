import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { createPool } from '../db/connection';

const router: Router = express.Router();
const pool: Pool = createPool();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_IOS_CLIENT_ID = process.env.GOOGLE_IOS_CLIENT_ID || '';

// Collect all valid client IDs (Web and iOS)
const googleClientIds = [GOOGLE_CLIENT_ID, GOOGLE_IOS_CLIENT_ID].filter(Boolean);

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID || GOOGLE_IOS_CLIENT_ID);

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

    // Check if user has a password (not a Google-only user)
    if (!user.password_hash) {
      return res.status(401).json({ error: 'This account uses Google Sign-In. Please use Google to sign in.' });
    }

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

// Google Sign-In
router.post('/google', async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({ error: 'Google ID token is required' });
    }

    if (googleClientIds.length === 0) {
      return res.status(500).json({ error: 'Google OAuth not configured' });
    }

    // Verify the Google ID token (accept tokens from either Web or iOS client)
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: googleClientIds.length > 1 ? googleClientIds : googleClientIds[0],
    });

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }

    const googleId = payload.sub;
    const email = payload.email;
    const displayName = payload.name || email?.split('@')[0] || 'User';
    const picture = payload.picture;

    // Check if user already exists with this Google ID
    const [existingUser] = await pool.execute(
      'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE google_id = ?',
      [googleId]
    );

    let user: any;

    if ((existingUser as any[]).length > 0) {
      // User exists, return them
      user = (existingUser as any[])[0];
    } else {
      // Check if email already exists (user might have signed up with password)
      const [emailUser] = await pool.execute(
        'SELECT id FROM users WHERE email = ?',
        [email]
      );

      if ((emailUser as any[]).length > 0) {
        // Update existing user with Google ID
        const existingUserId = (emailUser as any[])[0].id;
        await pool.execute(
          'UPDATE users SET google_id = ?, email = ?, avatar = ? WHERE id = ?',
          [googleId, email, picture, existingUserId]
        );

        const [updatedUser] = await pool.execute(
          'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
          [existingUserId]
        );
        user = (updatedUser as any[])[0];
      } else {
        // Create new user
        const userId = randomUUID();
        // Generate username from email or use a default
        const username = email?.split('@')[0] || `user_${Date.now()}`;

        // Ensure username is unique
        let finalUsername = username;
        let counter = 1;
        while (true) {
          const [check] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [finalUsername]
          );
          if ((check as any[]).length === 0) break;
          finalUsername = `${username}_${counter}`;
          counter++;
        }

        await pool.execute(
          'INSERT INTO users (id, username, google_id, email, display_name, avatar) VALUES (?, ?, ?, ?, ?, ?)',
          [userId, finalUsername, googleId, email, displayName, picture]
        );

        const [newUser] = await pool.execute(
          'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
          [userId]
        );
        user = (newUser as any[])[0];
      }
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
    console.error('Error with Google sign-in:', error);
    res.status(500).json({ error: 'Failed to authenticate with Google' });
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
