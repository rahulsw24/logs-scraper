import { useEffect } from 'react';
import { Command } from 'cmdk';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Terminal,
  Network,
  Database,
  Sun,
  Moon,
  Copy,
  Check,
  Search,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { PROJECT_ENV_CONFIG, getProjectApiBase } from '@/config/projects';

export default function CommandPalette({
  open,
  onOpenChange,
  page,
  setPage,
  project,
  setProject,
  environment,
  setEnvironment,
  darkMode,
  setDarkMode,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const projectConfigs = PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis;
  const activeEnvConfig = projectConfigs[environment] || Object.values(projectConfigs)[0];
  const apiBase = getProjectApiBase(project, environment);

  const run = (fn) => {
    fn();
    onOpenChange(false);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] anim-overlay" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[18%] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground elevated-shadow focus:outline-none anim-popover"
        >
          <DialogPrimitive.Title className="sr-only">Command Menu</DialogPrimitive.Title>
          <Command className="flex flex-col">
            <div className="flex items-center gap-2.5 border-b border-border px-3.5">
              <Search size={15} className="shrink-0 text-muted-foreground" />
              <Command.Input
                autoFocus
                placeholder="Jump to page, switch project, environment, or run action…"
                className="flex h-12 w-full bg-transparent text-[13px] text-foreground placeholder:text-subtle outline-none"
              />
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-subtle">
                ESC
              </kbd>
            </div>

            <Command.List className="max-h-[360px] overflow-y-auto p-1.5 log-scroll">
              <Command.Empty className="py-10 text-center text-xs text-muted-foreground">
                No matching commands found.
              </Command.Empty>

              <Command.Group
                heading="Navigation"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle"
              >
                {[
                  { value: 'logs', label: 'LogStream Debugger', icon: Terminal },
                  { value: 'explorer', label: 'API Explorer', icon: Network },
                  { value: 'tables', label: 'Tables Info', icon: Database },
                ].map(({ value, label, icon: Icon }) => (
                  <Command.Item
                    key={value}
                    value={`go navigate ${label}`}
                    onSelect={() => run(() => setPage(value))}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                  >
                    <Icon size={14} className="text-muted-foreground" />
                    <span className="flex-1">{label}</span>
                    {page === value && <Check size={13} className="text-[var(--brand-accent-text)]" />}
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-border" />

              <Command.Group
                heading={`Environments (${project})`}
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle"
              >
                {Object.entries(projectConfigs).map(([envKey, cfg]) => (
                  <Command.Item
                    key={envKey}
                    value={`environment switch ${project} ${envKey} ${cfg.label} ${cfg.poolId}`}
                    onSelect={() => run(() => setEnvironment(envKey))}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.ascentColor }}
                    />
                    <span className="flex-1">{cfg.label}</span>
                    <span className="font-mono text-[10px] text-subtle">{cfg.poolId}</span>
                    {environment === envKey && <Check size={13} className="text-[var(--brand-accent-text)]" />}
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-border" />

              <Command.Group
                heading="Projects"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle"
              >
                {Object.entries(PROJECT_ENV_CONFIG).map(([name, envs]) => {
                  const firstEnv = Object.values(envs)[0];
                  return (
                    <Command.Item
                      key={name}
                      value={`project switch ${name}`}
                      onSelect={() => run(() => setProject(name))}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                    >
                      <Layers size={13} style={{ color: firstEnv?.ascentColor }} />
                      <span className="flex-1">{name}</span>
                      <span className="text-[10px] text-subtle">
                        {Object.keys(envs).length} env{Object.keys(envs).length !== 1 ? 's' : ''}
                      </span>
                      {project === name && <Check size={13} className="text-[var(--brand-accent-text)]" />}
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Separator className="my-1.5 h-px bg-border" />

              <Command.Group
                heading="Quick Actions"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle"
              >
                <Command.Item
                  value="toggle theme dark light mode"
                  onSelect={() => run(() => setDarkMode(!darkMode))}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                >
                  {darkMode ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} className="text-muted-foreground" />}
                  <span>Switch to {darkMode ? 'light' : 'dark'} mode</span>
                </Command.Item>
                <Command.Item
                  value="copy pool id"
                  onSelect={() =>
                    run(() => {
                      navigator.clipboard?.writeText(activeEnvConfig?.poolId || '');
                      toast.success('Copied Pool ID', { description: activeEnvConfig?.poolId });
                    })
                  }
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                >
                  <Copy size={14} className="text-muted-foreground" />
                  <span className="flex-1">Copy active Pool ID</span>
                  <span className="font-mono text-[10px] text-subtle">{activeEnvConfig?.poolId}</span>
                </Command.Item>
                <Command.Item
                  value="copy api base domain url"
                  onSelect={() =>
                    run(() => {
                      navigator.clipboard?.writeText(apiBase);
                      toast.success('Copied API domain', { description: apiBase });
                    })
                  }
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] aria-selected:bg-[var(--brand-accent-soft)] aria-selected:text-foreground"
                >
                  <Copy size={14} className="text-muted-foreground" />
                  <span className="flex-1">Copy active API base URL</span>
                  <span className="font-mono text-[10px] text-subtle truncate max-w-[160px]">
                    {apiBase.replace(/^https?:\/\//, '')}
                  </span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
