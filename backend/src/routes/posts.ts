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

    // Get repost info separately to avoid GROUP BY issues
    const postIds = (rows as any[]).map((p: any) => p.id);
    const repostsMap = new Map(); // Map of post_id -> array of reposters

    if (postIds.length > 0) {
      try {
        const placeholders = postIds.map(() => '?').join(',');
        const [reposts] = await pool.execute(`
          SELECT
            rp.post_id,
            rp.reposted_by_user_id,
            rp_u.username as reposted_by_username,
            rp_u.display_name as reposted_by_display_name
          FROM reposts rp
          JOIN users rp_u ON rp.reposted_by_user_id = rp_u.id
          WHERE rp.post_id IN (${placeholders})
          ORDER BY rp.created_at DESC
        `, postIds);

        (reposts as any[]).forEach((r: any) => {
          if (!repostsMap.has(r.post_id)) {
            repostsMap.set(r.post_id, []);
          }
          repostsMap.get(r.post_id)!.push({
            id: r.reposted_by_user_id,
            username: r.reposted_by_username,
            displayName: r.reposted_by_display_name,
          });
        });
      } catch (error: any) {
        console.warn('Could not fetch reposts:', error.message);
      }
    }

    const posts = (rows as any[]).map(post => {
      const reposters = repostsMap.get(post.id) || [];
      return {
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
        repostedBy: reposters.length > 0 ? reposters[0] : undefined,
        repostedByUsers: reposters,
        repostCount: reposters.length,
      };
    });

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

// Get post with all replies (recursive)
router.get('/:id/full', async (req, res) => {
  try {
    const postId = req.params.id;

    // 1. Get the main post details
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
    `, [postId]);

    if ((postRows as any[]).length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const mainPost = (postRows as any[])[0];

    // 2. Get ALL descendants using Recursive CTE
    const [replyRows] = await pool.execute(`
      WITH RECURSIVE PostDescendants AS (
        SELECT id, parent_id, user_id, content, image_url, created_at, crypto_verified
        FROM posts
        WHERE parent_id = ?

        UNION ALL

        SELECT p.id, p.parent_id, p.user_id, p.content, p.image_url, p.created_at, p.crypto_verified
        FROM posts p
        INNER JOIN PostDescendants pd ON p.parent_id = pd.id
      )
      SELECT
        pd.*,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address,
        COUNT(DISTINCT pl.user_id) as likes,
        GROUP_CONCAT(DISTINCT pl.user_id) as liked_by
      FROM PostDescendants pd
      JOIN users u ON pd.user_id = u.id
      LEFT JOIN post_likes pl ON pd.id = pl.post_id
      GROUP BY pd.id
      ORDER BY pd.created_at ASC
    `, [postId]);

    // 3. Convert flat list of descendants into a tree structure
    const allReplies = (replyRows as any[]).map(r => ({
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
      replies: [], // Will be populated
      cryptoVerified: Boolean(r.crypto_verified),
      parentId: r.parent_id
    }));

    // Create a map for O(1) lookup
    const replyMap = new Map();
    allReplies.forEach(reply => {
      replyMap.set(reply.id, reply);
    });

    const rootReplies: any[] = [];

    allReplies.forEach(reply => {
      if (reply.parentId === postId) {
        rootReplies.push(reply);
      } else {
        const parent = replyMap.get(reply.parentId);
        if (parent) {
          parent.replies.push(reply);
        } else {
          // Parent might be deleted or missing, treat as root-level reply for now
          rootReplies.push(reply);
        }
      }
    });

    res.json({
      id: mainPost.id,
      userId: mainPost.user_id,
      user: {
        id: mainPost.user_id,
        username: mainPost.username,
        displayName: mainPost.display_name,
        avatar: mainPost.avatar,
        netWorth: parseFloat(mainPost.net_worth),
        cryptoVerified: Boolean(mainPost.crypto_verified),
        btcAddress: mainPost.btc_address,
      },
      content: mainPost.content,
      imageUrl: mainPost.image_url || null,
      createdAt: mainPost.created_at,
      likes: mainPost.likes || 0,
      likedBy: mainPost.liked_by ? mainPost.liked_by.split(',') : [],
      replies: rootReplies,
      replyCount: allReplies.length,
      cryptoVerified: Boolean(mainPost.crypto_verified),
    });
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ error: 'Failed to fetch post' });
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

// Upvote post
router.post('/:id/upvote', async (req, res) => {
  try {
    const { userId } = req.body;
    const postId = req.params.id;

    // Check if user exists
    const [userRows] = await pool.execute('SELECT id FROM users WHERE id = ?', [userId]);
    if ((userRows as any[]).length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if already upvoted
    const [existing] = await pool.execute(
      'SELECT * FROM post_upvotes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );

    if ((existing as any[]).length > 0) {
      // Remove upvote
      await pool.execute(
        'DELETE FROM post_upvotes WHERE post_id = ? AND user_id = ?',
        [postId, userId]
      );
      await pool.execute(
        'UPDATE posts SET upvotes = GREATEST(0, upvotes - 1) WHERE id = ?',
        [postId]
      );
    } else {
      // Add upvote (and remove downvote if exists)
      await pool.execute(
        'DELETE FROM post_downvotes WHERE post_id = ? AND user_id = ?',
        [postId, userId]
      );
      await pool.execute(
        'INSERT INTO post_upvotes (post_id, user_id) VALUES (?, ?)',
        [postId, userId]
      );
      // Update counts: +1 upvote, potentially -1 downvote if user switched
      // Simplest is to recount all, but for speed we'll just increment upvotes
      await pool.execute(
        'UPDATE posts SET upvotes = upvotes + 1 WHERE id = ?',
        [postId]
      );
      // Ensure downvotes are correct
      const [downCount] = await pool.execute('SELECT COUNT(*) as count FROM post_downvotes WHERE post_id = ?', [postId]);
      await pool.execute('UPDATE posts SET downvotes = ? WHERE id = ?', [(downCount as any[])[0].count, postId]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error upvoting post:', error);
    res.status(500).json({ error: 'Failed to upvote post' });
  }
});

// Downvote post
router.post('/:id/downvote', async (req, res) => {
  try {
    const { userId } = req.body;
    const postId = req.params.id;

    // Check if user exists
    const [userRows] = await pool.execute('SELECT id FROM users WHERE id = ?', [userId]);
    if ((userRows as any[]).length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if already downvoted
    const [existing] = await pool.execute(
      'SELECT * FROM post_downvotes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );

    if ((existing as any[]).length > 0) {
      // Remove downvote
      await pool.execute(
        'DELETE FROM post_downvotes WHERE post_id = ? AND user_id = ?',
        [postId, userId]
      );
      await pool.execute(
        'UPDATE posts SET downvotes = GREATEST(0, downvotes - 1) WHERE id = ?',
        [postId]
      );
    } else {
      // Add downvote (and remove upvote if exists)
      await pool.execute(
        'DELETE FROM post_upvotes WHERE post_id = ? AND user_id = ?',
        [postId, userId]
      );
      await pool.execute(
        'INSERT INTO post_downvotes (post_id, user_id) VALUES (?, ?)',
        [postId, userId]
      );
      // Update counts: +1 downvote, potentially -1 upvote
      await pool.execute(
        'UPDATE posts SET downvotes = downvotes + 1 WHERE id = ?',
        [postId]
      );
      // Ensure upvotes are correct
      const [upCount] = await pool.execute('SELECT COUNT(*) as count FROM post_upvotes WHERE post_id = ?', [postId]);
      await pool.execute('UPDATE posts SET upvotes = ? WHERE id = ?', [(upCount as any[])[0].count, postId]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error downvoting post:', error);
    res.status(500).json({ error: 'Failed to downvote post' });
  }
});

// Delete post
router.delete('/:id', async (req, res) => {
  try {
    const { userId } = req.body;
    const postId = req.params.id;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Check if post exists and verify ownership
    const [postRows] = await pool.execute(
      'SELECT id, user_id, image_url FROM posts WHERE id = ?',
      [postId]
    );

    if ((postRows as any[]).length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const post = (postRows as any[])[0];

    // Verify user owns the post
    if (post.user_id !== userId) {
      return res.status(403).json({ error: 'You can only delete your own posts' });
    }

    // Delete image from storage if it exists
    if (post.image_url) {
      try {
        const objectName = extractObjectNameFromUrl(post.image_url);
        if (objectName) {
          await deleteFile(objectName);
        }
      } catch (error: any) {
        console.warn('Error deleting image from storage:', error.message);
        // Continue with post deletion even if image deletion fails
      }
    }

    // Delete the post (CASCADE will handle related records like likes, reposts, replies)
    await pool.execute('DELETE FROM posts WHERE id = ?', [postId]);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting post:', error);
    res.status(500).json({ error: error.message || 'Failed to delete post' });
  }
});

// Repost (track repost without creating new post)
router.post('/:id/repost', async (req, res) => {
    try {
        const { userId } = req.body;
        const originalPostId = req.params.id;

        // Check if user exists, create if not
        const [userRows] = await pool.execute(
          'SELECT id, username, display_name FROM users WHERE id = ?',
          [userId]
        );

        if ((userRows as any[]).length === 0) {
          await pool.execute(
            'INSERT INTO users (id, username, display_name, net_worth, crypto_verified) VALUES (?, ?, ?, ?, ?)',
            [userId, `user_${userId}`, 'User', 0, false]
          );
        }

        // Check if post exists
        const [postRows] = await pool.execute(
          'SELECT id FROM posts WHERE id = ?',
          [originalPostId]
        );

        if ((postRows as any[]).length === 0) {
          return res.status(404).json({ error: 'Post not found' });
        }

        // Check if already reposted
        const repostId = `${originalPostId}_${userId}`;
        try {
          const [existing] = await pool.execute(
            'SELECT id FROM reposts WHERE post_id = ? AND reposted_by_user_id = ?',
            [originalPostId, userId]
          );

          if ((existing as any[]).length > 0) {
            // Already reposted, remove repost
            await pool.execute(
              'DELETE FROM reposts WHERE post_id = ? AND reposted_by_user_id = ?',
              [originalPostId, userId]
            );
            res.json({ success: true, reposted: false });
          } else {
            // Add repost
            await pool.execute(
              'INSERT INTO reposts (id, post_id, reposted_by_user_id) VALUES (?, ?, ?)',
              [repostId, originalPostId, userId]
            );
            res.json({ success: true, reposted: true });
          }
        } catch (error: any) {
            // Fallback for missing table
            res.status(500).json({ error: 'Reposts table missing' });
        }
      } catch (error: any) {
        console.error('Error reposting:', error);
        res.status(500).json({ error: error.message || 'Failed to repost' });
      }
});

export default router;
