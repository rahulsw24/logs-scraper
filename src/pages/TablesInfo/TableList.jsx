import { useMemo } from 'react';
import { Search, X, SearchX } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import IconCopyButton from './IconCopyButton';
import { cn } from '@/lib/utils';

function Highlight({ text, query }) {
  const value = String(text ?? '');
  const q = query.trim();
  if (!q) return value;
  const index = value.toLowerCase().indexOf(q.toLowerCase());
  if (index < 0) return value;
  return (
    <>
      {value.slice(0, index)}
      <mark className="rounded-sm bg-[var(--brand-accent-soft)] px-0 text-foreground underline decoration-[var(--brand-accent)] decoration-2 underline-offset-2">
        {value.slice(index, index + q.length)}
      </mark>
      {value.slice(index + q.length)}
    </>
  );
}

export function TableListSkeleton() {
  return (
    <div className="space-y-1.5 p-2.5">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-transparent px-3 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3.5" style={{ width: `${45 + (i % 5) * 10}%` }} />
            <Skeleton className="h-4 w-9" />
          </div>
          <Skeleton className="h-2.5 w-28" />
        </div>
      ))}
    </div>
  );
}

export default function TableList({
  tables,
  filteredTables,
  searchTerm,
  setSearchTerm,
  appFilter,
  setAppFilter,
  selectedTable,
  onSelect,
  cachedFieldCounts,
  copiedKey,
  onCopy,
  loading = false,
  className,
}) {
  const appLabels = useMemo(() => {
    const set = new Set();
    tables.forEach((t) => {
      if (t.app_label) set.add(t.app_label);
    });
    return [...set].sort();
  }, [tables]);

  return (
    <div className={cn('flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card surface-shadow', className)}>
      <div className="shrink-0 border-b border-border p-2.5 space-y-2">
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
          <Input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, entity, model, pk…"
            className="h-7.5 pl-7 pr-7 text-xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground"
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {appLabels.length > 1 && (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setAppFilter('ALL')}
              className={cn(
                'rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors',
                appFilter === 'ALL'
                  ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              )}
            >
              All apps
            </button>
            {appLabels.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setAppFilter(label)}
                className={cn(
                  'rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors',
                  appFilter === label
                    ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
          <span>Tables</span>
          <span className="font-mono tabular-nums">
            {filteredTables.length === tables.length
              ? tables.length
              : `${filteredTables.length} / ${tables.length}`}
          </span>
        </div>
      </div>

      <div className="log-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <TableListSkeleton />
        ) : filteredTables.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center text-xs text-muted-foreground">
            <SearchX size={20} className="text-subtle" />
            <span>No tables match your filters.</span>
            {(searchTerm || appFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setAppFilter('ALL');
                }}
                className="text-[11px] font-medium underline underline-offset-2 hover:text-foreground"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filteredTables.map((table) => {
              const isSelected = selectedTable?.pk === table.pk;
              const fieldCount = cachedFieldCounts[table.pk];
              return (
                <li key={table.pk}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(table)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelect(table);
                      }
                    }}
                    className={cn(
                      'group relative flex cursor-pointer items-center gap-2 rounded-lg border py-1.5 pl-2.5 pr-1.5 outline-none transition-all focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)]',
                      isSelected
                        ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] shadow-xs'
                        : 'border-transparent hover:bg-muted/60'
                    )}
                  >
                    {isSelected && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full"
                        style={{ backgroundColor: 'var(--brand-accent)' }}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          'truncate font-mono text-[12.5px] font-medium',
                          isSelected ? 'text-[var(--brand-accent-text)] font-semibold' : 'text-foreground'
                        )}
                        title={table.table_name}
                      >
                        <Highlight text={table.table_name} query={searchTerm} />
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-subtle">
                        <span className="truncate">
                          <Highlight text={table.entity_name || table.model} query={searchTerm} />
                        </span>
                        {fieldCount !== undefined && (
                          <span className="shrink-0 font-mono text-[10px] tabular-nums">
                            · {fieldCount}f
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                      #{table.pk}
                    </span>
                    <IconCopyButton
                      text={table.table_name}
                      copyKey={`table-${table.pk}-name`}
                      copiedKey={copiedKey}
                      onCopy={onCopy}
                      size="sm"
                      className={
                        copiedKey === `table-${table.pk}-name`
                          ? ''
                          : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
