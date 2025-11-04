import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';

const router: Router = express.Router();
const pool: Pool = createPool();

// Get all posts
router.get('/', async (req, res) => {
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
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      WHERE p.parent_id IS NULL
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `);
    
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
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      cryptoVerified: Boolean(post.crypto_verified),
    }));
    
    res.json(posts);
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get post by ID
router.get('/:id', async (req, res) => {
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
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      WHERE p.id = ?
      GROUP BY p.id
    `, [req.params.id]);
    
    const posts = rows as any[];
    if (posts.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    const post = posts[0];
    res.json({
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
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies: [],
      cryptoVerified: Boolean(post.crypto_verified),
    });
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ error: 'Failed to fetch post' });
  }
});

// Create post
router.post('/', async (req, res) => {
  try {
    const { id, userId, content, parentId } = req.body;
    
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
      'INSERT INTO posts (id, user_id, content, parent_id) VALUES (?, ?, ?, ?)',
      [id, userId, content, parentId || null]
    );
    res.status(201).json({ success: true });
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Like/unlike post
router.post('/:id/like', async (req, res) => {
  try {
    const { userId } = req.body;
    const postId = req.params.id;
    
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
    
    // Check if already liked
    const [existing] = await pool.execute(
      'SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );
    
    if ((existing as any[]).length > 0) {
      // Unlike
      await pool.execute(
        'DELETE FROM post_likes WHERE post_id = ? AND user_id = ?',
        [postId, userId]
      );
      await pool.execute(
        'UPDATE posts SET likes = GREATEST(0, likes - 1) WHERE id = ?',
        [postId]
      );
    } else {
      // Like
      await pool.execute(
        'INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)',
        [postId, userId]
      );
      await pool.execute(
        'UPDATE posts SET likes = likes + 1 WHERE id = ?',
        [postId]
      );
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error liking post:', error);
    res.status(500).json({ error: 'Failed to like post' });
  }
});

export default router;
