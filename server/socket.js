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

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('join_chat', (payload) => {
      const { chatType, chatId } = payload || {};
      if (!chatType || !chatId) return;
      const room = `${chatType}:${chatId}`;
      socket.join(room);
    });

    socket.on('leave_chat', (payload) => {
      const { chatType, chatId } = payload || {};
      if (chatType && chatId) socket.leave(`${chatType}:${chatId}`);
    });

    socket.on('new_message', (payload) => {
      const { chatType, chatId, message } = payload || {};
      if (!chatType || !chatId || !message) return;
      io.to(`${chatType}:${chatId}`).emit('message', { chatType, chatId, message });
    });
  });
}

module.exports = { setupSocket };
