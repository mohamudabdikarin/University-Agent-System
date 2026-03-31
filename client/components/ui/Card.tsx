'use client';
import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'elevated' | 'surface';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hover?: boolean;
  onClick?: () => void;
}

const VARIANT_CLASS = {
  default: 'card',
  elevated: 'card-elevated',
  surface: 'card-surface',
};

const PADDING_CLASS = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6 sm:p-8',
};

export default function Card({
  children,
  className = '',
  variant = 'default',
  padding = 'md',
  hover = false,
  onClick,
}: CardProps) {
  return (
    <div
      className={`
        ${VARIANT_CLASS[variant]}
        ${PADDING_CLASS[padding]}
        ${hover ? 'hover:shadow-ambient cursor-pointer transition-shadow duration-200' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

// ─── Sub-components for structured Card layouts ──────────────────
export function CardHeader({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`px-5 py-4 border-b border-outline-variant/10 ${className}`}>
      {children}
    </div>
  );
}

export function CardBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function CardFooter({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`px-5 py-4 border-t border-outline-variant/10 ${className}`}>
      {children}
    </div>
  );
}
