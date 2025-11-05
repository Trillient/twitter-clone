import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';

const router: Router = express.Router();
const pool: Pool = createPool();

// Get all polls
router.get('/', async (req, res) => {
  try {
    const [polls] = await pool.execute(`
      SELECT 
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address
      FROM polls p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `);
    
    const pollsWithOptions = await Promise.all(
      (polls as any[]).map(async (poll) => {
        const [options] = await pool.execute(`
          SELECT 
            po.id,
            po.text,
            COUNT(pv.user_id) as votes,
            GROUP_CONCAT(DISTINCT pv.user_id) as voters
          FROM poll_options po
          LEFT JOIN poll_votes pv ON po.id = pv.option_id
          WHERE po.poll_id = ?
          GROUP BY po.id
        `, [poll.id]);
        
        // Calculate average net worth for each option
        const optionsWithAvgNetWorth = await Promise.all(
          (options as any[]).map(async (opt) => {
            let averageNetWorth = 0;
            if (opt.voters) {
              const voterIds = opt.voters.split(',');
              if (voterIds.length > 0) {
                const placeholders = voterIds.map(() => '?').join(',');
                const [voterNetWorths] = await pool.execute(
                  `SELECT AVG(net_worth) as avg_net_worth FROM users WHERE id IN (${placeholders})`,
                  voterIds
                );
                averageNetWorth = parseFloat((voterNetWorths as any[])[0]?.avg_net_worth || 0);
              }
            }
            
            return {
              id: opt.id,
              text: opt.text,
              votes: opt.votes || 0,
              voters: opt.voters ? opt.voters.split(',') : [],
              averageNetWorth,
            };
          })
        );
        
        return {
          id: poll.id,
          userId: poll.user_id,
          user: {
            id: poll.user_id,
            username: poll.username,
            displayName: poll.display_name,
            avatar: poll.avatar,
            netWorth: parseFloat(poll.net_worth),
            cryptoVerified: Boolean(poll.crypto_verified),
            btcAddress: poll.btc_address,
          },
          question: poll.question,
          options: optionsWithAvgNetWorth,
          createdAt: poll.created_at,
          expiresAt: poll.expires_at,
        };
      })
    );
    
    res.json(pollsWithOptions);
  } catch (error) {
    console.error('Error fetching polls:', error);
    res.status(500).json({ error: 'Failed to fetch polls' });
  }
});

// Get poll by ID
router.get('/:id', async (req, res) => {
  try {
    const [polls] = await pool.execute(`
      SELECT 
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address
      FROM polls p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `, [req.params.id]);
    
    const pollRows = polls as any[];
    if (pollRows.length === 0) {
      return res.status(404).json({ error: 'Poll not found' });
    }
    
    const poll = pollRows[0];
    const [options] = await pool.execute(`
      SELECT 
        po.id,
        po.text,
        COUNT(pv.user_id) as votes,
        GROUP_CONCAT(DISTINCT pv.user_id) as voters
      FROM poll_options po
      LEFT JOIN poll_votes pv ON po.id = pv.option_id
      WHERE po.poll_id = ?
      GROUP BY po.id
    `, [poll.id]);
    
    // Calculate average net worth for each option
    const optionsWithAvgNetWorth = await Promise.all(
      (options as any[]).map(async (opt) => {
        let averageNetWorth = 0;
        if (opt.voters) {
          const voterIds = opt.voters.split(',');
          if (voterIds.length > 0) {
            const placeholders = voterIds.map(() => '?').join(',');
            const [voterNetWorths] = await pool.execute(
              `SELECT AVG(net_worth) as avg_net_worth FROM users WHERE id IN (${placeholders})`,
              voterIds
            );
            averageNetWorth = parseFloat((voterNetWorths as any[])[0]?.avg_net_worth || 0);
          }
        }
        
        return {
          id: opt.id,
          text: opt.text,
          votes: opt.votes || 0,
          voters: opt.voters ? opt.voters.split(',') : [],
          averageNetWorth,
        };
      })
    );
    
    res.json({
      id: poll.id,
      userId: poll.user_id,
      user: {
        id: poll.user_id,
        username: poll.username,
        displayName: poll.display_name,
        avatar: poll.avatar,
        netWorth: parseFloat(poll.net_worth),
        cryptoVerified: Boolean(poll.crypto_verified),
        btcAddress: poll.btc_address,
      },
      question: poll.question,
      options: optionsWithAvgNetWorth,
      createdAt: poll.created_at,
      expiresAt: poll.expires_at,
    });
  } catch (error) {
    console.error('Error fetching poll:', error);
    res.status(500).json({ error: 'Failed to fetch poll' });
  }
});

// Create poll
router.post('/', async (req, res) => {
  try {
    const { id, userId, question, options, expiresAt } = req.body;
    
    // Check if user exists, create if not
    const [userRows] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );
    
    if ((userRows as any[]).length === 0) {
      // Create a default user if it doesn't exist
      await pool.execute(
        'INSERT INTO users (id, username, display_name, net_worth, crypto_verified) VALUES (?, ?, ?, ?, ?)',
        [userId, `user_${userId}`, 'User', 0, false]
      );
    }
    
    await pool.execute(
      'INSERT INTO polls (id, user_id, question, expires_at) VALUES (?, ?, ?, ?)',
      [id, userId, question, expiresAt ? expiresAt : null]
    );
    
    for (const option of options) {
      await pool.execute(
        'INSERT INTO poll_options (id, poll_id, text) VALUES (?, ?, ?)',
        [option.id, id, option.text]
      );
    }
    
    res.status(201).json({ success: true });
  } catch (error) {
    console.error('Error creating poll:', error);
    res.status(500).json({ error: 'Failed to create poll' });
  }
});

// Vote on poll
router.post('/:id/vote', async (req, res) => {
  try {
    const { optionId, userId } = req.body;
    const pollId = req.params.id;
    
    // Check if user exists, create if not
    const [userRows] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );
    
    if ((userRows as any[]).length === 0) {
      // Create a default user if it doesn't exist
      await pool.execute(
        'INSERT INTO users (id, username, display_name, net_worth, crypto_verified) VALUES (?, ?, ?, ?, ?)',
        [userId, `user_${userId}`, 'User', 0, false]
      );
    }
    
    // Check if user already voted
    const [existing] = await pool.execute(
      'SELECT * FROM poll_votes WHERE poll_id = ? AND user_id = ?',
      [pollId, userId]
    );
    
    if ((existing as any[]).length > 0) {
      // Remove existing vote
      await pool.execute(
        'DELETE FROM poll_votes WHERE poll_id = ? AND user_id = ?',
        [pollId, userId]
      );
    }
    
    // Add new vote
    await pool.execute(
      'INSERT INTO poll_votes (poll_id, option_id, user_id) VALUES (?, ?, ?)',
      [pollId, optionId, userId]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error voting on poll:', error);
    res.status(500).json({ error: 'Failed to vote on poll' });
  }
});

export default router;
