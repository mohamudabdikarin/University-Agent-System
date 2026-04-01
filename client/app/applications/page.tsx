'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import Link from 'next/link';
import { Plus, Search, ChevronRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function ApplicationsPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [applications, setApplications] = useState<Array<{
    _id: string;
    referenceNumber: string;
    status: string;
    createdAt: string;
    programName?: string;
    student?: { fullName?: string; nationality?: string };
    mainAgentId?: { companyName?: string; contactPersonName?: string };
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await api.get(`/applications?${params}`);
      setApplications(data.data);
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  }, [search, statusFilter]);

  useEffect(() => { 
    if (user) {
      fetchApplications(); 
    }
  }, [fetchApplications, user]);

  const statuses = [
    'submitted',
    'underReview',
    'documentsRequired',
    'conditionalOffer',
    'offered',
    'enrolled',
    'rejected',
    'withdrawn',
  ];

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1">{t('nav.applications')}</p>
            <h1 className="text-headline-md">{t('applications.title')}</h1>
          </div>
          <Link href="/applications/new" className="btn-action w-full sm:w-auto justify-center">
            <Plus size={16} /> {t('applications.new')}
          </Link>
        </div>

        <div className="card p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50" />
              <input
                type="text"
                placeholder={t('common.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field-filled !pl-10 w-full"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field-filled w-full sm:w-48 cursor-pointer"
            >
              <option value="">{t('common.allStatus')}</option>
              {statuses.map((s) => (
                <option key={s} value={s}>{t(`applications.status.${s}`)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
            <thead>
              <tr>
                <th>{t('applications.referenceNumber')}</th>
                <th>{t('applications.student.fullName')}</th>
                <th>{t('applications.student.nationality')}</th>
                <th>{t('agents.title')}</th>
                <th>{t('agents.status')}</th>
                <th>{t('applications.program.name')}</th>
                <th>{t('applications.submittedBy')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>{[...Array(8)].map((_, j) => <td key={j}><div className="skeleton h-4 rounded w-20" /></td>)}</tr>
                ))
              ) : applications.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-16 text-on-surface-variant">{t('common.noData')}</td></tr>
              ) : applications.map((app) => (
                <tr key={app._id}>
                  <td><span className="font-mono text-label-md text-sapphire">{app.referenceNumber}</span></td>
                  <td className="font-medium">{app.student?.fullName}</td>
                  <td className="text-on-surface-variant">{app.student?.nationality}</td>
                  <td>{app.mainAgentId?.companyName || app.mainAgentId?.contactPersonName}</td>
                  <td><span className={`status-badge ${app.status}`}>{t(`applications.status.${app.status}`)}</span></td>
                  <td className="text-on-surface-variant">{app.programName || '—'}</td>
                  <td className="text-on-surface-variant">{formatDistanceToNow(new Date(app.createdAt), { addSuffix: true })}</td>
                  <td>
                    <Link href={`/applications/${app._id}`} className="btn-ghost py-1 px-2 text-sm">
                      {t('common.view')} <ChevronRight size={14} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
