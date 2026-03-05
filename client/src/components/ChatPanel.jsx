import React, { useState, useEffect, useRef } from 'react';
import { api, apiForm } from '../api/client';
import { useSocket } from '../hooks/useSocket';
import EmojiPicker from './EmojiPicker';

export default function ChatPanel({ chatType, chatId, canPost, title }) {
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const fileInputRef = useRef(null);
  const socket = useSocket();

  const loadMessages = () => {
    setLoading(true);
    api(`/messages/${chatType}/${chatId}`)
      .then(setMessages)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(loadMessages, [chatType, chatId]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('join_chat', { chatType, chatId });
    const onMessage = ({ message }) => {
      if (message.chat_type === chatType && message.chat_id === chatId) {
        setMessages((prev) => [...prev, message]);
      }
    };
    socket.on('message', onMessage);
    return () => {
      socket.emit('leave_chat', { chatType, chatId });
      socket.off('message', onMessage);
    };
  }, [socket, chatType, chatId]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    if (showEmojiPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showEmojiPicker]);

  const insertEmoji = (emoji) => {
    const newContent = content.slice(0, inputRef.current?.selectionStart || content.length) + 
                      emoji + 
                      content.slice(inputRef.current?.selectionEnd || content.length);
    setContent(newContent);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB');
        return;
      }
      
      // For channels, only allow images
      if (chatType === 'channel') {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
          alert('Only images are allowed in channels');
          return;
        }
      }
      
      setSelectedFile(file);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const send = async (e) => {
    e.preventDefault();
    if ((!content.trim() && !selectedFile) || !canPost) return;
    setSending(true);
    setUploading(true);
    
    try {
      let msg;
      
      if (selectedFile) {
        // Use apiForm for file uploads to /file endpoint
        const formData = new FormData();
        if (content.trim()) {
          formData.append('content', content.trim());
        }
        formData.append('file', selectedFile);
        
        msg = await apiForm(`/messages/${chatType}/${chatId}/file`, formData);
      } else {
        // Use regular api for text-only messages to /text endpoint
        msg = await api(`/messages/${chatType}/${chatId}/text`, {
          method: 'POST',
          body: JSON.stringify({ content: content.trim() }),
        });
      }
      
      setMessages((prev) => [...prev, msg]);
      setContent('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (inputRef.current) {
        inputRef.current.focus();
      }
      if (socket) socket.emit('new_message', { chatType, chatId, message: msg });
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to send message');
    } finally {
      setSending(false);
      setUploading(false);
    }
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 400 }}>
      <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', fontWeight: 600 }}>
        {title}
      </div>
      <div
        ref={listRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          minHeight: 200,
        }}
      >
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading messages...</p>
        ) : messages.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem' }}>
            <p>No messages yet.</p>
            {canPost && <p>Send the first message below.</p>}
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
              {m.sender_avatar ? (
                <img src={m.sender_avatar} alt="" className="avatar" />
              ) : (
                <div className="avatar" style={{ background: 'var(--accent)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, flexShrink: 0 }}>
                  {(m.sender_display_name || m.sender_username || '?')[0]}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                  {m.sender_display_name || m.sender_username} · {new Date(m.created_at).toLocaleString()}
                </div>
                <div style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                  {m.content}
                  {m.file_name && (
                    <div style={{ marginTop: '0.5rem' }}>
                      {m.file_type?.startsWith('image/') ? (
                        <img 
                          src={`/api/messages/files/${m.file_path}`}
                          alt={m.file_name}
                          style={{ 
                            maxWidth: '200px', 
                            maxHeight: '200px', 
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'block'
                          }}
                          onClick={() => window.open(`/api/messages/files/${m.file_path}`, '_blank')}
                        />
                      ) : (
                        <div 
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '0.75rem',
                            background: 'var(--bg-secondary)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            border: '1px solid var(--border)'
                          }}
                          onClick={() => window.open(`/api/messages/files/${m.file_path}`, '_blank')}
                        >
                          <span style={{ fontSize: '1.5rem' }}>📎</span>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>
                              {m.file_name}
                            </div>
                            {m.file_size && (
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                {formatFileSize(m.file_size)}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      {canPost && (
        <form onSubmit={send} style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
          {selectedFile && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem',
              background: 'var(--bg-secondary)',
              borderRadius: '8px',
              marginBottom: '0.5rem'
            }}>
              <span style={{ fontSize: '1.2rem' }}>📎</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedFile.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {formatFileSize(selectedFile.size)}
                </div>
              </div>
              <button 
                type="button" 
                className="btn btn-ghost" 
                onClick={removeFile}
                style={{ padding: '0.25rem', fontSize: '1.2rem' }}
              >
                ×
              </button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <textarea
                ref={inputRef}
                className="input"
                placeholder="Write a message..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                style={{ 
                  flex: 1, 
                  resize: 'none',
                  minHeight: '40px',
                  maxHeight: '120px',
                  fontFamily: 'inherit'
                }}
                rows={1}
                onInput={(e) => {
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                }}
              />
              {showEmojiPicker && (
                <div ref={emojiPickerRef}>
                  <EmojiPicker 
                    onEmojiSelect={insertEmoji}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
                accept={chatType === 'channel' ? 'image/*' : '*'}
              />
              <button 
                type="button" 
                className="btn btn-ghost" 
                onClick={() => fileInputRef.current?.click()}
                style={{ 
                  padding: '0.5rem',
                  fontSize: '1.2rem',
                  minWidth: '40px'
                }}
                title="Attach file"
              >
                📎
              </button>
              <button 
                type="button" 
                className="btn btn-ghost" 
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                style={{ 
                  padding: '0.5rem',
                  fontSize: '1.2rem',
                  minWidth: '40px'
                }}
              >
                😊
              </button>
              <button type="submit" className="btn btn-primary" disabled={sending || uploading || (!content.trim() && !selectedFile)}>
                {sending || uploading ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
