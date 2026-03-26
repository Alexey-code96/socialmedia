import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import OnlineStatus from '../components/OnlineStatus';
import NotificationToggle from '../components/NotificationToggle';

export default function Groups() {
  const { t } = useLanguage();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    api('/groups')
      .then(setGroups)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await api('/groups', { method: 'POST', body: JSON.stringify({ name, description }) });
      setName('');
      setDescription('');
      setShowCreate(false);
      load();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Groups</h1>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          Create group
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', maxWidth: 400 }}>
          <h3 style={{ margin: '0 0 1rem' }}>New group</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label>Name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Group name" required />
            </div>
            <div className="form-group">
              <label>Description (optional)</label>
              <textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={2} />
            </div>
            {createError && <p className="error-msg">{createError}</p>}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary" disabled={creating}>Create</button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
      ) : groups.length === 0 ? (
        <div className="empty-state">
          <p>You have no groups yet.</p>
          <p>Create a group and add members by username.</p>
        </div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {groups.map((g) => (
            <li key={g.id} style={{ marginBottom: '0.5rem' }}>
              <Link to={`/groups/${g.id}`} className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', textDecoration: 'none', color: 'inherit' }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 }}>G</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{g.name}</div>
                  {g.description && <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{g.description}</div>}
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    👥 {g.member_count || 0} members • 🟢 {g.online_count || 0} online
                  </div>
                </div>
                <NotificationToggle targetType="group" targetId={g.id} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
