import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Database,
  RefreshCw,
  AlertTriangle,
  X,
  Layers,
  Rows3,
  Link2,
  KeyRound,
  PanelLeft,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { PROJECT_ENV_CONFIG, getProjectApiBase } from '@/config/projects';
import { fetchContentTypes, fetchContentTypeFields, runWithConcurrency } from '@/utils/tablesApi';
import { buildSchemaExport, downloadTextFile, foreignKeyLabel } from '@/utils/schemaExport';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import StatCard from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import TableList, { TableListSkeleton } from './TableList';
import TableDetails from './TableDetails';
import ExportMenu from './ExportMenu';

const EXPORT_CONCURRENCY = 6;

export default function TablesInfoPage({ darkMode, project, environment, onSwitchProjectEnv }) {
  const configToken = useMemo(() => {
    const envConfig = PROJECT_ENV_CONFIG[project]?.[environment] || PROJECT_ENV_CONFIG.Vendis.prod;
    return envConfig?.token || '';
  }, [project, environment]);

  const apiBase = useMemo(
    () => `${getProjectApiBase(project, environment)}/aggregate/v2`,
    [project, environment]
  );

  const envLabel = PROJECT_ENV_CONFIG[project]?.[environment]?.label || environment;
  const hasToken = Boolean(configToken.trim());

  // List of configured environments with tokens for quick one-click switching
  const configuredEnvs = useMemo(() => {
    const list = [];
    Object.entries(PROJECT_ENV_CONFIG).forEach(([projName, envs]) => {
      Object.entries(envs).forEach(([envKey, cfg]) => {
        if (cfg.token?.trim()) {
          list.push({
            project: projName,
            environment: envKey,
            label: cfg.label,
            ascentColor: cfg.ascentColor,
            poolId: cfg.poolId,
          });
        }
      });
    });
    return list;
  }, []);

  const [tables, setTables] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [appFilter, setAppFilter] = useState('ALL');
  const [selectedTable, setSelectedTable] = useState(null);
  const [fields, setFields] = useState([]);
  const [loadingTables, setLoadingTables] = useState(() => Boolean(configToken.trim()));
  const [loadingFields, setLoadingFields] = useState(false);
  const [error, setError] = useState('');
  const [exportState, setExportState] = useState(null);
  const [cachedFieldCounts, setCachedFieldCounts] = useState({});
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [copiedKey, rawHandleCopy] = useCopyToClipboard();

  const handleCopy = useCallback((text, key) => {
    rawHandleCopy(text, key, (ok) => {
      if (ok) toast.success('Copied to clipboard');
      else toast.error('Unable to copy');
    });
  }, [rawHandleCopy]);

  const fieldsCacheRef = useRef(new Map());
  const loadIdRef = useRef(0);
  const selectIdRef = useRef(0);
  const exportAbortRef = useRef(null);

  const syncCachedCounts = (cache) => {
    if (cache !== fieldsCacheRef.current) return;
    setCachedFieldCounts(Object.fromEntries([...cache.entries()].map(([pk, list]) => [pk, list.length])));
  };

  const fetchTableFields = async (table, activeToken = configToken.trim()) => {
    if (!table || !activeToken) {
      setFields([]);
      return;
    }

    const requestId = ++selectIdRef.current;
    const cache = fieldsCacheRef.current;
    setSelectedTable(table);
    setMobileListOpen(false);
    setError('');

    if (cache.has(table.pk)) {
      setFields(cache.get(table.pk));
      setLoadingFields(false);
      return;
    }

    setLoadingFields(true);
    setFields([]);

    try {
      const list = await fetchContentTypeFields(apiBase, activeToken, table.pk);
      cache.set(table.pk, list);
      syncCachedCounts(cache);
      if (requestId === selectIdRef.current) setFields(list);
    } catch (err) {
      if (requestId === selectIdRef.current) {
        setError(err.message || 'Unable to load table fields.');
        setFields([]);
      }
    } finally {
      if (requestId === selectIdRef.current) setLoadingFields(false);
    }
  };

  const loadTables = async (activeToken = configToken.trim()) => {
    const loadId = ++loadIdRef.current;
    selectIdRef.current += 1;
    exportAbortRef.current?.abort();
    fieldsCacheRef.current = new Map();
    setCachedFieldCounts({});
    setTables([]);
    setFields([]);
    setSelectedTable(null);
    setAppFilter('ALL');
    setLoadingFields(false);

    if (!activeToken) {
      setError('');
      setLoadingTables(false);
      return;
    }

    setLoadingTables(true);
    setError('');

    try {
      const nextTables = await fetchContentTypes(apiBase, activeToken);
      if (loadId !== loadIdRef.current) return;
      setTables(nextTables);
      if (nextTables.length > 0) {
        fetchTableFields(nextTables[0], activeToken);
      }
    } catch (err) {
      if (loadId !== loadIdRef.current) return;
      setError(err.message || 'Unable to load table inventory.');
      setTables([]);
      setFields([]);
      setSelectedTable(null);
    } finally {
      if (loadId === loadIdRef.current) setLoadingTables(false);
    }
  };

  // Initial fetch for the active (project, environment) key
  useEffect(() => {
    const activeToken = configToken.trim();
    if (!activeToken) return undefined;
    let cancelled = false;
    const controller = new AbortController();

    fetchContentTypes(apiBase, activeToken, controller.signal)
      .then((nextTables) => {
        if (cancelled) return;
        setTables(nextTables);
        setLoadingTables(false);
        if (nextTables.length > 0) {
          fetchTableFields(nextTables[0], activeToken);
        }
      })
      .catch((err) => {
        if (cancelled || err?.name === 'AbortError') return;
        setError(err.message || 'Unable to load table inventory.');
        setTables([]);
        setLoadingTables(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
      exportAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExport = async (format) => {
    const activeToken = configToken.trim();
    if (!tables.length || !activeToken || exportAbortRef.current) return;

    const controller = new AbortController();
    exportAbortRef.current = controller;
    const cache = fieldsCacheRef.current;
    const snapshotTables = tables;
    const missing = snapshotTables.filter((t) => !cache.has(t.pk));
    const failures = [];
    let done = snapshotTables.length - missing.length;
    setExportState({ format, done, total: snapshotTables.length });
    setError('');

    try {
      await runWithConcurrency(missing, EXPORT_CONCURRENCY, async (table) => {
        if (controller.signal.aborted) return;
        try {
          const list = await fetchContentTypeFields(apiBase, activeToken, table.pk, controller.signal);
          cache.set(table.pk, list);
        } catch (err) {
          if (!controller.signal.aborted) {
            failures.push({ pk: table.pk, table_name: table.table_name, error: err.message });
          }
        }
        done += 1;
        if (!controller.signal.aborted) setExportState({ format, done, total: snapshotTables.length });
      });

      if (controller.signal.aborted) return;
      syncCachedCounts(cache);

      const fieldsByPk = Object.fromEntries(snapshotTables.map((t) => [t.pk, cache.get(t.pk) || []]));
      const { content, mime, filename } = buildSchemaExport(format, {
        project,
        environment,
        apiBase,
        generatedAt: new Date().toISOString(),
        tables: snapshotTables,
        fieldsByPk,
        failures,
      });
      downloadTextFile(filename, content, mime);

      if (failures.length) {
        const msg =
          `Exported ${filename}, but fields could not be loaded for ${failures.length} table(s): ` +
          failures.map((f) => f.table_name).join(', ');
        setError(msg);
        toast.warning(`Exported with ${failures.length} warning(s)`, { description: filename });
      } else {
        toast.success(`Exported ${filename}`, { description: `${snapshotTables.length} tables included` });
      }
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null;
        setExportState(null);
      }
    }
  };

  const cancelExport = () => {
    exportAbortRef.current?.abort();
    exportAbortRef.current = null;
    setExportState(null);
    toast.info('Schema export cancelled');
  };

  const copySelectedTableSql = (copyKey) => {
    if (!selectedTable) return;
    const { content } = buildSchemaExport('sql', {
      project,
      environment,
      apiBase,
      generatedAt: new Date().toISOString(),
      tables: [selectedTable],
      fieldsByPk: { [selectedTable.pk]: fields },
      failures: [],
    });
    handleCopy(content, copyKey);
  };

  const filteredTables = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tables.filter((table) => {
      if (appFilter !== 'ALL' && table.app_label !== appFilter) return false;
      if (!q) return true;
      const haystack = [
        table.table_name,
        table.entity_name,
        table.alias_name,
        table.model,
        table.app_label,
        String(table.pk),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [tables, searchTerm, appFilter]);

  const loadedFieldTotal = useMemo(
    () => Object.values(cachedFieldCounts).reduce((sum, n) => sum + n, 0),
    [cachedFieldCounts]
  );

  const selectedRelations = useMemo(
    () => fields.filter((f) => foreignKeyLabel(f.foreign_key)).length,
    [fields]
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-[17px] font-semibold tracking-tight text-foreground">
            Tables Info
          </h1>
          <Badge variant="brand">{envLabel}</Badge>
          <span className="hidden md:inline truncate font-mono text-[11px] text-subtle">
            {project} · {apiBase}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tables.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden bg-card"
              onClick={() => setMobileListOpen(true)}
            >
              <PanelLeft size={13} />
              Tables ({tables.length})
            </Button>
          )}
          <ExportMenu
            tableCount={tables.length}
            exportState={exportState}
            onExport={handleExport}
            onCancel={cancelExport}
          />
          <Button
            variant="brand"
            size="sm"
            onClick={() => loadTables()}
            disabled={loadingTables || !hasToken}
          >
            <RefreshCw size={13} className={loadingTables ? 'animate-spin' : ''} />
            {loadingTables ? 'Loading…' : 'Refresh tables'}
          </Button>
        </div>
      </div>

      {/* KPI Strip when token is configured */}
      {hasToken && (
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <StatCard
            label="Tables loaded"
            value={loadingTables ? '—' : tables.length.toLocaleString()}
            subtext={`${filteredTables.length} visible`}
            icon={Layers}
            tone="brand"
          />
          <StatCard
            label="Fields cached"
            value={loadedFieldTotal.toLocaleString()}
            subtext={`${Object.keys(cachedFieldCounts).length}/${tables.length || 0} tables inspected`}
            icon={Rows3}
          />
          <StatCard
            label="Relations (active)"
            value={loadingFields ? '—' : selectedRelations.toLocaleString()}
            subtext={selectedTable ? selectedTable.table_name : 'No table selected'}
            icon={Link2}
          />
          <StatCard
            label="Active app label"
            value={selectedTable?.app_label || '—'}
            subtext={selectedTable?.model || 'Content-type model'}
            icon={Database}
          />
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1 break-words">{error}</div>
          <Button variant="outline" size="xs" onClick={() => loadTables()}>
            Retry
          </Button>
          <button
            type="button"
            onClick={() => setError('')}
            className="shrink-0 rounded p-1 opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Missing token graceful configuration state */}
      {!hasToken ? (
        <div className="rounded-xl border border-border bg-card p-8 sm:p-12 text-center surface-shadow">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted/70 text-muted-foreground">
            <KeyRound size={22} />
          </div>
          <h2 className="text-base font-semibold text-foreground">
            No bearer token configured for {project} · {envLabel}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-muted-foreground leading-relaxed">
            Add a bearer token in <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">src/config/projects.js</code> for this environment, or switch to one of the pre-configured environments below.
          </p>

          {configuredEnvs.length > 0 && onSwitchProjectEnv && (
            <div className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-2">
              {configuredEnvs.map((entry) => (
                <button
                  key={`${entry.project}-${entry.environment}`}
                  type="button"
                  onClick={() => onSwitchProjectEnv(entry.project, entry.environment)}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-all hover:border-border-strong hover:bg-accent surface-shadow"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: entry.ascentColor }}
                  />
                  <span>{entry.project}</span>
                  <span className="text-subtle">·</span>
                  <span className="text-muted-foreground">{entry.label}</span>
                  <ArrowRight size={12} className="text-subtle" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : loadingTables ? (
        <div
          className="grid gap-3 lg:grid-cols-[310px_minmax(0,1fr)]"
          style={{ height: 'calc(100vh - 208px)', minHeight: 460 }}
        >
          <div className="hidden lg:block overflow-hidden rounded-xl border border-border bg-card surface-shadow">
            <TableListSkeleton />
          </div>
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card p-10 text-xs text-muted-foreground surface-shadow">
            <RefreshCw size={18} className="animate-spin text-[var(--brand-accent-text)]" />
            <span>Loading table inventory from {apiBase}…</span>
          </div>
        </div>
      ) : tables.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card p-16 text-center">
          <Database size={24} className="text-subtle" />
          <p className="text-sm font-semibold text-foreground">No tables loaded</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Click Refresh tables to query the content-types endpoint for this environment.
          </p>
          <Button variant="brand" size="sm" onClick={() => loadTables()} className="mt-2">
            <RefreshCw size={13} />
            Load tables
          </Button>
        </div>
      ) : (
        <div
          className="grid min-h-0 gap-3 lg:grid-cols-[310px_minmax(0,1fr)]"
          style={{ height: 'calc(100vh - 208px)', minHeight: 480 }}
        >
          {/* Desktop Table List */}
          <div className="hidden lg:block min-h-0 h-full">
            <TableList
              tables={tables}
              filteredTables={filteredTables}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              appFilter={appFilter}
              setAppFilter={setAppFilter}
              selectedTable={selectedTable}
              onSelect={(table) => fetchTableFields(table)}
              cachedFieldCounts={cachedFieldCounts}
              copiedKey={copiedKey}
              onCopy={handleCopy}
            />
          </div>

          {/* Mobile Table Picker Sheet */}
          <Sheet open={mobileListOpen} onOpenChange={setMobileListOpen}>
            <SheetContent side="left" className="p-0 w-[320px] max-w-[90vw]" aria-describedby={undefined}>
              <SheetTitle className="sr-only">Browse tables</SheetTitle>
              <div className="flex h-full flex-col pt-10">
                <TableList
                  tables={tables}
                  filteredTables={filteredTables}
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  appFilter={appFilter}
                  setAppFilter={setAppFilter}
                  selectedTable={selectedTable}
                  onSelect={(table) => fetchTableFields(table)}
                  cachedFieldCounts={cachedFieldCounts}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            </SheetContent>
          </Sheet>

          {/* Details Pane */}
          <div className="min-h-0 h-full">
            {selectedTable ? (
              <TableDetails
                key={selectedTable.pk}
                darkMode={darkMode}
                project={project}
                environment={environment}
                apiBase={apiBase}
                table={selectedTable}
                fields={fields}
                loadingFields={loadingFields}
                allTables={tables}
                onSelectTable={(table) => fetchTableFields(table)}
                copiedKey={copiedKey}
                onCopy={handleCopy}
                onCopySql={copySelectedTableSql}
              />
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-border bg-card p-8 text-xs text-muted-foreground surface-shadow">
                Select a table to inspect its schema and relations.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
