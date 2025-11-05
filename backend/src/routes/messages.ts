import express, { Router } from 'express';
import multer from 'multer';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';
import { randomUUID } from 'crypto';
import { uploadFile } from '../utils/storage';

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

// Get all conversations for a user
router.get('/conversations/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Get all unique conversations where user is either sender or receiver
    // First, get all unique conversation partners
    const [partnerRows] = await pool.execute(`
      SELECT DISTINCT
        CASE 
          WHEN sender_id = ? THEN receiver_id
          ELSE sender_id
        END as other_user_id
      FROM messages
      WHERE sender_id = ? OR receiver_id = ?
    `, [userId, userId, userId]);
    
    const conversations = await Promise.all(
      (partnerRows as any[]).map(async (row) => {
        const otherUserId = row.other_user_id;
        
        // Get user info
        const [userRows] = await pool.execute(
          'SELECT id, username, display_name, avatar, net_worth, crypto_verified, btc_address FROM users WHERE id = ?',
          [otherUserId]
        );
        
        if ((userRows as any[]).length === 0) {
          return null;
        }
        
        const userData = (userRows as any[])[0];
        
        // Get last message
        const [lastMessageRows] = await pool.execute(`
          SELECT sender_id, content, image_url, created_at, seen
          FROM messages
          WHERE (sender_id = ? AND receiver_id = ?) 
             OR (sender_id = ? AND receiver_id = ?)
          ORDER BY created_at DESC
          LIMIT 1
        `, [userId, otherUserId, otherUserId, userId]);
        
        // Get unread count
        const [unreadRows] = await pool.execute(`
          SELECT COUNT(*) as count
          FROM messages
          WHERE sender_id = ? AND receiver_id = ? AND seen = FALSE
        `, [otherUserId, userId]);
        
        const lastMessage = (lastMessageRows as any[])[0];
        const unreadCount = (unreadRows as any[])[0]?.count || 0;
        
        return {
          userId: otherUserId,
          user: {
            id: otherUserId,
            username: userData.username,
            displayName: userData.display_name,
            avatar: userData.avatar,
            netWorth: parseFloat(userData.net_worth),
            cryptoVerified: Boolean(userData.crypto_verified),
            btcAddress: userData.btc_address,
          },
          lastMessage: lastMessage?.content || null,
          lastMessageImageUrl: lastMessage?.image_url || null,
          lastMessageSenderId: lastMessage?.sender_id || null,
          lastMessageTime: lastMessage?.created_at || null,
          unreadCount: Number(unreadCount),
        };
      })
    );
    
    // Filter out nulls and sort by last message time
    const validConversations = conversations
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .sort((a, b) => {
        if (!a.lastMessageTime) return 1;
        if (!b.lastMessageTime) return -1;
        return new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime();
      });
    
    res.json(validConversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Get messages between two users
router.get('/:userId/:otherUserId', async (req, res) => {
  try {
    const { userId, otherUserId } = req.params;
    
    const [rows] = await pool.execute(`
      SELECT 
        m.id,
        m.sender_id,
        m.receiver_id,
        m.content,
        m.image_url,
        m.seen as is_seen,
        m.created_at,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE (m.sender_id = ? AND m.receiver_id = ?) 
         OR (m.sender_id = ? AND m.receiver_id = ?)
      ORDER BY m.created_at ASC
    `, [userId, otherUserId, otherUserId, userId]);
    
    // Mark messages as seen
    await pool.execute(`
      UPDATE messages 
      SET seen = TRUE 
      WHERE sender_id = ? AND receiver_id = ? AND seen = FALSE
    `, [otherUserId, userId]);
    
    // Get reactions for each message
    const messageIds = (rows as any[]).map((r: any) => r.id);
    const reactionsMap = new Map();
    
    if (messageIds.length > 0) {
      try {
        const placeholders = messageIds.map(() => '?').join(',');
        const [reactionRows] = await pool.execute(`
          SELECT message_id, emoji
          FROM message_reactions
          WHERE message_id IN (${placeholders})
        `, messageIds);
        
        (reactionRows as any[]).forEach((r: any) => {
          if (!reactionsMap.has(r.message_id)) {
            reactionsMap.set(r.message_id, []);
          }
          reactionsMap.get(r.message_id)!.push(r.emoji);
        });
      } catch (error: any) {
        // If message_reactions table doesn't exist, that's okay
        console.warn('Could not fetch reactions (table may not exist):', error.message);
      }
    }
    
    const messages = (rows as any[]).map(msg => ({
      id: msg.id,
      senderId: msg.sender_id,
      receiverId: msg.receiver_id,
      content: msg.content,
      imageUrl: msg.image_url || null,
      createdAt: msg.created_at,
      seen: Boolean(msg.is_seen),
      reactions: reactionsMap.get(msg.id) || [],
      sender: {
        id: msg.sender_id,
        username: msg.username,
        displayName: msg.display_name,
        avatar: msg.avatar,
        netWorth: parseFloat(msg.net_worth),
        cryptoVerified: Boolean(msg.crypto_verified),
        btcAddress: msg.btc_address,
      },
    }));
    
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Send a message
router.post('/', upload.single('image'), async (req, res) => {
  try {
    const { senderId, receiverId, content } = req.body;
    
    if (!senderId || !receiverId) {
      return res.status(400).json({ error: 'senderId and receiverId are required' });
    }
    
    if (!content && !req.file) {
      return res.status(400).json({ error: 'Either content or image is required' });
    }
    
    const messageId = randomUUID();
    
    // Upload image if provided
    let imageUrl = null;
    if (req.file) {
      imageUrl = await uploadFile(req.file, 'messages');
    }
    
    await pool.execute(
      'INSERT INTO messages (id, sender_id, receiver_id, content, image_url) VALUES (?, ?, ?, ?, ?)',
      [messageId, senderId, receiverId, content || '', imageUrl]
    );
    
    // Get the created message with sender info
    const [rows] = await pool.execute(`
      SELECT 
        m.id,
        m.sender_id,
        m.receiver_id,
        m.content,
        m.image_url,
        m.seen as is_seen,
        m.created_at,
        u.username,
        u.display_name,
        u.avatar,
        u.net_worth,
        u.crypto_verified,
        u.btc_address
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.id = ?
    `, [messageId]);
    
    const message = (rows as any[])[0];
    
    res.status(201).json({
      id: message.id,
      senderId: message.sender_id,
      receiverId: message.receiver_id,
      content: message.content,
      imageUrl: message.image_url || null,
      createdAt: message.created_at,
      seen: Boolean(message.is_seen),
      reactions: [],
      sender: {
        id: message.sender_id,
        username: message.username,
        displayName: message.display_name,
        avatar: message.avatar,
        netWorth: parseFloat(message.net_worth),
        cryptoVerified: Boolean(message.crypto_verified),
        btcAddress: message.btc_address,
      },
    });
  } catch (error: any) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: error.message || 'Failed to send message' });
  }
});

// React to a message
router.post('/:messageId/react', async (req, res) => {
  try {
    const { messageId } = req.params;
    const { userId, emoji } = req.body;
    
    if (!userId || !emoji) {
      return res.status(400).json({ error: 'userId and emoji are required' });
    }
    
    // Check if message exists
    const [messageRows] = await pool.execute(
      'SELECT id FROM messages WHERE id = ?',
      [messageId]
    );
    
    if ((messageRows as any[]).length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    // Create message_reactions table if it doesn't exist
    try {
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS message_reactions (
          id VARCHAR(36) PRIMARY KEY,
          message_id VARCHAR(36) NOT NULL,
          user_id VARCHAR(36) NOT NULL,
          emoji VARCHAR(10) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE KEY unique_reaction (message_id, user_id, emoji),
          INDEX idx_message_id (message_id)
        )
      `);
    } catch (error: any) {
      // Table might already exist, that's okay
      if (error.code !== 'ER_TABLE_EXISTS_ERROR') {
        console.warn('Error creating message_reactions table:', error.message);
      }
    }
    
    // Check if reaction already exists
    const reactionId = `${messageId}_${userId}_${emoji}`;
    const [existing] = await pool.execute(
      'SELECT id FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?',
      [messageId, userId, emoji]
    );
    
    if ((existing as any[]).length > 0) {
      // Remove reaction
      await pool.execute(
        'DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?',
        [messageId, userId, emoji]
      );
      res.json({ success: true, added: false });
    } else {
      // Add reaction
      await pool.execute(
        'INSERT INTO message_reactions (id, message_id, user_id, emoji) VALUES (?, ?, ?, ?)',
        [reactionId, messageId, userId, emoji]
      );
      res.json({ success: true, added: true });
    }
  } catch (error: any) {
    console.error('Error reacting to message:', error);
    res.status(500).json({ error: error.message || 'Failed to react to message' });
  }
});

export default router;

