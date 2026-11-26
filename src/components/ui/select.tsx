import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  options: SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  compact?: boolean;
}

/**
 * Styled native select. Native popups keep full keyboard behaviour and perform
 * reliably in Electron on Windows and macOS, while the trigger matches the
 * customized shadcn control language used across HTT.
 */
export function Select({
  options,
  value,
  onValueChange,
  placeholder,
  className,
  compact,
  disabled,
  ...props
}: SelectProps) {
  return (
    <div className={cn('relative', className)}>
      <select
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        disabled={disabled}
        className={cn(
          'input appearance-none pr-9 cursor-pointer',
          compact &&
            'h-8 rounded-[7px] border-line bg-transparent pl-2.5 text-[12px] hover:border-[#3A4354]',
          disabled && 'cursor-not-allowed opacity-50'
        )}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled} className="bg-[#131722]">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className={cn(
          'pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint',
          compact && 'right-2 h-3 w-3'
        )}
      />
    </div>
  );
}
