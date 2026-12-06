import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-[color:var(--color-blue-500)] text-white hover:bg-[#1d4ed8] shadow-sm',
  secondary:
    'bg-[color:var(--color-panel)] text-[color:var(--color-ink)] border border-[color:var(--color-line)] backdrop-blur-md hover:bg-[color:var(--color-panel-hover)] hover:border-[color:var(--color-line-strong)]',
  ghost: 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)] hover:bg-[color:var(--color-line-soft)]',
  danger: 'bg-[color:var(--color-loss)]/12 text-[color:var(--color-loss)] border border-[color:var(--color-loss)]/30 hover:bg-[color:var(--color-loss)]/20',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-[11.5px] rounded-md gap-1.5',
  md: 'h-9 px-3.5 text-[12.5px] rounded-md gap-2',
  lg: 'h-10 px-4 text-[13px] rounded-md gap-2',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra?: string): string {
  return cn(
    'inline-flex items-center justify-center font-medium transition-colors focus-ring disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
    VARIANTS[variant],
    SIZES[size],
    extra
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  href,
  children,
  variant = 'primary',
  size = 'md',
  className,
  external,
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={href} className={buttonClass(variant, size, className)} rel="noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return <Tag className={cn('surface p-4 sm:p-5', className)}>{children}</Tag>;
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h3 className="text-[14px] font-semibold tracking-tight text-[color:var(--color-ink)]">{title}</h3>
        {subtitle ? <p className="mt-1 text-[12px] leading-relaxed text-[color:var(--color-muted)]">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'gain' | 'loss' | 'info' | 'warn';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-[color:var(--color-line-soft)] text-[color:var(--color-muted)] border-[color:var(--color-line)]',
    gain: 'bg-[color:var(--color-gain)]/12 text-[color:var(--color-gain)] border-[color:var(--color-gain)]/25',
    loss: 'bg-[color:var(--color-loss)]/12 text-[color:var(--color-loss)] border-[color:var(--color-loss)]/25',
    info: 'bg-[color:var(--color-blue-500)]/12 text-[color:var(--color-blue-300)] border-[color:var(--color-blue-500)]/25',
    warn: 'bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/25',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em]',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded-md border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] px-2.5 text-[13px] text-[color:var(--color-ink)] placeholder:text-[color:var(--color-muted-dim)]',
        'focus:border-[color:var(--color-blue-400)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-blue-400)]/20',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-md border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] px-2.5 py-2 text-[13px] text-[color:var(--color-ink)] placeholder:text-[color:var(--color-muted-dim)]',
        'focus:border-[color:var(--color-blue-400)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-blue-400)]/20',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-auto w-full rounded-md border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] px-2.5 py-2 text-[13px] leading-tight text-[color:var(--color-ink)]',
        'focus:border-[color:var(--color-blue-400)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-blue-400)]/20',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[11.5px] font-medium text-[color:var(--color-muted)]">
      {children}
      {hint ? <span className="ml-1 font-normal text-[color:var(--color-muted-dim)]">({hint})</span> : null}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} hint={hint}>
        {label}
      </Label>
      {children}
    </div>
  );
}

export function Metric({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: 'gain' | 'loss' | 'neutral';
}) {
  return (
    <div className="surface p-4">
      <p className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">{label}</p>
      <p
        className={cn(
          'mt-1.5 text-[22px] font-semibold tracking-tight tnum',
          tone === 'gain' && 'text-[color:var(--color-gain)]',
          tone === 'loss' && 'text-[color:var(--color-loss)]',
          (!tone || tone === 'neutral') && 'text-[color:var(--color-ink)]'
        )}
      >
        {value}
      </p>
      {note ? <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{note}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="surface flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? <div className="mb-3 text-[color:var(--color-blue-400)]">{icon}</div> : null}
      <h3 className="text-[15px] font-semibold text-[color:var(--color-ink)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success';
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    info: 'border-[color:var(--color-blue-500)]/30 bg-[color:var(--color-blue-500)]/[0.06] text-[color:var(--color-blue-300)]',
    warn: 'border-amber-500/30 bg-amber-500/[0.08] text-amber-700 dark:text-amber-200',
    danger: 'border-[color:var(--color-loss)]/30 bg-[color:var(--color-loss)]/[0.06] text-[color:var(--color-loss)]',
    success: 'border-[color:var(--color-gain)]/30 bg-[color:var(--color-gain)]/[0.06] text-[color:var(--color-gain)]',
  } as const;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-md border px-3.5 py-2.5 text-[13px]', tones[tone])}>
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      <div className="text-[12.5px] leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  as = 'h2',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2';
}) {
  const Heading = as;
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center')}>
      {eyebrow ? (
        <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-blue-300)]">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="text-[26px] font-semibold tracking-tight text-[color:var(--color-ink)] sm:text-[30px]">{title}</Heading>
      {description ? (
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-[color:var(--color-muted)]">{description}</p>
      ) : null}
    </div>
  );
}
