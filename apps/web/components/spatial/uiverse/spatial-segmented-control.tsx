/* Adapted from Uiverse.io cir-tabs by uiverse-astronaut - https://uiverse.io/@uiverse-astronaut (MIT License) */

'use client';

import { useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import './uiverse.css';

export interface SpatialSegmentedOption {
  value: string;
  label: string;
}

export interface SpatialSegmentedControlProps {
  options: SpatialSegmentedOption[];
  value: string;
  onValueChange: (value: string) => void;
  ariaLabel: string;
  name?: string;
  className?: string;
}

/**
 * Accessible pill segmented control using roving radiogroup semantics.
 */
export function SpatialSegmentedControl({
  options,
  value,
  onValueChange,
  ariaLabel,
  name,
  className,
}: SpatialSegmentedControlProps) {
  const baseId = useId();
  const groupName = name ?? baseId;
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (index: number, key: string) => {
    if (options.length === 0) return;

    let nextIndex: number | null = null;
    if (key === 'ArrowRight' || key === 'ArrowDown') {
      nextIndex = (index + 1) % options.length;
    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (key === 'Home') {
      nextIndex = 0;
    } else if (key === 'End') {
      nextIndex = options.length - 1;
    }

    if (nextIndex === null) return;
    const nextOption = options[nextIndex];
    if (!nextOption) return;
    onValueChange(nextOption.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-group-name={groupName}
      className={cn('htt-uv-seg', className)}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        const optionId = `${baseId}-option-${index}`;

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            id={optionId}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected || (index === 0 && !options.some((item) => item.value === value)) ? 0 : -1}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'ArrowRight' ||
                event.key === 'ArrowDown' ||
                event.key === 'ArrowLeft' ||
                event.key === 'ArrowUp' ||
                event.key === 'Home' ||
                event.key === 'End'
              ) {
                event.preventDefault();
                handleKeyDown(index, event.key);
              }
            }}
            className={cn('htt-uv-seg-item', isSelected && 'htt-uv-seg-item--active')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
