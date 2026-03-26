import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function BlacklistButton({ userId, className = '' }) {
  const { t } = useLanguage();
  const [isBlocked, setIsBlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkBlockedStatus();
  }, [userId]);

  const checkBlockedStatus = async () => {
    try {
      const response = await api(`/blacklist/check/${userId}`);
      setIsBlocked(response.blocked);
    } catch (error) {
      console.error('Failed to check block status:', error);
    }
  };

  const toggleBlock = async () => {
    setLoading(true);
    try {
      if (isBlocked) {
        await api(`/blacklist/block/${userId}`, { method: 'DELETE' });
        setIsBlocked(false);
      } else {
        await api(`/blacklist/block/${userId}`, { method: 'POST' });
        setIsBlocked(true);
      }
    } catch (error) {
      console.error('Failed to toggle block:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      className={`btn ${isBlocked ? 'btn-secondary' : 'btn-danger'} ${className}`}
      onClick={toggleBlock}
      disabled={loading}
      title={isBlocked ? 'Unblock user' : 'Block user'}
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
      ) : isBlocked ? (
        <>
          🔓
          <span style={{ fontSize: '0.75rem' }}>Unblock</span>
        </>
      ) : (
        <>
          🚫
          <span style={{ fontSize: '0.75rem' }}>Block</span>
        </>
      )}
    </button>
  );
}
