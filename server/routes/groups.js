const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

function canManageGroup(groupId, userId) {
  const m = db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, userId);
  return m && (m.role === 'owner' || m.role === 'admin');
}

router.post('/', (req, res) => {
  const { name, description } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Group name required' });
  const id = uuidv4();
  db.prepare('INSERT INTO groups (id, name, description, owner_id) VALUES (?, ?, ?, ?)').run(id, name.trim(), description?.trim() || null, req.user.id);
  db.prepare('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(id, req.user.id, 'owner');
  const group = db.prepare(`
    SELECT g.*, u.username as owner_username, u.display_name as owner_display_name
    FROM groups g
    JOIN users u ON u.id = g.owner_id
    WHERE g.id = ?
  `).get(id);
  res.status(201).json(group);
});

router.get('/', (req, res) => {
  const list = db.prepare(`
    SELECT g.*, gm.role,
           (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count,
           (SELECT COUNT(*) FROM online_users ou 
            JOIN group_members gm2 ON ou.user_id = gm2.user_id 
            WHERE gm2.group_id = g.id) as online_count
    FROM groups g
    JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = ?
    ORDER BY g.name
  `).all(req.user.id);
  res.json(list);
});

router.get('/:id', (req, res) => {
  const group = db.prepare(`
    SELECT g.*, u.username as owner_username, u.display_name as owner_display_name
    FROM groups g
    JOIN users u ON u.id = g.owner_id
    WHERE g.id = ?
  `).get(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });
  const myMember = db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  group.myRole = myMember?.role || null;
  group.isMember = !!myMember;
  res.json(group);
});

router.get('/:id/members', (req, res) => {
  const myMember = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!myMember) return res.status(403).json({ error: 'Not a member' });
  const members = db.prepare(`
    SELECT u.id, u.username, u.display_name, u.avatar_url, u.is_online, u.last_seen, gm.role, gm.joined_at
    FROM group_members gm
    JOIN users u ON u.id = gm.user_id
    WHERE gm.group_id = ?
    ORDER BY gm.role = 'owner' DESC, gm.joined_at
  `).all(req.params.id);
  res.json(members);
});

router.post('/:id/members/add-by-username', (req, res) => {
  const { username } = req.body;
  if (!username?.trim()) return res.status(400).json({ error: 'Username required' });
  if (!canManageGroup(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Only owner or admin can add members' });
  }
  const targetUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username.trim().toLowerCase());
  if (!targetUser) return res.status(404).json({ error: 'User not found' });
  if (targetUser.id === req.user.id) return res.status(400).json({ error: 'You are already a member' });
  try {
    db.prepare('INSERT INTO group_members (group_id, user_id, role, added_by) VALUES (?, ?, ?, ?)').run(req.params.id, targetUser.id, 'member', req.user.id);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'User is already in the group' });
    throw e;
  }
  const added = db.prepare('SELECT id, username, display_name, avatar_url FROM users WHERE id = ?').get(targetUser.id);
  res.status(201).json(added);
});

router.delete('/:id/members/:userId', (req, res) => {
  const groupId = req.params.id;
  const targetUserId = req.params.userId;
  const isSelf = targetUserId === req.user.id;
  if (!isSelf && !canManageGroup(groupId, req.user.id)) {
    return res.status(403).json({ error: 'Only owner/admin can remove others' });
  }
  const targetMember = db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, targetUserId);
  if (!targetMember) return res.status(404).json({ error: 'Member not found' });
  if (targetMember.role === 'owner') return res.status(403).json({ error: 'Cannot remove owner' });
  db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(groupId, targetUserId);
  res.json({ message: 'Removed' });
});

router.post('/:id/join', (req, res) => {
  const group = db.prepare('SELECT id FROM groups WHERE id = ?').get(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });
  try {
    db.prepare('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(req.params.id, req.user.id, 'member');
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.json({ message: 'Already a member' });
    throw e;
  }
  res.json({ message: 'Joined' });
});

router.delete('/:id/leave', (req, res) => {
  const m = db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!m) return res.status(404).json({ error: 'Not a member' });
  if (m.role === 'owner') return res.status(403).json({ error: 'Owner must transfer or delete group first' });
  db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: 'Left' });
});

module.exports = router;
