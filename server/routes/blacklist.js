const router = require('express').Router();
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

// Block a user
router.post('/block/:userId', authMiddleware, (req, res) => {
  const { userId } = req.params;
  const blockerId = req.user.id;

  if (userId === blockerId) {
    return res.status(400).json({ error: 'Cannot block yourself' });
  }

  // Check if user exists
  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Check if already blocked
  const existing = db.prepare('SELECT 1 FROM blacklist WHERE blocker_id = ? AND blocked_id = ?').get(blockerId, userId);
  if (existing) {
    return res.status(409).json({ error: 'User already blocked' });
  }

  // Block the user
  db.prepare('INSERT INTO blacklist (blocker_id, blocked_id) VALUES (?, ?)').run(blockerId, userId);

  res.json({ message: 'User blocked successfully' });
});

// Unblock a user
router.delete('/block/:userId', authMiddleware, (req, res) => {
  const { userId } = req.params;
  const blockerId = req.user.id;

  const result = db.prepare('DELETE FROM blacklist WHERE blocker_id = ? AND blocked_id = ?').run(blockerId, userId);
  
  if (result.changes === 0) {
    return res.status(404).json({ error: 'User not found in blacklist' });
  }

  res.json({ message: 'User unblocked successfully' });
});

// Get blocked users list
router.get('/blocked', authMiddleware, (req, res) => {
  const blockerId = req.user.id;

  const blockedUsers = db.prepare(`
    SELECT u.id, u.username, u.display_name, u.avatar_url, b.created_at
    FROM blacklist b
    JOIN users u ON b.blocked_id = u.id
    WHERE b.blocker_id = ?
    ORDER BY b.created_at DESC
  `).all(blockerId);

  res.json(blockedUsers);
});

// Check if a user is blocked
router.get('/check/:userId', authMiddleware, (req, res) => {
  const { userId } = req.params;
  const blockerId = req.user.id;

  const isBlocked = db.prepare('SELECT 1 FROM blacklist WHERE blocker_id = ? AND blocked_id = ?').get(blockerId, userId);
  
  res.json({ blocked: !!isBlocked });
});

// Get users who blocked the current user (for awareness)
router.get('/blocked-by', authMiddleware, (req, res) => {
  const blockedId = req.user.id;

  const blockedByUsers = db.prepare(`
    SELECT u.id, u.username, u.display_name, u.avatar_url, b.created_at
    FROM blacklist b
    JOIN users u ON b.blocker_id = u.id
    WHERE b.blocked_id = ?
    ORDER BY b.created_at DESC
  `).all(blockedId);

  res.json(blockedByUsers);
});

module.exports = router;
