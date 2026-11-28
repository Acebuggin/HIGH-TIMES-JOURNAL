import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-[color:var(--color-blue-500)] text-white hover:bg-[color:var(--color-blue-400)] shadow-[0_10px_30px_-14px_rgba(61,123,255,0.9)]',
  secondary:
    'bg-white/[0.04] text-white border border-[color:var(--color-line)] hover:bg-white/[0.08] hover:border-white/20',
  ghost: 'text-[color:var(--color-muted)] hover:text-white hover:bg-white/[0.05]',
  danger: 'bg-[color:var(--color-loss)]/15 text-[color:var(--color-loss)] border border-[color:var(--color-loss)]/30 hover:bg-[color:var(--color-loss)]/25',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-6 text-[15px] rounded-xl gap-2',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra?: string): string {
  return cn(
    'inline-flex items-center justify-center font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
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
  return <Tag className={cn('surface p-5', className)}>{children}</Tag>;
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
        <h3 className="text-sm font-semibold tracking-tight text-white">{title}</h3>
        {subtitle ? <p className="mt-1 text-xs text-[color:var(--color-muted)]">{subtitle}</p> : null}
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
    neutral: 'bg-white/[0.06] text-[color:var(--color-muted)] border-white/10',
    gain: 'bg-[color:var(--color-gain)]/10 text-[color:var(--color-gain)] border-[color:var(--color-gain)]/25',
    loss: 'bg-[color:var(--color-loss)]/10 text-[color:var(--color-loss)] border-[color:var(--color-loss)]/25',
    info: 'bg-[color:var(--color-blue-500)]/12 text-[color:var(--color-blue-300)] border-[color:var(--color-blue-500)]/25',
    warn: 'bg-amber-400/10 text-amber-300 border-amber-400/25',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider',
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
        'h-10 w-full rounded-xl border border-[color:var(--color-line)] bg-[#070b14] px-3 text-sm text-white placeholder:text-[color:var(--color-muted-dim)]',
        'focus:border-[color:var(--color-blue-500)] focus:outline-none',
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
        'w-full rounded-xl border border-[color:var(--color-line)] bg-[#070b14] px-3 py-2 text-sm text-white placeholder:text-[color:var(--color-muted-dim)]',
        'focus:border-[color:var(--color-blue-500)] focus:outline-none',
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
        'h-10 w-full appearance-none rounded-xl border border-[color:var(--color-line)] bg-[#070b14] px-3 text-sm text-white',
        'focus:border-[color:var(--color-blue-500)] focus:outline-none',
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
    <label htmlFor={htmlFor} className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[color:var(--color-muted)]">
      {children}
      {hint ? <span className="ml-1 normal-case tracking-normal text-[color:var(--color-muted-dim)]">({hint})</span> : null}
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
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">{label}</p>
      <p
        className={cn(
          'mt-2 text-2xl font-semibold tracking-tight tnum',
          tone === 'gain' && 'text-[color:var(--color-gain)]',
          tone === 'loss' && 'text-[color:var(--color-loss)]',
          (!tone || tone === 'neutral') && 'text-white'
        )}
      >
        {value}
      </p>
      {note ? <p className="mt-1 text-[11px] text-[color:var(--color-muted)]">{note}</p> : null}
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
    <div className="surface flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-[color:var(--color-blue-400)]">{icon}</div> : null}
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[color:var(--color-muted)]">{description}</p>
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
    info: 'border-[color:var(--color-blue-500)]/30 bg-[color:var(--color-blue-500)]/[0.07] text-[color:var(--color-blue-300)]',
    warn: 'border-amber-400/30 bg-amber-400/[0.07] text-amber-200',
    danger: 'border-[color:var(--color-loss)]/30 bg-[color:var(--color-loss)]/[0.07] text-[color:var(--color-loss)]',
    success: 'border-[color:var(--color-gain)]/30 bg-[color:var(--color-gain)]/[0.07] text-[color:var(--color-gain)]',
  } as const;
  return (
    <div className={cn('rounded-xl border px-4 py-3 text-sm', tones[tone])}>
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      <div className="text-[13px] leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
}) {
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center')}>
      {eyebrow ? (
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--color-blue-400)]">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
      {description ? (
        <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--color-muted)]">{description}</p>
      ) : null}
    </div>
  );
}
