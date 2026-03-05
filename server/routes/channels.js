const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

router.post('/', (req, res) => {
  const { name, description, isPublic } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Channel name required' });
  const id = uuidv4();
  db.prepare(`
    INSERT INTO channels (id, name, description, owner_id, is_public)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, name.trim(), description?.trim() || null, req.user.id, isPublic !== false ? 1 : 0);
  const channel = db.prepare(`
    SELECT c.*, u.username as owner_username, u.display_name as owner_display_name
    FROM channels c
    JOIN users u ON u.id = c.owner_id
    WHERE c.id = ?
  `).get(id);
  res.status(201).json(channel);
});

router.get('/', (req, res) => {
  const list = db.prepare(`
    SELECT c.*, cs.role, 
           CASE WHEN c.owner_id = ? THEN 1 ELSE 0 END as is_owner
    FROM channels c
    LEFT JOIN channel_subscribers cs ON cs.channel_id = c.id AND cs.user_id = ?
    WHERE c.owner_id = ? OR cs.user_id = ?
    ORDER BY c.name
  `).all(req.user.id, req.user.id, req.user.id, req.user.id);
  res.json(list);
});

router.get('/discover', (req, res) => {
  const list = db.prepare(`
    SELECT c.*, u.username as owner_username
    FROM channels c
    JOIN users u ON u.id = c.owner_id
    WHERE c.is_public = 1
    AND c.id NOT IN (SELECT channel_id FROM channel_subscribers WHERE user_id = ?)
    AND c.owner_id != ?
    ORDER BY c.name
    LIMIT 50
  `).all(req.user.id, req.user.id);
  res.json(list);
});

router.get('/search', (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json([]);
  const list = db.prepare(`
    SELECT c.*, u.username as owner_username
    FROM channels c
    JOIN users u ON u.id = c.owner_id
    WHERE c.is_public = 1 AND c.owner_id != ? AND (LOWER(c.name) LIKE ? OR LOWER(c.description) LIKE ?)
    ORDER BY c.name
    LIMIT 30
  `).all(req.user.id, `%${q}%`, `%${q}%`);
  const mySubs = db.prepare('SELECT channel_id FROM channel_subscribers WHERE user_id = ?').all(req.user.id).map((r) => r.channel_id);
  const withSubscribed = list.map((c) => ({ ...c, subscribed: mySubs.includes(c.id) }));
  res.json(withSubscribed);
});

router.get('/:id', (req, res) => {
  const channel = db.prepare(`
    SELECT c.*, u.username as owner_username, u.display_name as owner_display_name
    FROM channels c
    JOIN users u ON u.id = c.owner_id
    WHERE c.id = ?
  `).get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  
  const sub = db.prepare('SELECT role FROM channel_subscribers WHERE channel_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  channel.myRole = channel.owner_id === req.user.id ? 'owner' : (sub?.role || null);
  channel.subscribed = !!sub || channel.owner_id === req.user.id;
  res.json(channel);
});

router.post('/:id/subscribe', (req, res) => {
  const channel = db.prepare('SELECT id, is_public, owner_id FROM channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  if (!channel.is_public) return res.status(403).json({ error: 'Channel is private' });
  if (channel.owner_id === req.user.id) return res.status(403).json({ error: 'Owner cannot subscribe to their own channel' });
  
  try {
    db.prepare('INSERT INTO channel_subscribers (channel_id, user_id, role) VALUES (?, ?, ?)').run(req.params.id, req.user.id, 'subscriber');
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.json({ message: 'Already subscribed' });
    throw e;
  }
  res.json({ message: 'Subscribed' });
});

router.delete('/:id/subscribe', (req, res) => {
  const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  if (channel.owner_id === req.user.id) return res.status(403).json({ error: 'Owner cannot unsubscribe from their own channel' });
  
  const sub = db.prepare('SELECT role FROM channel_subscribers WHERE channel_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!sub) return res.status(404).json({ error: 'Not subscribed' });
  
  db.prepare('DELETE FROM channel_subscribers WHERE channel_id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: 'Unsubscribed' });
});

router.get('/:id/subscribers', (req, res) => {
  const channel = db.prepare('SELECT owner_id FROM channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  if (channel.owner_id !== req.user.id) return res.status(403).json({ error: 'Only owner can view subscribers' });
  
  const subscribers = db.prepare(`
    SELECT cs.user_id, cs.role, cs.joined_at,
           u.username, u.display_name, u.avatar_url
    FROM channel_subscribers cs
    JOIN users u ON u.id = cs.user_id
    WHERE cs.channel_id = ?
    ORDER BY cs.joined_at DESC
  `).all(req.params.id);
  
  res.json(subscribers);
});

module.exports = router;
