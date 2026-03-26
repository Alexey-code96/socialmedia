import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../api/client';
import enTranslations from '../locales/en.json';
import ruTranslations from '../locales/ru.json';

const translations = {
  en: enTranslations,
  ru: ruTranslations
};

const LanguageContext = createContext();

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

export function LanguageProvider({ children }) {
  const { user } = useAuth();
  const [language, setLanguage] = useState('en');
  const [translationsLoaded, setTranslationsLoaded] = useState(false);

  useEffect(() => {
    if (user?.language) {
      setLanguage(user.language);
    } else {
      // Try to get from localStorage
      const savedLanguage = localStorage.getItem('language');
      if (savedLanguage && ['en', 'ru'].includes(savedLanguage)) {
        setLanguage(savedLanguage);
      }
    }
    setTranslationsLoaded(true);
  }, [user]);

  const t = (key) => {
    if (!translationsLoaded) return '';
    
    const keys = key.split('.');
    let value = translations[language];
    
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        // Fallback to English if translation not found
        value = translations.en;
        for (const fallbackKey of keys) {
          if (value && typeof value === 'object' && fallbackKey in value) {
            value = value[fallbackKey];
          } else {
            return key; // Return key if no translation found
          }
        }
        break;
      }
    }
    
    return typeof value === 'string' ? value : key;
  };

  const changeLanguage = async (newLanguage) => {
    if (!['en', 'ru'].includes(newLanguage)) return;
    
    setLanguage(newLanguage);
    localStorage.setItem('language', newLanguage);
    
    // Update user preference on server if logged in
    if (user) {
      try {
        await api('/users/language', {
          method: 'PUT',
          body: JSON.stringify({ language: newLanguage })
        });
      } catch (error) {
        console.error('Failed to update language preference:', error);
      }
    }
  };

  const value = {
    language,
    changeLanguage,
    t,
    availableLanguages: [
      { code: 'en', name: 'English' },
      { code: 'ru', name: 'Русский' }
    ]
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
