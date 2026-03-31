'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import {
  User, BookOpen, GraduationCap, CheckCircle, Upload,
  ArrowRight, ArrowLeft, Loader2, X, FileText,
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';

const STEPS = ['student', 'documents', 'program'] as const;

interface StudentData {
  fullName: string;
  passportNumber: string;
  dateOfBirth: string;
  nationality: string;
  phone: string;
  email: string;
  address: string;
}

interface ProgramData {
  programName: string;
  programCode: string;
  intakeSemester: string;
  intakeDate: string;
}

const STEP_ICONS = [User, BookOpen, GraduationCap];

export default function NewApplicationPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [studentData, setStudentData] = useState<StudentData | null>(null);
  const [transcripts, setTranscripts] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1: Student form
  const step1Form = useForm<StudentData>();
  // Step 3: Program form
  const step3Form = useForm<ProgramData>();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxSize: 10 * 1024 * 1024,
    maxFiles: 5,
    onDrop: (accepted, rejected) => {
      if (rejected.length > 0) {
        toast.error('Some files were rejected. Max 10MB each (PDF, JPG, PNG).');
      }
      setTranscripts((prev) => [...prev, ...accepted].slice(0, 5));
    },
  });

  const removeTranscript = (index: number) => {
    setTranscripts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStep1 = step1Form.handleSubmit((data) => {
    setStudentData(data);
    setCurrentStep(1);
  });

  const handleStep2Next = () => {
    if (transcripts.length === 0) {
      toast.error('Please upload at least one academic transcript.');
      return;
    }
    setCurrentStep(2);
  };

  const handleSubmit = step3Form.handleSubmit(async (programDataValues) => {
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('student', JSON.stringify(studentData));
      formData.append('programName', programDataValues.programName);
      formData.append('programCode', programDataValues.programCode);
      formData.append('intakeSemester', programDataValues.intakeSemester);
      formData.append('intakeDate', programDataValues.intakeDate);

      transcripts.forEach((file) => {
        formData.append('transcripts', file, file.name);
      });

      const { data } = await api.post('/applications', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(`Application submitted! Ref: ${data.data.referenceNumber}`);
      router.push('/applications');
    } catch (err: unknown) {
      const msg: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Application submission failed.'
          : 'Application submission failed.';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  });

  const StepIndicator = () => (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((step, idx) => {
        const Icon = STEP_ICONS[idx];
        const isCompleted = idx < currentStep;
        const isActive = idx === currentStep;
        return (
          <div key={step} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className={`step-dot ${isCompleted ? 'completed' : isActive ? 'active' : 'inactive'}`}>
                {isCompleted ? <CheckCircle size={16} /> : <Icon size={14} />}
              </div>
              <p className={`text-label-sm uppercase tracking-wider hidden md:block ${
                isActive ? 'text-sapphire font-bold' : isCompleted ? 'text-emerald-600' : 'text-on-surface-variant'
              }`}>
                {t(`applications.wizard.step${idx + 1}`)}
              </p>
            </div>
            {idx < STEPS.length - 1 && (
              <div className={`step-line mx-2 mb-5 ${idx < currentStep ? 'completed' : 'inactive'}`} />
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        {/* Page header */}
        <div className="mb-8">
          <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1.5">
            {t('applications.title')}
          </p>
          <h1 className="text-headline-md">{t('applications.new')}</h1>
        </div>

        <div className="card p-8">
          <StepIndicator />

          {/* ── Step 1: Student Personal Data ─────────────────── */}
          {currentStep === 0 && (
            <form onSubmit={handleStep1} className="space-y-6 animate-fade-in">
              <h3 className="text-title-lg mb-6">{t('applications.wizard.step1')}</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { name: 'fullName', label: t('applications.student.fullName'), required: true },
                  { name: 'passportNumber', label: t('applications.student.passportNumber'), required: true },
                  { name: 'dateOfBirth', label: t('applications.student.dateOfBirth'), type: 'date', required: true },
                  { name: 'nationality', label: t('applications.student.nationality'), required: true },
                  { name: 'phone', label: t('applications.student.phone') },
                  { name: 'email', label: t('applications.student.email'), type: 'email' },
                ].map(({ name, label, type, required }) => (
                  <div key={name} className="space-y-1.5">
                    <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                      {label} {required && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type={type || 'text'}
                      placeholder={label}
                      className="input-field-filled"
                      {...step1Form.register(name as keyof StudentData, required ? { required: t('common.required') } : {})}
                    />
                    {step1Form.formState.errors[name as keyof StudentData] && (
                      <p className="text-label-md text-red-500">
                        {step1Form.formState.errors[name as keyof StudentData]?.message}
                      </p>
                    )}
                  </div>
                ))}

                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                    {t('applications.student.address')}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={t('applications.student.address')}
                    className="input-field-filled resize-none"
                    {...step1Form.register('address')}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button type="submit" className="btn-action">
                  {t('applications.wizard.next')} <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {/* ── Step 2: Academic Documents ─────────────────────── */}
          {currentStep === 1 && (
            <div className="animate-fade-in">
              <h3 className="text-title-lg mb-6">{t('applications.wizard.step2')}</h3>

              <div {...getRootProps()} className={`dropzone mb-6 ${isDragActive ? 'drag-over' : ''}`}>
                <input {...getInputProps()} />
                <Upload size={32} className="text-sapphire/50" />
                <div className="text-center">
                  <p className="text-body-md font-medium text-on-surface">{t('common.dragDrop')}</p>
                  <p className="text-label-md text-on-surface-variant mt-1">{t('common.fileTypes')}</p>
                </div>
                <button type="button" className="btn-secondary text-sm mt-2">
                  {t('common.upload')}
                </button>
              </div>

              {/* Uploaded files list */}
              {transcripts.length > 0 && (
                <div className="space-y-2 mb-6">
                  {transcripts.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 px-4 py-3 bg-surface-low rounded-card"
                    >
                      <FileText size={16} className="text-sapphire shrink-0" />
                      <span className="flex-1 text-body-md truncate">{file.name}</span>
                      <span className="text-label-md text-on-surface-variant shrink-0">
                        {(file.size / 1024 / 1024).toFixed(1)} MB
                      </span>
                      <button onClick={() => removeTranscript(idx)} className="text-on-surface-variant hover:text-red-500 transition-colors shrink-0">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setCurrentStep(0)} className="btn-secondary">
                  <ArrowLeft size={16} /> {t('applications.wizard.back')}
                </button>
                <button type="button" onClick={handleStep2Next} className="btn-action">
                  {t('applications.wizard.next')} <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* ── Step 3: Program Selection + Review ─────────────── */}
          {currentStep === 2 && (
            <form onSubmit={handleSubmit} className="animate-fade-in">
              <h3 className="text-title-lg mb-6">{t('applications.wizard.step3')}</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {[
                  { name: 'programName', label: t('applications.program.name'), required: true },
                  { name: 'programCode', label: t('applications.program.code') },
                  { name: 'intakeSemester', label: t('applications.program.intakeSemester'), placeholder: 'e.g. September 2025' },
                  { name: 'intakeDate', label: t('applications.program.intakeDate'), type: 'date' },
                ].map(({ name, label, type, required, placeholder }) => (
                  <div key={name} className="space-y-1.5">
                    <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                      {label} {required && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type={type || 'text'}
                      placeholder={placeholder || label}
                      className="input-field-filled"
                      {...step3Form.register(name as keyof ProgramData, required ? { required: t('common.required') } : {})}
                    />
                  </div>
                ))}
              </div>

              {/* Summary Review */}
              <div className="p-5 bg-surface-low rounded-card mb-6 space-y-3">
                <p className="text-label-md text-on-surface-variant uppercase tracking-widest font-bold">
                  {t('applications.wizard.review')}
                </p>
                {studentData && (
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                    <div>
                      <p className="text-label-sm text-on-surface-variant">{t('applications.student.fullName')}</p>
                      <p className="text-body-md font-semibold">{studentData.fullName}</p>
                    </div>
                    <div>
                      <p className="text-label-sm text-on-surface-variant">{t('applications.student.passportNumber')}</p>
                      <p className="text-body-md font-semibold font-mono">{studentData.passportNumber}</p>
                    </div>
                    <div>
                      <p className="text-label-sm text-on-surface-variant">{t('applications.student.nationality')}</p>
                      <p className="text-body-md font-semibold">{studentData.nationality}</p>
                    </div>
                    <div>
                      <p className="text-label-sm text-on-surface-variant">Transcripts</p>
                      <p className="text-body-md font-semibold">{transcripts.length} file(s)</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setCurrentStep(1)} className="btn-secondary">
                  <ArrowLeft size={16} /> {t('applications.wizard.back')}
                </button>
                <button type="submit" disabled={isSubmitting} className="btn-action">
                  {isSubmitting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <>
                      <CheckCircle size={16} />
                      {t('applications.wizard.submit')}
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
