'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { login } from '@/store/authSlice';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Building2, ArrowRight, Eye, EyeOff, Loader2, Mail, Lock } from 'lucide-react';
import LanguageToggle from '@/components/ui/LanguageToggle';
import Link from 'next/link';
import toast from 'react-hot-toast';
import type { Metadata } from 'next';
import { motion } from 'framer-motion';
import { useEffect } from 'react';

interface LoginForm { email: string; password: string; }

export default function LoginPage() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { isLoading, error } = useAppSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>();

  if (!hasMounted) return null;

  const onSubmit = async (data: LoginForm) => {
    // Trim whitespace from inputs
    const trimmedData = {
      email: data.email.trim(),
      password: data.password.trim(),
    };

    const result = await dispatch(login(trimmedData));
    if (login.fulfilled.match(result)) {
      toast.success(`${t('auth.welcomeBack')}!`);
      router.replace('/dashboard');
    } else {
      toast.error(result.payload as string || t('common.error'));
    }
  };

  return (
    <div className="min-h-screen flex bg-ghost-white">
      {/* ── Left Panel: Brand ─────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="hidden lg:flex flex-col w-[45%] shrink-0 p-12 relative overflow-hidden"
        style={{
          background: 'linear-gradient(160deg, #0F172A 0%, #00174B 60%, #0F172A 100%)',
        }}
      >
        {/* Background hexagonal pattern */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />

        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="flex items-center gap-3 mb-auto"
        >
          <div className="w-10 h-10 rounded-card bg-gradient-sapphire flex items-center justify-center">
            <Building2 size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-base tracking-tight">UAMS</p>
            <p className="text-[10px] text-inverse-primary/50 uppercase tracking-widest font-semibold">
              {t('auth.brandTagline')}
            </p>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="mb-auto"
        >
          <h1 className="text-display-md text-white mb-6 leading-tight">
            {t('auth.heroTitleLine1')}<br />
            <span className="text-inverse-primary">{t('auth.heroTitleLine2')}</span>
          </h1>
          <p className="text-base text-inverse-primary/60 leading-relaxed max-w-sm">
            {t('auth.heroDescription')}
          </p>
        </motion.div>

        {/* Stats strip */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6 }}
          className="grid grid-cols-3 gap-4 mt-12"
        >
          {[
            { label: t('auth.statAgentNetwork'), value: '200+' },
            { label: t('auth.statCountries'), value: '45' },
            { label: t('auth.statStudentsEnrolled'), value: '12K+' },
          ].map(({ label, value }, idx) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.7 + idx * 0.1, duration: 0.4 }}
              className="p-3 rounded-card"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <p className="text-2xl font-bold text-white tracking-tight">{value}</p>
              <p className="text-[11px] text-inverse-primary/50 mt-0.5">{label}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>

      {/* ── Right Panel: Login Form ────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-16">
        {/* Top bar */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md flex justify-between items-center mb-12"
        >
          <div className="lg:hidden flex items-center gap-2">
            <Building2 size={20} className="text-oxford-blue" />
            <span className="font-bold text-oxford-blue text-sm">UAMS</span>
          </div>
          <div className="ml-auto">
            <LanguageToggle />
          </div>
        </motion.div>

        {/* Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="w-full max-w-md"
        >
          <div className="mb-10">
            <h2 className="text-headline-md text-on-surface mb-1">{t('auth.welcomeBack')}</h2>
            <p className="text-body-md text-on-surface-variant">{t('auth.signInSubtitle')}</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                {t('auth.email')}
              </label>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-white border border-outline-variant/30 shrink-0">
                  <Mail size={18} className="text-sapphire" />
                </div>
                <input
                  id="email"
                  type="email"
                  placeholder=""
                  className={`input-field ${errors.email ? 'error' : ''}`}
                  {...register('email', {
                    required: t('common.required'),
                      pattern: { value: /^\S+@\S+\.\S+$/, message: t('common.error') },
                      validate: (value) => value.trim().length > 0 || t('common.required'),
                  })}
                />
              </div>
              {errors.email && (
                <p className="text-label-md text-red-500 mt-1">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                {t('auth.password')}
              </label>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-white border border-outline-variant/30 shrink-0">
                  <Lock size={18} className="text-sapphire" />
                </div>
                <div className="relative flex-1">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder=""
                    className={`input-field ${errors.password ? 'error' : ''}`}
                    {...register('password', {
                      required: t('common.required'),
                      validate: (value) => value.trim().length > 0 || t('common.required'),
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant/40 hover:text-on-surface transition-colors p-0.5 rounded"
                    aria-label={t('auth.togglePasswordVisibility')}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              {errors.password && (
                <p className="text-label-md text-red-500 mt-1">{errors.password.message}</p>
              )}
              <div className="text-right pt-1">
                <Link href="/forgot-password" className="text-label-md text-sapphire hover:underline">
                  {t('auth.forgotPassword')}
                </Link>
              </div>
            </div>

            {/* Server error */}
            {error && (
              <div className="p-3 rounded-card bg-red-50 border border-red-100 flex items-start gap-2.5">
                <span className="text-red-500 mt-0.5 shrink-0">⚠</span>
                <p className="text-label-md text-red-700">{error}</p>
              </div>
            )}

            {/* Submit */}
            <div className="pt-2">
              <motion.button
                type="submit"
                disabled={isLoading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn-action w-full h-12 text-base"
              >
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    {t('auth.login')}
                    <ArrowRight size={18} />
                  </>
                )}
              </motion.button>
            </div>
          </form>

          {/* Register link */}
          <p className="text-center text-body-md text-on-surface-variant mt-8">
            {t('auth.noAccount')}{' '}
            <Link href="/register" className="text-sapphire font-semibold hover:underline">
              {t('agents.register')}
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
