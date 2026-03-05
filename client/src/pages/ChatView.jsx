import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import ChatPanel from '../components/ChatPanel';

export default function ChatView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api(`/conversations/${id}`)
      .then(setConversation)
      .catch((e) => {
        if (e.message.includes('Not a participant') || e.message.includes('not found')) navigate('/chats');
        else console.error(e);
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading || !conversation) return <div className="page">Loading...</div>;

  const title = conversation.other_user
    ? (conversation.other_user.display_name || conversation.other_user.username)
    : 'Chat';

  return (
    <div className="page">
      <button type="button" className="btn btn-ghost" onClick={() => navigate('/chats')} style={{ marginBottom: '0.5rem' }}>
        ← Messages
      </button>
      <h1 className="page-title" style={{ marginBottom: '1rem' }}>{title}</h1>
      <ChatPanel chatType="dm" chatId={id} canPost={true} title={title} />
    </div>
  );
}
