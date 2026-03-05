const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.post('/register', (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;
    const emailTrimmed = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!username?.trim() || !emailTrimmed || !password) {
      return res.status(400).json({ error: 'Username, email and password required' });
    }
    const id = uuidv4();
    const password_hash = bcrypt.hashSync(password, 8);
    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, display_name)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, username.trim().toLowerCase(), emailTrimmed, password_hash, displayName?.trim() || username);
    const user = db.prepare('SELECT id, username, email, display_name, bio, avatar_url, created_at FROM users WHERE id = ?').get(id);
    const token = jwt.sign({ userId: id }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
    return res.status(201).json({ user, token });
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Username or email already taken' });
    }
    console.error('Register error:', e);
    return res.status(500).json({ error: 'Registration failed. Try again.' });
  }
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  const loginInput = (typeof username === 'string' ? username.trim() : '').toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(loginInput, loginInput);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const { password_hash, ...safe } = user;
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
  res.json({ user: safe, token });
});

router.get('/me', authMiddleware, (req, res) => {
  res.json(req.user);
});

module.exports = router;
