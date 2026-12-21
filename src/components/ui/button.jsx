import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[12.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-xs hover:opacity-90',
        brand:
          'bg-[var(--brand-accent)] text-[var(--brand-accent-fg)] border border-transparent shadow-sm hover:brightness-110 active:brightness-95',
        secondary:
          'bg-secondary text-secondary-foreground border border-border hover:bg-accent hover:border-border-strong',
        outline:
          'border border-border bg-card text-foreground hover:bg-accent hover:border-border-strong',
        ghost:
          'text-muted-foreground hover:bg-accent hover:text-foreground',
        selected:
          'border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] shadow-xs hover:brightness-105',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:brightness-110',
      },
      size: {
        default: 'h-8 px-3',
        sm: 'h-7.5 px-2.5 text-xs',
        xs: 'h-6.5 px-2 text-[11px] rounded-md',
        lg: 'h-9 px-4 text-[13px]',
        icon: 'h-8 w-8 p-0',
        'icon-sm': 'h-6.5 w-6.5 p-0 rounded-md',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button };
