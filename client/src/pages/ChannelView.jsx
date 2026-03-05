import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import ChatPanel from '../components/ChatPanel';

export default function ChannelView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [channel, setChannel] = useState(null);
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSubscribers, setShowSubscribers] = useState(false);

  useEffect(() => {
    api(`/channels/${id}`)
      .then(setChannel)
      .catch((e) => {
        if (e.message.includes('not found')) navigate('/channels');
        else console.error(e);
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  useEffect(() => {
    if (channel && channel.myRole === 'owner') {
      api(`/channels/${id}/subscribers`)
        .then(setSubscribers)
        .catch(console.error);
    }
  }, [channel, id]);

  if (loading || !channel) return <div className="page">Loading...</div>;

  const canPost = channel.myRole === 'owner' || channel.myRole === 'admin';
  const isOwner = channel.myRole === 'owner';

  return (
    <div className="page">
      <div style={{ marginBottom: '1rem' }}>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/channels')} style={{ marginBottom: '0.5rem' }}>
          ← Channels
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>{channel.name}</h1>
            {channel.description && <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>{channel.description}</p>}
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Owner: {channel.owner_display_name || channel.owner_username}</p>
          </div>
          {isOwner && (
            <button 
              type="button" 
              className="btn btn-ghost" 
              onClick={() => setShowSubscribers(!showSubscribers)}
            >
              {showSubscribers ? 'Hide' : 'Show'} Subscribers ({subscribers.length})
            </button>
          )}
        </div>
      </div>

      {isOwner && showSubscribers && (
        <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
          <h3 style={{ margin: '0 0 1rem' }}>Subscribers ({subscribers.length})</h3>
          {subscribers.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No subscribers yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {subscribers.map((sub) => (
                <div key={sub.user_id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem', background: 'var(--bg-secondary)', borderRadius: '4px' }}>
                  {sub.avatar_url ? (
                    <img src={sub.avatar_url} alt="" className="avatar" style={{ width: 32, height: 32 }} />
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
                      {(sub.display_name || sub.username || '?')[0]}
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500 }}>
                      {sub.display_name || sub.username}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      @{sub.username} • {sub.role} • Joined {new Date(sub.joined_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ChatPanel chatType="channel" chatId={id} canPost={canPost} title={channel.name} />
    </div>
  );
}
