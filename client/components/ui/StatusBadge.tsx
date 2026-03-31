'use client';

type StatusKey =
  | 'pending'
  | 'pendingApproval'
  | 'active'
  | 'suspended'
  | 'rejected'
  | 'terminated'
  | 'submitted'
  | 'review'
  | 'offer'
  | 'enrolled'
  | 'paid'
  | 'cancelled';

interface StatusBadgeProps {
  status: StatusKey | string;
  label?: string;
  size?: 'sm' | 'md';
}

const DOT_COLORS: Record<string, string> = {
  pending: '#d97706',
  pendingApproval: '#d97706',
  active: '#16a34a',
  suspended: '#dc2626',
  terminated: '#7c3aed',
  rejected: '#6b7280',
  submitted: '#2563eb',
  review: '#4f46e5',
  offer: '#7c3aed',
  enrolled: '#16a34a',
  paid: '#16a34a',
  cancelled: '#6b7280',
};

const STATUS_LABELS: Record<string, string> = {
  pendingApproval: 'Pending',
};

export default function StatusBadge({ status, label, size = 'md' }: StatusBadgeProps) {
  const displayStatus = status === 'pendingApproval' ? 'pending' : status;
  const displayLabel = label || STATUS_LABELS[status] || status;
  const dotColor = DOT_COLORS[status] || '#6b7280';

  return (
    <span
      className={`status-badge ${displayStatus} ${size === 'sm' ? 'text-[9px] px-1.5' : ''}`}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      {displayLabel}
    </span>
  );
}
