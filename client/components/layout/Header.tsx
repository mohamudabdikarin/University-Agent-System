'use client';
import { Bell, LogOut, Menu } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { logout } from '@/store/authSlice';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '@/components/ui/LanguageToggle';
import toast from 'react-hot-toast';

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);

  const handleLogout = async () => {
    await dispatch(logout());
    router.replace('/login');
    toast.success('Signed out successfully');
  };

  return (
    <header className="glass-header h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Left: Mobile menu + title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 -ml-2 rounded-ui text-on-surface hover:bg-surface-low transition-colors"
          aria-label="Open menu"
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>
        <div className="text-title-md text-on-surface font-semibold hidden sm:block">
          UAMS
        </div>
      </div>

      {/* Right: Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageToggle />

        {/* Notification bell */}
        <button className="relative p-2 rounded-ui btn-ghost group" aria-label="Notifications">
          <Bell size={18} strokeWidth={1.75} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-sapphire rounded-full
                           ring-2 ring-surface-lowest" />
        </button>

        {/* User role badge */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-pill bg-surface-low">
          <div className="w-6 h-6 rounded-full bg-gradient-sapphire flex items-center justify-center text-white text-[10px] font-bold">
            {user?.email?.charAt(0).toUpperCase()}
          </div>
          <span className="text-label-md text-on-surface font-medium">
            {user?.email?.split('@')[0]}
          </span>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="btn-ghost p-2 rounded-ui text-on-surface-variant hover:text-status-suspended"
          aria-label={t('nav.logout')}
        >
          <LogOut size={18} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
