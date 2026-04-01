'use client';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import {
  DollarSign, Upload, CheckCircle, ChevronDown, ChevronUp,
  Loader2, CreditCard,
} from 'lucide-react';
import { format } from 'date-fns';

interface Commission {
  _id: string;
  amount: number;
  currency: string;
  status: string;
  mainAgentId: { contactPersonName: string; companyName?: string; tier: string; bankDetails?: any; email: string };
  applicationId: { referenceNumber: string; student: { fullName: string }; programName?: string };
  calculationSnap: { tier: string; rate: number; baseFeeUSD: number; enrolledAt: string };
  paidAt?: string;
  paidBy?: { email: string };
  paymentProofUrl?: string;
}

export default function CommissionsPage() {
  const { t } = useTranslation();
  const { user } = useAppSelector((s) => s.auth);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isFinance = ['universityAdmin', 'financeStaff'].includes(user?.role || '');

  const fetchCommissions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/commissions?status=${statusFilter}`);
      setCommissions(data.data);
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => { 
    if (user) {
      fetchCommissions(); 
    }
  }, [fetchCommissions, user]);

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    maxFiles: 1,
    onDrop: ([f]) => { if (f) setPaymentProof(f); },
  });

  const handleMarkPaid = async (commissionId: string) => {
    if (!paymentProof) {
      toast.error('Payment proof is required.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('paymentProof', paymentProof, paymentProof.name);
      if (paymentRef) formData.append('paymentReference', paymentRef);

      await api.post(`/commissions/${commissionId}/pay`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Commission marked as paid!');
      setPayingId(null);
      setPaymentProof(null);
      setPaymentRef('');
      fetchCommissions();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally { setSubmitting(false); }
  };

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1">{t('nav.finance')}</p>
            <h1 className="text-headline-md">{t('commissions.title')}</h1>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex gap-1 p-1 bg-surface-low rounded-pill w-fit">
          {['pending', 'paid'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-5 py-2 rounded-pill text-label-md font-semibold transition-all duration-200 ${
                statusFilter === s ? 'bg-surface-lowest text-on-surface shadow-ambient-sm' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t(`commissions.status.${s}`)}
            </button>
          ))}
        </div>

        {/* Commission Cards */}
        <div className="space-y-3">
          {loading ? (
            [...Array(5)].map((_, i) => <div key={i} className="skeleton h-24 rounded-card" />)
          ) : commissions.length === 0 ? (
            <div className="card py-16 text-center">
              <DollarSign size={40} className="text-on-surface-variant/30 mx-auto mb-3" />
              <p className="text-on-surface-variant">{t('common.noData')}</p>
            </div>
          ) : commissions.map((comm) => (
            <div key={comm._id} className="card overflow-hidden">
              {/* Commission row */}
              <div className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <div className="p-3 rounded-card bg-surface-low shrink-0">
                  <DollarSign size={20} className="text-sapphire" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-title-md">
                    {comm.mainAgentId?.companyName || comm.mainAgentId?.contactPersonName}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    Student: {comm.applicationId?.student?.fullName || '—'} ·
                    Ref: <span className="font-mono">{comm.applicationId?.referenceNumber}</span>
                  </p>
                </div>

                <div className="text-right shrink-0 w-full sm:w-auto">
                  <p className="text-title-lg text-on-surface font-bold">
                    ${comm.amount.toLocaleString()} {comm.currency}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {comm.calculationSnap?.rate}% of ${comm.calculationSnap?.baseFeeUSD?.toLocaleString()}
                  </p>
                </div>

                <span className={`status-badge ${comm.status} shrink-0`}>
                  {t(`commissions.status.${comm.status}`)}
                </span>

                <button
                  onClick={() => setExpandedId(expandedId === comm._id ? null : comm._id)}
                  className="btn-ghost p-2 shrink-0"
                >
                  {expandedId === comm._id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              </div>

              {/* Expanded detail */}
              {expandedId === comm._id && (
                <div className="px-5 pb-5 pt-1 border-t border-outline-variant/10 animate-fade-in">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                    {[
                      ['Tier', <span className={`tier-badge ${comm.calculationSnap?.tier}`}>{comm.calculationSnap?.tier}</span>],
                      ['Commission Rate', `${comm.calculationSnap?.rate}%`],
                      ['Enrolled At', comm.calculationSnap?.enrolledAt ? format(new Date(comm.calculationSnap.enrolledAt), 'dd MMM yyyy') : '—'],
                      ['Agent Email', comm.mainAgentId?.email],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="p-3 bg-surface-low rounded-card">
                        <p className="text-label-sm text-on-surface-variant uppercase tracking-wider mb-1">{label}</p>
                        <div className="text-body-md font-semibold">{value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Bank Details */}
                  {comm.mainAgentId?.bankDetails?.accountName && (
                    <div className="mb-5 p-4 bg-surface-low rounded-card">
                      <p className="text-label-md text-on-surface-variant mb-2 flex items-center gap-1.5">
                        <CreditCard size={14} /> Bank Transfer Details
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        {[
                          ['Account Name', comm.mainAgentId.bankDetails.accountName],
                          ['Bank', comm.mainAgentId.bankDetails.bankName],
                          ['Account Number', comm.mainAgentId.bankDetails.accountNumber],
                          ['SWIFT', comm.mainAgentId.bankDetails.swiftCode],
                        ].filter(([, v]) => v).map(([k, v]) => (
                          <div key={String(k)}>
                            <span className="text-on-surface-variant">{k}: </span>
                            <span className="font-mono font-semibold">{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pay action (Finance only, pending only) */}
                  {isFinance && comm.status === 'pending' && (
                    <div>
                      {payingId === comm._id ? (
                        <div className="space-y-3">
                          <div {...getRootProps()} className={`dropzone py-5 ${paymentProof ? 'border-emerald-400' : ''}`}>
                            <input {...getInputProps()} />
                            {paymentProof ? (
                              <div className="flex items-center gap-2 text-emerald-600">
                                <CheckCircle size={18} /> <span>{paymentProof.name}</span>
                              </div>
                            ) : (
                              <p className="text-body-md text-on-surface-variant">{t('commissions.uploadProof')}</p>
                            )}
                          </div>
                          <input
                            type="text"
                            placeholder={t('commissions.paymentReference')}
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            className="input-field-filled text-sm"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => { setPayingId(null); setPaymentProof(null); }} className="btn-secondary flex-1">
                              {t('common.cancel')}
                            </button>
                            <button onClick={() => handleMarkPaid(comm._id)} disabled={submitting} className="btn-action flex-1">
                              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                              {t('commissions.markAsPaid')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button onClick={() => setPayingId(comm._id)} className="btn-action">
                          <Upload size={16} /> {t('commissions.markAsPaid')}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Paid info */}
                  {comm.status === 'paid' && comm.paidAt && (
                    <div className="flex items-center gap-2 text-emerald-600">
                      <CheckCircle size={16} />
                      <span className="text-body-md">
                        Paid on {format(new Date(comm.paidAt), 'dd MMM yyyy')} by {comm.paidBy?.email}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
