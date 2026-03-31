'use client';

type TierBadgeProps = {
  tier: 'gold' | 'silver' | 'bronze';
  size?: 'sm' | 'md';
};

const TIER_ICONS: Record<TierBadgeProps['tier'], string> = {
  gold: '★',
  silver: '◆',
  bronze: '●',
};

export function TierBadge({ tier, size = 'md' }: TierBadgeProps) {
  return (
    <span className={`tier-badge ${tier} ${size === 'sm' ? 'text-[10px] px-2' : ''}`}>
      <span style={{ fontSize: size === 'sm' ? '9px' : '11px' }}>{TIER_ICONS[tier]}</span>
      {tier}
    </span>
  );
}

// ─── Generic Badge ────────────────────────────────────────────────
type BadgeVariant = 'default' | 'sapphire' | 'champagne' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
}

const BADGE_VARIANT: Record<BadgeVariant, string> = {
  default: 'bg-surface-low text-on-surface-variant',
  sapphire: 'bg-blue-50 text-blue-700',
  champagne: 'bg-champagne-100 text-amber-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-yellow-50 text-yellow-700',
  danger: 'bg-red-50 text-red-700',
  neutral: 'bg-gray-100 text-gray-600',
};

export default function Badge({ children, variant = 'default', size = 'md', className = '' }: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1 rounded-pill font-semibold uppercase tracking-wider
        ${size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'}
        ${BADGE_VARIANT[variant]}
        ${className}
      `}
    >
      {children}
    </span>
  );
}
