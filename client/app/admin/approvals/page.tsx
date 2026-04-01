'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import toast from 'react-hot-toast';
import { CheckCircle, XCircle, ChevronRight, ExternalLink, Loader2, ShieldCheck } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

type ApprovalTab = 'mainAgents' | 'subAgents';

interface ApprovalItem {
  _id: string;
  createdAt: string;
  companyName?: string;
  contactPersonName?: string;
  fullName?: string;
  email?: string;
  agentVariant?: string;
  country?: string;
  phone?: string;
  mouExpiryDate?: string;
  companyRegistrationNumber?: string;
  mouDocUrl?: string;
  businessCertUrl?: string;
  idDocUrl?: string;
}

export default function ApprovalsPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [tab, setTab] = useState<ApprovalTab>('mainAgents');
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fetchPending = useCallback(async () => {
    setLoading(true);
    setSelected(null);
    setPreviewUrl(null);
    try {
      const endpoint = tab === 'mainAgents'
        ? '/agents/main?status=pendingReview&limit=50'
        : '/agents/sub?status=pendingApproval';
      const { data } = await api.get(endpoint);
      setItems(data.data);
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { 
    if (user) {
      fetchPending(); 
    }
  }, [fetchPending, user]);

  const handleSelect = (item: ApprovalItem) => {
    setSelected(item);
    setPreviewUrl(item.mouDocUrl || item.idDocUrl || null);
  };

  const handleApprove = async () => {
    if (!selected) return;
    setActionLoading(true);
    try {
      if (tab === 'mainAgents') {
        await api.patch(`/agents/main/${selected._id}/approve`, {});
        toast.success(t('approvals.approveSuccessMain'));
      } else {
        await api.patch(`/agents/sub/${selected._id}/approve`, {});
        toast.success(t('approvals.approveSuccessSub'));
      }
      fetchPending();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('approvals.approvalFailed')
          : t('approvals.approvalFailed');
      toast.error(message);
    } finally { setActionLoading(false); }
  };

  const handleReject = async () => {
    if (!selected) return;
    const reason = window.prompt(t('approvals.promptRejectReason'));
    if (!reason) return;
    setActionLoading(true);
    try {
      if (tab === 'mainAgents') {
        await api.patch(`/agents/main/${selected._id}/status`, { status: 'rejected', notes: reason });
      } else {
        await api.patch(`/agents/sub/${selected._id}/reject`, { reason });
      }
      toast.success(t('approvals.rejectedSuccess'));
      fetchPending();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('approvals.rejectionFailed')
          : t('approvals.rejectionFailed');
      toast.error(message);
    } finally { setActionLoading(false); }
  };

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1">{t('nav.admin')}</p>
          <h1 className="text-headline-md flex items-center gap-2">
            <ShieldCheck size={24} /> {t('nav.approvals')}
          </h1>
        </div>

        {/* Tab switcher */}
        <div className="flex flex-wrap gap-1 p-1 bg-surface-low rounded-pill w-fit max-w-full">
          {(['mainAgents', 'subAgents'] as ApprovalTab[]).map((t_) => (
            <button
              key={t_}
              onClick={() => setTab(t_)}
              className={`px-5 py-2 rounded-pill text-label-md font-semibold transition-all duration-200 ${
                tab === t_ ? 'bg-surface-lowest text-on-surface shadow-ambient-sm' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t(`agents.${t_}Title`)} {items.length > 0 && tab === t_ ? `(${items.length})` : ''}
            </button>
          ))}
        </div>

        {/* Dual-pane */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6" style={{ minHeight: '70vh' }}>
          {/* Left: Queue */}
          <div className="lg:col-span-2 card overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant/10">
              <p className="text-title-md">
                {t('approvals.pendingQueue')} <span className="text-on-surface-variant ml-1">({loading ? '…' : items.length})</span>
              </p>
            </div>
            <div className="overflow-y-auto" style={{ maxHeight: '65vh' }}>
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <div key={i} className="px-4 py-3 border-b border-outline-variant/10">
                    <div className="skeleton h-4 rounded w-3/4 mb-2" />
                    <div className="skeleton h-3 rounded w-1/2" />
                  </div>
                ))
              ) : items.length === 0 ? (
                <div className="py-16 text-center">
                  <CheckCircle size={40} className="text-emerald-400 mx-auto mb-2" />
                  <p className="text-on-surface-variant text-body-md">{t('approvals.allClearPending')}</p>
                </div>
              ) : items.map((item) => (
                <div
                  key={item._id}
                  onClick={() => handleSelect(item)}
                  className={`w-full text-left px-4 py-3.5 border-b border-outline-variant/10
                    transition-colors flex items-center justify-between group cursor-pointer
                    ${selected?._id === item._id ? 'bg-sapphire/5 border-l-2 border-l-sapphire' : 'hover:bg-surface-low/50'}`}
                >
                  <div className="min-w-0">
                    <p className="text-body-md font-semibold truncate">
                      {item.companyName || item.contactPersonName || item.fullName}
                    </p>
                    <p className="text-label-md text-on-surface-variant">{item.email}</p>
                    <p className="text-label-sm text-on-surface-variant/60 mt-0.5">
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-on-surface-variant shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>
              ))}
            </div>
          </div>

          {/* Right: Detail + Previewer */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            {!selected ? (
              <div className="card flex-1 flex items-center justify-center">
                <div className="text-center text-on-surface-variant">
                  <ShieldCheck size={48} strokeWidth={1} className="mx-auto mb-3 opacity-30" />
                  <p className="text-body-md">{t('approvals.selectToReview')}</p>
                </div>
              </div>
            ) : (
              <>
                {/* Agent info summary */}
                <div className="card p-5">
                  <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between mb-4 gap-3">
                    <div>
                      <p className="text-title-lg">{selected.companyName || selected.contactPersonName || selected.fullName}</p>
                      <p className="text-label-md text-on-surface-variant capitalize">{selected.agentVariant || t('agents.subAgentTitle')} · {selected.email}</p>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        onClick={handleReject}
                        disabled={actionLoading}
                        className="btn-danger"
                      >
                        <XCircle size={16} /> {t('agents.reject')}
                      </button>
                      <button
                        onClick={handleApprove}
                        disabled={actionLoading}
                        className="btn-action"
                      >
                        {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                        {t('agents.approve')}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    {[
                      [t('approvals.country'), selected.country],
                      [t('approvals.phone'), selected.phone],
                      [t('approvals.mouExpiry'), selected.mouExpiryDate ? format(new Date(selected.mouExpiryDate), 'dd MMM yyyy') : null],
                      [t('approvals.companyReg'), selected.companyRegistrationNumber],
                    ].filter(([, v]) => v).map(([k, v]) => (
                      <div key={String(k)} className="p-3 bg-surface-low rounded-card">
                        <p className="text-label-sm text-on-surface-variant">{k}</p>
                        <p className="font-medium mt-0.5">{v}</p>
                      </div>
                    ))}
                  </div>

                  {/* Document switcher */}
                  <div className="flex gap-2 mt-4">
                    {selected.mouDocUrl && (
                      <button onClick={() => setPreviewUrl(selected.mouDocUrl || null)} className={`btn-ghost text-sm py-1.5 ${previewUrl === selected.mouDocUrl ? 'text-sapphire font-bold' : ''}`}>
                        {t('agents.mouDocument')}
                      </button>
                    )}
                    {selected.businessCertUrl && (
                      <button onClick={() => setPreviewUrl(selected.businessCertUrl || null)} className={`btn-ghost text-sm py-1.5 ${previewUrl === selected.businessCertUrl ? 'text-sapphire font-bold' : ''}`}>
                        {t('agents.businessCertificate')}
                      </button>
                    )}
                    {selected.idDocUrl && (
                      <button onClick={() => setPreviewUrl(selected.idDocUrl || null)} className="btn-ghost text-sm py-1.5">
                        {t('agents.idDocument')}
                      </button>
                    )}
                    {previewUrl && (
                      <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost p-1.5 ml-auto">
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </div>

                {/* Document previewer */}
                <div className="card flex-1 overflow-hidden" style={{ minHeight: '400px' }}>
                  {previewUrl ? (
                    previewUrl.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                      <img src={previewUrl} alt="Document" className="w-full h-full object-contain p-4" />
                    ) : (
                      <iframe src={previewUrl} title="Document" className="w-full h-full border-0 rounded-card" style={{ minHeight: '400px' }} />
                    )
                  ) : (
                    <div className="flex items-center justify-center h-full text-on-surface-variant p-8">
                      {t('approvals.noDocumentPreview')}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
