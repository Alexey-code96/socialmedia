const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads/chat-files'));
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow all file types for groups and DMs, but restrict channels
    if (req.params.chatType === 'channel') {
      // Only allow images in channels
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Only images are allowed in channels'), false);
      }
    } else {
      // Allow all file types in groups and DMs
      cb(null, true);
    }
  }
});

router.use(authMiddleware);

function canSendToChannel(channelId, userId) {
  const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(channelId);
  if (!channel) return false;
  if (channel.owner_id === userId) return true;
  
  const sub = db.prepare('SELECT role FROM channel_subscribers WHERE channel_id = ? AND user_id = ?').get(channelId, userId);
  return sub && (sub.role === 'owner' || sub.role === 'admin');
}

function canSendToGroup(groupId, userId) {
  const m = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, userId);
  return !!m;
}

function canReadChannel(channelId, userId) {
  const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(channelId);
  if (!channel) return false;
  if (channel.owner_id === userId) return true;
  
  const sub = db.prepare('SELECT 1 FROM channel_subscribers WHERE channel_id = ? AND user_id = ?').get(channelId, userId);
  return !!sub;
}

function canReadGroup(groupId, userId) {
  const m = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, userId);
  return !!m;
}

function canReadDm(conversationId, userId) {
  const p = db.prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?').get(conversationId, userId);
  return !!p;
}

function canSendDm(conversationId, userId) {
  if (!canReadDm(conversationId, userId)) return false;
  
  // Check if user is blocked by any participant
  const participants = db.prepare(`
    SELECT user_id FROM conversation_participants 
    WHERE conversation_id = ? AND user_id != ?
  `).all(conversationId, userId);
  
  for (const participant of participants) {
    const isBlocked = db.prepare('SELECT 1 FROM blacklist WHERE blocker_id = ? AND blocked_id = ?').get(participant.user_id, userId);
    if (isBlocked) return false;
  }
  
  return true;
}

router.get('/:chatType/:chatId', (req, res) => {
  const { chatType, chatId } = req.params;
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
  const before = req.query.before;

  if (chatType === 'channel') {
    if (!canReadChannel(chatId, req.user.id)) return res.status(403).json({ error: 'Not subscribed' });
  } else if (chatType === 'group') {
    if (!canReadGroup(chatId, req.user.id)) return res.status(403).json({ error: 'Not a member' });
  } else if (chatType === 'dm') {
    if (!canReadDm(chatId, req.user.id)) return res.status(403).json({ error: 'Not a participant' });
  } else {
    return res.status(400).json({ error: 'Invalid chat type' });
  }

  let sql = `
    SELECT m.*, u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.chat_type = ? AND m.chat_id = ?
  `;
  const params = [chatType, chatId];
  if (before) {
    sql += ' AND m.created_at < ?';
    params.push(before);
  }
  sql += ' ORDER BY m.created_at DESC LIMIT ?';
  params.push(limit);

  const messages = db.prepare(sql).all(...params);
  res.json(messages.reverse());
});

// Route for text-only messages
router.post('/:chatType/:chatId/text', (req, res) => {
  const { chatType, chatId } = req.params;
  const { content } = req.body || {};
  if (!content?.trim()) return res.status(400).json({ error: 'Content required' });

  if (chatType === 'channel') {
    if (!canSendToChannel(chatId, req.user.id)) return res.status(403).json({ error: 'Only owner can post in channels' });
  } else if (chatType === 'group') {
    if (!canSendToGroup(chatId, req.user.id)) return res.status(403).json({ error: 'Not a member' });
  } else if (chatType === 'dm') {
    if (!canSendDm(chatId, req.user.id)) return res.status(403).json({ error: 'Not a participant' });
  } else {
    return res.status(400).json({ error: 'Invalid chat type' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO messages (id, chat_type, chat_id, sender_id, content)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, chatType, chatId, req.user.id, content.trim());

  const msg = db.prepare(`
    SELECT m.*, u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.id = ?
  `).get(id);
  res.status(201).json(msg);
});

// Route for messages with files
router.post('/:chatType/:chatId/file', upload.single('file'), (req, res) => {
  const { chatType, chatId } = req.params;
  const { content } = req.body || {};
  if (!req.file) return res.status(400).json({ error: 'File required' });

  if (chatType === 'channel') {
    if (!canSendToChannel(chatId, req.user.id)) return res.status(403).json({ error: 'Only owner can post in channels' });
    // If file is uploaded to channel, ensure user is owner
    const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(chatId);
    if (channel.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only channel owner can send files' });
    }
  } else if (chatType === 'group') {
    if (!canSendToGroup(chatId, req.user.id)) return res.status(403).json({ error: 'Not a member' });
  } else if (chatType === 'dm') {
    if (!canSendDm(chatId, req.user.id)) return res.status(403).json({ error: 'Not a participant' });
  } else {
    return res.status(400).json({ error: 'Invalid chat type' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO messages (id, chat_type, chat_id, sender_id, content, file_name, file_path, file_size, file_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    chatType,
    chatId,
    req.user.id,
    content?.trim() || '',
    req.file.originalname,
    req.file.filename,
    req.file.size,
    req.file.mimetype
  );

  const msg = db.prepare(`
    SELECT m.*, u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.id = ?
  `).get(id);
  res.status(201).json(msg);
});

// Legacy route for backward compatibility (handles both text and file)
router.post('/:chatType/:chatId', upload.single('file'), (req, res) => {
  const { chatType, chatId } = req.params;
  const { content } = req.body || {};
  if (!content?.trim() && !req.file) return res.status(400).json({ error: 'Content or file required' });

  if (chatType === 'channel') {
    if (!canSendToChannel(chatId, req.user.id)) return res.status(403).json({ error: 'Only owner can post in channels' });
    // If file is uploaded to channel, ensure user is owner
    if (req.file) {
      const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(chatId);
      if (channel.owner_id !== req.user.id) {
        return res.status(403).json({ error: 'Only channel owner can send files' });
      }
    }
  } else if (chatType === 'group') {
    if (!canSendToGroup(chatId, req.user.id)) return res.status(403).json({ error: 'Not a member' });
  } else if (chatType === 'dm') {
    if (!canSendDm(chatId, req.user.id)) return res.status(403).json({ error: 'Not a participant' });
  } else {
    return res.status(400).json({ error: 'Invalid chat type' });
  }

  const id = uuidv4();
  const messageData = {
    id,
    chat_type: chatType,
    chat_id: chatId,
    sender_id: req.user.id,
    content: content?.trim() || ''
  };

  // Add file information if file was uploaded
  if (req.file) {
    messageData.file_name = req.file.originalname;
    messageData.file_path = req.file.filename;
    messageData.file_size = req.file.size;
    messageData.file_type = req.file.mimetype;
  }

  db.prepare(`
    INSERT INTO messages (id, chat_type, chat_id, sender_id, content, file_name, file_path, file_size, file_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    messageData.id,
    messageData.chat_type,
    messageData.chat_id,
    messageData.sender_id,
    messageData.content,
    messageData.file_name || null,
    messageData.file_path || null,
    messageData.file_size || null,
    messageData.file_type || null
  );

  const msg = db.prepare(`
    SELECT m.*, u.username as sender_username, u.display_name as sender_display_name, u.avatar_url as sender_avatar
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.id = ?
  `).get(id);
  res.status(201).json(msg);
});

router.get('/files/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, '../uploads/chat-files', filename);
  
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  res.sendFile(filePath);
});

module.exports = router;
