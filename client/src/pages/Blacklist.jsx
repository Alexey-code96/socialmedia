import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import BlacklistButton from '../components/BlacklistButton';

export default function Blacklist() {
  const { t } = useLanguage();
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedByUsers, setBlockedByUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('blocked');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [blocked, blockedBy] = await Promise.all([
        api('/blacklist/blocked'),
        api('/blacklist/blocked-by')
      ]);
      setBlockedUsers(blocked);
      setBlockedByUsers(blockedBy);
    } catch (error) {
      console.error('Failed to load blacklist data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUnblock = async (userId) => {
    try {
      await api(`/blacklist/block/${userId}`, { method: 'DELETE' });
      setBlockedUsers(prev => prev.filter(user => user.id !== userId));
    } catch (error) {
      console.error('Failed to unblock user:', error);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <p style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="page-title">Blacklist</h1>
      
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <button
          type="button"
          className={`btn ${activeTab === 'blocked' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setActiveTab('blocked')}
        >
          Blocked by me ({blockedUsers.length})
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'blocked-by' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setActiveTab('blocked-by')}
        >
          Blocked me ({blockedByUsers.length})
        </button>
      </div>

      {activeTab === 'blocked' ? (
        blockedUsers.length === 0 ? (
          <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-muted)' }}>You haven't blocked anyone yet.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {blockedUsers.map((user) => (
              <div key={user.id} className="card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="avatar" />
                ) : (
                  <div className="avatar" style={{ background: 'var(--accent)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>
                    {(user.display_name || user.username || '?')[0].toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link to={`/users/${user.username}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div style={{ fontWeight: 600 }}>{user.display_name || user.username}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>@{user.username}</div>
                  </Link>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    Blocked {new Date(user.created_at).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleUnblock(user.id)}
                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                >
                  🔓 Unblock
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        blockedByUsers.length === 0 ? (
          <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-muted)' }}>Nobody has blocked you.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {blockedByUsers.map((user) => (
              <div key={user.id} className="card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', opacity: 0.7 }}>
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="avatar" />
                ) : (
                  <div className="avatar" style={{ background: 'var(--border)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>
                    {(user.display_name || user.username || '?')[0].toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{user.display_name || user.username}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>@{user.username}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    Blocked you {new Date(user.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  🚫 Blocked
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
