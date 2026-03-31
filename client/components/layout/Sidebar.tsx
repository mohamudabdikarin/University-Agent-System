'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppSelector } from '@/hooks/useRedux';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, UserCheck, FileText, DollarSign,
  ShieldCheck, ChevronRight, Building2, UserCog, ClipboardList, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface NavItem {
  href: string;
  icon: React.ElementType;
  labelKey: string;
  roles: string[];
  badge?: string;
  section?: string;
}

const NAV_ITEMS: NavItem[] = [
  // ── Main Navigation ──────────────────────────────────────────
  { href: '/dashboard', icon: LayoutDashboard, labelKey: 'nav.dashboard', roles: ['superAdmin', 'universityAdmin', 'financeStaff', 'mainAgent', 'subAgent'] },
  { href: '/agents', icon: Building2, labelKey: 'nav.mainAgents', roles: ['superAdmin', 'universityAdmin', 'mainAgent'] },
  { href: '/agents/sub', icon: UserCheck, labelKey: 'nav.subAgents', roles: ['superAdmin', 'universityAdmin', 'mainAgent'] },
  { href: '/applications', icon: FileText, labelKey: 'nav.applications', roles: ['superAdmin', 'universityAdmin', 'mainAgent', 'subAgent'] },
  { href: '/commissions', icon: DollarSign, labelKey: 'nav.commissions', roles: ['superAdmin', 'universityAdmin', 'financeStaff', 'mainAgent'] },
  { href: '/admin/approvals', icon: ShieldCheck, labelKey: 'nav.approvals', roles: ['superAdmin', 'universityAdmin'], section: 'admin' },
  // ── Super Admin Only ─────────────────────────────────────────
  { href: '/super-admin/users', icon: UserCog, labelKey: 'nav.userManagement', roles: ['superAdmin'], section: 'superAdmin' },
  { href: '/super-admin/audit', icon: ClipboardList, labelKey: 'nav.auditLog', roles: ['superAdmin'], section: 'superAdmin' },
];

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { user } = useAppSelector((state) => state.auth);
  const [isDesktop, setIsDesktop] = useState(true); // Default to true to prevent flash

  const role = user?.role || '';

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  // Detect desktop size
  useEffect(() => {
    const checkDesktop = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    if (!isDesktop) {
      onClose();
    }
  }, [pathname, onClose, isDesktop]);

  // Prevent body scroll when mobile sidebar is open
  useEffect(() => {
    if (isOpen && !isDesktop) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, isDesktop]);

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-oxford-blue/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={!isDesktop ? { x: isOpen ? 0 : '-100%' } : { x: 0 }}
        transition={!isDesktop ? { type: 'spring', damping: 30, stiffness: 300 } : { duration: 0 }}
        className="sidebar w-64 shrink-0 flex flex-col fixed inset-y-0 left-0 z-50 lg:z-auto"
      >
        {/* Logo */}
        <div className="px-6 py-6 mb-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-card bg-gradient-primary flex items-center justify-center shrink-0">
              <Building2 size={18} className="text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-tight tracking-tight">UAMS</p>
              <p className="text-[10px] text-inverse-primary/60 uppercase tracking-widest font-semibold">
                {t('nav.agents')}
              </p>
            </div>
          </div>
          {/* Close button (mobile only) */}
          <button
            onClick={onClose}
            className="lg:hidden text-inverse-primary/60 hover:text-white p-1 rounded"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto scrollbar-hide">
          <p className="text-[10px] font-bold uppercase tracking-widest px-3 mb-2 mt-2"
             style={{ color: 'rgba(180, 197, 255, 0.35)' }}>
            {t('nav.navigation')}
          </p>

          {visibleItems.map((item, idx) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname?.startsWith(item.href));
            const Icon = item.icon;
            const prevItem = visibleItems[idx - 1];

            // Insert a section divider label when the section changes
            const showSectionDivider =
              item.section && (!prevItem || prevItem.section !== item.section);

            return (
              <div key={item.href}>
                {showSectionDivider && (
                  <motion.p
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="text-[10px] font-bold uppercase tracking-widest px-3 mt-5 mb-1.5"
                    style={{ color: item.section === 'superAdmin' ? 'rgba(212, 175, 55, 0.6)' : 'rgba(180, 197, 255, 0.35)' }}
                  >
                    {item.section === 'superAdmin' ? `⚡ ${t('nav.superAdminSection')}` : t('nav.administration')}
                  </motion.p>
                )}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Link
                    href={item.href}
                    className={`sidebar-link ${isActive ? 'active' : ''} ${item.section === 'superAdmin' ? 'border-l border-l-champagne/20' : ''}`}
                  >
                    <Icon size={16} strokeWidth={1.75} />
                    <span className="flex-1">{t(item.labelKey)}</span>
                    {isActive && <ChevronRight size={14} className="opacity-50" />}
                  </Link>
                </motion.div>
              </div>
            );
          })}
        </nav>

        {/* Bottom: User Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="px-3 py-4 border-t"
          style={{ borderColor: 'rgba(255,255,255,0.06)' }}
        >
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-ui">
            <div className="w-8 h-8 rounded-full bg-gradient-sapphire flex items-center justify-center text-white text-label-md font-bold shrink-0">
              {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-white text-label-md font-semibold truncate">
                {user?.email?.split('@')[0]}
              </p>
              <p className="text-[10px] capitalize" style={{ color: 'rgba(180, 197, 255, 0.55)' }}>
                {role.replace(/([A-Z])/g, ' $1').trim()}
              </p>
            </div>
          </div>
        </motion.div>
      </motion.aside>
    </>
  );
}
