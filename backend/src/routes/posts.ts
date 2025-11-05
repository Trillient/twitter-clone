import express, { Router } from 'express';
import multer from 'multer';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';
import { uploadFile, deleteFile, extractObjectNameFromUrl } from '../utils/storage';

const router: Router = express.Router();
const pool: Pool = createPool();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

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
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by,
        COUNT(DISTINCT r.id) as reply_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id
      LEFT JOIN posts r ON r.parent_id = p.id
      WHERE p.parent_id IS NULL
      GROUP BY p.id, p.image_url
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
      imageUrl: post.image_url || null,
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
router.post('/', upload.single('image'), async (req, res) => {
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
    
    // Upload image if provided
    let imageUrl = null;
    if (req.file) {
      imageUrl = await uploadFile(req.file, 'posts');
    }
    
    await pool.execute(
      'INSERT INTO posts (id, user_id, content, image_url, parent_id) VALUES (?, ?, ?, ?, ?)',
      [id, userId, content, imageUrl, parentId || null]
    );
    res.status(201).json({ success: true, imageUrl });
  } catch (error: any) {
    console.error('Error creating post:', error);
    res.status(500).json({ error: error.message || 'Failed to create post' });
  }
});

// Get post with replies (comments)
router.get('/:id/replies', async (req, res) => {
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
      WHERE p.parent_id = ?
      GROUP BY p.id
      ORDER BY p.created_at ASC
    `, [req.params.id]);
    
    const replies = (rows as any[]).map(post => ({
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
      cryptoVerified: Boolean(post.crypto_verified),
    }));
    
    res.json(replies);
  } catch (error) {
    console.error('Error fetching replies:', error);
    res.status(500).json({ error: 'Failed to fetch replies' });
  }
});

// Get post with all replies
router.get('/:id/full', async (req, res) => {
  try {
    // Get main post
    const [postRows] = await pool.execute(`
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
    
    if ((postRows as any[]).length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    const post = (postRows as any[])[0];
    
    // Get replies
    const [replyRows] = await pool.execute(`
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
      WHERE p.parent_id = ?
      GROUP BY p.id
      ORDER BY p.created_at ASC
    `, [req.params.id]);
    
    const replies = (replyRows as any[]).map(r => ({
      id: r.id,
      userId: r.user_id,
      user: {
        id: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatar: r.avatar,
        netWorth: parseFloat(r.net_worth),
        cryptoVerified: Boolean(r.crypto_verified),
        btcAddress: r.btc_address,
      },
      content: r.content,
      imageUrl: r.image_url || null,
      createdAt: r.created_at,
      likes: r.likes || 0,
      likedBy: r.liked_by ? r.liked_by.split(',') : [],
      replies: [],
      cryptoVerified: Boolean(r.crypto_verified),
    }));
    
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
      imageUrl: post.image_url || null,
      createdAt: post.created_at,
      likes: post.likes || 0,
      likedBy: post.liked_by ? post.liked_by.split(',') : [],
      replies,
      replyCount: replies.length,
      cryptoVerified: Boolean(post.crypto_verified),
    });
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ error: 'Failed to fetch post' });
  }
});

// Repost (create a new post that references the original)
router.post('/:id/repost', async (req, res) => {
  try {
    const { userId } = req.body;
    const originalPostId = req.params.id;
    
    // Check if user exists, create if not
    const [userRows] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );
    
    if ((userRows as any[]).length === 0) {
      await pool.execute(
        'INSERT INTO users (id, username, display_name, net_worth, crypto_verified) VALUES (?, ?, ?, ?, ?)',
        [userId, `user_${userId}`, 'User', 0, false]
      );
    }
    
    // Get original post
    const [originalPost] = await pool.execute(
      'SELECT * FROM posts WHERE id = ?',
      [originalPostId]
    );
    
    if ((originalPost as any[]).length === 0) {
      return res.status(404).json({ error: 'Original post not found' });
    }
    
    // Create repost - for now, we'll just create a new post with the content
    // In a full implementation, you might want a separate reposts table
    const repostId = Date.now().toString();
    const repostContent = `Repost: ${(originalPost as any[])[0].content}`;
    
    await pool.execute(
      'INSERT INTO posts (id, user_id, content, parent_id) VALUES (?, ?, ?, ?)',
      [repostId, userId, repostContent, null]
    );
    
    res.status(201).json({ success: true, id: repostId });
  } catch (error) {
    console.error('Error reposting:', error);
    res.status(500).json({ error: 'Failed to repost' });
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
