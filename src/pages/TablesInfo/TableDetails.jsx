import { useMemo, useState } from 'react';
import {
  useTable,
  tableFeatures,
  rowSortingFeature,
  rowPaginationFeature,
  createSortedRowModel,
  createPaginatedRowModel,
  createColumnHelper,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
} from '@tanstack/react-table';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from 'recharts';
import {
  Search,
  X,
  KeyRound,
  Link2,
  ArrowUpRight,
  ListChecks,
  FileCode2,
  Check,
  Table2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import IconCopyButton from './IconCopyButton';
import SqlPreviewDialog from './SqlPreviewDialog';
import { FIELD_CATEGORIES, fieldCategory, typeBadgeClasses } from './fieldTypes';
import { buildSchemaExport, foreignKeyLabel, resolveForeignTable } from '@/utils/schemaExport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const fieldsTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    basic: sortFn_basic,
  },
});

const colHelper = createColumnHelper();

function MetaChip({ label, value, copyKey, copiedKey, onCopy }) {
  return (
    <div className="group flex min-w-0 items-center gap-2 rounded-lg border border-border bg-background/60 px-2.5 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
          {label}
        </div>
        <div className="mt-0.5 truncate text-xs font-medium text-foreground" title={value || ''}>
          {value || '—'}
        </div>
      </div>
      {value && (
        <IconCopyButton
          text={value}
          copyKey={copyKey}
          copiedKey={copiedKey}
          onCopy={onCopy}
          size="sm"
          className={copiedKey === copyKey ? '' : 'opacity-0 group-hover:opacity-100'}
        />
      )}
    </div>
  );
}

function SkeletonRows() {
  return Array.from({ length: 8 }).map((_, i) => (
    <tr key={i} className="border-b border-border/60">
      <td className="px-3.5 py-3"><Skeleton className="h-3 w-6 ml-auto" /></td>
      <td className="px-3.5 py-3"><Skeleton className="h-3.5 w-36" /></td>
      <td className="px-3.5 py-3"><Skeleton className="h-5 w-16 rounded-md" /></td>
      <td className="px-3.5 py-3"><Skeleton className="h-3 w-28" /></td>
      <td className="px-3.5 py-3"><Skeleton className="h-4 w-24" /></td>
      <td className="px-3.5 py-3" />
    </tr>
  ));
}

function SortIcon({ direction }) {
  if (direction === 'asc') return <ArrowUp size={12} className="text-[var(--brand-accent-text)]" />;
  if (direction === 'desc') return <ArrowDown size={12} className="text-[var(--brand-accent-text)]" />;
  return <ArrowUpDown size={11} className="opacity-40" />;
}

export default function TableDetails({
  darkMode,
  project,
  environment,
  apiBase,
  table,
  fields,
  loadingFields,
  allTables,
  onSelectTable,
  copiedKey,
  onCopy,
  onCopySql,
}) {
  const [fieldSearch, setFieldSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sqlDialogOpen, setSqlDialogOpen] = useState(false);
  const [sorting, setSorting] = useState([{ id: 'index', desc: false }]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 50 });

  // Precompute category stats for pills & mini chart
  const { enrichedFields, categoryStats, relationCount } = useMemo(() => {
    const counts = {};
    const rows = fields.map((field, idx) => {
      const cat = fieldCategory(field);
      const fkText = foreignKeyLabel(field.foreign_key);
      counts[cat] = (counts[cat] || 0) + 1;
      return {
        ...field,
        _index: idx + 1,
        _category: cat,
        _fkText: fkText,
        _fkTarget: fkText ? resolveForeignTable(field.foreign_key, allTables) : null,
      };
    });
    const rels = rows.reduce((acc, r) => (r._fkText ? acc + 1 : acc), 0);
    const chartStats = FIELD_CATEGORIES.filter((c) => counts[c.key] > 0).map((c) => ({
      ...c,
      count: counts[c.key],
    }));
    return { enrichedFields: rows, categoryStats: chartStats, relationCount: rels };
  }, [fields, allTables]);

  const filteredFields = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    return enrichedFields.filter((field) => {
      if (categoryFilter !== 'all' && field._category !== categoryFilter) return false;
      if (!q) return true;
      return [field.name, field.type, field.actual_type, field._fkText]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedFields, fieldSearch, categoryFilter]);

  const sqlPreview = useMemo(() => {
    if (!sqlDialogOpen || !table) return '';
    return buildSchemaExport('sql', {
      project,
      environment,
      apiBase,
      generatedAt: new Date().toISOString(),
      tables: [table],
      fieldsByPk: { [table.pk]: fields },
      failures: [],
    }).content;
  }, [sqlDialogOpen, table, fields, project, environment, apiBase]);

  const columns = useMemo(
    () => [
      colHelper.accessor('_index', {
        id: 'index',
        header: '#',
        cell: (info) => (
          <span className="block text-right font-mono text-[11px] text-subtle tabular-nums">
            {info.getValue()}
          </span>
        ),
      }),
      colHelper.accessor('name', {
        header: 'Field',
        cell: ({ row }) => {
          const isPk = row.original.name === 'id' || row.original.name === 'pk';
          return (
            <div className="flex items-center gap-1.5 font-mono text-[12.5px] font-medium text-foreground">
              {isPk && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <KeyRound size={12} className="shrink-0 text-amber-500" />
                  </TooltipTrigger>
                  <TooltipContent>Primary key candidate</TooltipContent>
                </Tooltip>
              )}
              <span className="break-all">{row.original.name}</span>
            </div>
          );
        },
      }),
      colHelper.accessor((r) => r.type || 'unknown', {
        id: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <span
            className={cn(
              'inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap',
              typeBadgeClasses(row.original._category, darkMode)
            )}
          >
            {row.original.type || 'unknown'}
          </span>
        ),
      }),
      colHelper.accessor((r) => r.actual_type || '', {
        id: 'actual_type',
        header: 'Actual type',
        cell: (info) => (
          <span className="font-mono text-[11px] text-muted-foreground">
            {info.getValue() || '—'}
          </span>
        ),
      }),
      colHelper.accessor((r) => r._fkText || '', {
        id: 'foreign_key',
        header: 'Foreign key',
        cell: ({ row }) => {
          const fkText = row.original._fkText;
          const fkTarget = row.original._fkTarget;
          if (!fkText) return <span className="text-subtle">—</span>;
          if (fkTarget) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onSelectTable(fkTarget)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--brand-accent-text)] transition-opacity hover:opacity-85"
                  >
                    <Link2 size={11} />
                    <span>{fkText}</span>
                    <ArrowUpRight size={11} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Jump to {fkTarget.table_name}</TooltipContent>
              </Tooltip>
            );
          }
          return (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <Link2 size={11} className="text-subtle" />
              {fkText}
            </span>
          );
        },
      }),
      colHelper.display({
        id: 'copy',
        header: () => <span className="sr-only">Copy</span>,
        cell: ({ row }) => {
          const copyKey = `field-${table.pk}-${row.original.name}`;
          return (
            <div className="flex justify-end">
              <IconCopyButton
                text={row.original.name}
                copyKey={copyKey}
                copiedKey={copiedKey}
                onCopy={onCopy}
                size="sm"
                className={copiedKey === copyKey ? '' : 'opacity-0 group-hover:opacity-100'}
              />
            </div>
          );
        },
      }),
    ],
    [darkMode, table.pk, copiedKey, onCopy, onSelectTable]
  );

  const reactTable = useTable({
    features: fieldsTableFeatures,
    data: filteredFields,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  });

  const pageCount = Math.max(1, reactTable.getPageCount());
  const currentRows = reactTable.getRowModel().rows;
  const startIdx = filteredFields.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const endIdx = Math.min(filteredFields.length, (pagination.pageIndex + 1) * pagination.pageSize);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card surface-shadow">
      {/* Header */}
      <div className="shrink-0 border-b border-border p-3 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
              Selected table
            </div>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <Table2 size={17} className="shrink-0 text-[var(--brand-accent-text)]" />
              <h2
                className="truncate font-mono text-base sm:text-lg font-semibold text-foreground"
                title={table.table_name}
              >
                {table.table_name}
              </h2>
              <IconCopyButton
                text={table.table_name}
                copyKey={`selected-${table.pk}`}
                copiedKey={copiedKey}
                onCopy={onCopy}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono tabular-nums py-1">
              pk #{table.pk}
            </Badge>
            <Button
              variant="outline"
              size="xs"
              disabled={loadingFields || fields.length === 0}
              onClick={() => setSqlDialogOpen(true)}
            >
              <Eye size={12} />
              Preview DDL
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={loadingFields || fields.length === 0}
              onClick={() => onCopySql(`sql-${table.pk}`)}
            >
              {copiedKey === `sql-${table.pk}` ? <Check size={12} /> : <FileCode2 size={12} />}
              {copiedKey === `sql-${table.pk}` ? 'Copied' : 'Copy SQL'}
            </Button>
          </div>
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
          <MetaChip label="Entity" value={table.entity_name} copyKey={`meta-${table.pk}-entity`} copiedKey={copiedKey} onCopy={onCopy} />
          <MetaChip label="Alias" value={table.alias_name} copyKey={`meta-${table.pk}-alias`} copiedKey={copiedKey} onCopy={onCopy} />
          <MetaChip label="App label" value={table.app_label} copyKey={`meta-${table.pk}-app`} copiedKey={copiedKey} onCopy={onCopy} />
          <MetaChip label="Model" value={table.model} copyKey={`meta-${table.pk}-model`} copiedKey={copiedKey} onCopy={onCopy} />
        </div>

        {/* Mini Type Distribution Chart */}
        {!loadingFields && categoryStats.length > 0 && (
          <div className="rounded-lg border border-border bg-background/50 px-3 py-2">
            <div className="mb-1 flex items-center justify-between text-[10px] text-subtle">
              <span className="font-semibold uppercase tracking-wider">Field type distribution</span>
              <span className="font-mono tabular-nums">
                {fields.length} field{fields.length !== 1 ? 's' : ''} · {relationCount} FK{relationCount !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="h-[28px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    Object.fromEntries(categoryStats.map((s) => [s.key, s.count])),
                  ]}
                  layout="vertical"
                  margin={{ top: 2, right: 0, left: 0, bottom: 2 }}
                >
                  <XAxis type="number" hide domain={[0, fields.length]} />
                  <YAxis type="category" dataKey="name" hide />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val, name) => {
                      const found = FIELD_CATEGORIES.find((c) => c.key === name);
                      return [val, found?.label || name];
                    }}
                    contentStyle={{
                      backgroundColor: darkMode ? '#141419' : '#ffffff',
                      border: `1px solid ${darkMode ? '#32323c' : '#e4e4e7'}`,
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                  />
                  {categoryStats.map((s, i) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      stackId="types"
                      fill={s.color}
                      barSize={12}
                      radius={
                        categoryStats.length === 1
                          ? [4, 4, 4, 4]
                          : i === 0
                            ? [4, 0, 0, 4]
                            : i === categoryStats.length - 1
                              ? [0, 4, 4, 0]
                              : [0, 0, 0, 0]
                      }
                      onClick={() => {
                        setCategoryFilter((cur) => (cur === s.key ? 'all' : s.key));
                        setPagination((p) => ({ ...p, pageIndex: 0 }));
                      }}
                      className="cursor-pointer"
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Fields Toolbar */}
      <div className="flex shrink-0 flex-col gap-2 border-b border-border px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
            <Input
              value={fieldSearch}
              onChange={(event) => {
                setFieldSearch(event.target.value);
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
              placeholder="Filter fields…"
              className="h-7 pl-8 pr-7 text-xs"
            />
            {fieldSearch && (
              <button
                type="button"
                onClick={() => {
                  setFieldSearch('');
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground"
                aria-label="Clear field filter"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={fields.length === 0}
              onClick={() => onCopy(fields.map((f) => f.name).join('\n'), `all-fields-${table.pk}`)}
            >
              {copiedKey === `all-fields-${table.pk}` ? <Check size={12} /> : <ListChecks size={12} />}
              {copiedKey === `all-fields-${table.pk}` ? 'Copied' : 'Copy names'}
            </Button>
          </div>
        </div>

        {/* Category Filter Pills */}
        {!loadingFields && categoryStats.length > 1 && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-colors',
                categoryFilter === 'all'
                  ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground'
              )}
            >
              All <span className="font-mono opacity-75 ml-0.5 tabular-nums">{fields.length}</span>
            </button>
            {categoryStats.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setCategoryFilter((cur) => (cur === s.key ? 'all' : s.key));
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors',
                  categoryFilter === s.key
                    ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
                <span className="font-mono opacity-70 tabular-nums">{s.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sortable Fields Table */}
      <div className="log-scroll min-h-0 flex-1 overflow-auto">
        {!loadingFields && fields.length === 0 ? (
          <div className="flex h-full min-h-[200px] items-center justify-center p-8 text-xs text-muted-foreground">
            No field metadata available for this table.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-border bg-muted/70 backdrop-blur-sm">
              {reactTable.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const dir = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={cn(
                          'whitespace-nowrap px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground',
                          header.id === 'index' && 'w-12 text-right',
                          header.id === 'copy' && 'w-10'
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className={cn(
                              'inline-flex items-center gap-1 hover:text-foreground transition-colors',
                              header.id === 'index' && 'ml-auto'
                            )}
                          >
                            <reactTable.FlexRender header={header} />
                            <SortIcon direction={dir} />
                          </button>
                        ) : (
                          <reactTable.FlexRender header={header} />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border/70">
              {loadingFields ? (
                <SkeletonRows />
              ) : filteredFields.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-xs text-muted-foreground">
                    No fields match your filter criteria.
                  </td>
                </tr>
              ) : (
                currentRows.map((row) => (
                  <tr
                    key={row.id}
                    className="group transition-colors hover:bg-muted/35"
                  >
                    {row.getAllCells().map((cell) => (
                      <td key={cell.id} className="px-3 py-1.5 align-middle">
                        <reactTable.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer (shown when table has > 25 fields or multiple pages) */}
      {!loadingFields && filteredFields.length > 25 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <span className="tabular-nums">
            {startIdx}–{endIdx} of {filteredFields.length} fields
          </span>
          <div className="flex items-center gap-2">
            <Select
              value={String(pagination.pageSize)}
              onValueChange={(v) => setPagination({ pageIndex: 0, pageSize: Number(v) })}
            >
              <SelectTrigger className="h-7 w-[74px] text-[11px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[25, 50, 100, 500].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size === 500 ? 'All' : size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="font-mono tabular-nums">
              {pagination.pageIndex + 1}/{pageCount}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!reactTable.getCanPreviousPage()}
                onClick={() => reactTable.previousPage()}
                aria-label="Previous page"
              >
                <ChevronLeft size={12} />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!reactTable.getCanNextPage()}
                onClick={() => reactTable.nextPage()}
                aria-label="Next page"
              >
                <ChevronRight size={12} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* SQL Preview Modal */}
      <SqlPreviewDialog
        open={sqlDialogOpen}
        onOpenChange={setSqlDialogOpen}
        table={table}
        sqlContent={sqlPreview}
        copiedKey={copiedKey}
        onCopy={onCopy}
      />
    </div>
  );
}
