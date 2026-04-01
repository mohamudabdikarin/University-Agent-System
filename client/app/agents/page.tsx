'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import Link from 'next/link';
import { useAppSelector } from '@/hooks/useRedux';
import { Plus, Search, ChevronRight, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';

interface AgentRow {
  _id: string;
  companyName?: string;
  contactPersonName?: string;
  email: string;
  tier: string;
  country?: string;
  status: string;
  mouExpiryDate?: string;
  mouDaysRemaining?: number;
}

export default function AgentsPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((s) => s.auth);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', status: '', tier: '', country: '', page: 1 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const fetchAgents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.status) params.set('status', filters.status);
      if (filters.tier) params.set('tier', filters.tier);
      if (filters.country) params.set('country', filters.country);
      params.set('page', String(filters.page));
      const { data } = await api.get(`/agents/main?${params}`);
      setAgents(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { 
    if (user) {
      fetchAgents(); 
    }
  }, [fetchAgents, user]);

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1">{t('nav.agents')}</p>
            <h1 className="text-headline-md">{t('agents.mainAgentTitle')}</h1>
          </div>
          {user?.role === 'mainAgent' && (
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link href="/agents/declare" className="btn-action w-full sm:w-auto justify-center">
                <Plus size={16} /> {t('agents.declare')}
              </Link>
            </motion.div>
          )}
        </motion.div>

        {/* Filter Ribbon */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="card p-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50" />
              <input
                type="text"
                placeholder={t('common.search')}
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                className="input-field-filled !pl-10 w-full"
              />
            </div>

            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="input-field-filled w-full sm:w-48 cursor-pointer"
            >
              <option value="">{t('common.allStatus')}</option>
              {['pendingReview', 'pendingDocuments', 'active', 'suspended', 'mouExpired', 'terminated'].map((s) => (
                <option key={s} value={s}>{t(`agents.${s}`)}</option>
              ))}
            </select>

            <select
              value={filters.tier}
              onChange={(e) => setFilters((f) => ({ ...f, tier: e.target.value, page: 1 }))}
              className="input-field-filled w-full sm:w-44 cursor-pointer"
            >
              <option value="">{t('dashboard.filterByTier')}</option>
              {['bronze', 'silver', 'gold'].map((t_) => (
                <option key={t_} value={t_}>{t(`agents.${t_}`)}</option>
              ))}
            </select>

            <select
              value={filters.country}
              onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value, page: 1 }))}
              className="input-field-filled w-full sm:w-48 cursor-pointer"
            >
              <option value="">{t('dashboard.filterByCountry')}</option>
            </select>
          </div>
        </motion.div>

        {/* Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="card overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="data-table">
            <thead>
              <tr>
                <th>{t('agents.contactPerson')} / {t('agents.companyName')}</th>
                <th>{t('agents.tier')}</th>
                <th>{t('agents.country')}</th>
                <th>{t('agents.status')}</th>
                <th>{t('agents.mouExpiry')}</th>
                <th>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(6)].map((_, j) => (
                      <td key={j}><div className="skeleton h-4 rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16">
                    <p className="text-on-surface-variant">{t('common.noData')}</p>
                  </td>
                </tr>
              ) : agents.map((agent, idx) => (
                <motion.tr
                  key={agent._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.3 }}
                  whileHover={{ backgroundColor: 'rgba(239,244,255,0.5)' }}
                >
                  <td>
                    <div>
                      <p className="font-semibold text-on-surface">
                        {agent.companyName || agent.contactPersonName}
                      </p>
                      <p className="text-label-md text-on-surface-variant">{agent.email}</p>
                    </div>
                  </td>
                  <td>
                    <span className={`tier-badge ${agent.tier}`}>{t(`agents.${agent.tier}`)}</span>
                  </td>
                  <td>{agent.country}</td>
                  <td>
                    <span className={`status-badge ${
                      agent.status === 'pendingApproval' || agent.status === 'pendingReview' ? 'pending' : agent.status
                    }`}>
                      {t(`agents.${agent.status}`)}
                    </span>
                  </td>
                  <td>
                    {agent.mouExpiryDate ? (
                      <div className="flex items-center gap-1.5">
                        <span className={`text-body-md ${
                          (agent.mouDaysRemaining ?? 999) <= 30 ? 'text-red-600 font-semibold' : ''
                        }`}>
                          {format(new Date(agent.mouExpiryDate), 'dd MMM yyyy')}
                        </span>
                        {(agent.mouDaysRemaining ?? 999) <= 30 && (
                          <AlertCircle size={14} className="text-red-500" />
                        )}
                      </div>
                    ) : '—'}
                  </td>
                  <td>
                    <Link href={`/agents/${agent._id}`} className="btn-ghost py-1 px-2 text-sm">
                      {t('common.view')} <ChevronRight size={14} />
                    </Link>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-outline-variant/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-label-md text-on-surface-variant">
              {pagination.total} {t('common.totalRecords')}
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, pagination.page - 1) }))}
                className="btn-ghost px-3 py-1 text-sm disabled:opacity-40"
              >
                ← {t('applications.wizard.back')}
              </button>
              <span className="text-label-md text-on-surface-variant">
                {t('common.page')} {pagination.page} {t('common.of')} {pagination.pages}
              </span>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters((f) => ({ ...f, page: Math.min(pagination.pages, pagination.page + 1) }))}
                className="btn-ghost px-3 py-1 text-sm disabled:opacity-40"
              >
                {t('applications.wizard.next')} →
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AppShell>
  );
}
