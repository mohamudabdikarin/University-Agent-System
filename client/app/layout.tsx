import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import Providers from './providers';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    template: '%s | UAMS',
    default: 'UAMS — University Agent Management System',
  },
  description:
    'A high-performance B2B platform for managing university agent networks, student applications, and commission workflows.',
  keywords: ['university agents', 'student recruitment', 'agent management', 'commission tracking'],
  robots: { index: false, follow: false }, // B2B internal — no indexing
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet" />
      </head>
      <body className={`${plusJakarta.variable} font-sans bg-ghost-white text-on-surface antialiased`}>
        <Providers>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#fff',
                color: '#0b1c30',
                borderRadius: '0.75rem',
                border: '1px solid rgba(198, 198, 205, 0.2)',
                boxShadow: '0 24px 48px -12px rgba(11, 28, 48, 0.08)',
                fontFamily: 'var(--font-plus-jakarta), Plus Jakarta Sans, sans-serif',
                fontSize: '14px',
                fontWeight: '500',
              },
              success: {
                iconTheme: { primary: '#10B981', secondary: '#fff' },
              },
              error: {
                iconTheme: { primary: '#EF4444', secondary: '#fff' },
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
