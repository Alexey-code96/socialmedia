import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import BlacklistButton from '../components/BlacklistButton';
import OnlineStatus from '../components/OnlineStatus';

export default function UserProfile() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadUser();
  }, [username]);

  const loadUser = async () => {
    try {
      setLoading(true);
      const userData = await api(`/users/by-username/${username}`);
      setUser(userData);
    } catch (err) {
      setError(err.message || 'User not found');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <p style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</p>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="page">
        <div className="card" style={{ padding: '2rem', maxWidth: 480 }}>
          <h2 style={{ color: 'var(--error)', marginBottom: '1rem' }}>{t('profile.userNotFound') || 'User not found'}</h2>
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>
            {t('common.cancel')}
          </button>
        </div>
      </div>
    );
  }

  const isOwnProfile = currentUser?.id === user.id;

  return (
    <div className="page">
      <div className="card" style={{ padding: '2rem', maxWidth: 480 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.5rem', flexWrap: 'wrap' }}>
          {user.avatar_url ? (
            <img src={user.avatar_url} alt="" className="avatar avatar-lg" style={{ position: 'relative' }} />
          ) : (
            <div className="avatar avatar-lg" style={{ background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '2rem', fontWeight: 600, position: 'relative' }}>
              {(user.display_name || user.username || '?')[0].toUpperCase()}
              <OnlineStatus isOnline={user.is_online} lastSeen={user.last_seen} size="medium" />
            </div>
          )}
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.35rem' }}>{user.display_name || user.username}</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>@{user.username}</p>
            {user.bio && <p style={{ marginTop: '1rem', lineHeight: 1.5 }}>{user.bio}</p>}
            
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {!isOwnProfile && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigate(`/chats?start=${user.id}`)}
                  >
                    {t('chats.message')}
                  </button>
                  <BlacklistButton userId={user.id} />
                </>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
