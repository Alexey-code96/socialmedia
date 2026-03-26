require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const channelsRoutes = require('./routes/channels');
const groupsRoutes = require('./routes/groups');
const conversationsRoutes = require('./routes/conversations');
const messagesRoutes = require('./routes/messages');
const notificationsRoutes = require('./routes/notifications');
const blacklistRoutes = require('./routes/blacklist');
const { initDb } = require('./db');
const { setupSocket } = require('./socket');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', methods: ['GET', 'POST'] }
});

const PORT = process.env.PORT || 3001;

initDb();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/channels', channelsRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/blacklist', blacklistRoutes);

setupSocket(io);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://127.0.0.1:${PORT}`);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught:', err);
});
