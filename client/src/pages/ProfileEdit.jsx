import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiForm } from '../api/client';

export default function ProfileEdit() {
  const { user, updateUser } = useAuth();
  const { language, changeLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [selectedLanguage, setSelectedLanguage] = useState(user?.language || language || 'en');
  const [avatarFile, setAvatarFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('displayName', displayName);
      formData.append('bio', bio);
      formData.append('language', selectedLanguage);
      if (avatarFile) formData.append('avatar', avatarFile);
      const updated = await apiForm('/users/me', formData, 'PATCH');
      updateUser(updated);
      if (selectedLanguage !== language) {
        await changeLanguage(selectedLanguage);
      }
      navigate('/profile');
    } catch (err) {
      setError(err.message || 'Update failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <h1 className="page-title">{t('profile.editProfile')}</h1>
      <form onSubmit={handleSubmit} className="card" style={{ padding: '2rem', maxWidth: 480 }}>
        <div className="form-group">
          <label>{t('profile.avatar')}</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {user?.avatar_url && !avatarFile && (
              <img src={user.avatar_url} alt="" className="avatar avatar-lg" />
            )}
            {avatarFile && (
              <img src={URL.createObjectURL(avatarFile)} alt="" className="avatar avatar-lg" />
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            />
          </div>
        </div>
        <div className="form-group">
          <label>{t('auth.displayName')}</label>
          <input
            type="text"
            className="input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t('auth.displayName')}
          />
        </div>
        <div className="form-group">
          <label>{t('profile.bio')}</label>
          <textarea
            className="input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={t('profile.bioOptional')}
            rows={3}
          />
        </div>
        <div className="form-group">
          <label>{t('common.language')}</label>
          <select
            className="input"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="ru">Русский</option>
          </select>
        </div>
        {error && <p className="error-msg">{error}</p>}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t('common.loading') : t('common.save')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/profile')}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}
