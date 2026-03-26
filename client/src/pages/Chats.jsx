import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import BlacklistButton from '../components/BlacklistButton';
import OnlineStatus from '../components/OnlineStatus';

export default function Chats() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadConversations = () => {
    setLoading(true);
    api('/conversations')
      .then(setConversations)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(loadConversations, []);

  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(() => {
      api(`/users/search?q=${encodeURIComponent(q)}`)
        .then((list) => list.filter((u) => u.id !== user?.id))
        .then(setSearchResults)
        .catch(() => setSearchResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, user?.id]);

  const startChat = async (userId) => {
    try {
      const { conversation } = await api('/conversations/dm', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      setSearchQuery('');
      setSearchResults([]);
      navigate(`/chats/${conversation.id}`);
      loadConversations();
    } catch (e) {
      console.error(e);
    }
  };

  const displayName = (other) => other?.display_name || other?.username || 'Unknown';
  const lastPreview = (conv) => {
    if (!conv.last_message) return 'No messages yet';
    const prefix = conv.last_message.sender_id === user?.id ? 'You: ' : '';
    const text = conv.last_message.content;
    return prefix + (text.length > 40 ? text.slice(0, 40) + '…' : text);
  };

  return (
    <div className="page">
      <h1 className="page-title">Messages</h1>
      <p style={{ color: 'var(--text-muted)', marginTop: '-0.5rem', marginBottom: '1rem' }}>
        Find people by username and chat with them privately.
      </p>

      <div className="form-group" style={{ marginBottom: '1rem', maxWidth: 400 }}>
        <label>Search by username</label>
        <input
          type="text"
          className="input"
          placeholder="Enter username to find and message"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {searchResults.length > 0 && (
        <div className="card" style={{ padding: '0.5rem', marginBottom: '1rem', maxWidth: 480 }}>
          <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.5rem', padding: '0.25rem 0' }}>Found users</div>
          {searchResults.map((u) => (
            <div
              key={u.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem',
                borderRadius: 'var(--radius)',
                background: 'var(--bg-hover)',
                marginBottom: '0.35rem',
              }}
            >
              {u.avatar_url ? (
                <img src={u.avatar_url} alt="" className="avatar" style={{ position: 'relative' }} />
              ) : (
                <div className="avatar" style={{ background: 'var(--accent)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, position: 'relative' }}>
                  {(u.display_name || u.username || '?')[0].toUpperCase()}
                  <OnlineStatus isOnline={u.is_online} lastSeen={u.last_seen} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link to={`/users/${u.username}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ fontWeight: 600 }}>{u.display_name || u.username}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>@{u.username}</div>
                </Link>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-primary" onClick={() => startChat(u.id)}>
                  {t('chats.message')}
                </button>
                <BlacklistButton userId={u.id} />
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Recent chats</h2>
      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
      ) : conversations.length === 0 ? (
        <div className="empty-state">
          <p>No conversations yet.</p>
          <p>Search for a user by username above and tap &quot;Message&quot; to start a chat.</p>
        </div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {conversations.map((conv) => (
            <li key={conv.id} style={{ marginBottom: '0.5rem' }}>
              <Link
                to={`/chats/${conv.id}`}
                className="card"
                style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', textDecoration: 'none', color: 'inherit' }}
              >
                {conv.other_user?.avatar_url ? (
                  <img src={conv.other_user.avatar_url} alt="" className="avatar" style={{ position: 'relative' }} />
                ) : (
                  <div className="avatar" style={{ background: 'var(--accent)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, position: 'relative' }}>
                    {(displayName(conv.other_user))[0].toUpperCase()}
                    <OnlineStatus isOnline={conv.other_user?.is_online} lastSeen={conv.other_user?.last_seen} />
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link to={`/users/${conv.other_user?.username}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div style={{ fontWeight: 600 }}>{displayName(conv.other_user)}</div>
                  </Link>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{lastPreview(conv)}</div>
                </div>
                <BlacklistButton userId={conv.other_user?.id} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
