'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import toast from 'react-hot-toast';
import {
  Building2, User, MapPin, Phone, Mail, CreditCard,
  FileText, Calendar, CheckCircle, XCircle, PauseCircle,
  ChevronLeft, ExternalLink, Loader2, Users,
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';

interface AgentSubAgent {
  _id: string;
  fullName?: string;
  email?: string;
  status: string;
}

interface AgentDetail {
  _id: string;
  companyName?: string;
  contactPersonName?: string;
  agentVariant?: string;
  commissionRate?: number;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
  mouExpiryDate?: string;
  mouDaysRemaining?: number;
  tier?: string;
  status: string;
  bankDetails?: {
    accountName?: string;
    bankName?: string;
    accountNumber?: string;
    swiftCode?: string;
  };
  stats?: { totalApplications?: number };
  subAgents?: AgentSubAgent[];
  businessCertUrl?: string;
  mouDocUrl?: string;
}

export default function AgentDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const { user } = useAppSelector((s) => s.auth);
  const [agent, setAgent] = useState<AgentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const isAdmin = user?.role === 'universityAdmin';

  useEffect(() => {
    const fetchAgent = async () => {
      try {
        const { data } = await api.get(`/agents/main/${params.id}`);
        setAgent(data.data);
        if (data.data.mouDocUrl) setPreviewUrl(data.data.mouDocUrl);
      } catch {
        toast.error('Failed to load agent details.');
      } finally {
        setLoading(false);
      }
    };
    if (params?.id) fetchAgent();
  }, [params?.id]);

  const handleAction = async (action: 'approve' | 'status', status?: string) => {
    setActionLoading(true);
    try {
      if (action === 'approve') {
        await api.patch(`/agents/main/${params.id}/approve`, { tier: 'bronze' });
        toast.success('Agent approved. Welcome email sent.');
      } else {
        await api.patch(`/agents/main/${params.id}/status`, { status });
        toast.success(`Agent status updated to ${status}.`);
      }
      router.refresh();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Action failed.'
          : 'Action failed.';
      toast.error(message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex justify-center py-24">
          <Loader2 className="animate-spin text-sapphire" size={36} />
        </div>
      </AppShell>
    );
  }

  if (!agent) return <AppShell><p className="text-center py-20">{t('common.noData')}</p></AppShell>;

  const InfoRow = ({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | React.ReactNode }) => (
    <div className="flex items-start gap-3 py-3 border-b border-outline-variant/10 last:border-0">
      <Icon size={15} className="text-on-surface-variant mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-label-sm text-on-surface-variant uppercase tracking-wider">{label}</p>
        <p className="text-body-md text-on-surface font-medium mt-0.5">{value || '—'}</p>
      </div>
    </div>
  );

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Back + page title */}
        <div className="flex items-center gap-3">
          <Link href="/agents" className="btn-ghost p-2">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest">
              {t('agents.mainAgentTitle')}
            </p>
            <h1 className="text-headline-md">
              {agent.companyName || agent.contactPersonName}
            </h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className={`tier-badge ${agent.tier}`}>{t(`agents.${agent.tier}`)}</span>
            <span className={`status-badge ${agent.status === 'pendingApproval' || agent.status === 'pendingReview' ? 'pending' : agent.status}`}>
              {t(`agents.${agent.status}`)}
            </span>
          </div>
        </div>

        {/* Dual-pane layout */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          {/* ── Left: Agent Data ─────────────────────────────── */}
          <div className="xl:col-span-2 space-y-4">
            {/* Profile card */}
            <div className="card p-6">
              <div className="flex items-center gap-4 mb-5">
                <div className="w-14 h-14 rounded-card bg-gradient-primary flex items-center justify-center shrink-0">
                  {agent.agentVariant === 'company'
                    ? <Building2 size={24} className="text-white" />
                    : <User size={24} className="text-white" />
                  }
                </div>
                <div>
                  <p className="text-title-lg">{agent.companyName || agent.contactPersonName}</p>
                  <p className="text-label-md text-on-surface-variant capitalize">
                    {t(`agents.${agent.agentVariant}`)} · {agent.commissionRate}% commission
                  </p>
                </div>
              </div>

              <InfoRow icon={Mail} label={t('common.email')} value={agent.email} />
              <InfoRow icon={Phone} label={t('agents.phone')} value={agent.phone} />
              <InfoRow icon={MapPin} label={t('agents.country')} value={`${agent.city ? agent.city + ', ' : ''}${agent.country}`} />
              <InfoRow icon={Calendar} label={t('agents.mouExpiry')}
                value={agent.mouExpiryDate ? (
                  <span className={(agent.mouDaysRemaining ?? 999) <= 30 ? 'text-red-600 font-semibold' : ''}>
                    {format(new Date(agent.mouExpiryDate), 'dd MMM yyyy')}
                    {agent.mouDaysRemaining != null && ` (${agent.mouDaysRemaining}d remaining)`}
                  </span>
                ) : '—'}
              />
            </div>

            {/* Bank Details */}
            {agent.bankDetails?.accountName && (
              <div className="card p-5">
                <p className="text-title-md mb-3 flex items-center gap-2">
                  <CreditCard size={16} /> {t('agents.bankDetails')}
                </p>
                {[
                  [t('agents.accountName'), agent.bankDetails.accountName],
                  [t('agents.bankName'), agent.bankDetails.bankName],
                  [t('agents.accountNumber'), agent.bankDetails.accountNumber],
                  [t('agents.swiftCode'), agent.bankDetails.swiftCode],
                ].map(([label, value]) => value && (
                  <div key={label} className="flex justify-between py-2 border-b border-outline-variant/10 last:border-0">
                    <p className="text-label-md text-on-surface-variant">{label}</p>
                    <p className="text-body-md font-mono font-medium">{value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="card-surface p-4 text-center">
                <p className="text-display-md text-on-surface">{agent.stats?.totalApplications ?? 0}</p>
                <p className="text-label-md text-on-surface-variant mt-1">{t('agents.applicationCount')}</p>
              </div>
              <div className="card-surface p-4 text-center">
                <p className="text-display-md text-on-surface">{agent.subAgents?.length ?? 0}</p>
                <p className="text-label-md text-on-surface-variant mt-1">{t('agents.subAgentCount')}</p>
              </div>
            </div>

            {/* Sub-Agents */}
            {(agent.subAgents?.length ?? 0) > 0 && (
              <div className="card p-5">
                <p className="text-title-md mb-3 flex items-center gap-2">
                  <Users size={16} /> {t('nav.subAgents')}
                </p>
                <div className="space-y-2">
                  {(agent.subAgents || []).map((sa) => (
                    <div key={sa._id} className="flex items-center justify-between py-2 border-b border-outline-variant/10 last:border-0">
                      <div>
                        <p className="text-body-md font-medium">{sa.fullName}</p>
                        <p className="text-label-md text-on-surface-variant">{sa.email}</p>
                      </div>
                      <span className={`status-badge ${sa.status === 'pendingApproval' ? 'pending' : sa.status}`} style={{ fontSize: '10px' }}>
                        {sa.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admin Actions */}
            {isAdmin && (
              <div className="card p-5 space-y-2">
                <p className="text-title-md mb-3">{t('common.actions')}</p>
                {(agent.status === 'pendingApproval' || agent.status === 'pendingReview' || agent.status === 'pendingDocuments') && (
                  <button
                    onClick={() => handleAction('approve')}
                    disabled={actionLoading}
                    className="btn-action w-full justify-center"
                  >
                    <CheckCircle size={16} /> {t('agents.approve')}
                  </button>
                )}
                {agent.status === 'active' && (
                  <button
                    onClick={() => handleAction('status', 'suspended')}
                    disabled={actionLoading}
                    className="btn-secondary w-full justify-center text-yellow-700"
                  >
                    <PauseCircle size={16} /> {t('agents.suspend')}
                  </button>
                )}
                {agent.status === 'suspended' && (
                  <button
                    onClick={() => handleAction('status', 'active')}
                    disabled={actionLoading}
                    className="btn-secondary w-full justify-center text-emerald-700"
                  >
                    <CheckCircle size={16} /> {t('agents.activate')}
                  </button>
                )}
                {agent.status !== 'terminated' && (
                  <button
                    onClick={() => handleAction('status', 'terminated')}
                    disabled={actionLoading}
                    className="btn-danger w-full justify-center"
                  >
                    <XCircle size={16} /> {t('agents.terminate')}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ── Right: Document Previewer ─────────────────────── */}
          <div className="xl:col-span-3 card overflow-hidden sticky top-20" style={{ height: 'fit-content', maxHeight: '85vh' }}>
            <div className="px-5 py-4 border-b border-outline-variant/10 flex items-center justify-between">
              <p className="text-title-md flex items-center gap-2">
                <FileText size={16} /> {t('agents.mouDocument')}
              </p>
              {previewUrl && (
                <div className="flex items-center gap-2">
                  {agent.businessCertUrl && (
                    <button
                      onClick={() => setPreviewUrl(agent.businessCertUrl || null)}
                      className={`btn-ghost py-1 text-sm ${previewUrl === agent.businessCertUrl ? 'text-sapphire font-bold' : ''}`}
                    >
                      {t('agents.businessCertificate')}
                    </button>
                  )}
                  {agent.mouDocUrl && (
                    <button
                      onClick={() => setPreviewUrl(agent.mouDocUrl || null)}
                      className={`btn-ghost py-1 text-sm ${previewUrl === agent.mouDocUrl ? 'text-sapphire font-bold' : ''}`}
                    >
                      {t('agents.mouDocument')}
                    </button>
                  )}
                  <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost p-1.5">
                    <ExternalLink size={15} />
                  </a>
                </div>
              )}
            </div>

            <div className="p-4" style={{ height: 'calc(85vh - 65px)', minHeight: '500px' }}>
              {previewUrl ? (
                previewUrl.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                  <img src={previewUrl} alt="Document" className="w-full h-full object-contain rounded-card" />
                ) : (
                  <iframe
                    src={previewUrl}
                    title="Document Viewer"
                    className="w-full h-full rounded-card border-0"
                    style={{ background: '#f0f0f0' }}
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-on-surface-variant">
                  <FileText size={48} strokeWidth={1} />
                  <p className="text-label-md">{t('common.noData')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
