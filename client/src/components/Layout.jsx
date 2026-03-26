import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import ThemeToggle from './ThemeToggle';

export default function Layout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>School</span>
          <ThemeToggle />
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/profile" onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
            <span>{t('navigation.profile')}</span>
          </NavLink>
          <NavLink to="/chats" onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
            <span>{t('navigation.chats')}</span>
          </NavLink>
          <NavLink to="/channels" onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
            <span>{t('navigation.channels')}</span>
          </NavLink>
          <NavLink to="/groups" onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
            <span>{t('navigation.groups')}</span>
          </NavLink>
          <NavLink to="/blacklist" onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
            <span>🚫 Blacklist</span>
          </NavLink>
        </nav>
        <div style={{ padding: '0.5rem 1rem', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem', marginBottom: '0.5rem' }}>
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="avatar" />
            ) : (
              <div className="avatar" style={{ background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 }}>
                {(user?.display_name || user?.username || '?')[0].toUpperCase()}
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.display_name || user?.username}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>@{user?.username}</div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={handleLogout}>
            {t('auth.logout')}
          </button>
        </div>
      </aside>
      <main style={{ overflow: 'auto' }}>
        <Outlet />
      </main>
    </div>
  );
}
