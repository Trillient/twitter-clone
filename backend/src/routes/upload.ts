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

// Upload profile picture
router.post('/:id/avatar', upload.single('avatar'), async (req, res) => {
  try {
    const userId = req.params.id;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Get current user to check if avatar exists and delete old one
    const [userRows] = await pool.execute(
      'SELECT avatar FROM users WHERE id = ?',
      [userId]
    );

    const users = userRows as any[];
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete old avatar if it exists (before uploading new one)
    const oldAvatar = users[0].avatar;
    if (oldAvatar) {
      try {
        const oldObjectName = extractObjectNameFromUrl(oldAvatar);
        if (oldObjectName) {
          console.log(`Deleting old avatar: ${oldObjectName}`);
          await deleteFile(oldObjectName);
        } else {
          console.warn(`Could not extract object name from URL: ${oldAvatar}`);
        }
      } catch (error) {
        console.error('Error deleting old avatar (non-fatal):', error);
        // Continue with upload even if deletion fails
      }
    }

    // Upload new avatar
    const avatarUrl = await uploadFile(req.file, 'avatars');

    // Update user with new avatar URL
    await pool.execute(
      'UPDATE users SET avatar = ? WHERE id = ?',
      [avatarUrl, userId]
    );

    // Get updated user data to return
    const [updatedUserRows] = await pool.execute(
      'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
      [userId]
    );

    const updatedUser = (updatedUserRows as any[])[0];

    res.json({
      success: true,
      avatar: avatarUrl,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        displayName: updatedUser.display_name,
        avatar: updatedUser.avatar,
        netWorth: parseFloat(updatedUser.net_worth),
        cryptoVerified: Boolean(updatedUser.crypto_verified),
        btcAddress: updatedUser.btc_address,
      },
    });
  } catch (error: any) {
    console.error('Error uploading avatar:', error);
    res.status(500).json({ error: error.message || 'Failed to upload avatar' });
  }
});

// Upload post image
router.post('/posts/:postId/image', upload.single('image'), async (req, res) => {
  try {
    const postId = req.params.postId;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Check if post exists
    const [postRows] = await pool.execute(
      'SELECT image_url FROM posts WHERE id = ?',
      [postId]
    );

    const posts = postRows as any[];
    if (posts.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Delete old image if it exists
    const oldImageUrl = posts[0].image_url;
    if (oldImageUrl) {
      const oldObjectName = extractObjectNameFromUrl(oldImageUrl);
      if (oldObjectName) {
        await deleteFile(oldObjectName);
      }
    }

    // Upload new image
    const imageUrl = await uploadFile(req.file, 'posts');

    // Update post with new image URL
    await pool.execute(
      'UPDATE posts SET image_url = ? WHERE id = ?',
      [imageUrl, postId]
    );

    res.json({ success: true, imageUrl });
  } catch (error: any) {
    console.error('Error uploading post image:', error);
    res.status(500).json({ error: error.message || 'Failed to upload image' });
  }
});

export default router;

