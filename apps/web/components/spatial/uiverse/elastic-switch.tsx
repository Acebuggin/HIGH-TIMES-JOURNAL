/* From Uiverse.io by Galahhad - https://uiverse.io/Galahhad/happy-warthog-87 */
/* MIT License, Copyright (c) Galahhad (Galahad) */

'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';
import './uiverse.css';

export interface ElasticSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
  id?: string;
  className?: string;
}

/**
 * Accessible toggle switch with elastic thumb stretch and recessed track shadow.
 */
export function ElasticSwitch({
  checked,
  onCheckedChange,
  disabled = false,
  label,
  id,
  className,
}: ElasticSwitchProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'htt-uv-switch',
        disabled && 'htt-uv-switch--disabled',
        className
      )}
    >
      <input
        id={inputId}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="htt-uv-switch-input"
      />
      <span className="htt-uv-switch-track" aria-hidden="true">
        <span className="htt-uv-switch-thumb" />
      </span>
      <span className="htt-uv-switch-label">{label}</span>
    </label>
  );
}
