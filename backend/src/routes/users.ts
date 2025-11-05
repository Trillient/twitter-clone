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

// Check username availability
router.get('/check-username/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const [rows] = await pool.execute(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );
    res.json({ available: (rows as any[]).length === 0 });
  } catch (error) {
    console.error('Error checking username:', error);
    res.status(500).json({ error: 'Failed to check username' });
  }
});

// Get user's posts (including reposts)
router.get('/:id/posts', async (req, res) => {
  try {
    // Get original posts
    const [rows] = await pool.execute(`
      SELECT 
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address,
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by,
        COUNT(DISTINCT r.id) as reply_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      LEFT JOIN posts r ON r.parent_id = p.id
      WHERE p.user_id = ? AND p.parent_id IS NULL
      GROUP BY p.id, p.image_url
      ORDER BY p.created_at DESC
    `, [req.params.id]);

    // Get reposted posts
    const [repostedRows] = await pool.execute(`
      SELECT 
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address,
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by,
        COUNT(DISTINCT r.id) as reply_count,
        rp.created_at as reposted_at
      FROM reposts rp
      JOIN posts p ON rp.post_id = p.id
      JOIN users u ON p.user_id = u.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      LEFT JOIN posts r ON r.parent_id = p.id
      WHERE rp.reposted_by_user_id = ? AND p.parent_id IS NULL
      GROUP BY p.id, p.image_url, rp.created_at
      ORDER BY reposted_at DESC
    `, [req.params.id]);

    const originalPosts = (rows as any[]).map(post => ({
      id: post.id,
      userId: post.user_id,
      user: {
        id: post.user_id,
        username: post.username,
        displayName: post.display_name,
        avatar: post.avatar,
        netWorth: parseFloat(post.net_worth),
        cryptoVerified: Boolean(post.crypto_verified),
        btcAddress: post.btc_address,
      },
      content: post.content,
      imageUrl: post.image_url || null,
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      replyCount: post.reply_count || 0,
      cryptoVerified: Boolean(post.crypto_verified),
      isRepost: false,
      repostedAt: null as string | null,
    }));

    const repostedPosts = (repostedRows as any[]).map(post => ({
      id: post.id,
      userId: post.user_id,
      user: {
        id: post.user_id,
        username: post.username,
        displayName: post.display_name,
        avatar: post.avatar,
        netWorth: parseFloat(post.net_worth),
        cryptoVerified: Boolean(post.crypto_verified),
        btcAddress: post.btc_address,
      },
      content: post.content,
      imageUrl: post.image_url || null,
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      replyCount: post.reply_count || 0,
      cryptoVerified: Boolean(post.crypto_verified),
      isRepost: true,
      repostedAt: post.reposted_at,
    }));

    // Combine and sort by created_at/reposted_at
    const allPosts = [...originalPosts, ...repostedPosts].sort((a, b) => {
      const aTime = a.isRepost && a.repostedAt ? new Date(a.repostedAt).getTime() : new Date(a.createdAt).getTime();
      const bTime = b.isRepost && b.repostedAt ? new Date(b.repostedAt).getTime() : new Date(b.createdAt).getTime();
      return bTime - aTime;
    });

    res.json(allPosts);
  } catch (error: any) {
    console.error('Error fetching user posts:', error);
    // If reposts table doesn't exist, return just original posts
    if (error.code === 'ER_NO_SUCH_TABLE') {
      const [rows] = await pool.execute(`
        SELECT 
          p.*,
          u.username,
          u.display_name,
          u.avatar,
          u.net_worth,
          u.crypto_verified,
          u.btc_address,
          COUNT(DISTINCT pl.user_id) as likes,
          GROUP_CONCAT(DISTINCT pl.user_id) as liked_by,
          COUNT(DISTINCT r.id) as reply_count
        FROM posts p
        JOIN users u ON p.user_id = u.id
        LEFT JOIN post_likes pl ON p.id = pl.post_id
        LEFT JOIN posts r ON r.parent_id = p.id
        WHERE p.user_id = ? AND p.parent_id IS NULL
        GROUP BY p.id, p.image_url
        ORDER BY p.created_at DESC
      `, [req.params.id]);

      const posts = (rows as any[]).map(post => ({
        id: post.id,
        userId: post.user_id,
        user: {
          id: post.user_id,
          username: post.username,
          displayName: post.display_name,
          avatar: post.avatar,
          netWorth: parseFloat(post.net_worth),
          cryptoVerified: Boolean(post.crypto_verified),
          btcAddress: post.btc_address,
        },
        content: post.content,
        imageUrl: post.image_url || null,
        createdAt: post.created_at,
        likes: post.likes || 0,
        likedBy: post.liked_by ? post.liked_by.split(',') : [],
        replies: [],
        replyCount: post.reply_count || 0,
        cryptoVerified: Boolean(post.crypto_verified),
        isRepost: false,
      }));
      res.json(posts);
    } else {
      res.status(500).json({ error: 'Failed to fetch user posts' });
    }
  }
});

// Get user's liked posts
router.get('/:id/liked-posts', async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT 
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address,
        COUNT(DISTINCT pl2.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl2.user_id) as liked_by,
        COUNT(DISTINCT r.id) as reply_count,
        MAX(pl.created_at) as liked_at
      FROM posts p
      JOIN users u ON p.user_id = u.id
      JOIN post_likes pl ON p.id = pl.post_id AND pl.user_id = ?
      LEFT JOIN post_likes pl2 ON p.id = pl2.post_id
      LEFT JOIN posts r ON r.parent_id = p.id
      WHERE p.parent_id IS NULL
      GROUP BY p.id, p.image_url
      ORDER BY liked_at DESC
    `, [req.params.id]);

    const posts = (rows as any[]).map(post => ({
      id: post.id,
      userId: post.user_id,
      user: {
        id: post.user_id,
        username: post.username,
        displayName: post.display_name,
        avatar: post.avatar,
        netWorth: parseFloat(post.net_worth),
        cryptoVerified: Boolean(post.crypto_verified),
        btcAddress: post.btc_address,
      },
      content: post.content,
      imageUrl: post.image_url || null,
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      replyCount: post.reply_count || 0,
      cryptoVerified: Boolean(post.crypto_verified),
    }));

    res.json(posts);
  } catch (error) {
    console.error('Error fetching user liked posts:', error);
    res.status(500).json({ error: 'Failed to fetch user liked posts' });
  }
});

// Get user's reply posts (posts where user has replied)
router.get('/:id/replies', async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT DISTINCT
        p.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address,
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by,
        COUNT(DISTINCT r.id) as reply_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      JOIN posts rp ON rp.parent_id = p.id AND rp.user_id = ?
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      LEFT JOIN posts r ON r.parent_id = p.id
      WHERE p.parent_id IS NULL
      GROUP BY p.id, p.image_url
      ORDER BY MAX(rp.created_at) DESC
    `, [req.params.id]);

    const posts = (rows as any[]).map(post => ({
      id: post.id,
      userId: post.user_id,
      user: {
        id: post.user_id,
        username: post.username,
        displayName: post.display_name,
        avatar: post.avatar,
        netWorth: parseFloat(post.net_worth),
        cryptoVerified: Boolean(post.crypto_verified),
        btcAddress: post.btc_address,
      },
      content: post.content,
      imageUrl: post.image_url || null,
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      replyCount: post.reply_count || 0,
      cryptoVerified: Boolean(post.crypto_verified),
    }));

    res.json(posts);
  } catch (error) {
    console.error('Error fetching user reply posts:', error);
    res.status(500).json({ error: 'Failed to fetch user reply posts' });
  }
});

// Update user
router.put('/:id', async (req, res) => {
  try {
    const { displayName, username, netWorth, cryptoVerified, btcAddress } = req.body;

    // If username is being changed, check availability
    if (username) {
      const [existing] = await pool.execute(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [username, req.params.id]
      );

      if ((existing as any[]).length > 0) {
        return res.status(409).json({ error: 'Username already exists' });
      }
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (displayName !== undefined) {
      updates.push('display_name = ?');
      values.push(displayName);
    }
    if (username !== undefined) {
      updates.push('username = ?');
      values.push(username);
    }
    if (netWorth !== undefined) {
      updates.push('net_worth = ?');
      values.push(netWorth);
    }
    if (cryptoVerified !== undefined) {
      updates.push('crypto_verified = ?');
      values.push(cryptoVerified);
    }
    if (btcAddress !== undefined) {
      updates.push('btc_address = ?');
      values.push(btcAddress);
    }

    if (updates.length === 0) {
      return res.json({ success: true });
    }

    values.push(req.params.id);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    // Get updated user
    const [userRows] = await pool.execute(
      'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
      [req.params.id]
    );

    const user = (userRows as any[])[0];
    res.json({
      success: true,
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
  } catch (error: any) {
    console.error('Error updating user:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    res.status(500).json({ error: 'Failed to update user' });
  }
});

export default router;
