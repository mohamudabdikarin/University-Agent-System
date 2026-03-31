'use client';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/hooks/useRedux';
import api from '@/lib/api';

export default function LanguageToggle() {
  const { i18n } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const isEN = i18n.resolvedLanguage !== 'zh-CN';

  useEffect(() => {
    if (!user?.preferredLanguage) return;
    if (user.preferredLanguage !== i18n.resolvedLanguage) {
      i18n.changeLanguage(user.preferredLanguage);
      if (typeof window !== 'undefined') {
        localStorage.setItem('uams_lang', user.preferredLanguage);
      }
    }
  }, [user?.preferredLanguage, i18n]);

  const toggle = async (lang: 'en' | 'zh-CN') => {
    if (i18n.resolvedLanguage === lang) return;
    i18n.changeLanguage(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem('uams_lang', lang);
    }
    if (user?._id) {
      try {
        await api.patch('/auth/language', { preferredLanguage: lang });
      } catch {}
    }
  };

  return (
    <div
      className="flex items-center gap-0.5 p-1 rounded-pill"
      style={{
        background: 'rgba(211, 228, 254, 0.15)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(198, 198, 205, 0.15)',
      }}
      role="group"
      aria-label="Language selector"
    >
      <button
        onClick={() => toggle('en')}
        className={`px-3 py-1 rounded-pill text-label-sm font-bold transition-all duration-200 ${
          isEN
            ? 'bg-surface-lowest text-on-surface shadow-ambient-sm'
            : 'text-on-surface-variant hover:text-on-surface'
        }`}
        aria-pressed={isEN}
      >
        EN
      </button>
      <button
        onClick={() => toggle('zh-CN')}
        className={`px-3 py-1 rounded-pill text-label-sm font-bold transition-all duration-200 ${
          !isEN
            ? 'bg-surface-lowest text-on-surface shadow-ambient-sm'
            : 'text-on-surface-variant hover:text-on-surface'
        }`}
        aria-pressed={!isEN}
      >
        中文
      </button>
    </div>
  );
}
