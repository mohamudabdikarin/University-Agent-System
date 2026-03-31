'use client';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { useEffect } from 'react';
import { getMe, setInitialized } from '@/store/authSlice';
import i18n from '@/lib/i18n';

function AuthInitializer({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Restore session on app boot if a token exists
    if (typeof window !== 'undefined' && localStorage.getItem('uams_access_token')) {
      store.dispatch(getMe());
    } else {
      store.dispatch(setInitialized()); // no token, mark initialized so redirect to login fires
    }
  }, []);

  useEffect(() => {
    const fontId = 'uams-zh-font';
    const applyLanguageEffects = (lang: string) => {
      if (typeof document === 'undefined') return;
      document.documentElement.lang = lang;
      document.documentElement.setAttribute('data-lang', lang);

      const existing = document.getElementById(fontId);
      if (lang === 'zh-CN') {
        if (!existing) {
          const link = document.createElement('link');
          link.id = fontId;
          link.rel = 'stylesheet';
          link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap';
          document.head.appendChild(link);
        }
      } else if (existing) {
        existing.remove();
      }
    };

    applyLanguageEffects(i18n.resolvedLanguage || i18n.language || 'en');
    i18n.on('languageChanged', applyLanguageEffects);
    return () => {
      i18n.off('languageChanged', applyLanguageEffects);
    };
  }, []);

  return <>{children}</>;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <AuthInitializer>{children}</AuthInitializer>
    </Provider>
  );
}
