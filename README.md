# Social Network (Telegram / VK style)

A full-stack social network with user profiles, **channels**, and **groups**. Users can register, edit their profile (display name, bio, avatar), create and subscribe to channels, create groups, **add members to groups by username**, and chat in real time.

## Stack

- **Backend:** Node.js, Express, SQLite (better-sqlite3), JWT auth, Socket.io
- **Frontend:** React 18, Vite, React Router

## Quick start

1. **Install dependencies (root + client):**
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

2. **Initialize the database:**
   ```bash
   npm run db:init
   ```

3. **Optional:** Copy `.env.example` to `.env` and set `JWT_SECRET` and `PORT` if needed.

4. **Run server and client together:**
   ```bash
   npm run dev
   ```
   - API: http://localhost:3001  
   - App: http://localhost:5173  

Or run separately:
- `npm run server` — backend only
- `npm run client` — frontend only (ensure backend is running for API)

## Features

- **Auth:** Register, login, JWT, protected routes
- **Profiles:** Username, display name, bio, avatar (edit profile)
- **Channels:** Create public channels, subscribe/unsubscribe, only owner can post; discover public channels
- **Groups:** Create groups, view members, **add members by username**, remove members (owner/admin), leave group
- **Chat:** Messages in channels and groups with real-time updates (Socket.io)

## API overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user (with token) |
| GET | `/api/users/search?q=` | Search users |
| GET | `/api/users/by-username/:username` | Get user by username |
| PATCH | `/api/users/me` | Update profile (multipart for avatar) |
| GET/POST | `/api/channels` | List my / create channel |
| GET | `/api/channels/discover` | Public channels not yet subscribed |
| GET | `/api/channels/:id` | Channel details |
| POST/DELETE | `/api/channels/:id/subscribe` | Subscribe / unsubscribe |
| GET/POST | `/api/groups` | List my / create group |
| GET | `/api/groups/:id` | Group details |
| GET | `/api/groups/:id/members` | List members |
| POST | `/api/groups/:id/members/add-by-username` | **Add member by username** |
| DELETE | `/api/groups/:id/members/:userId` | Remove member |
| GET | `/api/messages/:chatType/:chatId` | List messages (channel or group) |
| POST | `/api/messages/:chatType/:chatId` | Send message |

## Project structure

```
socialmedia/
├── server/
│   ├── index.js          # Express + Socket.io entry
│   ├── db.js             # SQLite init and schema
│   ├── socket.js         # Socket.io auth and events
│   ├── middleware/auth.js
│   ├── routes/           # auth, users, channels, groups, messages
│   ├── data/             # social.db (created on init)
│   └── uploads/avatars/  # User avatars
├── client/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── context/AuthContext.jsx
│   │   ├── components/   # Layout, ChatPanel
│   │   ├── pages/        # Login, Register, Profile, Channels, Groups, etc.
│   │   └── hooks/useSocket.js
│   └── index.html
├── package.json
└── README.md
```
