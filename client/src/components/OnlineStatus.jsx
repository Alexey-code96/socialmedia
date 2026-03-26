import React from 'react';

export default function OnlineStatus({ isOnline, lastSeen, size = 'small' }) {
  const indicatorSize = size === 'small' ? 8 : size === 'medium' ? 12 : 16;
  
  if (isOnline) {
    return (
      <div
        style={{
          width: indicatorSize,
          height: indicatorSize,
          borderRadius: '50%',
          backgroundColor: '#10b981',
          border: '2px solid var(--bg)',
          position: 'absolute',
          bottom: 0,
          right: 0,
        }}
        title="Online"
      />
    );
  }

  if (lastSeen) {
    const lastSeenDate = new Date(lastSeen);
    const now = new Date();
    const diffMs = now - lastSeenDate;
    const diffMins = Math.floor(diffMs / 60000);
    
    let timeText;
    if (diffMins < 1) {
      timeText = 'Just now';
    } else if (diffMins < 60) {
      timeText = `${diffMins}m ago`;
    } else if (diffMins < 1440) {
      timeText = `${Math.floor(diffMins / 60)}h ago`;
    } else {
      timeText = `${Math.floor(diffMins / 1440)}d ago`;
    }

    return (
      <div
        style={{
          width: indicatorSize,
          height: indicatorSize,
          borderRadius: '50%',
          backgroundColor: '#6b7280',
          border: '2px solid var(--bg)',
          position: 'absolute',
          bottom: 0,
          right: 0,
        }}
        title={`Last seen ${timeText}`}
      />
    );
  }

  return (
    <div
      style={{
        width: indicatorSize,
        height: indicatorSize,
        borderRadius: '50%',
        backgroundColor: '#6b7280',
        border: '2px solid var(--bg)',
        position: 'absolute',
        bottom: 0,
        right: 0,
      }}
      title="Offline"
    />
  );
}
