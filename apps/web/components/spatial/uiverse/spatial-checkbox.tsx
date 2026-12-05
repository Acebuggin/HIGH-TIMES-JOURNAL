/* Adapted from Uiverse.io cir-checks by uiverse-astronaut - https://uiverse.io/@uiverse-astronaut (MIT License) */

'use client';

import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import './uiverse.css';

export type SpatialCheckboxState = boolean | 'indeterminate';

export interface SpatialCheckboxProps {
  checked: SpatialCheckboxState;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
  id?: string;
  className?: string;
}

/**
 * Compact rounded-square checkbox with animated SVG checkmark and indeterminate support.
 */
export function SpatialCheckbox({
  checked,
  onCheckedChange,
  disabled = false,
  label,
  id,
  className,
}: SpatialCheckboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const isIndeterminate = checked === 'indeterminate';
  const isChecked = checked === true;

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'htt-uv-check',
        isChecked && 'htt-uv-check--checked',
        isIndeterminate && 'htt-uv-check--indeterminate',
        disabled && 'htt-uv-check--disabled',
        className
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="checkbox"
        checked={isChecked}
        aria-checked={isIndeterminate ? 'mixed' : isChecked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="htt-uv-check-input"
      />
      <span className="htt-uv-check-box" aria-hidden="true">
        {isIndeterminate ? (
          <span className="htt-uv-check-indeterminate" />
        ) : (
          <svg viewBox="0 0 16 16" className="htt-uv-check-svg">
            <path d="M3.5 8.5L6.5 11.5L12.5 4.5" className="htt-uv-check-path" />
          </svg>
        )}
      </span>
      <span className="htt-uv-check-label">{label}</span>
    </label>
  );
}
