'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import Link from 'next/link';
import { Search, UserCheck, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

interface SubAgentMainAgent {
  _id?: string;
  companyName?: string;
  contactPersonName?: string;
}

interface SubAgent {
  _id: string;
  fullName?: string;
  email?: string;
  country?: string;
  status: 'pendingApproval' | 'active' | 'suspended' | 'rejected' | 'removed';
  createdAt?: string;
  mainAgentId?: SubAgentMainAgent | string;
}

export default function SubAgentsPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [subAgents, setSubAgents] = useState<SubAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const fetchSubAgents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      const { data } = await api.get(`/agents/sub?${params.toString()}`);
      setSubAgents(data.data || []);
    } catch (err) {
      console.error(err);
      setSubAgents([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (user) {
      fetchSubAgents();
    }
  }, [fetchSubAgents, user]);

  const filteredSubAgents = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return subAgents;
    return subAgents.filter((agent) => {
      const mainAgent = typeof agent.mainAgentId === 'object' ? agent.mainAgentId : undefined;
      const mainAgentName =
        mainAgent?.companyName ||
        mainAgent?.contactPersonName ||
        '';
      return [agent.fullName, agent.email, agent.country, mainAgentName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
    });
  }, [subAgents, search]);

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1">{t('nav.agents')}</p>
          <h1 className="text-headline-md flex items-center gap-2">
            <UserCheck size={22} /> {t('nav.subAgents')}
          </h1>
        </div>

        <div className="card p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('common.search')}
                className="input-field-filled !pl-10 w-full"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-field-filled w-full sm:w-44 cursor-pointer"
            >
              <option value="">{t('common.allStatus')}</option>
              {['pendingApproval', 'active', 'suspended', 'rejected', 'removed'].map((s) => (
                <option key={s} value={s}>{t(`agents.${s}`)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('common.name')}</th>
                  <th>{t('common.email')}</th>
                  <th>{t('agents.country')}</th>
                  <th>{t('agents.mainAgentTitle')}</th>
                  <th>{t('agents.status')}</th>
                  <th>{t('common.createdAt')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [...Array(8)].map((_, i) => (
                    <tr key={i}>
                      {[...Array(7)].map((__, j) => (
                        <td key={j}><div className="skeleton h-4 rounded w-20" /></td>
                      ))}
                    </tr>
                  ))
                ) : filteredSubAgents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16 text-on-surface-variant">
                      {t('common.noData')}
                    </td>
                  </tr>
                ) : filteredSubAgents.map((agent) => {
                  const mainAgent = typeof agent.mainAgentId === 'object' ? agent.mainAgentId : undefined;
                  const mainAgentName =
                    mainAgent?.companyName ||
                    mainAgent?.contactPersonName ||
                    '—';
                  return (
                    <tr key={agent._id}>
                      <td className="font-medium">{agent.fullName || '—'}</td>
                      <td>{agent.email || '—'}</td>
                      <td>{agent.country || '—'}</td>
                      <td>{mainAgentName}</td>
                      <td>
                        <span className={`status-badge ${agent.status === 'pendingApproval' ? 'pending' : agent.status}`}>
                          {t(`agents.${agent.status}`)}
                        </span>
                      </td>
                      <td>{agent.createdAt ? format(new Date(agent.createdAt), 'dd MMM yyyy') : '—'}</td>
                      <td>
                        {mainAgent?._id ? (
                          <Link href={`/agents/${mainAgent._id}`} className="btn-ghost py-1 px-2 text-sm">
                            {t('common.view')} <ChevronRight size={14} />
                          </Link>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
