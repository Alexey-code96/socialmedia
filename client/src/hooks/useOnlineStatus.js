import { useState, useEffect } from 'react';
import { useSocket } from './useSocket';

export function useOnlineStatus() {
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const socket = useSocket();

  useEffect(() => {
    if (!socket) return;

    // Listen for user online/offline events
    const handleUserOnline = ({ userId }) => {
      setOnlineUsers(prev => new Set(prev).add(userId));
    };

    const handleUserOffline = ({ userId }) => {
      setOnlineUsers(prev => {
        const newSet = new Set(prev);
        newSet.delete(userId);
        return newSet;
      });
    };

    const handleGroupOnlineCount = ({ groupId, count }) => {
      // This could be used to update group online counts
      console.log(`Group ${groupId} has ${count} online users`);
    };

    socket.on('user_online', handleUserOnline);
    socket.on('user_offline', handleUserOffline);
    socket.on('group_online_count', handleGroupOnlineCount);

    return () => {
      socket.off('user_online', handleUserOnline);
      socket.off('user_offline', handleUserOffline);
      socket.off('group_online_count', handleGroupOnlineCount);
    };
  }, [socket]);

  const isUserOnline = (userId) => {
    return onlineUsers.has(userId);
  };

  return { onlineUsers, isUserOnline };
}
