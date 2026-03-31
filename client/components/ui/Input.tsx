'use client';
import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  variant?: 'outlined' | 'filled';
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightIcon, variant = 'outlined', className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const baseClass = variant === 'filled' ? 'input-field-filled' : 'input-field';
    const errorClass = error ? 'error' : '';

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-label-md text-on-surface-variant uppercase tracking-wider"
          >
            {label}
            {props.required && <span className="text-red-500 ml-0.5">*</span>}
          </label>
        )}

        <div className="relative">
          {leftIcon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`
              ${baseClass}
              ${errorClass}
              ${leftIcon ? 'pl-10' : ''}
              ${rightIcon ? 'pr-10' : ''}
              ${className}
            `}
            {...props}
          />
          {rightIcon && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
              {rightIcon}
            </span>
          )}
        </div>

        {error && <p className="text-label-md text-red-500">{error}</p>}
        {hint && !error && <p className="text-label-md text-on-surface-variant">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;

// ─── Textarea variant ────────────────────────────────────────────
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  variant?: 'outlined' | 'filled';
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, variant = 'outlined', className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const baseClass = variant === 'filled' ? 'input-field-filled' : 'input-field';

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-label-md text-on-surface-variant uppercase tracking-wider"
          >
            {label}
            {props.required && <span className="text-red-500 ml-0.5">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={`${baseClass} resize-none ${error ? 'error' : ''} ${className}`}
          {...props}
        />
        {error && <p className="text-label-md text-red-500">{error}</p>}
        {hint && !error && <p className="text-label-md text-on-surface-variant">{hint}</p>}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
