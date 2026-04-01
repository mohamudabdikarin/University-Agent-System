'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import LanguageToggle from '@/components/ui/LanguageToggle';
import Tooltip from '@/components/ui/Tooltip';
import {
  Building2, User, CheckCircle, Upload, ArrowRight,
  FileText, Loader2, ChevronLeft, Info,
} from 'lucide-react';

type AgentVariant = 'individual' | 'company';

interface RegisterForm {
  agentVariant: AgentVariant;
  contactPersonName: string;
  companyName: string;
  companyRegistrationNumber: string;
  email: string;
  emailVerificationCode: string;
  password: string;
  confirmPassword: string;
  phone: string;
  country: string;
  city: string;
  mouExpiryDate: string;
  bankAccountName: string;
  bankName: string;
  bankAccountNumber: string;
  bankSwiftCode: string;
}

// Step config
const STEPS = ['Account Type', 'Personal Info', 'Documents', 'Review'] as const;

export default function RegisterPage() {
  const { t } = useTranslation();

  const [step, setStep] = useState(0);
  const [variant, setVariant] = useState<AgentVariant>('company');
  const [mouFile, setMouFile] = useState<File | null>(null);
  const [certFile, setCertFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sendingEmailCode, setSendingEmailCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, watch, trigger, formState: { errors } } = useForm<RegisterForm>({
    defaultValues: { agentVariant: 'company' },
  });

  const watchedPassword = watch('password');

  const sendRegisterEmailCode = async () => {
    const emailValue = watch('email')?.trim();
    if (!emailValue) {
      toast.error(t('register.enterEmailFirst'));
      return;
    }

    setSendingEmailCode(true);
    try {
      await api.post('/auth/register/email-code', { email: emailValue });
      setCodeSent(true);
      toast.success(t('register.codeSent'));
    } catch (err: unknown) {
      const msg: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('register.codeSendFailed')
          : t('register.codeSendFailed');
      toast.error(msg);
    } finally {
      setSendingEmailCode(false);
    }
  };

  // ── MOU Dropzone ──────────────────────────────────────────
  const mouDropzone = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    onDrop: ([f]) => { if (f) setMouFile(f); },
  });

  // ── Business Cert Dropzone ────────────────────────────────
  const certDropzone = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    onDrop: ([f]) => { if (f) setCertFile(f); },
  });

  // ── Step navigation with validation ──────────────────────
  const goNext = async () => {
    const validFields: Record<number, (keyof RegisterForm)[]> = {
      0: [],
      1: variant === 'company'
        ? ['contactPersonName', 'companyName', 'email', 'emailVerificationCode', 'password', 'confirmPassword', 'phone', 'country', 'mouExpiryDate']
        : ['contactPersonName', 'email', 'emailVerificationCode', 'password', 'confirmPassword', 'phone', 'country', 'mouExpiryDate'],
      2: [],
    };
    const valid = await trigger(validFields[step]);
    if (!valid) return;

    if (step === 2 && !mouFile) {
      toast.error('MOU document is required.');
      return;
    }

    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const onSubmit = async (data: RegisterForm) => {
    if (!mouFile) {
      toast.error('MOU document is required.');
      setStep(2);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v !== undefined && v !== '') formData.append(k, v as string);
      });
      formData.set('agentVariant', variant);
      formData.append('mouDoc', mouFile, mouFile.name);
      if (certFile) formData.append('businessCert', certFile, certFile.name);

      await api.post('/auth/register', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSubmitted(true);
    } catch (err: unknown) {
      const msg: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Registration failed. Please try again.'
          : 'Registration failed. Please try again.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Success screen ────────────────────────────────────────
  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-ghost-white p-6">
        <div className="max-w-md w-full card p-10 text-center animate-scale-in">
          <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={32} className="text-emerald-500" />
          </div>
          <h1 className="text-headline-md mb-2">{t('register.successTitle')}</h1>
          <p className="text-on-surface-variant mb-8">
            {t('register.successSubtitle')}
          </p>
          <Link href="/login" className="btn-action w-full justify-center">
            {t('auth.login')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-ghost-white">
      {/* Header */}
      <header className="h-16 px-6 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-40 border-b">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-card bg-gradient-sapphire flex items-center justify-center">
            <Building2 size={18} className="text-white" />
          </div>
          <span className="font-bold text-base tracking-tight text-on-surface">UAMS</span>
        </div>
        <div className="flex items-center gap-4">
          <LanguageToggle />
          <div className="w-px h-4 bg-outline-variant hidden sm:block" />
          <Link href="/login" className="text-label-md font-semibold text-sapphire hover:underline hidden sm:block">
            {t('auth.alreadyHaveAccount')}
          </Link>
        </div>
      </header>

      <main className="flex-1 p-6 flex flex-col items-center justify-start lg:justify-center overflow-y-auto">
        <div className="max-w-3xl w-full">
          {/* Progress stepper */}
          <div className="mb-10 flex items-center justify-between relative px-2 sm:px-10">
            <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-0.5 bg-surface-low -z-10" />
            <div
              className="absolute top-1/2 -translate-y-1/2 left-0 h-0.5 bg-sapphire transition-all duration-500 -z-10"
              style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            />
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300
                    ${i <= step ? 'bg-sapphire text-white' : 'bg-surface-low text-on-surface-variant'}`}
                >
                  {i < step ? <CheckCircle size={14} /> : i + 1}
                </div>
                <span className={`text-[10px] font-bold uppercase tracking-widest hidden sm:block
                  ${i <= step ? 'text-on-surface' : 'text-on-surface-variant/40'}`}>
                  {s}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="card p-6 sm:p-10 shadow-ambient-lg animate-slide-up">
            {/* Step 0: Agent Type */}
            {step === 0 && (
              <div className="space-y-6">
                <div className="text-center mb-8">
                  <h2 className="text-headline-md mb-2">{t('register.welcomeTitle')}</h2>
                  <p className="text-on-surface-variant">{t('register.welcomeSubtitle')}</p>
                  <div className="mt-4 inline-flex flex-col items-center gap-1.5 px-4 py-2 rounded-ui bg-sapphire/5 border border-sapphire/20">
                    <p className="text-label-md text-sapphire">{t('dashboard.mainAgentRole')}</p>
                    <p className="text-[11px] text-on-surface-variant">{t('dashboard.mainAgentOnly')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setVariant('company')}
                    className={`p-6 rounded-card border-2 text-left transition-all group
                      ${variant === 'company' ? 'border-sapphire bg-sapphire/5' : 'border-outline-variant/30 hover:border-sapphire/40'}`}
                  >
                    <div className={`w-12 h-12 rounded-ui mb-4 flex items-center justify-center transition-colors
                      ${variant === 'company' ? 'bg-sapphire text-white' : 'bg-surface-low text-on-surface-variant'}`}>
                      <Building2 size={24} />
                    </div>
                    <p className="font-bold text-lg mb-1">{t('register.companyAgent')}</p>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {t('register.companyAgentDesc')}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVariant('individual')}
                    className={`p-6 rounded-card border-2 text-left transition-all group
                      ${variant === 'individual' ? 'border-sapphire bg-sapphire/5' : 'border-outline-variant/30 hover:border-sapphire/40'}`}
                  >
                    <div className={`w-12 h-12 rounded-ui mb-4 flex items-center justify-center transition-colors
                      ${variant === 'individual' ? 'bg-sapphire text-white' : 'bg-surface-low text-on-surface-variant'}`}>
                      <User size={24} />
                    </div>
                    <p className="font-bold text-lg mb-1">{t('register.individualAgent')}</p>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {t('register.individualAgentDesc')}
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* Step 1: Form Fields */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-label-md font-semibold">{t('register.contactPerson')}</label>
                    <input
                      {...register('contactPersonName', { required: true })}
                      className="input-field-filled w-full"
                      placeholder="John Doe"
                    />
                  </div>
                  {variant === 'company' && (
                    <div className="space-y-2">
                      <label className="text-label-md font-semibold">{t('register.companyName')}</label>
                      <input
                        {...register('companyName', { required: true })}
                        className="input-field-filled w-full"
                        placeholder="Acme Recruitment Ltd"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="text-label-md font-semibold">{t('auth.email')}</label>
                    <input
                      {...register('email', { required: true })}
                      type="email"
                      className="input-field-filled w-full"
                      placeholder="john@example.com"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        {...register('emailVerificationCode', { required: true, minLength: 6, maxLength: 6 })}
                        className="input-field-filled w-full"
                        placeholder={t('register.verificationCode')}
                      />
                      <button
                        type="button"
                        onClick={sendRegisterEmailCode}
                        disabled={sendingEmailCode}
                        className="btn-ghost px-4 py-2.5 whitespace-nowrap"
                      >
                        {sendingEmailCode ? <Loader2 size={14} className="animate-spin" /> : t('register.sendCode')}
                      </button>
                    </div>
                    {codeSent && <p className="text-xs text-emerald-600">{t('register.codeSentHint')}</p>}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <label className="text-label-md font-semibold">{t('register.phone')}</label>
                      <Tooltip content={t('register.phoneInfo')}>
                        <Info size={12} className="text-on-surface-variant/40 cursor-help" />
                      </Tooltip>
                    </div>
                    <input
                      {...register('phone', { required: true })}
                      className="input-field-filled w-full"
                      placeholder="+1 234 567 890"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-label-md font-semibold">{t('auth.password')}</label>
                    <input
                      {...register('password', { required: true, minLength: 6 })}
                      type="password"
                      className="input-field-filled w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-label-md font-semibold">{t('auth.confirmPassword')}</label>
                    <input
                      {...register('confirmPassword', {
                        required: true,
                        validate: (v) => v === watchedPassword || 'Passwords do not match',
                      })}
                      type="password"
                      className="input-field-filled w-full"
                    />
                    {errors.confirmPassword && (
                      <p className="text-xs text-status-suspended">{errors.confirmPassword.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-label-md font-semibold">{t('register.country')}</label>
                    <input
                      {...register('country', { required: true })}
                      className="input-field-filled w-full"
                      placeholder="United Kingdom"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <label className="text-label-md font-semibold">{t('register.mouExpiry')}</label>
                      <Tooltip content={t('register.mouExpiryInfo')}>
                        <Info size={12} className="text-on-surface-variant/40 cursor-help" />
                      </Tooltip>
                    </div>
                    <input
                      {...register('mouExpiryDate', { required: true })}
                      type="date"
                      className="input-field-filled w-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Documents */}
            {step === 2 && (
              <div className="space-y-8">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <p className="text-label-lg font-bold">{t('register.mouUpload')}</p>
                    <Tooltip content={t('register.mouUploadInfo')}>
                      <Info size={14} className="text-on-surface-variant/40 cursor-help" />
                    </Tooltip>
                  </div>
                  <div
                    {...mouDropzone.getRootProps()}
                    className={`border-2 border-dashed rounded-card p-10 text-center transition-all cursor-pointer
                      ${mouFile ? 'border-emerald-500 bg-emerald-50/30' : 'border-outline-variant hover:border-sapphire/50 bg-surface-low/30'}`}
                  >
                    <input {...mouDropzone.getInputProps()} />
                    {mouFile ? (
                      <div className="flex flex-col items-center">
                        <CheckCircle size={32} className="text-emerald-500 mb-2" />
                        <p className="text-body-md font-semibold text-emerald-900">{mouFile.name}</p>
                        <p className="text-xs text-emerald-700/60 mt-1">{(mouFile.size / 1024 / 1024).toFixed(2)} MB • Click to replace</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <Upload size={32} className="text-on-surface-variant/30 mb-3" />
                        <p className="text-body-md font-medium">{t('register.dragDrop')}</p>
                        <p className="text-xs text-on-surface-variant/60 mt-1">{t('register.fileTypes')}</p>
                      </div>
                    )}
                  </div>
                </div>

                {variant === 'company' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <p className="text-label-lg font-bold">{t('register.certUpload')}</p>
                      <Tooltip content={t('register.certUploadInfo')}>
                        <Info size={14} className="text-on-surface-variant/40 cursor-help" />
                      </Tooltip>
                    </div>
                    <div
                      {...certDropzone.getRootProps()}
                      className={`border-2 border-dashed rounded-card p-10 text-center transition-all cursor-pointer
                        ${certFile ? 'border-emerald-500 bg-emerald-50/30' : 'border-outline-variant hover:border-sapphire/50 bg-surface-low/30'}`}
                    >
                      <input {...certDropzone.getInputProps()} />
                      {certFile ? (
                        <div className="flex flex-col items-center">
                          <CheckCircle size={32} className="text-emerald-500 mb-2" />
                          <p className="text-body-md font-semibold text-emerald-900">{certFile.name}</p>
                          <p className="text-xs text-emerald-700/60 mt-1">{(certFile.size / 1024 / 1024).toFixed(2)} MB • Click to replace</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <Upload size={32} className="text-on-surface-variant/30 mb-3" />
                          <p className="text-body-md font-medium">{t('register.dragDrop')}</p>
                          <p className="text-xs text-on-surface-variant/60 mt-1">{t('register.fileTypes')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Review */}
            {step === 3 && (
              <div className="space-y-8">
                <div className="bg-surface-low/50 rounded-card p-6 border border-outline-variant/10">
                  <h3 className="text-label-lg font-bold mb-4 flex items-center gap-2">
                    <FileText size={16} className="text-sapphire" />
                    {t('register.reviewSummary')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm">
                    <div>
                      <p className="text-on-surface-variant/60 text-[10px] uppercase font-bold tracking-widest">{t('register.agentType')}</p>
                      <p className="font-semibold capitalize mt-0.5">{variant}</p>
                    </div>
                    <div>
                      <p className="text-on-surface-variant/60 text-[10px] uppercase font-bold tracking-widest">{t('auth.email')}</p>
                      <p className="font-semibold mt-0.5">{watch('email')}</p>
                    </div>
                    <div>
                      <p className="text-on-surface-variant/60 text-[10px] uppercase font-bold tracking-widest">{t('register.contactPerson')}</p>
                      <p className="font-semibold mt-0.5">{watch('contactPersonName')}</p>
                    </div>
                    {variant === 'company' && (
                      <div>
                        <p className="text-on-surface-variant/60 text-[10px] uppercase font-bold tracking-widest">{t('register.companyName')}</p>
                        <p className="font-semibold mt-0.5">{watch('companyName')}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-amber-50 border-l-4 border-amber-400 rounded-ui">
                  <div className="flex gap-3">
                    <Info size={18} className="text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-900 leading-relaxed">
                      {t('register.finalNote')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Form actions */}
            <div className="mt-10 pt-8 border-t flex items-center justify-between">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="btn-ghost flex items-center gap-2"
                >
                  <ChevronLeft size={16} /> {t('common.back')}
                </button>
              ) : <div />}

              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="btn-action flex items-center gap-2 px-8"
                >
                  {t('common.next')} <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-action flex items-center gap-2 px-8 min-w-[140px] justify-center"
                >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle size={18} />}
                  {t('register.submitApp')}
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
