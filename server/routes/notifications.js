const router = require('express').Router();
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

// Get notification settings for a specific target
router.get('/settings/:targetType/:targetId', authMiddleware, (req, res) => {
  const { targetType, targetId } = req.params;
  const userId = req.user.id;

  const setting = db.prepare(`
    SELECT muted FROM notification_settings 
    WHERE user_id = ? AND target_type = ? AND target_id = ?
  `).get(userId, targetType, targetId);

  res.json({ muted: setting ? setting.muted === 1 : false });
});

// Update notification settings for a specific target
router.put('/settings/:targetType/:targetId', authMiddleware, (req, res) => {
  const { targetType, targetId } = req.params;
  const { muted } = req.body;
  const userId = req.user.id;

  if (typeof muted !== 'boolean') {
    return res.status(400).json({ error: 'muted must be a boolean' });
  }

  // Validate target type
  const validTypes = ['channel', 'group', 'conversation'];
  if (!validTypes.includes(targetType)) {
    return res.status(400).json({ error: 'Invalid target type' });
  }

  // Verify user has access to this target
  let hasAccess = false;
  if (targetType === 'channel') {
    const subscription = db.prepare(`
      SELECT 1 FROM channel_subscribers 
      WHERE channel_id = ? AND user_id = ?
    `).get(targetId, userId);
    hasAccess = !!subscription;
  } else if (targetType === 'group') {
    const membership = db.prepare(`
      SELECT 1 FROM group_members 
      WHERE group_id = ? AND user_id = ?
    `).get(targetId, userId);
    hasAccess = !!membership;
  } else if (targetType === 'conversation') {
    const participant = db.prepare(`
      SELECT 1 FROM conversation_participants 
      WHERE conversation_id = ? AND user_id = ?
    `).get(targetId, userId);
    hasAccess = !!participant;
  }

  if (!hasAccess) {
    return res.status(403).json({ error: 'Access denied' });
  }

  // Upsert notification setting
  db.prepare(`
    INSERT OR REPLACE INTO notification_settings (user_id, target_type, target_id, muted, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(userId, targetType, targetId, muted ? 1 : 0);

  res.json({ muted });
});

// Get all notification settings for the current user
router.get('/settings', authMiddleware, (req, res) => {
  const userId = req.user.id;

  const settings = db.prepare(`
    SELECT target_type, target_id, muted 
    FROM notification_settings 
    WHERE user_id = ?
  `).all(userId);

  res.json(settings);
});

module.exports = router;
