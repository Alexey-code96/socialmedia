const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

function isParticipant(conversationId, userId) {
  const p = db.prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?').get(conversationId, userId);
  return !!p;
}

router.get('/', (req, res) => {
  const list = db.prepare(`
    SELECT c.id, c.type, c.created_at,
           (SELECT id FROM conversation_participants WHERE conversation_id = c.id AND user_id != ? LIMIT 1) as other_user_id
    FROM conversations c
    JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = ?
    WHERE c.type = 'dm'
    ORDER BY (SELECT MAX(created_at) FROM messages WHERE chat_type = 'dm' AND chat_id = c.id) DESC, c.created_at DESC
  `).all(req.user.id, req.user.id);

  const withDetails = list.map((row) => {
    const other = row.other_user_id
      ? db.prepare('SELECT id, username, display_name, avatar_url, is_online, last_seen FROM users WHERE id = ?').get(row.other_user_id)
      : null;
    const lastMsg = db.prepare(`
      SELECT id, content, created_at, sender_id
      FROM messages WHERE chat_type = 'dm' AND chat_id = ?
      ORDER BY created_at DESC LIMIT 1
    `).get(row.id);
    return {
      id: row.id,
      type: row.type,
      created_at: row.created_at,
      other_user: other,
      last_message: lastMsg ? { id: lastMsg.id, content: lastMsg.content, created_at: lastMsg.created_at, sender_id: lastMsg.sender_id } : null,
    };
  });
  res.json(withDetails);
});

router.post('/dm', (req, res) => {
  const { userId } = req.body || {};
  if (!userId) return res.status(400).json({ error: 'userId required' });
  if (userId === req.user.id) return res.status(400).json({ error: 'Cannot start DM with yourself' });
  const other = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!other) return res.status(404).json({ error: 'User not found' });

  const existing = db.prepare(`
    SELECT c.id FROM conversations c
    JOIN conversation_participants cp1 ON cp1.conversation_id = c.id AND cp1.user_id = ?
    JOIN conversation_participants cp2 ON cp2.conversation_id = c.id AND cp2.user_id = ?
    WHERE c.type = 'dm'
  `).get(req.user.id, userId);

  if (existing) {
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(existing.id);
    const otherUser = db.prepare('SELECT id, username, display_name, avatar_url, is_online, last_seen FROM users WHERE id = ?').get(userId);
    return res.json({ conversation: conv, other_user: otherUser });
  }

  const id = uuidv4();
  db.prepare('INSERT INTO conversations (id, type) VALUES (?, ?)').run(id, 'dm');
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(id, req.user.id);
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(id, userId);
  const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
  const otherUser = db.prepare('SELECT id, username, display_name, avatar_url, is_online, last_seen FROM users WHERE id = ?').get(userId);
  res.status(201).json({ conversation: conv, other_user: otherUser });
});

router.get('/:id', (req, res) => {
  if (!isParticipant(req.params.id, req.user.id)) return res.status(403).json({ error: 'Not a participant' });
  const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  const otherId = db.prepare('SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id != ?').get(req.params.id, req.user.id)?.user_id;
  const other_user = otherId ? db.prepare('SELECT id, username, display_name, avatar_url, is_online, last_seen FROM users WHERE id = ?').get(otherId) : null;
  res.json({ ...conv, other_user });
});

module.exports = router;
