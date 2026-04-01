'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import toast from 'react-hot-toast';
import { ClipboardList, Search, ArrowRight, ShieldAlert, User } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

interface AuditEntry {
  type: string;
  resourceId: string;
  reference?: string;
  subject?: string;
  action: string;
  performedBy: string;
  performedAt: string;
  notes?: string;
  agent?: string;
}

const ACTION_COLORS: Record<string, string> = {
  'Status → submitted': 'text-blue-600 bg-blue-50',
  'Status → review':    'text-indigo-600 bg-indigo-50',
  'Status → offer':     'text-violet-600 bg-violet-50',
  'Status → enrolled':  'text-emerald-600 bg-emerald-50',
  'Status → rejected':  'text-gray-600 bg-gray-100',
};

export default function AuditLogPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/super-admin/audit?limit=100');
      setEntries(data.data);
      setTotal(data.total);
    } catch {
      toast.error(t('superAdmin.actionFailed'));
    } finally { setLoading(false); }
  }, [t]);

  useEffect(() => { 
    if (user) {
      fetchAudit(); 
    }
  }, [fetchAudit, user]);

  const filtered = entries.filter((e) =>
    !search ||
    e.subject?.toLowerCase().includes(search.toLowerCase()) ||
    e.reference?.toLowerCase().includes(search.toLowerCase()) ||
    e.performedBy?.toLowerCase().includes(search.toLowerCase()) ||
    e.agent?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <ShieldAlert size={12} className="text-champagne" /> {t('superAdmin.superAdmin')}
            </p>
            <h1 className="text-headline-md flex items-center gap-2">
              <ClipboardList size={22} /> {t('superAdmin.titleAudit')}
            </h1>
          </div>
          <div className="flex w-full sm:w-auto items-center justify-between gap-2">
            <span className="text-label-md text-on-surface-variant">{t('superAdmin.totalEvents', { count: total })}</span>
            <button onClick={fetchAudit} className="btn-secondary text-sm">{t('superAdmin.refresh')}</button>
          </div>
        </div>

        {/* Search filter */}
        <div className="card p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50" />
              <input
                type="text"
                placeholder={t('superAdmin.searchAudit')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field-filled !pl-10 w-full"
              />
            </div>
            <span className="text-label-md text-on-surface-variant whitespace-nowrap">
              {t('superAdmin.showingEvents', { filtered: filtered.length, total })}
            </span>
          </div>
        </div>

        {/* Audit entries */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('superAdmin.time')}</th>
                <th>{t('superAdmin.reference')}</th>
                <th>{t('superAdmin.student')}</th>
                <th>{t('superAdmin.action')}</th>
                <th>{t('superAdmin.agent')}</th>
                <th>{t('superAdmin.performedBy')}</th>
                <th>{t('superAdmin.notes')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(10)].map((_, i) => (
                  <tr key={i}>{[...Array(7)].map((_, j) => <td key={j}><div className="skeleton h-4 w-20 rounded" /></td>)}</tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-on-surface-variant">{t('superAdmin.noAuditEntries')}</td>
                </tr>
              ) : filtered.map((entry, i) => (
                <tr key={`${entry.resourceId}-${i}`}>
                  <td>
                    <div>
                      <p className="text-body-md whitespace-nowrap">
                        {format(new Date(entry.performedAt), 'dd MMM yyyy')}
                      </p>
                      <p className="text-label-sm text-on-surface-variant">
                        {format(new Date(entry.performedAt), 'HH:mm:ss')}
                      </p>
                    </div>
                  </td>
                  <td>
                    <span className="font-mono text-label-md text-sapphire font-bold">
                      {entry.reference || '—'}
                    </span>
                  </td>
                  <td className="font-medium">
                    {entry.subject || '—'}
                  </td>
                  <td>
                    <span className={`text-label-sm px-2.5 py-0.5 rounded-pill font-bold ${
                      ACTION_COLORS[entry.action] || 'bg-surface-low text-on-surface'
                    }`}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="text-on-surface-variant text-sm">
                    {entry.agent || '—'}
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                        <User size={10} className="text-on-surface-variant" />
                      </div>
                      <span className="text-body-md">{entry.performedBy}</span>
                    </div>
                  </td>
                  <td className="text-on-surface-variant italic text-sm max-w-48">
                    <span className="line-clamp-2">{entry.notes || '—'}</span>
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
