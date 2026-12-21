import { Network, Hash, Copy, Check } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import CopyActionButton from '@/components/CopyActionButton';
import { methodBadgeClasses } from '@/utils/severity';
import { cn } from '@/lib/utils';

function MiniCopy({ text, copyKey, copiedKey, onCopy, label }) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(text, copyKey)}
      title={copied ? 'Copied' : label || 'Copy'}
      aria-label={label || 'Copy'}
      className={cn(
        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-transparent text-subtle transition-colors hover:border-border hover:bg-muted hover:text-foreground',
        copied && 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10'
      )}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

export default function ApiDetailSheet({ item, open, onOpenChange, darkMode, copiedKey, onCopy }) {
  if (!item) return null;

  const apis = Array.isArray(item.apis) ? item.apis : [];
  const rawJson = JSON.stringify(item, null, 2);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="max-w-xl">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]">
              <Network size={13} />
            </span>
            <SheetTitle className="truncate">{item.query_title}</SheetTitle>
          </div>
          <SheetDescription className="flex items-center gap-2 pt-0.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-muted-foreground">
              <Hash size={10} />
              Q#{item.query_pk}
            </span>
            <span>·</span>
            <span>
              {apis.length} mapped endpoint{apis.length !== 1 ? 's' : ''}
            </span>
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 log-scroll">
          {/* Query metadata */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_140px]">
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
                Query Title
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-foreground break-words">
                  {item.query_title}
                </span>
                <MiniCopy
                  text={item.query_title}
                  copyKey={`drawer-q-title-${item.query_pk}`}
                  copiedKey={copiedKey}
                  onCopy={onCopy}
                  label="Copy query title"
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
                Query PK
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                  {item.query_pk}
                </span>
                <MiniCopy
                  text={String(item.query_pk)}
                  copyKey={`drawer-q-pk-${item.query_pk}`}
                  copiedKey={copiedKey}
                  onCopy={onCopy}
                  label="Copy query PK"
                />
              </div>
            </div>
          </div>

          {/* Endpoints list */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Mapped Endpoints ({apis.length})
              </h4>
              <CopyActionButton
                label="Copy mapping JSON"
                text={rawJson}
                copyKey={`drawer-json-${item.query_pk}`}
                activeKey={copiedKey}
                onCopy={onCopy}
              />
            </div>

            <div className="space-y-2.5">
              {apis.map((api) => (
                <div
                  key={api.api_pk}
                  className="rounded-xl border border-border bg-card p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                        methodBadgeClasses(api.method, darkMode)
                      )}
                    >
                      {api.method}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">
                      {api.api_name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-subtle tabular-nums">
                      #{api.api_pk}
                    </span>
                    <MiniCopy
                      text={api.api_name}
                      copyKey={`drawer-api-name-${api.api_pk}`}
                      copiedKey={copiedKey}
                      onCopy={onCopy}
                      label="Copy API name"
                    />
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <code className="min-w-0 flex-1 truncate font-mono text-xs text-sky-600 dark:text-sky-400">
                      {api.api_url}
                    </code>
                    <MiniCopy
                      text={api.api_url}
                      copyKey={`drawer-api-url-${api.api_pk}`}
                      copiedKey={copiedKey}
                      onCopy={onCopy}
                      label="Copy endpoint URL"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Raw JSON preview */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Raw Mapping JSON
            </h4>
            <pre className="max-h-64 overflow-auto rounded-xl border border-border bg-background p-3.5 font-mono text-[11px] leading-relaxed text-foreground log-scroll">
              {rawJson}
            </pre>
          </div>

          <div className="mt-auto pt-2 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
