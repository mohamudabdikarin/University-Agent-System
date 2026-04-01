'use client';
import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import api from '@/lib/api';

interface ForgotRequestForm {
  email: string;
}

interface ResetForm {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [requesting, setRequesting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [requestDone, setRequestDone] = useState(false);
  const [emailState, setEmailState] = useState('');

  const requestForm = useForm<ForgotRequestForm>();
  const resetForm = useForm<ResetForm>({
    defaultValues: { email: '' },
  });

  const onRequestCode = async ({ email }: ForgotRequestForm) => {
    setRequesting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await api.post('/auth/password/forgot/request', { email: normalizedEmail });
      setRequestDone(true);
      setEmailState(normalizedEmail);
      resetForm.setValue('email', normalizedEmail);
      toast.success(t('auth.forgotRequestSuccess'));
    } catch (err: unknown) {
      const msg: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('auth.forgotRequestFailed')
          : t('auth.forgotRequestFailed');
      toast.error(msg);
    } finally {
      setRequesting(false);
    }
  };

  const onResetPassword = async ({ email, code, newPassword, confirmPassword }: ResetForm) => {
    if (newPassword !== confirmPassword) {
      toast.error(t('auth.passwordsNotMatch'));
      return;
    }

    setResetting(true);
    try {
      await api.post('/auth/password/forgot/reset', {
        email: email.trim().toLowerCase(),
        code: code.trim(),
        newPassword,
      });
      toast.success(t('auth.passwordResetDone'));
      window.location.href = '/login';
    } catch (err: unknown) {
      const msg: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('auth.passwordResetFailed')
          : t('auth.passwordResetFailed');
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ghost-white flex items-center justify-center p-6">
      <div className="card max-w-md w-full p-8 space-y-6">
        <div>
          <h1 className="text-headline-md">{t('auth.forgotPasswordTitle')}</h1>
          <p className="text-on-surface-variant mt-1">{t('auth.forgotPasswordSubtitle')}</p>
        </div>

        <form onSubmit={requestForm.handleSubmit(onRequestCode)} className="space-y-3" noValidate>
          <label className="text-label-md font-semibold">{t('auth.email')}</label>
          <input
            type="email"
            className="input-field-filled w-full"
            {...requestForm.register('email', { required: true })}
          />
          <button type="submit" disabled={requesting} className="btn-action w-full justify-center">
            {requesting ? <Loader2 size={16} className="animate-spin" /> : t('auth.sendResetCode')}
          </button>
          {requestDone && (
            <p className="text-xs text-on-surface-variant">{t('auth.forgotRequestGenericHint')}</p>
          )}
        </form>

        <form onSubmit={resetForm.handleSubmit(onResetPassword)} className="space-y-3 pt-3 border-t" noValidate>
          <label className="text-label-md font-semibold">{t('auth.email')}</label>
          <input
            type="email"
            className="input-field-filled w-full"
            {...resetForm.register('email', { required: true })}
            placeholder={emailState || ''}
          />

          <label className="text-label-md font-semibold">{t('auth.verificationCode')}</label>
          <input
            type="text"
            className="input-field-filled w-full"
            {...resetForm.register('code', { required: true, minLength: 6, maxLength: 6 })}
          />

          <label className="text-label-md font-semibold">{t('auth.newPassword')}</label>
          <input
            type="password"
            className="input-field-filled w-full"
            {...resetForm.register('newPassword', { required: true })}
          />

          <label className="text-label-md font-semibold">{t('auth.confirmPassword')}</label>
          <input
            type="password"
            className="input-field-filled w-full"
            {...resetForm.register('confirmPassword', { required: true })}
          />

          <button type="submit" disabled={resetting} className="btn-action w-full justify-center">
            {resetting ? <Loader2 size={16} className="animate-spin" /> : t('auth.resetPassword')}
          </button>
        </form>

        <p className="text-body-md text-on-surface-variant text-center">
          <Link href="/login" className="text-sapphire hover:underline">{t('auth.login')}</Link>
        </p>
      </div>
    </div>
  );
}
