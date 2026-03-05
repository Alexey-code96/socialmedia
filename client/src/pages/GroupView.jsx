import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import ChatPanel from '../components/ChatPanel';

export default function GroupView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [addUsername, setAddUsername] = useState('');
  const [addError, setAddError] = useState('');

  const load = () => {
    Promise.all([api(`/groups/${id}`), api(`/groups/${id}/members`).catch(() => [])])
      .then(([g, m]) => {
        setGroup(g);
        setMembers(Array.isArray(m) ? m : []);
      })
      .catch((e) => {
        if (e.message.includes('not found') || e.message.includes('Not a member')) navigate('/groups');
        else console.error(e);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [id, navigate]);

  const canManage = group?.myRole === 'owner' || group?.myRole === 'admin';

  const handleAddByUsername = async (e) => {
    e.preventDefault();
    setAddError('');
    if (!addUsername.trim()) return;
    try {
      await api(`/groups/${id}/members/add-by-username`, { method: 'POST', body: JSON.stringify({ username: addUsername.trim() }) });
      setAddUsername('');
      setShowAdd(false);
      load();
    } catch (err) {
      setAddError(err.message);
    }
  };

  const removeMember = async (userId) => {
    if (!confirm('Remove this member?')) return;
    try {
      await api(`/groups/${id}/members/${userId}`, { method: 'DELETE' });
      load();
    } catch (e) {
      console.error(e);
    }
  };

  if (loading || !group) return <div className="page">Loading...</div>;

  return (
    <div className="page">
      <div style={{ marginBottom: '1rem' }}>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/groups')} style={{ marginBottom: '0.5rem' }}>
          ← Groups
        </button>
        <h1 className="page-title" style={{ margin: 0 }}>{group.name}</h1>
        {group.description && <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>{group.description}</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '1.5rem', alignItems: 'start' }}>
        <div>
          <ChatPanel chatType="group" chatId={id} canPost={group.isMember} title={group.name} />
        </div>

        <div className="card" style={{ padding: '1rem', position: 'sticky', top: '1rem' }}>
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Members ({members.length})</h3>
          {canManage && (
            <>
              <button type="button" className="btn btn-primary" style={{ width: '100%', marginBottom: '0.75rem' }} onClick={() => setShowAdd(true)}>
                Add by username
              </button>
              {showAdd && (
                <form onSubmit={handleAddByUsername} style={{ marginBottom: '0.75rem' }}>
                  <input
                    className="input"
                    placeholder="Username"
                    value={addUsername}
                    onChange={(e) => setAddUsername(e.target.value)}
                    style={{ marginBottom: '0.35rem' }}
                  />
                  {addError && <p className="error-msg">{addError}</p>}
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button type="submit" className="btn btn-primary">Add</button>
                    <button type="button" className="btn btn-ghost" onClick={() => { setShowAdd(false); setAddError(''); }}>Cancel</button>
                  </div>
                </form>
              )}
            </>
          )}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {members.map((m) => (
              <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
                {m.avatar_url ? (
                  <img src={m.avatar_url} alt="" className="avatar" style={{ width: 32, height: 32 }} />
                ) : (
                  <div className="avatar" style={{ 
                    width: 32, 
                    height: 32, 
                    background: 'var(--accent)', 
                    color: 'white', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    fontWeight: 600, 
                    fontSize: '0.9rem' 
                  }}>
                    {(m.display_name || m.username)[0]}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{m.display_name || m.username}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    @{m.username} · {m.role} · Joined {new Date(m.joined_at).toLocaleDateString()}
                  </div>
                </div>
                {canManage && m.role !== 'owner' && (
                  <button 
                    type="button" 
                    className="btn btn-ghost" 
                    style={{ padding: '0.35rem' }} 
                    onClick={() => removeMember(m.id)} 
                    title="Remove member"
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
