import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={toggleTheme}
      style={{
        padding: '0.5rem',
        fontSize: '1.2rem',
        minWidth: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
    >
      {theme === 'light' ? '🌙' : '☀️'}
    </button>
  );
}
