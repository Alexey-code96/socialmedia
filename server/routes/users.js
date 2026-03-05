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
    SELECT id, username, display_name, bio, avatar_url
    FROM users WHERE username LIKE ? OR display_name LIKE ?
    LIMIT 20
  `).all(`%${q}%`, `%${q}%`);
  res.json(users);
});

router.get('/by-username/:username', authMiddleware, (req, res) => {
  const username = req.params.username.trim().toLowerCase();
  const user = db.prepare(`
    SELECT id, username, display_name, bio, avatar_url, created_at
    FROM users WHERE username = ?
  `).get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.get('/:id', authMiddleware, (req, res) => {
  const user = db.prepare(`
    SELECT id, username, display_name, bio, avatar_url, created_at
    FROM users WHERE id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.patch('/me', authMiddleware, upload.single('avatar'), (req, res) => {
  const { displayName, bio } = req.body || {};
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
  if (req.file) {
    updates.push('avatar_url = ?');
    values.push(`/uploads/avatars/${req.file.filename}`);
  }
  if (updates.length === 0) return res.json(req.user);
  values.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const user = db.prepare('SELECT id, username, email, display_name, bio, avatar_url FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

module.exports = router;
