import React, { useState, useEffect } from 'react';
import { api } from '../api/client';

export default function NotificationToggle({ targetType, targetId, className = '' }) {
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [targetType, targetId]);

  const loadSettings = async () => {
    try {
      const response = await api(`/notifications/settings/${targetType}/${targetId}`);
      setMuted(response.muted);
    } catch (error) {
      console.error('Failed to load notification settings:', error);
    }
  };

  const toggleNotifications = async () => {
    setLoading(true);
    try {
      const newMutedState = !muted;
      await api(`/notifications/settings/${targetType}/${targetId}`, {
        method: 'PUT',
        body: JSON.stringify({ muted: newMutedState })
      });
      setMuted(newMutedState);
    } catch (error) {
      console.error('Failed to update notification settings:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      className={`btn btn-ghost ${className}`}
      onClick={toggleNotifications}
      disabled={loading}
      title={muted ? 'Enable notifications' : 'Disable notifications'}
      style={{
        padding: '0.25rem 0.5rem',
        fontSize: '0.875rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.25rem'
      }}
    >
      {loading ? (
        <span>...</span>
      ) : muted ? (
        <>
          🔕
          <span style={{ fontSize: '0.75rem' }}>Muted</span>
        </>
      ) : (
        <>
          🔔
          <span style={{ fontSize: '0.75rem' }}>Notifications</span>
        </>
      )}
    </button>
  );
}
