import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import ProfileEdit from './pages/ProfileEdit';
import UserProfile from './pages/UserProfile';
import Blacklist from './pages/Blacklist';
import Chats from './pages/Chats';
import ChatView from './pages/ChatView';
import Channels from './pages/Channels';
import ChannelView from './pages/ChannelView';
import Groups from './pages/Groups';
import GroupView from './pages/GroupView';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page">Loading...</div>;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/channels" replace />} />
        <Route path="profile" element={<Profile />} />
        <Route path="profile/edit" element={<ProfileEdit />} />
        <Route path="users/:username" element={<UserProfile />} />
        <Route path="blacklist" element={<Blacklist />} />
        <Route path="chats" element={<Chats />} />
        <Route path="chats/:id" element={<ChatView />} />
        <Route path="channels" element={<Channels />} />
        <Route path="channels/:id" element={<ChannelView />} />
        <Route path="groups" element={<Groups />} />
        <Route path="groups/:id" element={<GroupView />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function AppWithLanguage() {
  return (
    <LanguageProvider>
      <App />
    </LanguageProvider>
  );
}
