/* From Uiverse.io by absoluteSTrange - https://uiverse.io/absoluteSTrange/cowardly-sloth-96 */
/* MIT License, Copyright (c) absoluteSTrange */

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import './uiverse.css';

export type SpatialDepthCardElevation = 'sm' | 'md' | 'lg';

export interface SpatialDepthCardProps {
  className?: string;
  children: ReactNode;
  interactive?: boolean;
  elevation?: SpatialDepthCardElevation;
}

const ELEVATION_CLASSES: Record<SpatialDepthCardElevation, string> = {
  sm: 'htt-uv-card--elevation-sm',
  md: 'htt-uv-card--elevation-md',
  lg: 'htt-uv-card--elevation-lg',
};

/**
 * Dimensional glass card with layered elevation shadows and inset edge highlights.
 */
export function SpatialDepthCard({
  className,
  children,
  interactive = false,
  elevation = 'md',
}: SpatialDepthCardProps) {
  return (
    <div
      className={cn(
        'htt-uv-card',
        ELEVATION_CLASSES[elevation],
        interactive && 'htt-uv-card--interactive',
        className
      )}
    >
      {children}
    </div>
  );
}
