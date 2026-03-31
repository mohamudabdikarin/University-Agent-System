'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import toast from 'react-hot-toast';
import Link from 'next/link';
import {
  ChevronLeft, FileText, User, MapPin, GraduationCap,
  Calendar, CheckCircle, Clock, XCircle, ArrowRight,
  Loader2, ExternalLink, Building2, UserCheck,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

// ─── Status pipeline in order ────────────────────────────────
const STATUS_PIPELINE = [
  { key: 'submitted', label: 'Submitted', icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  { key: 'underReview', label: 'Under Review', icon: Clock, color: 'text-indigo-500', bg: 'bg-indigo-50', ring: 'ring-indigo-200' },
  { key: 'documentsRequired', label: 'Documents Required', icon: FileText, color: 'text-amber-500', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  { key: 'conditionalOffer', label: 'Conditional Offer', icon: ArrowRight, color: 'text-purple-500', bg: 'bg-purple-50', ring: 'ring-purple-200' },
  { key: 'offered', label: 'Offered', icon: ArrowRight, color: 'text-violet-500', bg: 'bg-violet-50', ring: 'ring-violet-200' },
  { key: 'enrolled',  label: 'Enrolled', icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
];

// Status transitions Admin can perform
const NEXT_STATUS: Record<string, string> = {
  submitted: 'underReview',
  underReview: 'documentsRequired',
  documentsRequired: 'conditionalOffer',
  conditionalOffer: 'offered',
  offered: 'enrolled',
  review: 'offered',
  offer: 'enrolled',
};

interface ApplicationDetail {
  _id: string;
  referenceNumber: string;
  status: string;
  student: {
    fullName: string;
    passportNumber: string;
    dateOfBirth?: string;
    nationality: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  programName?: string;
  programCode?: string;
  intakeSemester?: string;
  intakeDate?: string;
  mainAgentId?: { _id: string; contactPersonName: string; companyName?: string; tier?: string; email: string };
  subAgentId?: { _id: string; fullName: string; email: string };
  transcriptUrls?: string[];
  statusHistory?: { status: string; changedBy?: { email: string }; changedAt: string; notes?: string }[];
  commissionId?: { _id: string; amount: number; status: string; currency: string };
  createdAt: string;
  updatedAt: string;
}

export default function ApplicationDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const { user } = useAppSelector((s) => s.auth);
  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [rejectLoading, setRejectLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const isAdmin = user?.role === 'universityAdmin';

  useEffect(() => {
    const fetchApp = async () => {
      try {
        const { data } = await api.get(`/applications/${params.id}`);
        setApp(data.data);
        if (data.data.transcriptUrls?.[0]) {
          setPreviewUrl(data.data.transcriptUrls[0]);
        }
      } catch {
        toast.error('Failed to load application.');
      } finally {
        setLoading(false);
      }
    };
    if (params?.id) fetchApp();
  }, [params?.id]);

  const handleAdvanceStatus = async () => {
    if (!app) return;
    const nextStatus = NEXT_STATUS[app.status];
    if (!nextStatus) return;

    setAdvanceLoading(true);
    try {
      const { data } = await api.patch(`/applications/${app._id}/status`, {
        status: nextStatus,
      });
      setApp(data.data);
      toast.success(`Status advanced to "${nextStatus}". ${nextStatus === 'enrolled' ? 'Commission record created!' : ''}`);
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Status update failed.'
          : 'Status update failed.';
      toast.error(message);
    } finally {
      setAdvanceLoading(false);
    }
  };

  const handleReject = async () => {
    if (!app) return;
    const notes = window.prompt('Rejection reason (optional):');
    setRejectLoading(true);
    try {
      const { data } = await api.patch(`/applications/${app._id}/status`, {
        status: 'rejected',
        notes: notes || undefined,
      });
      setApp(data.data);
      toast.success('Application marked as not successful.');
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Rejection failed.'
          : 'Rejection failed.';
      toast.error(message);
    } finally {
      setRejectLoading(false);
    }
  };

  // ── Helper: get current pipeline position ────────────────
  const getStatusIndex = (status: string) =>
    STATUS_PIPELINE.findIndex((s) => s.key === status);
  const currentIndex = app ? getStatusIndex(app.status) : -1;
  const isTerminal = app?.status === 'enrolled' || app?.status === 'rejected';

  if (loading) {
    return (
      <AppShell>
        <div className="flex justify-center py-24">
          <Loader2 className="animate-spin text-sapphire" size={36} />
        </div>
      </AppShell>
    );
  }

  if (!app) {
    return (
      <AppShell>
        <div className="text-center py-24">
          <p className="text-on-surface-variant">{t('common.noData')}</p>
          <Link href="/applications" className="btn-action mt-4 inline-flex">← Back to Applications</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* ── Page Header ──────────────────────────────────── */}
        <div className="flex flex-wrap items-start gap-3">
          <Link href="/applications" className="btn-ghost p-2 mt-0.5">
            <ChevronLeft size={18} />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-label-md text-on-surface-variant uppercase tracking-widest">
                {t('applications.title')}
              </p>
              <span className="text-on-surface-variant/40">·</span>
              <span className="font-mono text-label-md text-sapphire font-bold tracking-wider">
                {app.referenceNumber}
              </span>
            </div>
            <h1 className="text-headline-md mt-0.5">{app.student.fullName}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className={`status-badge ${app.status}`}>
              {t(`applications.status.${app.status}`)}
            </span>
            {isAdmin && !isTerminal && (
              <>
                <button
                  onClick={handleReject}
                  disabled={rejectLoading}
                  className="btn-danger text-sm"
                >
                  {rejectLoading ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
                  {t('agents.reject')}
                </button>
                <button
                  onClick={handleAdvanceStatus}
                  disabled={advanceLoading}
                  className="btn-action text-sm"
                >
                  {advanceLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ArrowRight size={14} />
                  )}
                  {t('applications.advanceStatus')} → {NEXT_STATUS[app.status]}
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── Status Timeline ─────────────────────────────── */}
        <div className="card p-6">
          <p className="text-title-md mb-6">{t('applications.statusTimeline')}</p>

          <div className="relative">
            {/* Backbone line */}
            <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-surface-container" />

            <div className="space-y-0">
              {STATUS_PIPELINE.map((stage, idx) => {
                const isCompleted = currentIndex > idx || (app.status === 'enrolled' && idx <= currentIndex);
                const isCurrent = app.status === stage.key;
                const isFuture = !isCompleted && !isCurrent && app.status !== 'rejected';
                const Icon = stage.icon;

                // Find matching history entry
                const historyEntry = app.statusHistory?.find((h) => h.status === stage.key);

                return (
                  <div key={stage.key} className="relative flex gap-4 pb-6 last:pb-0">
                    {/* Node */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 transition-all duration-300 ring-4 ${
                      isCurrent
                        ? `${stage.bg} ${stage.ring} ${stage.color} ring-opacity-30 scale-110`
                        : isCompleted
                        ? 'bg-emerald-500 text-white ring-emerald-100'
                        : 'bg-surface-container text-on-surface-variant ring-transparent'
                    }`}>
                      {isCompleted && !isCurrent ? (
                        <CheckCircle size={16} />
                      ) : (
                        <Icon size={15} strokeWidth={1.75} />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 pt-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className={`text-title-md font-bold ${
                          isCurrent ? stage.color : isCompleted ? 'text-emerald-600' : 'text-on-surface-variant/50'
                        }`}>
                          {t(`applications.status.${stage.key}`)}
                        </p>
                        {isCurrent && (
                          <span className={`text-label-sm px-2 py-0.5 rounded-pill font-bold ${stage.bg} ${stage.color}`}>
                            Current
                          </span>
                        )}
                      </div>

                      {historyEntry ? (
                        <div className="mt-1">
                          <p className="text-label-md text-on-surface-variant">
                            {format(new Date(historyEntry.changedAt), 'dd MMM yyyy, hh:mm a')}
                            {historyEntry.changedBy?.email && (
                              <span className="ml-2 text-on-surface-variant/60">by {historyEntry.changedBy.email}</span>
                            )}
                          </p>
                          {historyEntry.notes && (
                            <p className="text-body-md text-on-surface mt-1 italic">&quot;{historyEntry.notes}&quot;</p>
                          )}
                        </div>
                      ) : isFuture ? (
                        <p className="text-label-md text-on-surface-variant/40 mt-0.5">Pending</p>
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {/* Rejection node — shown only when rejected */}
              {app.status === 'rejected' && (
                <div className="relative flex gap-4 pb-1">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 bg-gray-100 text-gray-400 ring-4 ring-gray-100 ring-opacity-30">
                    <XCircle size={16} />
                  </div>
                  <div className="flex-1 pt-1.5">
                    <p className="text-title-md font-bold text-gray-500">{t('applications.status.rejected')}</p>
                    {(() => {
                      const r = app.statusHistory?.find((h) => h.status === 'rejected');
                      return r ? (
                        <div className="mt-1">
                          <p className="text-label-md text-on-surface-variant">
                            {format(new Date(r.changedAt), 'dd MMM yyyy, hh:mm a')}
                          </p>
                          {r.notes && <p className="text-body-md text-on-surface mt-1 italic">&quot;{r.notes}&quot;</p>}
                        </div>
                      ) : null;
                    })()}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Detail Grid ─────────────────────────────────── */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

          {/* ── Left Column: Data ────────────────────────── */}
          <div className="xl:col-span-2 space-y-4">

            {/* Student info */}
            <div className="card p-5">
              <p className="text-title-md mb-4 flex items-center gap-2">
                <User size={15} /> Student Information
              </p>
              {[
                { icon: User, label: t('applications.student.fullName'), value: app.student.fullName },
                { icon: FileText, label: t('applications.student.passportNumber'), value: app.student.passportNumber, mono: true },
                { icon: Calendar, label: t('applications.student.dateOfBirth'), value: app.student.dateOfBirth ? format(new Date(app.student.dateOfBirth), 'dd MMM yyyy') : undefined },
                { icon: MapPin, label: t('applications.student.nationality'), value: app.student.nationality },
                { icon: User, label: t('applications.student.phone'), value: app.student.phone },
                { icon: User, label: t('applications.student.email'), value: app.student.email },
                { icon: MapPin, label: t('applications.student.address'), value: app.student.address },
              ].filter(({ value }) => !!value).map(({ icon: Icon, label, value, mono }) => (
                <div key={label} className="flex items-start gap-3 py-2.5 border-b border-outline-variant/10 last:border-0">
                  <Icon size={14} className="text-on-surface-variant mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-label-sm text-on-surface-variant uppercase tracking-wider">{label}</p>
                    <p className={`text-body-md font-medium mt-0.5 ${mono ? 'font-mono' : ''}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Program info */}
            <div className="card p-5">
              <p className="text-title-md mb-4 flex items-center gap-2">
                <GraduationCap size={15} /> Program Details
              </p>
              {[
                { label: t('applications.program.name'), value: app.programName },
                { label: t('applications.program.code'), value: app.programCode, mono: true },
                { label: t('applications.program.intakeSemester'), value: app.intakeSemester },
                { label: t('applications.program.intakeDate'), value: app.intakeDate ? format(new Date(app.intakeDate), 'dd MMM yyyy') : undefined },
              ].filter(({ value }) => !!value).map(({ label, value, mono }) => (
                <div key={label} className="flex justify-between py-2.5 border-b border-outline-variant/10 last:border-0">
                  <p className="text-label-md text-on-surface-variant">{label}</p>
                  <p className={`text-body-md font-medium ${mono ? 'font-mono' : ''}`}>{value}</p>
                </div>
              ))}
              {!app.programName && !app.programCode && (
                <p className="text-label-md text-on-surface-variant">{t('common.noData')}</p>
              )}
            </div>

            {/* Agent attribution */}
            {(app.mainAgentId || app.subAgentId) && (
              <div className="card p-5">
                <p className="text-title-md mb-4 flex items-center gap-2">
                  <Building2 size={15} /> {t('applications.submittedBy')}
                </p>
                {app.mainAgentId && (
                  <Link href={`/agents/${app.mainAgentId._id}`} className="flex items-center gap-3 py-2.5 group">
                    <div className="p-2 rounded-card bg-surface-low shrink-0">
                      <Building2 size={14} className="text-on-surface-variant" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-md font-semibold group-hover:text-sapphire transition-colors truncate">
                        {app.mainAgentId.companyName || app.mainAgentId.contactPersonName}
                      </p>
                      <p className="text-label-md text-on-surface-variant">{t('applications.mainAgent')}</p>
                    </div>
                    {app.mainAgentId.tier && (
                      <span className={`tier-badge ${app.mainAgentId.tier}`}>{app.mainAgentId.tier}</span>
                    )}
                    <ExternalLink size={14} className="text-on-surface-variant shrink-0" />
                  </Link>
                )}
                {app.subAgentId && (
                  <div className="flex items-center gap-3 py-2.5 border-t border-outline-variant/10 mt-1">
                    <div className="p-2 rounded-card bg-surface-low shrink-0">
                      <UserCheck size={14} className="text-on-surface-variant" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-body-md font-semibold truncate">{app.subAgentId.fullName}</p>
                      <p className="text-label-md text-on-surface-variant">{t('applications.subAgent')}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Commission reference */}
            {app.commissionId && (
              <div className={`card p-5 ${app.commissionId.status === 'paid' ? 'border-l-4 border-emerald-400' : 'border-l-4 border-yellow-400'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-label-md text-on-surface-variant uppercase tracking-wider mb-0.5">Commission</p>
                    <p className="text-title-lg font-bold">
                      ${app.commissionId.amount.toLocaleString()} {app.commissionId.currency}
                    </p>
                  </div>
                  <span className={`status-badge ${app.commissionId.status}`}>
                    {t(`commissions.status.${app.commissionId.status}`)}
                  </span>
                </div>
                <Link href="/commissions" className="mt-3 btn-ghost text-sm px-0 w-fit">
                  View in Finance → 
                </Link>
              </div>
            )}

            {/* Meta */}
            <div className="px-1">
              <p className="text-label-sm text-on-surface-variant/60">
                Submitted {formatDistanceToNow(new Date(app.createdAt), { addSuffix: true })} ·
                Last updated {formatDistanceToNow(new Date(app.updatedAt), { addSuffix: true })}
              </p>
            </div>
          </div>

          {/* ── Right Column: Document Viewer ─────────────── */}
          <div className="xl:col-span-3">
            <div className="card overflow-hidden sticky top-20" style={{ minHeight: '600px' }}>
              <div className="px-5 py-4 border-b border-outline-variant/10 flex items-center justify-between">
                <p className="text-title-md flex items-center gap-2">
                  <FileText size={15} /> {t('applications.transcripts')}
                  <span className="text-on-surface-variant text-label-md">
                    ({app.transcriptUrls?.length || 0} {t('common.totalRecords')})
                  </span>
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {app.transcriptUrls?.map((url, idx) => (
                    <button
                      key={url}
                      onClick={() => setPreviewUrl(url)}
                      className={`text-label-sm px-2.5 py-1 rounded-pill transition-colors ${
                        previewUrl === url
                          ? 'bg-sapphire text-white'
                          : 'bg-surface-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Doc {idx + 1}
                    </button>
                  ))}
                  {previewUrl && (
                    <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost p-1.5">
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>

              <div className="p-4" style={{ height: 'calc(100vh - 250px)', minHeight: '520px' }}>
                {previewUrl ? (
                  previewUrl.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                    <img
                      src={previewUrl}
                      alt="Transcript document"
                      className="w-full h-full object-contain rounded-card"
                    />
                  ) : (
                    <iframe
                      src={previewUrl}
                      title="Transcript Document"
                      className="w-full h-full rounded-card border-0"
                      style={{ background: '#f0f4ff' }}
                    />
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-3 text-on-surface-variant">
                    <FileText size={48} strokeWidth={0.75} className="opacity-20" />
                    <p className="text-label-md">{t('common.noData')}</p>
                    <p className="text-label-sm text-on-surface-variant/50">No transcripts uploaded with this application</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
