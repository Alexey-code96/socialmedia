const jwt = require('jsonwebtoken');
const { db } = require('./db');

function setupSocket(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) return next(new Error('Auth required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
      const user = db.prepare('SELECT id, username, display_name FROM users WHERE id = ?').get(decoded.userId);
      if (!user) return next(new Error('User not found'));
      socket.userId = user.id;
      socket.username = user.username;
      socket.displayName = user.display_name;
      next();
    } catch (e) {
      next(new Error('Invalid token'));
    }
  });

  // Helper function to set user as online
  function setUserOnline(userId, socketId) {
    db.prepare('INSERT OR REPLACE INTO online_users (user_id, socket_id, last_activity) VALUES (?, ?, datetime("now"))').run(userId, socketId);
    db.prepare('UPDATE users SET is_online = 1, last_seen = datetime("now") WHERE id = ?').run(userId);
  }

  // Helper function to set user as offline
  function setUserOffline(userId) {
    db.prepare('DELETE FROM online_users WHERE user_id = ?').run(userId);
    db.prepare('UPDATE users SET is_online = 0, last_seen = datetime("now") WHERE id = ?').run(userId);
  }

  // Helper function to get online users in a group
  function getOnlineUsersInGroup(groupId) {
    return db.prepare(`
      SELECT ou.user_id FROM online_users ou
      JOIN group_members gm ON ou.user_id = gm.user_id
      WHERE gm.group_id = ?
    `).all(groupId);
  }

  // Helper function to get online user count in a group
  function getOnlineUserCountInGroup(groupId) {
    const result = db.prepare(`
      SELECT COUNT(*) as count FROM online_users ou
      JOIN group_members gm ON ou.user_id = gm.user_id
      WHERE gm.group_id = ?
    `).get(groupId);
    return result.count;
  }

  // Helper function to check if user is blocked
  function isUserBlocked(blockerId, targetId) {
    const block = db.prepare('SELECT 1 FROM blacklist WHERE blocker_id = ? AND blocked_id = ?').get(blockerId, targetId);
    return !!block;
  }

  // Helper function to check if user has notifications muted for a target
  function isNotificationMuted(userId, targetType, targetId) {
    const setting = db.prepare(`
      SELECT muted FROM notification_settings 
      WHERE user_id = ? AND target_type = ? AND target_id = ?
    `).get(userId, targetType, targetId);
    return setting ? setting.muted === 1 : false;
  }

  // Helper function to get participants who should receive notifications
  function getNotificationRecipients(chatType, chatId, senderId) {
    let recipients = [];
    
    if (chatType === 'channel') {
      const subscribers = db.prepare(`
        SELECT user_id FROM channel_subscribers 
        WHERE channel_id = ? AND user_id != ?
      `).all(chatId, senderId);
      recipients = subscribers.filter(s => !isNotificationMuted(s.user_id, 'channel', chatId))
                             .map(s => s.user_id);
    } else if (chatType === 'group') {
      const members = db.prepare(`
        SELECT user_id FROM group_members 
        WHERE group_id = ? AND user_id != ?
      `).all(chatId, senderId);
      recipients = members.filter(m => !isNotificationMuted(m.user_id, 'group', chatId))
                           .map(m => m.user_id);
    } else if (chatType === 'dm') {
      const participants = db.prepare(`
        SELECT user_id FROM conversation_participants 
        WHERE conversation_id = ? AND user_id != ?
      `).all(chatId, senderId);
      recipients = participants.filter(p => !isNotificationMuted(p.user_id, 'conversation', chatId))
                               .map(p => p.user_id);
    }
    
    return recipients;
  }

  io.on('connection', (socket) => {
    // Set user as online when they connect
    setUserOnline(socket.userId, socket.id);
    socket.join(`user:${socket.userId}`);

    // Notify friends about online status
    socket.broadcast.emit('user_online', { userId: socket.userId });

    socket.on('join_chat', (payload) => {
      const { chatType, chatId } = payload || {};
      if (!chatType || !chatId) return;
      const room = `${chatType}:${chatId}`;
      socket.join(room);
      
      // Update last activity
      db.prepare('UPDATE online_users SET last_activity = datetime("now") WHERE user_id = ?').run(socket.userId);
      
      // Send online count for groups
      if (chatType === 'group') {
        const onlineCount = getOnlineUserCountInGroup(chatId);
        io.to(room).emit('group_online_count', { groupId: chatId, count: onlineCount });
      }
    });

    socket.on('leave_chat', (payload) => {
      const { chatType, chatId } = payload || {};
      if (chatType && chatId) {
        socket.leave(`${chatType}:${chatId}`);
        
        // Send updated online count for groups
        if (chatType === 'group') {
          const onlineCount = getOnlineUserCountInGroup(chatId);
          io.to(`${chatType}:${chatId}`).emit('group_online_count', { groupId: chatId, count: onlineCount });
        }
      }
    });

    socket.on('new_message', (payload) => {
      const { chatType, chatId, message } = payload || {};
      if (!chatType || !chatId || !message) return;
      
      // Update last activity
      db.prepare('UPDATE online_users SET last_activity = datetime("now") WHERE user_id = ?').run(socket.userId);
      
      // Check blacklist for DMs
      if (chatType === 'dm') {
        const participants = db.prepare(`
          SELECT user_id FROM conversation_participants 
          WHERE conversation_id = ? AND user_id != ?
        `).all(chatId, message.sender_id);
        
        for (const participant of participants) {
          // Don't send if either user has blocked the other
          if (isUserBlocked(participant.user_id, message.sender_id) || 
              isUserBlocked(message.sender_id, participant.user_id)) {
            continue;
          }
          
          // Check notification preferences
          if (!isNotificationMuted(participant.user_id, 'conversation', chatId)) {
            io.to(`user:${participant.user_id}`).emit('message', { chatType, chatId, message });
          }
        }
      } else {
        // For channels and groups, check blacklist and send to room
        const recipients = getNotificationRecipients(chatType, chatId, message.sender_id);
        
        // Send to everyone in the chat room first
        io.to(`${chatType}:${chatId}`).emit('message', { chatType, chatId, message });
        
        // Also send to users who might not be in the room but have notifications enabled
        recipients.forEach(userId => {
          io.to(`user:${userId}`).emit('message', { chatType, chatId, message });
        });
      }
    });

    socket.on('disconnect', () => {
      // Set user as offline when they disconnect
      setUserOffline(socket.userId);
      
      // Notify friends about offline status
      socket.broadcast.emit('user_offline', { userId: socket.userId });
    });
  });
}

module.exports = { setupSocket };
