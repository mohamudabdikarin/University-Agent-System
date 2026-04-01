'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import {
  UserCheck, FileText, TrendingUp, DollarSign, Clock,
  AlertTriangle, Building2, ArrowUpRight,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { motion } from 'framer-motion';

interface KPIs {
  totalMainAgents: number;
  activeMainAgents: number;
  pendingApprovals: number;
  totalSubAgents: number;
  totalApplications: number;
  enrolledApplications: number;
  conversionRate: number;
  pendingCommissions: number;
  totalCommissionPaid: number;
}

interface MOUAlert {
  _id: string;
  contactPersonName: string;
  companyName?: string;
  mouExpiryDate: string;
  mouDaysRemaining: number;
  tier: string;
}

interface RecentApplication {
  _id: string;
  referenceNumber: string;
  student: { fullName: string; nationality: string };
  status: string;
  createdAt: string;
  mainAgentId: { contactPersonName: string; companyName?: string };
}

interface TopAgent {
  _id: string;
  contactPersonName: string;
  companyName?: string;
  tier: string;
  enrolledCount: number;
  conversionRate: number;
  status: string;
  agentVariant: string;
}

interface SubAgentContext {
  subAgentId?: string | null;
  mainAgentName: string;
  mainAgentTier?: string | null;
}

interface StatusCount {
  status: string;
  count: number;
}

interface MonthlyEnrollment {
  month: string;
  count: number;
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [mouAlerts, setMouAlerts] = useState<MOUAlert[]>([]);
  const [recentApps, setRecentApps] = useState<RecentApplication[]>([]);
  const [topAgents, setTopAgents] = useState<TopAgent[]>([]);
  const [subAgentContext, setSubAgentContext] = useState<SubAgentContext | null>(null);
  const [statusBreakdown, setStatusBreakdown] = useState<StatusCount[]>([]);
  const [monthlyEnrollments, setMonthlyEnrollments] = useState<MonthlyEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const isAdmin = user?.role === 'universityAdmin' || user?.role === 'superAdmin';
  const isAgent = user?.role === 'mainAgent';
  const isSubAgent = user?.role === 'subAgent';

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/dashboard/overview');
      setKpis(data.data.kpis);
      setMouAlerts(data.data.mouExpiringAgents || []);
      setRecentApps(data.data.recentApplications || []);
      setTopAgents(data.data.topAgents || []);
      setSubAgentContext(data.data.subAgentContext || null);
      setStatusBreakdown(data.data.statusBreakdown || []);
      setMonthlyEnrollments(data.data.monthlyEnrollments || []);
    } catch (err) {
      console.error('Dashboard fetch failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { 
    if (user) {
      fetchDashboard(); 
    }
  }, [fetchDashboard, user]);

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Page header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3"
        >
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1.5">
              {isAdmin ? t('dashboard.adminRole') : isAgent ? t('dashboard.mainAgentRole') : isSubAgent ? t('dashboard.subAgentRole') : t('dashboard.overviewRole')}
            </p>
            <h1 className="text-headline-lg">{t('dashboard.title')}</h1>
          </div>
          <p className="text-label-md text-on-surface-variant hidden md:block">
            {hasMounted ? format(new Date(), 'EEEE, d MMMM yyyy') : ''}
          </p>
        </motion.div>

        {isSubAgent && subAgentContext && (
          <div className="card p-4 border border-sapphire/20 bg-sapphire/5">
            <p className="text-body-md text-on-surface">
              {t('dashboard.operatingUnder')} <span className="font-semibold">{subAgentContext.mainAgentName}</span>
              {subAgentContext.subAgentId ? ` (${subAgentContext.subAgentId})` : ''}.
            </p>
          </div>
        )}

        {/* MOU Alert Banner (Admin only) */}
        {isAdmin && mouAlerts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-gradient-to-r from-amber-50 to-yellow-50 border-l-4 border-amber-400 rounded-card p-4 flex items-center gap-3"
          >
            <AlertTriangle size={20} className="text-amber-600 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-900">
                {t('dashboard.expiringCount', { count: mouAlerts.length })}
              </p>
              <p className="text-xs text-amber-700 mt-0.5">{t('dashboard.mouExpiringAlert')}</p>
            </div>
            <Link href="/agents" className="btn-ghost text-sm px-3 py-1.5 bg-white border border-amber-200 hover:bg-amber-50">
              {t('dashboard.viewAll')}
            </Link>
          </motion.div>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isAdmin && (
            <>
              <KPICard
                icon={Building2}
                label={t('dashboard.activeMainAgents')}
                value={kpis?.activeMainAgents ?? 0}
                sub={`${kpis?.totalMainAgents ?? 0} total`}
                color="blue"
                loading={loading}
                delay={0.2}
              />
              <KPICard
                icon={Clock}
                label={t('dashboard.pendingApprovals')}
                value={kpis?.pendingApprovals ?? 0}
                sub={t('dashboard.awaitingReview')}
                color="orange"
                loading={loading}
                delay={0.25}
              />
              <KPICard
                icon={UserCheck}
                label={t('dashboard.subAgentList')}
                value={kpis?.totalSubAgents ?? 0}
                sub={t('dashboard.subAgentsNetworkWide')}
                color="purple"
                loading={loading}
                delay={0.3}
              />
            </>
          )}
          <KPICard
            icon={FileText}
            label={t('dashboard.totalApplications')}
            value={kpis?.totalApplications ?? 0}
            sub={t('dashboard.yearToDate')}
            color="blue"
            loading={loading}
            delay={isAdmin ? 0.35 : 0.2}
          />
          <KPICard
            icon={TrendingUp}
            label={t('dashboard.enrolled')}
            value={kpis?.enrolledApplications ?? 0}
            sub={`${kpis?.conversionRate ?? 0}% ${t('dashboard.conversionRate')}`}
            color="green"
            loading={loading}
            delay={isAdmin ? 0.4 : 0.25}
          />
          {(isAdmin || user?.role === 'financeStaff') && (
            <KPICard
              icon={DollarSign}
              label={t('dashboard.pendingCommissions')}
              value={kpis?.pendingCommissions ?? 0}
              sub={t('commissions.pendingQueue')}
              color="gold"
              loading={loading}
              delay={0.45}
            />
          )}
        </div>

        {/* Mid Row - Charts & Alerts */}
        {isAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Application Pipeline */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title-md">{t('dashboard.pipelineStatus')}</h3>
                <Link href="/applications" className="text-label-md text-sapphire hover:underline">
                  {t('common.view')} →
                </Link>
              </div>
              <div className="space-y-2">
                {(statusBreakdown.length > 0 ? statusBreakdown : [
                  { status: 'submitted', count: 0 },
                  { status: 'underReview', count: 0 },
                  { status: 'offered', count: 0 },
                  { status: 'enrolled', count: 0 },
                  { status: 'rejected', count: 0 },
                ]).map((item) => (
                  <div key={item.status} className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      item.status === 'submitted' ? 'bg-gray-400' :
                      item.status === 'underReview' ? 'bg-amber-400' :
                      item.status === 'documentsRequired' ? 'bg-orange-500' :
                      item.status === 'conditionalOffer' ? 'bg-purple-500' :
                      item.status === 'offered' ? 'bg-blue-500' :
                      item.status === 'enrolled' ? 'bg-emerald-500' :
                      'bg-red-400'
                    }`} />
                    <span className="text-sm text-on-surface-variant flex-1">{t(`applications.status.${item.status}`)}</span>
                    <span className="text-sm font-bold text-on-surface font-mono">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Enrollments */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title-md">{t('dashboard.enrollmentTrend')}</h3>
                <span className="text-label-md text-on-surface-variant">2026</span>
              </div>
              <div className="flex items-end justify-between gap-2 h-24">
                {(monthlyEnrollments.length > 0 ? monthlyEnrollments : [
                  { month: 'Oct', count: 0 },
                  { month: 'Nov', count: 0 },
                  { month: 'Dec', count: 0 },
                  { month: 'Jan', count: 0 },
                  { month: 'Feb', count: 0 },
                  { month: 'Mar', count: 0 },
                ]).map((entry, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-xs font-bold text-on-surface">{entry.count}</span>
                    <div
                      className="w-full bg-gradient-sapphire rounded-t"
                      style={{ height: `${Math.max((entry.count / Math.max(...monthlyEnrollments.map((m) => m.count), 1)) * 100, 8)}%` }}
                    />
                    <span className="text-xs text-on-surface-variant font-mono">
                      {entry.month}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* MOU Expiring Soon */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title-md">{t('dashboard.mouExpiringSoon')}</h3>
                <Link href="/agents" className="text-label-md text-sapphire hover:underline">
                  {t('dashboard.viewAll')}
                </Link>
              </div>
              <div className="space-y-2">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <div key={i} className="skeleton h-14 rounded-card" />
                  ))
                ) : mouAlerts.length === 0 ? (
                  <p className="text-center py-8 text-sm text-on-surface-variant">{t('dashboard.allClear')}</p>
                ) : mouAlerts.slice(0, 3).map((agent) => (
                  <div key={agent._id} className="flex items-center gap-3 p-2.5 bg-surface-low rounded-card">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      agent.mouDaysRemaining <= 15 ? 'bg-red-100 text-red-600' :
                      agent.mouDaysRemaining <= 30 ? 'bg-orange-100 text-orange-600' :
                      'bg-amber-100 text-amber-600'
                    }`}>
                      {(agent.companyName || agent.contactPersonName).substring(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">
                        {agent.companyName || agent.contactPersonName}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {t('dashboard.expiresOn', { date: format(new Date(agent.mouExpiryDate), 'dd MMM yyyy') })}
                      </p>
                    </div>
                    <span className={`text-xs font-bold px-2 py-1 rounded-pill ${
                      agent.mouDaysRemaining <= 15 ? 'bg-red-100 text-red-600' :
                      agent.mouDaysRemaining <= 30 ? 'bg-orange-100 text-orange-600' :
                      'bg-amber-100 text-amber-600'
                    }`}>
                      {t('dashboard.daysLeft', { days: agent.mouDaysRemaining })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Recent Applications */}
          <div className="lg:col-span-2 card overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/10 flex items-center justify-between">
              <h3 className="text-title-md">{t('dashboard.recentApplicationsTitle')}</h3>
              <Link href="/applications" className="text-label-md text-sapphire hover:underline">
                {t('dashboard.viewAll')} →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('applications.referenceNumber')}</th>
                    <th>{t('reports.student')}</th>
                    <th>{t('reports.mainAgent')}</th>
                    <th>{t('reports.status')}</th>
                    <th>{t('applications.submittedBy')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    [...Array(5)].map((_, i) => (
                      <tr key={i}>
                        {[...Array(5)].map((_, j) => (
                          <td key={j}><div className="skeleton h-4 w-20 rounded" /></td>
                        ))}
                      </tr>
                    ))
                  ) : recentApps.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-on-surface-variant">
                        {t('common.noData')}
                      </td>
                    </tr>
                  ) : recentApps.slice(0, 5).map((app) => (
                    <tr key={app._id}>
                      <td>
                        <span className="font-mono text-sm text-sapphire">{app.referenceNumber}</span>
                      </td>
                      <td>
                        <div>
                          <p className="font-semibold text-sm">{app.student.fullName}</p>
                          <p className="text-xs text-on-surface-variant">{app.student.nationality}</p>
                        </div>
                      </td>
                      <td className="text-sm">{app.mainAgentId?.companyName || app.mainAgentId?.contactPersonName}</td>
                      <td>
                        <span className={`status-badge ${app.status}`}>
                          {t(`applications.status.${app.status}`)}
                        </span>
                      </td>
                      <td className="text-sm text-on-surface-variant">
                        {formatDistanceToNow(new Date(app.createdAt), { addSuffix: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Actions / Top Agents */}
          <div className="card p-5">
            <h3 className="text-title-md mb-4">
              {isAdmin ? t('dashboard.topPerformers') : t('dashboard.quickActions')}
            </h3>
            {isAdmin ? (
              <div className="space-y-2">
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <div key={i} className="skeleton h-16 rounded-card" />
                  ))
                ) : topAgents.length === 0 ? (
                  <p className="text-center py-8 text-sm text-on-surface-variant">{t('dashboard.noTopAgents')}</p>
                ) : topAgents.slice(0, 5).map((agent, idx) => (
                  <div key={agent._id} className="flex items-center gap-3 p-3 bg-surface-low rounded-card hover:bg-surface-container transition-colors">
                    <span className="text-xs font-bold text-on-surface-variant w-6">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-on-surface truncate">
                        {agent.companyName || agent.contactPersonName}
                      </p>
                      <p className="text-xs text-on-surface-variant capitalize">
                        {agent.agentVariant} · {agent.tier}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-on-surface font-mono">{agent.enrolledCount}</p>
                      <p className="text-xs text-emerald-600 font-semibold">{agent.conversionRate}%</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {(isSubAgent
                  ? [
                      { icon: '📋', label: t('dashboard.newApplication'), href: '/applications/new' },
                      { icon: '📊', label: t('dashboard.myApplications'), href: '/applications' },
                    ]
                  : [
                      { icon: '📋', label: t('dashboard.newApplication'), href: '/applications/new' },
                      { icon: '👥', label: t('dashboard.declareSubAgent'), href: '/agents/declare' },
                      { icon: '📊', label: t('dashboard.myApplications'), href: '/applications' },
                      { icon: '🏢', label: t('dashboard.agencyProfile'), href: '/agents' },
                      { icon: '👤', label: t('dashboard.subAgentList'), href: '/agents/sub' },
                    ]).map((action) => (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="flex flex-col items-center gap-2 p-4 bg-surface-low rounded-card hover:bg-surface-container hover:border-sapphire border border-transparent transition-all"
                  >
                    <span className="text-2xl">{action.icon}</span>
                    <span className="text-xs font-semibold text-center text-on-surface">{action.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function KPICard({ icon: Icon, label, value, sub, color, loading, delay = 0 }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color: 'blue' | 'green' | 'gold' | 'orange' | 'purple';
  loading: boolean;
  delay?: number;
}) {
  const colorClasses = {
    blue: 'border-b-blue-500',
    green: 'border-b-emerald-500',
    gold: 'border-b-amber-500',
    orange: 'border-b-orange-500',
    purple: 'border-b-purple-500',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -4, boxShadow: '0 24px 48px -12px rgba(11,28,48,0.08)' }}
      className={`card p-5 border-b-4 ${colorClasses[color]} relative overflow-hidden`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="p-2 rounded-lg bg-surface-low">
          <Icon size={20} className="text-on-surface-variant" />
        </div>
        <ArrowUpRight size={14} className="text-on-surface-variant/30" />
      </div>
      <div>
        <p className="text-3xl font-bold text-on-surface font-mono leading-none mb-2">
          {loading ? '—' : value}
        </p>
        <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
          {label}
        </p>
        {sub && !loading && (
          <p className="text-xs text-on-surface-variant/60 mt-1">{sub}</p>
        )}
      </div>
    </motion.div>
  );
}
