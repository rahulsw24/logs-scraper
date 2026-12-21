import { useState, useMemo, useRef, useCallback } from 'react';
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
  Copy,
  Check,
  Network,
  Upload,
  Inbox,
  LayoutGrid,
  Table2,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Download,
  GitBranch,
  Layers,
  Route,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import { EMBEDDED_API_DATA } from '@/data/apiMappings';
import { methodBadgeClasses } from '@/utils/severity';
import { downloadTextFile } from '@/utils/schemaExport';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import StatCard from '@/components/StatCard';
import ApiDetailSheet from '@/components/ApiDetailSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const apiTableFeatures = tableFeatures({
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

const columnHelper = createColumnHelper();

function CopyIconBtn({ text, k, copiedKey, onCopy, title = 'Copy' }) {
  const copied = copiedKey === k;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCopy(text, k);
      }}
      className={cn(
        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-transparent transition-colors',
        copied
          ? 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10'
          : 'text-subtle hover:border-border hover:bg-muted hover:text-foreground'
      )}
      title={copied ? 'Copied' : title}
      aria-label={title}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

function SortIcon({ direction }) {
  if (direction === 'asc') return <ArrowUp size={12} className="text-[var(--brand-accent-text)]" />;
  if (direction === 'desc') return <ArrowDown size={12} className="text-[var(--brand-accent-text)]" />;
  return <ArrowUpDown size={11} className="opacity-45" />;
}

export default function ApiExplorerPage({ darkMode }) {
  const [data, setData] = useState(EMBEDDED_API_DATA);
  const [isCustomData, setIsCustomData] = useState(false);
  const [customFileName, setCustomFileName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [mappingFilter, setMappingFilter] = useState('all'); // 'all' | 'single' | 'multi'
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [selectedItem, setSelectedItem] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [sorting, setSorting] = useState([{ id: 'query_pk', desc: false }]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 15 });

  const [copiedKey, rawHandleCopy] = useCopyToClipboard();
  const fileInputRef = useRef(null);

  const handleCopy = useCallback((text, key) => {
    rawHandleCopy(text, key, (ok) => {
      if (ok) toast.success('Copied to clipboard');
      else toast.error('Unable to copy');
    });
  }, [rawHandleCopy]);

  const loadJSON = useCallback((text, fileName = 'uploaded.json') => {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        toast.error('Invalid schema', { description: 'Expected a JSON array of query mappings.' });
        return;
      }
      setData(parsed);
      setIsCustomData(true);
      setCustomFileName(fileName);
      setSearchTerm('');
      setMethodFilter('ALL');
      setMappingFilter('all');
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      toast.success(`Loaded ${parsed.length} queries from ${fileName}`);
    } catch (e) {
      toast.error('Invalid JSON file', { description: e.message });
    }
  }, []);

  const readFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => loadJSON(ev.target.result, file.name);
    reader.readAsText(file);
  };

  const handleFileChange = (e) => {
    readFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    readFile(e.dataTransfer.files?.[0]);
  };

  const resetToDefault = () => {
    setData(EMBEDDED_API_DATA);
    setIsCustomData(false);
    setCustomFileName('');
    setSearchTerm('');
    setMethodFilter('ALL');
    setMappingFilter('all');
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    toast.success('Restored embedded Vendis API mappings');
  };

  // Real-data summary statistics
  const stats = useMemo(() => {
    const methodCounts = {};
    let totalEndpoints = 0;
    let multiApiCount = 0;
    for (const item of data) {
      const apis = Array.isArray(item.apis) ? item.apis : [];
      totalEndpoints += apis.length;
      if (apis.length > 1) multiApiCount += 1;
      for (const api of apis) {
        const m = String(api.method || 'POST').toUpperCase();
        methodCounts[m] = (methodCounts[m] || 0) + 1;
      }
    }
    const methods = Object.keys(methodCounts).sort();
    const chartData = methods.map((m) => ({
      name: m,
      count: methodCounts[m],
      fill:
        m === 'GET' ? '#10b981' : m === 'DELETE' ? '#f43f5e' : m === 'PUT' || m === 'PATCH' ? '#f59e0b' : '#0ea5e9',
    }));
    return { totalQueries: data.length, totalEndpoints, multiApiCount, methodCounts, methods, chartData };
  }, [data]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return data.filter((item) => {
      const apis = Array.isArray(item.apis) ? item.apis : [];
      if (mappingFilter === 'single' && apis.length !== 1) return false;
      if (mappingFilter === 'multi' && apis.length <= 1) return false;
      if (methodFilter !== 'ALL') {
        const hasMethod = apis.some((a) => String(a.method || '').toUpperCase() === methodFilter);
        if (!hasMethod) return false;
      }
      if (!q) return true;
      if (String(item.query_title || '').toLowerCase().includes(q)) return true;
      if (String(item.query_pk ?? '').includes(q)) return true;
      return apis.some(
        (a) =>
          String(a.api_name || '').toLowerCase().includes(q) ||
          String(a.api_url || '').toLowerCase().includes(q) ||
          String(a.api_pk ?? '').includes(q)
      );
    });
  }, [data, searchTerm, methodFilter, mappingFilter]);

  const exportFiltered = (format) => {
    if (!filtered.length) return;
    if (format === 'json') {
      downloadTextFile('api-mappings.json', JSON.stringify(filtered, null, 2), 'application/json');
    } else {
      const cell = (v) => {
        const s = v == null ? '' : String(v);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = [['query_pk', 'query_title', 'api_pk', 'api_name', 'method', 'api_url']];
      filtered.forEach((item) => {
        const apis = Array.isArray(item.apis) ? item.apis : [];
        if (!apis.length) {
          rows.push([item.query_pk, item.query_title, '', '', '', '']);
        } else {
          apis.forEach((a) => rows.push([item.query_pk, item.query_title, a.api_pk, a.api_name, a.method, a.api_url]));
        }
      });
      downloadTextFile('api-mappings.csv', rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv');
    }
    toast.success(`Exported ${filtered.length} mapping${filtered.length !== 1 ? 's' : ''} as ${format.toUpperCase()}`);
  };

  // Columns for @tanstack/react-table v9
  const columns = useMemo(
    () => [
      columnHelper.accessor('query_pk', {
        header: 'PK',
        cell: (info) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Q#{info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('query_title', {
        header: 'Query Title',
        cell: (info) => (
          <div className="max-w-[300px] truncate font-medium text-[13px] text-foreground" title={info.getValue()}>
            {info.getValue()}
          </div>
        ),
      }),
      columnHelper.accessor(
        (row) => (Array.isArray(row.apis) ? [...new Set(row.apis.map((a) => a.method))].join(',') : ''),
        {
          id: 'methods',
          header: 'Method',
          cell: ({ row }) => {
            const apis = Array.isArray(row.original.apis) ? row.original.apis : [];
            const uniqueMethods = [...new Set(apis.map((a) => a.method))];
            return (
              <div className="flex flex-wrap gap-1">
                {uniqueMethods.map((m) => (
                  <span
                    key={m}
                    className={cn(
                      'inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                      methodBadgeClasses(m, darkMode)
                    )}
                  >
                    {m}
                  </span>
                ))}
              </div>
            );
          },
        }
      ),
      columnHelper.accessor((row) => (Array.isArray(row.apis) ? row.apis.length : 0), {
        id: 'endpoint_count',
        header: 'Endpoints',
        cell: (info) => {
          const count = info.getValue();
          return (
            <Badge variant={count > 1 ? 'brand' : 'secondary'} className="font-mono tabular-nums">
              {count}
            </Badge>
          );
        },
      }),
      columnHelper.accessor(
        (row) => (Array.isArray(row.apis) && row.apis[0] ? row.apis[0].api_url : ''),
        {
          id: 'primary_url',
          header: 'Primary Endpoint URL',
          cell: ({ row }) => {
            const apis = Array.isArray(row.original.apis) ? row.original.apis : [];
            const first = apis[0];
            if (!first) return <span className="text-subtle">—</span>;
            return (
              <div className="flex items-center gap-1.5 max-w-[320px]">
                <code className="truncate font-mono text-[11px] text-sky-600 dark:text-sky-400">
                  {first.api_url}
                </code>
                {apis.length > 1 && (
                  <span className="shrink-0 text-[10px] text-subtle">+{apis.length - 1}</span>
                )}
              </div>
            );
          },
        }
      ),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const item = row.original;
          const firstUrl = item.apis?.[0]?.api_url || '';
          return (
            <div className="flex items-center justify-end gap-1">
              {firstUrl && (
                <CopyIconBtn
                  text={firstUrl}
                  k={`tbl-url-${item.query_pk}`}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  title="Copy primary URL"
                />
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Inspect mapping"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedItem(item);
                }}
              >
                <Eye size={13} />
              </Button>
            </div>
          );
        },
      }),
    ],
    [darkMode, copiedKey, handleCopy]
  );

  const table = useTable({
    features: apiTableFeatures,
    data: filtered,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  });

  const pageCount = Math.max(1, table.getPageCount());
  const currentRows = table.getRowModel().rows;
  const startIdx = filtered.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const endIdx = Math.min(filtered.length, (pagination.pageIndex + 1) * pagination.pageSize);

  return (
    <div
      className="flex flex-col gap-3 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--brand-accent)] bg-card px-12 py-10 elevated-shadow">
            <Upload size={28} className="text-[var(--brand-accent-text)]" />
            <p className="text-sm font-semibold text-foreground">Drop JSON mapping file to load</p>
            <p className="text-xs text-muted-foreground">Supports the query_api_mapping array format</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[17px] font-semibold tracking-tight text-foreground">
            Query ↔ API Explorer
          </h1>
          {isCustomData ? (
            <Badge variant="brand">Custom: {customFileName}</Badge>
          ) : (
            <Badge variant="secondary">Embedded Vendis catalog</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCustomData && (
            <Button variant="outline" size="sm" onClick={resetToDefault} className="bg-card">
              <RotateCcw size={13} />
              Reset default
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" disabled={!filtered.length} className="bg-card">
                <Download size={13} />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => exportFiltered('json')}>
                Export filtered JSON ({filtered.length})
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportFiltered('csv')}>
                Export filtered CSV ({filtered.length})
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="brand" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} />
            Upload JSON
          </Button>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
        </div>
      </div>

      {/* Real-data Overview KPIs + Method Distribution Chart */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-[1fr_1fr_1fr_1.35fr]">
        <StatCard
          label="Total queries"
          value={stats.totalQueries.toLocaleString()}
          subtext={`${filtered.length} matching`}
          icon={Layers}
          tone="brand"
        />
        <StatCard
          label="Mapped endpoints"
          value={stats.totalEndpoints.toLocaleString()}
          subtext={`${(stats.totalEndpoints / Math.max(1, stats.totalQueries)).toFixed(1)} avg / query`}
          icon={Route}
        />
        <StatCard
          label="Multi-API queries"
          value={stats.multiApiCount.toLocaleString()}
          subtext={mappingFilter === 'multi' ? 'Filter active' : 'Click to filter'}
          icon={GitBranch}
          active={mappingFilter === 'multi'}
          onClick={() => {
            setMappingFilter((m) => (m === 'multi' ? 'all' : 'multi'));
            setPagination((p) => ({ ...p, pageIndex: 0 }));
          }}
        />
        <div className="col-span-2 xl:col-span-1 flex flex-col justify-center gap-1 rounded-xl border border-border bg-card px-3.5 py-2 surface-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-medium text-muted-foreground">HTTP methods</span>
            <div className="flex items-center gap-2 text-[10px] font-mono text-subtle">
              {stats.chartData.map((d) => (
                <span key={d.name} className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: d.fill }} />
                  {d.name}: {d.count}
                </span>
              ))}
            </div>
          </div>
          <div className="h-[34px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.chartData}
                layout="vertical"
                margin={{ top: 0, right: 8, left: -12, bottom: 0 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  tick={{ fontSize: 10, fill: darkMode ? '#a1a1aa' : '#52525b', fontFamily: 'JetBrains Mono' }}
                />
                <RechartsTooltip
                  cursor={{ fill: darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                  contentStyle={{
                    backgroundColor: darkMode ? '#141419' : '#ffffff',
                    border: `1px solid ${darkMode ? '#32323c' : '#e4e4e7'}`,
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Unified Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 surface-shadow">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
          <Input
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
            placeholder="Search queries, PKs, API names, URLs…"
            className="h-7.5 pl-7 pr-7 text-xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Method filter pills */}
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
          {['ALL', ...stats.methods].map((method) => {
            const active = methodFilter === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => {
                  setMethodFilter(method);
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
                }}
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-all',
                  active
                    ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {method === 'ALL' ? 'All methods' : method}
              </button>
            );
          })}
        </div>

        {/* Mapping cardinality filter */}
        <Select
          value={mappingFilter}
          onValueChange={(value) => {
            setMappingFilter(value);
            setPagination((p) => ({ ...p, pageIndex: 0 }));
          }}
        >
          <SelectTrigger className="h-8 w-[140px] text-xs bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All mappings</SelectItem>
            <SelectItem value="single">Single API (1)</SelectItem>
            <SelectItem value="multi">Multi-API (2+)</SelectItem>
          </SelectContent>
        </Select>

        {/* Right: Count + View switcher */}
        <div className="ml-auto flex items-center gap-2.5">
          <span className="hidden sm:inline text-[11px] text-muted-foreground tabular-nums">
            {filtered.length} of {data.length}
          </span>
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              aria-pressed={viewMode === 'table'}
              className={cn(
                'inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-all',
                viewMode === 'table'
                  ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Table2 size={12} />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-all',
                viewMode === 'grid'
                  ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <LayoutGrid size={12} />
              <span className="hidden sm:inline">Cards</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty states */}
      {data.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-border bg-card p-16 text-center transition-colors hover:border-[var(--brand-accent)]"
        >
          <Inbox size={32} className="mx-auto mb-3 text-subtle" />
          <p className="text-sm font-semibold text-foreground">Drop your JSON file here</p>
          <p className="mt-1 text-xs text-muted-foreground">
            or click to upload a file matching the query_api_mapping format
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-16 text-center surface-shadow">
          <Search size={22} className="mx-auto mb-2.5 text-subtle" />
          <p className="text-sm font-semibold text-foreground">No matching mappings</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try clearing your search or switching method / mapping filters.
          </p>
          <Button
            variant="outline"
            size="xs"
            className="mt-4"
            onClick={() => {
              setSearchTerm('');
              setMethodFilter('ALL');
              setMappingFilter('all');
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : viewMode === 'table' ? (
        /* Data Table View (@tanstack/react-table v9) */
        <div className="overflow-hidden rounded-xl border border-border bg-card surface-shadow">
          <div className="overflow-x-auto log-scroll">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border bg-muted/40">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const dir = header.column.getIsSorted();
                      return (
                        <th
                          key={header.id}
                          className={cn(
                            'whitespace-nowrap px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground',
                            header.id === 'actions' && 'text-right w-20'
                          )}
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                            >
                              <table.FlexRender header={header} />
                              <SortIcon direction={dir} />
                            </button>
                          ) : (
                            <table.FlexRender header={header} />
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border/80">
                {currentRows.map((row) => {
                  const isRowSelected = selectedItem?.query_pk === row.original.query_pk;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedItem(row.original)}
                      className={cn(
                        'cursor-pointer transition-colors',
                        isRowSelected
                          ? 'bg-[var(--brand-accent-soft)] shadow-[inset_3px_0_0_var(--brand-accent)]'
                          : 'hover:bg-muted/35'
                      )}
                    >
                      {row.getAllCells().map((cell) => (
                        <td key={cell.id} className="px-3.5 py-2 align-middle">
                          <table.FlexRender cell={cell} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 tabular-nums">
              <span>
                Showing <strong className="font-medium text-foreground">{startIdx}</strong>–
                <strong className="font-medium text-foreground">{endIdx}</strong> of{' '}
                <strong className="font-medium text-foreground">{filtered.length}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline text-[11px] text-subtle">Rows</span>
                <Select
                  value={String(pagination.pageSize)}
                  onValueChange={(v) => setPagination({ pageIndex: 0, pageSize: Number(v) })}
                >
                  <SelectTrigger className="h-7 w-[66px] text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[10, 15, 25, 50].map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <span className="px-1 font-mono text-[11px] tabular-nums">
                {pagination.pageIndex + 1} / {pageCount}
              </span>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={13} />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                  aria-label="Next page"
                >
                  <ChevronRight size={13} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Refined Card Grid View */
        <div
          className="grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}
        >
          {filtered.map((item) => {
            const apis = Array.isArray(item.apis) ? item.apis : [];
            const isCardSelected = selectedItem?.query_pk === item.query_pk;
            return (
              <div
                key={item.query_pk}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItem(item);
                  }
                }}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-xl border bg-card surface-shadow transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ring)]',
                  isCardSelected
                    ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)]/35 ring-1 ring-[var(--brand-accent-ring)]/40'
                    : 'border-border hover:border-border-strong'
                )}
              >
                <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Network size={12} className="shrink-0 text-[var(--brand-accent-text)]" />
                      <h3 className="truncate text-[13px] font-semibold text-foreground">
                        {item.query_title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                      Q#{item.query_pk}
                    </span>
                    <CopyIconBtn
                      text={String(item.query_pk)}
                      k={`${item.query_pk}-pk`}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                      title="Copy query PK"
                    />
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-subtle">
                    <span>
                      {apis.length} API{apis.length !== 1 ? 's' : ''}
                    </span>
                    <span className="opacity-0 transition-opacity group-hover:opacity-100 text-[var(--brand-accent-text)]">
                      Inspect →
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {apis.map((api) => (
                      <div
                        key={api.api_pk}
                        className="rounded-lg border border-border/80 bg-background/70 px-2.5 py-2 space-y-1"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                              methodBadgeClasses(api.method, darkMode)
                            )}
                          >
                            {api.method}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                            {api.api_name}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-subtle tabular-nums">
                            #{api.api_pk}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-sky-600 dark:text-sky-400">
                            {api.api_url}
                          </code>
                          <CopyIconBtn
                            text={api.api_url}
                            k={`${api.api_pk}-url`}
                            copiedKey={copiedKey}
                            onCopy={handleCopy}
                            title="Copy endpoint URL"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mapping Detail Drawer */}
      <ApiDetailSheet
        item={selectedItem}
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
        darkMode={darkMode}
        copiedKey={copiedKey}
        onCopy={handleCopy}
      />
    </div>
  );
}
