import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user } = useAuth();

  return (
    <div className="page">
      <h1 className="page-title">Profile</h1>
      <div className="card" style={{ padding: '2rem', maxWidth: 480 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.5rem', flexWrap: 'wrap' }}>
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="avatar avatar-lg" />
          ) : (
            <div className="avatar avatar-lg" style={{ background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '2rem', fontWeight: 600 }}>
              {(user?.display_name || user?.username || '?')[0].toUpperCase()}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.35rem' }}>{user?.display_name || user?.username}</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>@{user?.username}</p>
            {user?.bio && <p style={{ marginTop: '1rem', lineHeight: 1.5 }}>{user.bio}</p>}
            <Link to="/profile/edit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
              Edit profile
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
