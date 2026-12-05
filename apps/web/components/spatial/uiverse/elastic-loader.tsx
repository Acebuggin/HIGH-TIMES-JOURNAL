/* From Uiverse.io by alexruix - https://uiverse.io/alexruix/big-octopus-60 */
/* MIT License, Copyright (c) alexruix (Alex Ruiz) */

import { cn } from '@/lib/utils';
import './uiverse.css';

export type ElasticLoaderSize = 'sm' | 'md';

export interface ElasticLoaderProps {
  label?: string;
  active?: boolean;
  size?: ElasticLoaderSize;
  className?: string;
}

/**
 * Elastic bar-wave status indicator that respects active state and reduced motion.
 */
export function ElasticLoader({
  label = 'Loading',
  active = true,
  size = 'md',
  className,
}: ElasticLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        'htt-uv-loader',
        size === 'sm' ? 'htt-uv-loader--sm' : 'htt-uv-loader--md',
        active ? 'htt-uv-loader--active' : 'htt-uv-loader--static',
        className
      )}
    >
      <span className="htt-uv-loader-bars" aria-hidden="true">
        <span className="htt-uv-loader-bar" />
        <span className="htt-uv-loader-bar" />
        <span className="htt-uv-loader-bar" />
        <span className="htt-uv-loader-bar" />
      </span>
      {label ? <span className="htt-uv-loader-label">{label}</span> : null}
    </div>
  );
}
