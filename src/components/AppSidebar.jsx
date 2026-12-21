import { motion } from 'framer-motion';
import {
  Terminal,
  Network,
  Database,
  ChevronsUpDown,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Copy,
  KeyRound,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { PROJECT_ENV_CONFIG, getProjectApiBase } from '@/config/projects';
import { EMBEDDED_API_DATA } from '@/data/apiMappings';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  {
    value: 'logs',
    label: 'LogStream',
    subtitle: 'Debugger',
    icon: Terminal,
  },
  {
    value: 'explorer',
    label: 'API Explorer',
    subtitle: 'Vendis mappings',
    icon: Network,
    badge: String(EMBEDDED_API_DATA.length),
  },
  {
    value: 'tables',
    label: 'Tables Info',
    subtitle: 'Schema browser',
    icon: Database,
  },
];

function BrandLogo({ collapsed }) {
  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', collapsed && 'justify-center')}>
      <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-[#09090b] shadow-xs">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 7L10.5 12L5 17" stroke="#f4f4f5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 17H19" stroke="var(--brand-accent)" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold tracking-tight text-foreground">
            Logs Console
          </div>
          <div className="truncate text-[10px] font-medium text-subtle">
            Observability Suite
          </div>
        </div>
      )}
    </div>
  );
}

export function SidebarContent({
  page,
  setPage,
  project,
  setProject,
  environment,
  setEnvironment,
  collapsed = false,
  onToggleCollapse,
  onOpenCommand,
  onNavigate,
  isMobile = false,
}) {
  const projectConfigs = PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis;
  const envKeys = Object.keys(projectConfigs);
  const activeEnvConfig = projectConfigs[environment] || projectConfigs[envKeys[0]];
  const apiBase = getProjectApiBase(project, environment);
  const hasToken = Boolean(activeEnvConfig?.token?.trim());

  const handleSelectPage = (value) => {
    setPage(value);
    if (onNavigate) onNavigate();
  };

  const copyText = (text, label) => {
    navigator.clipboard?.writeText(text).then(() => {
      toast.success(`Copied ${label}`, { description: text });
    });
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-foreground">
      {/* Brand header */}
      <div
        className={cn(
          'flex h-12 shrink-0 items-center border-b border-border px-3',
          collapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <BrandLogo collapsed={collapsed} />
        {!isMobile && !collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <PanelLeftClose size={15} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Expand button when collapsed */}
      {!isMobile && collapsed && (
        <div className="flex justify-center pt-3 pb-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <PanelLeftOpen size={15} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Project Workspace Switcher */}
      <div className={cn('px-3 pt-3 pb-2', collapsed && 'px-2')}>
        {!collapsed && (
          <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
            Project
          </div>
        )}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Select project"
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-border-strong hover:bg-card-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)]',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-black/10 dark:ring-white/15"
                    style={{ backgroundColor: activeEnvConfig?.ascentColor || 'var(--brand-accent)' }}
                  />
                  {!collapsed && (
                    <>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-[13px] font-medium text-foreground">{project}</div>
                        <div className="truncate text-[10px] text-subtle">
                          {activeEnvConfig?.label || environment} · {activeEnvConfig?.poolId}
                        </div>
                      </div>
                      <ChevronsUpDown size={13} className="shrink-0 text-muted-foreground" />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right">
                {project} ({activeEnvConfig?.label})
              </TooltipContent>
            )}
          </Tooltip>

          <DropdownMenuContent side={collapsed ? 'right' : 'bottom'} align="start" className="w-64">
            <DropdownMenuLabel>Switch project</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="max-h-72 overflow-y-auto log-scroll">
              {Object.entries(PROJECT_ENV_CONFIG).map(([name, envs]) => {
                const firstEnv = Object.values(envs)[0];
                const isSelected = project === name;
                const envCount = Object.keys(envs).length;
                const anyToken = Object.values(envs).some((e) => Boolean(e.token?.trim()));
                return (
                  <DropdownMenuItem
                    key={name}
                    onSelect={() => setProject(name)}
                    className={cn(
                      isSelected &&
                        'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-foreground font-medium'
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: firstEnv?.ascentColor || '#71717a' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium">{name}</div>
                      <div className="truncate text-[10px] text-subtle">
                        {envCount} env{envCount !== 1 ? 's' : ''}
                        {anyToken ? ' · Schema token ready' : ''}
                      </div>
                    </div>
                    {isSelected && <Check size={13} className="shrink-0 text-[var(--brand-accent-text)]" />}
                  </DropdownMenuItem>
                );
              })}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Environment quick switch */}
      {!collapsed && envKeys.length > 0 && (
        <div className="px-2.5 pb-2">
          <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
            {envKeys.map((key) => {
              const cfg = projectConfigs[key];
              const active = environment === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setEnvironment(key)}
                  className={cn(
                    'flex-1 min-w-[58px] inline-flex items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-all',
                    active
                      ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                      : 'border-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground font-medium'
                  )}
                >
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full shrink-0', active && 'ring-2 ring-current/25')}
                    style={{ backgroundColor: cfg.ascentColor }}
                  />
                  <span className="truncate">{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Command shortcut button inside mobile drawer */}
      {isMobile && onOpenCommand && (
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => {
              if (onNavigate) onNavigate();
              onOpenCommand();
            }}
            className="flex w-full items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <Search size={13} />
            <span>Quick jump…</span>
          </button>
        </div>
      )}

      <Separator className="my-1.5 opacity-70" />

      {/* Navigation */}
      <nav className={cn('flex-1 px-3 py-2 space-y-1', collapsed && 'px-2')} aria-label="Primary navigation">
        {!collapsed && (
          <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
            Workspace
          </div>
        )}
        {NAV_ITEMS.map(({ value, label, icon: Icon, badge }) => {
          const active = page === value;
          const showTokenDot = value === 'tables';

          const navButton = (
            <button
              key={value}
              type="button"
              onClick={() => handleSelectPage(value)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex w-full items-center gap-2 rounded-lg border border-transparent px-2.5 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)]',
                collapsed && 'justify-center px-0',
                active
                  ? 'text-[var(--brand-accent-text)] font-semibold'
                  : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
              )}
            >
              {active && (
                <motion.span
                  layoutId={isMobile ? 'nav-pill-mobile' : 'nav-pill-desktop'}
                  transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                  className="absolute inset-0 rounded-lg border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] shadow-xs"
                />
              )}
              {active && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full z-10"
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                />
              )}
              <Icon
                size={15}
                className={cn(
                  'relative z-10 shrink-0 transition-colors',
                  active ? 'text-[var(--brand-accent-text)]' : 'text-muted-foreground'
                )}
              />
              {!collapsed && (
                <>
                  <span className="relative z-10 flex-1 truncate text-left">{label}</span>
                  {badge && (
                    <span className="relative z-10 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground tabular-nums">
                      {badge}
                    </span>
                  )}
                  {showTokenDot && (
                    <span
                      title={hasToken ? 'Bearer token configured' : 'No bearer token in config'}
                      className={cn(
                        'relative z-10 h-1.5 w-1.5 rounded-full',
                        hasToken ? 'bg-emerald-500' : 'bg-zinc-400/50 dark:bg-zinc-600'
                      )}
                    />
                  )}
                </>
              )}
            </button>
          );

          if (collapsed) {
            return (
              <Tooltip key={value}>
                <TooltipTrigger asChild>{navButton}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            );
          }

          return navButton;
        })}
      </nav>

      {/* Bottom environment metadata card */}
      <div className={cn('mt-auto border-t border-border p-3', collapsed && 'p-2 flex flex-col items-center')}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => copyText(activeEnvConfig?.poolId || '', 'Pool ID')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                aria-label="Copy Pool ID"
              >
                <Copy size={13} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              Copy Pool ID ({activeEnvConfig?.poolId})
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="rounded-lg border border-border bg-card/80 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: activeEnvConfig?.ascentColor || 'var(--brand-accent)' }}
                />
                <span className="truncate text-[11px] font-semibold text-foreground">
                  {activeEnvConfig?.label || environment}
                </span>
              </div>
              <span className="font-mono text-[10px] text-subtle tabular-nums">
                PK #{activeEnvConfig?.projectPk}
              </span>
            </div>

            <button
              type="button"
              onClick={() => copyText(apiBase, 'API domain')}
              className="group flex w-full items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2 py-1 text-left transition-colors hover:border-border-strong"
              title="Click to copy endpoint base URL"
            >
              <span className="truncate font-mono text-[10px] text-muted-foreground group-hover:text-foreground">
                {apiBase.replace(/^https?:\/\//, '')}
              </span>
              <Copy size={10} className="shrink-0 text-subtle group-hover:text-foreground" />
            </button>

            <div className="flex items-center justify-between text-[10px] text-subtle">
              <span className="font-mono">{activeEnvConfig?.poolId}</span>
              <span className={cn('inline-flex items-center gap-1', hasToken ? 'text-emerald-600 dark:text-emerald-400' : 'text-subtle')}>
                <KeyRound size={10} />
                {hasToken ? 'Token set' : 'No token'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AppSidebar(props) {
  return (
    <aside
      className={cn(
        'hidden lg:flex shrink-0 flex-col border-r border-border transition-[width] duration-200 ease-out sticky top-0 h-screen',
        props.collapsed ? 'w-[58px]' : 'w-[228px]'
      )}
    >
      <SidebarContent {...props} />
    </aside>
  );
}
