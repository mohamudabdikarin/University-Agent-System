'use client';
import { useAppSelector } from '@/hooks/useRedux';
import Sidebar from './Sidebar';
import Header from './Header';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const ROLE_GUARDS: Array<{ prefix: string; roles: string[] }> = [
  { prefix: '/super-admin', roles: ['superAdmin'] },
  { prefix: '/admin/approvals', roles: ['superAdmin', 'universityAdmin'] },
  { prefix: '/commissions', roles: ['superAdmin', 'universityAdmin', 'financeStaff', 'mainAgent'] },
  { prefix: '/agents/sub', roles: ['superAdmin', 'universityAdmin', 'mainAgent'] },
  { prefix: '/agents', roles: ['superAdmin', 'universityAdmin', 'mainAgent'] },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAppSelector((state) => state.auth);
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);

  useEffect(() => {
    setHasMounted(true);
    if (isInitialized && !user) {
      router.replace('/login');
      return;
    }
    if (user && pathname) {
      const guard = ROLE_GUARDS.find((item) => pathname.startsWith(item.prefix));
      if (guard && !guard.roles.includes(user.role)) {
        router.replace('/dashboard');
      }
    }
  }, [user, isInitialized, pathname, router]);

  if (!isInitialized || !hasMounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ghost-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-primary flex items-center justify-center">
            <span className="text-white font-bold text-lg">U</span>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-sapphire animate-pulse"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-ghost-white">
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        <Header onMenuClick={openSidebar} />
        <motion.main
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
