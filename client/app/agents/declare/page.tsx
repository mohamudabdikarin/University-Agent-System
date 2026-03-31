'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { ChevronLeft, Upload, User, Loader2, CheckCircle } from 'lucide-react';
import Link from 'next/link';

interface DeclarationForm {
  fullName: string;
  email: string;
  phone: string;
  identityNumber: string;
  roleDescription: string;
  country: string;
  city: string;
}

export default function DeclareSubAgentPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [idDoc, setIdDoc] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<DeclarationForm>();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    onDrop: ([file]) => { if (file) setIdDoc(file); },
  });

  const onSubmit = async (data: DeclarationForm) => {
    setSubmitting(true);
    try {
      if (!idDoc) {
        toast.error('Identity document is required.');
        return;
      }
      const formData = new FormData();
      Object.entries(data).forEach(([k, v]) => formData.append(k, v));
      formData.append('idDoc', idDoc, idDoc.name);

      await api.post('/agents/sub/declare', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Sub-Agent declared successfully. Pending Admin approval.');
      router.push('/agents/sub');
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Declaration failed.'
          : 'Declaration failed.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Back */}
        <div className="flex items-center gap-3">
          <Link href="/agents" className="btn-ghost p-2"><ChevronLeft size={18} /></Link>
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-0.5">
              {t('agents.subAgentTitle')}
            </p>
            <h1 className="text-headline-md">{t('agents.declarationForm')}</h1>
          </div>
        </div>

        {/* Info card */}
        <div className="p-4 bg-sapphire-100 rounded-card border border-sapphire/10">
          <p className="text-label-md text-sapphire font-semibold mb-1">Declaration Protocol</p>
          <p className="text-body-md text-sapphire/80">{t('agents.declarationSubtitle')}. The sub-agent will receive login credentials via email once approved by the admin.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card p-8 space-y-6">
          {/* Personal Info */}
          <div>
            <p className="text-title-md mb-5 flex items-center gap-2">
              <User size={16} /> {t('common.name')} & Contact
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                { name: 'fullName', label: t('agents.fullName'), required: true },
                { name: 'email', label: t('common.email'), type: 'email', required: true },
                { name: 'phone', label: t('agents.phone') },
                  { name: 'identityNumber', label: 'Identity / Passport No.', required: true },
                  { name: 'roleDescription', label: 'Role Description' },
                { name: 'country', label: t('agents.country'), required: true },
                { name: 'city', label: 'City' },
              ].map(({ name, label, type, required }) => (
                <div key={name} className="space-y-1.5">
                  <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                    {label} {required && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type={type || 'text'}
                    placeholder={label}
                    className="input-field-filled"
                    {...register(name as keyof DeclarationForm, required ? { required: t('common.required') } : {})}
                  />
                  {errors[name as keyof DeclarationForm] && (
                    <p className="text-label-md text-red-500">{errors[name as keyof DeclarationForm]?.message}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ID Document */}
          <div>
            <p className="text-title-md mb-4 flex items-center gap-2">
              <Upload size={16} /> {t('agents.idDocument')}
            </p>
            <div {...getRootProps()} className={`dropzone ${isDragActive ? 'drag-over' : ''}`}>
              <input {...getInputProps()} />
              {idDoc ? (
                <div className="flex items-center gap-3">
                  <CheckCircle size={20} className="text-emerald-500" />
                  <span className="text-body-md font-medium">{idDoc.name}</span>
                </div>
              ) : (
                <>
                  <Upload size={28} className="text-sapphire/50" />
                  <p className="text-body-md text-on-surface">{t('common.dragDrop')}</p>
                  <p className="text-label-md text-on-surface-variant">{t('common.fileTypes')}</p>
                </>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={submitting} className="btn-action px-8">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
              {t('agents.declare')}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
