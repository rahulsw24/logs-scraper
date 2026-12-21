import { Sun, Moon, Search, Menu, Copy, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { PROJECT_ENV_CONFIG } from '@/config/projects';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const PAGE_LABELS = {
  logs: 'LogStream Debugger',
  explorer: 'API Explorer',
  tables: 'Tables Info',
};

export default function AppHeader({
  darkMode,
  setDarkMode,
  page,
  project,
  environment,
  onOpenCommand,
  onOpenMobileMenu,
}) {
  const envConfig =
    PROJECT_ENV_CONFIG[project]?.[environment] ||
    Object.values(PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis)[0];

  const handleCopyPool = () => {
    const pool = envConfig?.poolId;
    if (!pool) return;
    navigator.clipboard?.writeText(pool).then(() => {
      toast.success('Copied Pool ID', { description: pool });
    });
  };

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/90 px-3 backdrop-blur-md lg:px-5">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden shrink-0"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={17} />
        </Button>

        <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <span className="hidden sm:inline-flex items-center gap-1.5 font-medium text-muted-foreground truncate max-w-[160px]">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: envConfig?.ascentColor || 'var(--brand-accent)' }}
            />
            {project}
          </span>
          <ChevronRight size={13} className="hidden sm:inline shrink-0 text-subtle" />
          <span className="hidden md:inline-flex items-center rounded-md border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--brand-accent-text)] shrink-0">
            {envConfig?.label || environment}
          </span>
          <ChevronRight size={13} className="hidden md:inline shrink-0 text-subtle" />
          <span className="truncate font-semibold text-foreground tracking-tight">
            {PAGE_LABELS[page] || 'Console'}
          </span>
        </div>
      </div>

      {/* Right: command search + pool chip + theme toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-7.5 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground sm:w-48 md:w-56 surface-shadow"
          aria-label="Open command menu"
        >
          <Search size={13} className="shrink-0" />
          <span className="hidden sm:inline flex-1 text-left truncate">Jump or switch…</span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-subtle">
            ⌘K
          </kbd>
        </button>

        {envConfig?.poolId && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleCopyPool}
                className="hidden xl:inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
              >
                <span>{envConfig.poolId}</span>
                <Copy size={11} className="text-subtle" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Copy active Pool ID</TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="bg-card"
            >
              {darkMode ? (
                <Sun size={14} className="text-amber-400" />
              ) : (
                <Moon size={14} className="text-zinc-600" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{darkMode ? 'Light mode' : 'Dark mode'}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
