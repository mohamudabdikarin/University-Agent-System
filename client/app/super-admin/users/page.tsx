'use client';
import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import AppShell from '@/components/layout/AppShell';
import api from '@/lib/api';
import { useAppSelector } from '@/hooks/useRedux';
import toast from 'react-hot-toast';
import {
  UserCog, Plus, CheckCircle, XCircle, Trash2, Pencil,
  Loader2, ShieldAlert, Mail, Lock, X,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

interface AdminUser {
  _id: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface CreateForm { email: string; password: string; role: string; }
interface EditForm { email: string; role: string; }

const ROLE_LABELS: Record<string, { labelKey: string; color: string }> = {
  superAdmin:      { labelKey: 'superAdmin.superAdmin',        color: 'bg-gradient-champagne text-white' },
  universityAdmin: { labelKey: 'dashboard.adminRole',          color: 'bg-gradient-sapphire text-white' },
  financeStaff:    { labelKey: 'nav.finance',                  color: 'bg-emerald-100 text-emerald-700' },
};

export default function SuperAdminUsersPage() {
  const { t } = useTranslation();
  const { user: currentUser } = useAppSelector((state) => state.auth);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateForm>({
    defaultValues: { role: 'universityAdmin' },
  });
  const { register: registerEdit, handleSubmit: handleSubmitEdit, reset: resetEdit, formState: { errors: editErrors } } = useForm<EditForm>({
    defaultValues: { role: 'universityAdmin' },
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/super-admin/users');
      setUsers(data.data);
    } catch { toast.error(t('superAdmin.failedLoadUsers')); }
    finally { setLoading(false); }
  }, [t]);

  useEffect(() => { 
    if (currentUser) {
      fetchUsers(); 
    }
  }, [fetchUsers, currentUser]);

  const handleCreate = async (formData: CreateForm) => {
    setCreating(true);
    try {
      await api.post('/super-admin/users', formData);
      toast.success(t('superAdmin.accountCreated', { role: t(ROLE_LABELS[formData.role]?.labelKey || formData.role) }));
      reset();
      setShowModal(false);
      fetchUsers();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('superAdmin.creationFailed')
          : t('superAdmin.creationFailed');
      toast.error(message);
    } finally { setCreating(false); }
  };

  const handleToggleStatus = async (user: AdminUser) => {
    setActionId(user._id);
    try {
      await api.patch(`/super-admin/users/${user._id}/status`, { isActive: !user.isActive });
      toast.success(user.isActive ? t('superAdmin.userSuspended') : t('superAdmin.userActivated'));
      fetchUsers();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('superAdmin.actionFailed')
          : t('superAdmin.actionFailed');
      toast.error(message);
    } finally { setActionId(null); }
  };

  const handleDelete = async (user: AdminUser) => {
    if (!window.confirm(t('superAdmin.deleteConfirm', { email: user.email }))) return;
    setActionId(user._id);
    try {
      await api.delete(`/super-admin/users/${user._id}`);
      toast.success(t('superAdmin.userDeleted'));
      fetchUsers();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('superAdmin.deletionFailed')
          : t('superAdmin.deletionFailed');
      toast.error(message);
    } finally { setActionId(null); }
  };

  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    resetEdit({ email: user.email, role: user.role });
    setShowEditModal(true);
  };

  const handleEdit = async (formData: EditForm) => {
    if (!editingUser) return;
    setUpdating(true);
    try {
      await api.patch(`/super-admin/users/${editingUser._id}`, formData);
      toast.success(t('superAdmin.userUpdated'));
      setShowEditModal(false);
      setEditingUser(null);
      fetchUsers();
    } catch (err: unknown) {
      const message: string =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || t('superAdmin.actionFailed')
          : t('superAdmin.actionFailed');
      toast.error(message);
    } finally { setUpdating(false); }
  };

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <ShieldAlert size={12} className="text-champagne" /> {t('superAdmin.superAdmin')}
            </p>
            <h1 className="text-headline-md flex items-center gap-2">
              <UserCog size={22} /> {t('superAdmin.titleUsers')}
            </h1>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-action w-full sm:w-auto justify-center">
            <Plus size={16} /> {t('superAdmin.createAdminUser')}
          </button>
        </div>

        {/* Privilege hierarchy info strip */}
        <div className="p-4 rounded-card flex flex-wrap gap-4"
             style={{ background: 'linear-gradient(135deg, rgba(15,23,42,0.04), rgba(37,99,235,0.04))', border: '1px solid rgba(198,198,205,0.15)' }}>
          <p className="text-label-md text-on-surface-variant w-full">{t('superAdmin.privilegeHierarchy')}</p>
          {[
            { role: 'superAdmin',      label: `⚡ ${t('superAdmin.superAdmin')}`,       desc: t('superAdmin.superAdminDesc') },
            { role: 'universityAdmin', label: `🏛 ${t('dashboard.adminRole')}`, desc: t('superAdmin.universityAdminDesc') },
            { role: 'financeStaff',    label: `💼 ${t('nav.finance')}`,    desc: t('superAdmin.financeStaffDesc') },
          ].map(({ role, label, desc }) => (
            <div key={role} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className={`text-label-sm px-2.5 py-1 rounded-pill font-bold ${ROLE_LABELS[role]?.color}`}>{label}</span>
              <span className="text-label-md text-on-surface-variant">{desc}</span>
            </div>
          ))}
        </div>

        <div className="card p-4 space-y-3 md:hidden">
          {loading ? (
            [...Array(4)].map((_, i) => (
              <div key={i} className="p-4 rounded-card border border-outline-variant/20 bg-surface-lowest space-y-3">
                <div className="skeleton h-4 w-40 rounded" />
                <div className="skeleton h-3 w-24 rounded" />
                <div className="skeleton h-8 w-full rounded" />
              </div>
            ))
          ) : users.map((u) => (
            <div key={u._id} className="p-4 rounded-card border border-outline-variant/20 bg-surface-lowest space-y-3">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-label-sm font-bold shrink-0 ${
                  u.role === 'superAdmin' ? 'bg-gradient-champagne' : 'bg-gradient-sapphire'
                }`}>
                  {u.email.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-on-surface truncate">{u.email}</p>
                  <p className="text-label-md text-on-surface-variant">
                    {u.lastLogin ? formatDistanceToNow(new Date(u.lastLogin), { addSuffix: true }) : t('superAdmin.never')}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className={`text-label-sm px-2.5 py-0.5 rounded-pill font-bold ${ROLE_LABELS[u.role]?.color || 'bg-surface-low text-on-surface'}`}>
                  {t(ROLE_LABELS[u.role]?.labelKey || u.role)}
                </span>
                <span className={`status-badge ${u.isActive ? 'active' : 'suspended'}`}>
                  {u.isActive ? t('superAdmin.statusActive') : t('superAdmin.statusSuspended')}
                </span>
              </div>
              {u.role !== 'superAdmin' && (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => openEditModal(u)}
                    disabled={actionId === u._id}
                    className="btn-ghost py-2 px-2 text-xs font-semibold text-sapphire"
                    title={t('common.edit')}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => handleToggleStatus(u)}
                    disabled={actionId === u._id}
                    className={`btn-ghost py-2 px-2 text-xs font-semibold ${u.isActive ? 'text-yellow-700' : 'text-emerald-700'}`}
                    title={u.isActive ? t('superAdmin.suspend') : t('superAdmin.activate')}
                  >
                    {actionId === u._id ? <Loader2 size={12} className="animate-spin" /> : u.isActive ? <XCircle size={14} /> : <CheckCircle size={14} />}
                  </button>
                  <button
                    onClick={() => handleDelete(u)}
                    disabled={actionId === u._id}
                    className="btn-ghost py-2 px-2 text-xs font-semibold text-red-600 hover:text-red-700"
                    title={t('superAdmin.deletePermanently')}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Users Table */}
        <div className="card overflow-hidden hidden md:block">
          <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('superAdmin.email')}</th>
                <th>{t('superAdmin.role')}</th>
                <th>{t('agents.status')}</th>
                <th>{t('superAdmin.time')}</th>
                <th>{t('common.createdAt')}</th>
                <th>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i}>{[...Array(6)].map((_, j) => <td key={j}><div className="skeleton h-4 w-24 rounded" /></td>)}</tr>
                ))
              ) : users.map((u) => (
                <tr key={u._id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-label-sm font-bold shrink-0 ${
                        u.role === 'superAdmin' ? 'bg-gradient-champagne' : 'bg-gradient-sapphire'
                      }`}>
                        {u.email.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium">{u.email}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`text-label-sm px-2.5 py-0.5 rounded-pill font-bold ${ROLE_LABELS[u.role]?.color || 'bg-surface-low text-on-surface'}`}>
                      {t(ROLE_LABELS[u.role]?.labelKey || u.role)}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${u.isActive ? 'active' : 'suspended'}`}>
                      {u.isActive ? t('superAdmin.statusActive') : t('superAdmin.statusSuspended')}
                    </span>
                  </td>
                  <td className="text-on-surface-variant">
                    {u.lastLogin ? formatDistanceToNow(new Date(u.lastLogin), { addSuffix: true }) : t('superAdmin.never')}
                  </td>
                  <td className="text-on-surface-variant">
                    {format(new Date(u.createdAt), 'dd MMM yyyy')}
                  </td>
                  <td>
                    {u.role !== 'superAdmin' && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(u)}
                          disabled={actionId === u._id}
                          className="btn-ghost py-1 px-2 text-xs font-semibold text-sapphire"
                          title={t('common.edit')}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          disabled={actionId === u._id}
                          className={`btn-ghost py-1 px-2 text-xs font-semibold ${u.isActive ? 'text-yellow-700' : 'text-emerald-700'}`}
                          title={u.isActive ? t('superAdmin.suspend') : t('superAdmin.activate')}
                        >
                          {actionId === u._id ? <Loader2 size={12} className="animate-spin" /> : u.isActive ? <XCircle size={14} /> : <CheckCircle size={14} />}
                          {u.isActive ? t('superAdmin.suspend') : t('superAdmin.activate')}
                        </button>
                        <button
                          onClick={() => handleDelete(u)}
                          disabled={actionId === u._id}
                          className="btn-ghost py-1 px-2 text-xs font-semibold text-red-600 hover:text-red-700"
                          title={t('superAdmin.deletePermanently')}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-title-lg">{t('superAdmin.createAdminAccount')}</h3>
              <button onClick={() => setShowModal(false)} className="btn-ghost p-1.5">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit(handleCreate)} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                  {t('superAdmin.email')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input type="email" className="input-field-filled !pl-12"
                    placeholder="admin@university.edu"
                    {...register('email', { required: t('common.required'), pattern: { value: /^\S+@\S+\.\S+$/, message: t('auth.email') } })} />
                </div>
                {errors.email && <p className="text-label-md text-red-500">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                  {t('superAdmin.temporaryPassword')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input type="password" className="input-field-filled !pl-12"
                    placeholder="Min 8 characters"
                    {...register('password', { required: t('common.required'), minLength: { value: 8, message: 'Min 8 characters' } })} />
                </div>
                {errors.password && <p className="text-label-md text-red-500">{errors.password.message}</p>}
                <p className="text-label-sm text-on-surface-variant">{t('superAdmin.mustChangePassword')}</p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                  {t('superAdmin.role')} <span className="text-red-500">*</span>
                </label>
                <select className="input-field-filled cursor-pointer"
                  {...register('role', { required: t('common.required') })}>
                  <option value="universityAdmin">{t('dashboard.adminRole')}</option>
                  <option value="financeStaff">{t('nav.finance')}</option>
                </select>
                <p className="text-label-sm text-on-surface-variant">{t('superAdmin.roleHelp')}</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">
                  {t('superAdmin.cancel')}
                </button>
                <button type="submit" disabled={creating} className="btn-action flex-1">
                  {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  {t('superAdmin.createUser')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && editingUser && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-title-lg">{t('common.edit')}</h3>
              <button onClick={() => setShowEditModal(false)} className="btn-ghost p-1.5">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitEdit(handleEdit)} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                  {t('superAdmin.email')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    type="email"
                    className="input-field-filled !pl-12"
                    placeholder="admin@university.edu"
                    {...registerEdit('email', { required: t('common.required'), pattern: { value: /^\S+@\S+\.\S+$/, message: t('auth.email') } })}
                  />
                </div>
                {editErrors.email && <p className="text-label-md text-red-500">{editErrors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-label-md text-on-surface-variant uppercase tracking-wider">
                  {t('superAdmin.role')} <span className="text-red-500">*</span>
                </label>
                <select className="input-field-filled cursor-pointer" {...registerEdit('role', { required: t('common.required') })}>
                  <option value="universityAdmin">{t('dashboard.adminRole')}</option>
                  <option value="financeStaff">{t('nav.finance')}</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary flex-1">
                  {t('superAdmin.cancel')}
                </button>
                <button type="submit" disabled={updating} className="btn-action flex-1">
                  {updating ? <Loader2 size={15} className="animate-spin" /> : <Pencil size={15} />}
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
