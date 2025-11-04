import express, { Router } from 'express';
import { Pool } from 'mysql2/promise';
import { createPool } from '../db/connection';
import { randomUUID } from 'crypto';

const router: Router = express.Router();
const pool: Pool = createPool();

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
          SELECT content, created_at, \`read\`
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
          WHERE sender_id = ? AND receiver_id = ? AND \`read\` = FALSE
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
        m.\`read\` as is_read,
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
    
    // Mark messages as read
    await pool.execute(`
      UPDATE messages 
      SET \`read\` = TRUE 
      WHERE sender_id = ? AND receiver_id = ? AND \`read\` = FALSE
    `, [otherUserId, userId]);
    
    const messages = (rows as any[]).map(msg => ({
      id: msg.id,
      senderId: msg.sender_id,
      receiverId: msg.receiver_id,
      content: msg.content,
      createdAt: msg.created_at,
      read: Boolean(msg.is_read),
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
router.post('/', async (req, res) => {
  try {
    const { senderId, receiverId, content } = req.body;
    
    if (!senderId || !receiverId || !content) {
      return res.status(400).json({ error: 'senderId, receiverId, and content are required' });
    }
    
    const messageId = randomUUID();
    
    await pool.execute(
      'INSERT INTO messages (id, sender_id, receiver_id, content) VALUES (?, ?, ?, ?)',
      [messageId, senderId, receiverId, content]
    );
    
    // Get the created message with sender info
    const [rows] = await pool.execute(`
      SELECT 
        m.id,
        m.sender_id,
        m.receiver_id,
        m.content,
        m.\`read\` as is_read,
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
      createdAt: message.created_at,
      read: Boolean(message.is_read),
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
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

export default router;

