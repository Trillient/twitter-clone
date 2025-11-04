import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';

const router: Router = express.Router();
const pool: Pool = createPool();

// Get all users (leaderboard)
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM users ORDER BY net_worth DESC'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user by ID
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE id = ?',
      [req.params.id]
    );
    const users = rows as any[];
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(users[0]);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Create user
router.post('/', async (req, res) => {
  try {
    const { id, username, displayName, netWorth, cryptoVerified, btcAddress } = req.body;
    await pool.execute(
      'INSERT INTO users (id, username, display_name, net_worth, crypto_verified, btc_address) VALUES (?, ?, ?, ?, ?, ?)',
      [id, username, displayName, netWorth || 0, cryptoVerified || false, btcAddress || null]
    );
    res.status(201).json({ success: true });
  } catch (error: any) {
    console.error('Error creating user:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Update user
router.put('/:id', async (req, res) => {
  try {
    const { displayName, netWorth, cryptoVerified, btcAddress } = req.body;
    await pool.execute(
      'UPDATE users SET display_name = ?, net_worth = ?, crypto_verified = ?, btc_address = ? WHERE id = ?',
      [displayName, netWorth, cryptoVerified, btcAddress, req.params.id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

export default router;
