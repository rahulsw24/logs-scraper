import { cn } from '@/lib/utils';

export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'neutral',
  active = false,
  className,
  onClick,
}) {
  const toneClasses = {
    neutral: 'text-foreground',
    danger: 'text-rose-600 dark:text-rose-400',
    success: 'text-emerald-600 dark:text-emerald-400',
    warning: 'text-amber-600 dark:text-amber-400',
    brand: 'text-[var(--brand-accent-text)]',
  };

  const iconBg = {
    neutral: 'bg-muted text-muted-foreground',
    danger: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
    success: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    warning: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    brand: 'bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]',
  };

  const activeStyles =
    tone === 'danger'
      ? 'border-rose-500/45 bg-rose-500/10 ring-1 ring-rose-500/20'
      : 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] ring-1 ring-[var(--brand-accent-ring)]/40';

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left surface-shadow transition-all',
        onClick && 'hover:border-border-strong hover:bg-card-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)]',
        active && activeStyles,
        className
      )}
    >
      {Icon && (
        <span className={cn('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconBg[tone])}>
          <Icon size={14} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[10.5px] font-medium text-muted-foreground">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
          <span className={cn('text-[17px] font-semibold tracking-tight tabular-nums leading-none', toneClasses[tone])}>
            {value}
          </span>
          {subtext && (
            <span className="truncate text-[10.5px] text-subtle">{subtext}</span>
          )}
        </div>
      </div>
    </Wrapper>
  );
}
