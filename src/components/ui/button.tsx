import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[9px] text-[12.5px] font-medium tracking-[-0.006em] transition-all duration-150 disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas',
  {
    variants: {
      variant: {
        primary:
          'bg-accent-strong text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#3A6AF0] active:bg-[#2A54CF]',
        secondary:
          'border border-line bg-white/[0.02] text-ink hover:border-[#3A414E] hover:bg-[#171C27] active:bg-[#141821]',
        ghost: 'text-muted hover:bg-[#171C27] hover:text-ink',
        subtle: 'border border-transparent bg-[#171C27] text-ink hover:bg-[#202633]',
        danger: 'border border-[#432229] bg-[#241417] text-neg hover:bg-[#30191D] hover:text-[#FF9AA2]',
        outline: 'border border-line bg-transparent text-ink hover:bg-[#171C27]',
        link: 'text-accent-soft underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        sm: 'h-7 rounded-[8px] px-2.5 text-[11.5px]',
        md: 'h-9 px-3.5',
        lg: 'h-10 px-4 text-[13px]',
        icon: 'h-8 w-8',
        'icon-sm': 'h-7 w-7 rounded-[8px]',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {children}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
