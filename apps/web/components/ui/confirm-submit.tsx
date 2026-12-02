'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';

/**
 * Two-step destructive submit. The first click only arms the control; the
 * server action runs only after the customer explicitly confirms the second
 * step. This is intentionally inline so it remains keyboard and screen-reader
 * accessible without a custom modal implementation.
 */
export function ConfirmSubmitButton({
  children,
  confirmText = 'Delete permanently',
  confirmLabel = 'Confirm deletion',
  description,
  disabled,
  ariaLabel,
  compact = false,
  className,
}: {
  children: ReactNode;
  confirmText?: string;
  confirmLabel?: string;
  description?: string;
  disabled?: boolean;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={disabled}
        aria-label={ariaLabel}
        className={className}
        onClick={() => setArmed(true)}
      >
        {children}
      </Button>
    );
  }

  if (compact) {
    return (
      <span className="inline-flex items-center justify-end gap-1" role="group" aria-label={confirmLabel}>
        <Button type="button" variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => setArmed(false)}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger"
          size="sm"
          className="h-7 px-1.5"
          aria-label={confirmLabel}
          title={description}
        >
          {confirmText}
        </Button>
      </span>
    );
  }

  return (
    <div className="rounded-md border border-[color:var(--color-loss)]/30 bg-[color:var(--color-loss)]/[0.06] p-2">
      {description ? (
        <p role="alert" className="text-[10.5px] leading-relaxed text-[color:var(--color-muted)]">
          {description}
        </p>
      ) : null}
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="secondary" size="sm" className="flex-1" onClick={() => setArmed(false)}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" size="sm" className="flex-1" aria-label={confirmLabel}>
          {confirmText}
        </Button>
      </div>
    </div>
  );
}
