import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import NotificationToggle from '../components/NotificationToggle';

export default function Channels() {
  const [myChannels, setMyChannels] = useState([]);
  const [discover, setDiscover] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [tab, setTab] = useState('mine');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([api('/channels'), api('/channels/discover')])
      .then(([mine, disc]) => {
        setMyChannels(mine);
        setDiscover(disc);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(() => {
      api(`/channels/search?q=${encodeURIComponent(q)}`)
        .then(setSearchResults)
        .catch(() => setSearchResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await api('/channels', { method: 'POST', body: JSON.stringify({ name, description, isPublic: true }) });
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

  const subscribe = async (id) => {
    try {
      await api(`/channels/${id}/subscribe`, { method: 'POST' });
      load();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Channels</h1>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          Create channel
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', maxWidth: 400 }}>
          <h3 style={{ margin: '0 0 1rem' }}>New channel</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label>Name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Channel name" required />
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

      <div className="form-group" style={{ marginBottom: '1rem', maxWidth: 400 }}>
        <label>Find channel by name</label>
        <input
          type="text"
          className="input"
          placeholder="Enter channel name to search..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {searchResults.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Search results</h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {searchResults.map((c) => (
              <li key={c.id} style={{ marginBottom: '0.5rem' }}>
                <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem' }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>#</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.description && <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{c.description}</div>}
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>by @{c.owner_username}</div>
                  </div>
                  {c.subscribed ? (
                    <Link to={`/channels/${c.id}`} className="btn btn-primary">Open</Link>
                  ) : (
                    <button type="button" className="btn btn-primary" onClick={() => subscribe(c.id)}>Subscribe</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <button type="button" className={`btn ${tab === 'mine' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('mine')}>
          My channels
        </button>
        <button type="button" className={`btn ${tab === 'discover' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('discover')}>
          Discover
        </button>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
      ) : tab === 'mine' ? (
        myChannels.length === 0 ? (
          <div className="empty-state">
            <p>You have no channels yet.</p>
            <p>Create one or discover public channels.</p>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {myChannels.map((c) => (
              <li key={c.id} style={{ marginBottom: '0.5rem' }}>
                <Link to={`/channels/${c.id}`} className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 }}>#</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.description && <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{c.description}</div>}
                  </div>
                  <NotificationToggle targetType="channel" targetId={c.id} />
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        discover.length === 0 ? (
          <div className="empty-state">
            <p>No more public channels to discover.</p>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {discover.map((c) => (
              <li key={c.id} style={{ marginBottom: '0.5rem' }}>
                <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem' }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>#</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.description && <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{c.description}</div>}
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>by @{c.owner_username}</div>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => subscribe(c.id)}>Subscribe</button>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
