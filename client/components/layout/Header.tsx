'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, ChevronRight, LogOut, Menu } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { logout } from '@/store/authSlice';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '@/components/ui/LanguageToggle';
import toast from 'react-hot-toast';
import api from '@/lib/api';

interface HeaderNotification {
  id: string;
  title: string;
  description: string;
  href: string;
  unread: boolean;
}

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const notificationPanelRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      setLoadingNotifications(true);
      const { data } = await api.get('/dashboard/overview');
      const overview = data?.data || {};
      const kpis = overview.kpis || {};
      const mouAlerts: unknown[] = Array.isArray(overview.mouExpiringAgents) ? overview.mouExpiringAgents : [];
      const recentApps: unknown[] = Array.isArray(overview.recentApplications) ? overview.recentApplications : [];
      const pendingApprovals = Number(kpis.pendingApprovals || 0);
      const pendingCommissions = Number(kpis.pendingCommissions || 0);

      const nextNotifications: HeaderNotification[] = [];

      if (pendingApprovals > 0) {
        nextNotifications.push({
          id: 'pending-approvals',
          title: t('nav.approvals'),
          description: `${pendingApprovals} ${t('dashboard.awaitingReview')}`,
          href: '/admin/approvals',
          unread: true,
        });
      }

      if (pendingCommissions > 0 && (user.role === 'universityAdmin' || user.role === 'financeStaff')) {
        nextNotifications.push({
          id: 'pending-commissions',
          title: t('dashboard.pendingCommissions'),
          description: `${pendingCommissions} ${t('commissions.pendingQueue')}`,
          href: '/commissions',
          unread: true,
        });
      }

      if (mouAlerts.length > 0 && (user.role === 'universityAdmin' || user.role === 'superAdmin')) {
        nextNotifications.push({
          id: 'mou-expiring',
          title: t('dashboard.mouExpiringSoon'),
          description: t('dashboard.expiringCount', { count: mouAlerts.length }),
          href: '/agents',
          unread: true,
        });
      }

      if (recentApps.length > 0) {
        nextNotifications.push({
          id: 'recent-applications',
          title: t('dashboard.recentApplicationsTitle'),
          description: `${recentApps.length} ${t('dashboard.recentApplications')}`,
          href: '/applications',
          unread: false,
        });
      }

      setNotifications(nextNotifications);
    } catch {
      setNotifications([]);
    } finally {
      setLoadingNotifications(false);
    }
  }, [t, user]);

  useEffect(() => {
    if (!isNotificationOpen) return;
    loadNotifications();
  }, [isNotificationOpen, loadNotifications]);

  useEffect(() => {
    if (!isNotificationOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationPanelRef.current && !notificationPanelRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isNotificationOpen]);

  const unreadCount = useMemo(() => notifications.filter((item) => item.unread).length, [notifications]);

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

        <div className="relative" ref={notificationPanelRef}>
          <button
            onClick={() => setIsNotificationOpen((prev) => !prev)}
            className="relative p-2 rounded-ui btn-ghost group"
            aria-label={t('nav.approvals')}
          >
            <Bell size={18} strokeWidth={1.75} />
            {(unreadCount > 0 || notifications.length === 0) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-sapphire rounded-full ring-2 ring-surface-lowest" />
            )}
          </button>

          {isNotificationOpen && (
            <div className="absolute right-0 mt-2 w-[20rem] max-w-[90vw] bg-surface-lowest border border-outline-variant/30 rounded-card shadow-ambient-sm overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-outline-variant/20 flex items-center justify-between">
                <p className="text-label-md text-on-surface uppercase tracking-wider">
                  {t('dashboard.title')}
                </p>
                {unreadCount > 0 && (
                  <span className="text-label-sm text-sapphire font-semibold">{unreadCount}</span>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {loadingNotifications ? (
                  <div className="px-4 py-6 text-center text-label-md text-on-surface-variant">
                    {t('common.loading')}
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-label-md text-on-surface-variant">
                    {t('common.noData')}
                  </div>
                ) : (
                  notifications.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setIsNotificationOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-surface-low transition-colors border-b border-outline-variant/10 last:border-b-0"
                    >
                      <div className={`w-2 h-2 rounded-full ${item.unread ? 'bg-sapphire' : 'bg-outline-variant'}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-body-md text-on-surface font-semibold truncate">{item.title}</p>
                        <p className="text-label-md text-on-surface-variant truncate">{item.description}</p>
                      </div>
                      <ChevronRight size={14} className="text-on-surface-variant/60 shrink-0" />
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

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
