const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const uploadsDir = path.join(__dirname, '..', 'uploads', 'avatars');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname) || '.jpg'}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/search', authMiddleware, (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json([]);
  const users = db.prepare(`
    SELECT u.id, u.username, u.display_name, u.bio, u.avatar_url, u.is_online, u.last_seen
    FROM users u
    WHERE (u.username LIKE ? OR u.display_name LIKE ?)
    AND u.id != ?
    AND u.id NOT IN (
      SELECT blocked_id FROM blacklist WHERE blocker_id = ?
    )
    LIMIT 20
  `).all(`%${q}%`, `%${q}%`, req.user.id, req.user.id);
  res.json(users);
});

router.get('/by-username/:username', authMiddleware, (req, res) => {
  const username = req.params.username.trim().toLowerCase();
  const user = db.prepare(`
    SELECT id, username, display_name, bio, avatar_url, is_online, last_seen, created_at
    FROM users WHERE username = ?
  `).get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.get('/:id', authMiddleware, (req, res) => {
  const user = db.prepare(`
    SELECT id, username, display_name, bio, avatar_url, is_online, last_seen, created_at
    FROM users WHERE id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.patch('/me', authMiddleware, upload.single('avatar'), (req, res) => {
  const { displayName, bio, language } = req.body || {};
  const updates = [];
  const values = [];
  if (displayName !== undefined) {
    updates.push('display_name = ?');
    values.push(displayName?.trim() || null);
  }
  if (bio !== undefined) {
    updates.push('bio = ?');
    values.push(bio?.trim() || null);
  }
  if (language !== undefined) {
    updates.push('language = ?');
    values.push(['en', 'ru'].includes(language) ? language : 'en');
  }
  if (req.file) {
    updates.push('avatar_url = ?');
    values.push(`/uploads/avatars/${req.file.filename}`);
  }
  if (updates.length === 0) return res.json(req.user);
  values.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const user = db.prepare('SELECT id, username, email, display_name, bio, avatar_url, language FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

router.put('/language', authMiddleware, (req, res) => {
  const { language } = req.body;
  if (!language || !['en', 'ru'].includes(language)) {
    return res.status(400).json({ error: 'Invalid language. Must be en or ru' });
  }
  
  db.prepare('UPDATE users SET language = ? WHERE id = ?').run(language, req.user.id);
  const user = db.prepare('SELECT id, username, email, display_name, bio, avatar_url, language FROM users WHERE id = ?').get(req.user.id);
  res.json({ language, user });
});

module.exports = router;
