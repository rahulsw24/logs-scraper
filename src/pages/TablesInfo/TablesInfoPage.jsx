import { useEffect, useMemo, useRef, useState } from 'react';
import { Database, RefreshCw, AlertTriangle, X, Layers, Rows3 } from 'lucide-react';
import { PROJECT_ENV_CONFIG, getProjectApiBase } from '../../config/projects';
import { buildAccentPalette } from '../../utils/color';
import { fetchContentTypes, fetchContentTypeFields, runWithConcurrency } from '../../utils/tablesApi';
import { buildSchemaExport, downloadTextFile } from '../../utils/schemaExport';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import TableList from './TableList';
import TableDetails from './TableDetails';
import ExportMenu from './ExportMenu';

// ===========================================================================
// Page 3 — Tables Info
// ===========================================================================

const EXPORT_CONCURRENCY = 6;

function StatPill({ icon: Icon, label, value, darkMode }) {
  return (
    <div className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-neutral-50'}`}>
      <Icon size={13} className={darkMode ? 'text-neutral-500' : 'text-neutral-400'} />
      <span className={`text-[10px] font-sans font-bold uppercase tracking-[0.16em] ${darkMode ? 'text-neutral-500' : 'text-neutral-500'}`}>{label}</span>
      <span className="font-mono text-xs font-bold">{value}</span>
    </div>
  );
}

export default function TablesInfoPage({ darkMode, project, environment, panel, inputCls, mutedCls }) {
  const configToken = useMemo(() => {
    const envConfig = PROJECT_ENV_CONFIG[project]?.[environment] || PROJECT_ENV_CONFIG.Vendis.prod;
    return envConfig?.token || '';
  }, [project, environment]);

  const apiBase = useMemo(
    () => `${getProjectApiBase(project, environment)}/aggregate/v2`,
    [project, environment]
  );

  const accent = useMemo(() => buildAccentPalette(project, environment, darkMode), [project, environment, darkMode]);
  const envLabel = PROJECT_ENV_CONFIG[project]?.[environment]?.label || environment;

  const [tables, setTables] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTable, setSelectedTable] = useState(null);
  const [fields, setFields] = useState([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingFields, setLoadingFields] = useState(false);
  const [error, setError] = useState('');
  const [exportState, setExportState] = useState(null);
  const [cachedFieldCounts, setCachedFieldCounts] = useState({});
  const [copiedKey, handleCopy] = useCopyToClipboard();

  // Field metadata cache per table pk. Replaced (not cleared) on reload so
  // late responses from a previous project/environment land in a stale map.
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
    setLoadingFields(false);

    if (!activeToken) {
      setError('Add a bearer token to the project config for this environment.');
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

  useEffect(() => {
    loadTables(configToken.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configToken, project, environment]);

  useEffect(() => () => exportAbortRef.current?.abort(), []);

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
        setError(
          `Exported ${filename}, but fields could not be loaded for ${failures.length} table(s): ` +
          failures.map((f) => f.table_name).join(', ')
        );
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
    if (!q) return tables;

    return tables.filter((table) => {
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
  }, [tables, searchTerm]);

  const loadedFieldTotal = useMemo(
    () => Object.values(cachedFieldCounts).reduce((sum, n) => sum + n, 0),
    [cachedFieldCounts]
  );

  return (
    <div className={`flex flex-col border-x border-b rounded-b-xl px-5 py-5 ${panel}`} style={{ height: 'calc(100vh - 170px)', minHeight: 520 }}>
      {/* Page header */}
      <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-lg font-sans font-bold tracking-tight">
            <Database size={16} style={{ color: accent.text }} />
            Tables Info
          </h1>
          <div className={`mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-sans ${mutedCls}`}>
            <span className="font-semibold">{project}</span>
            <span>·</span>
            <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white" style={{ backgroundColor: accent.btn }}>
              {envLabel}
            </span>
            <span>·</span>
            <span className="truncate font-mono">{apiBase}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatPill icon={Layers} label="Tables" value={loadingTables ? '…' : tables.length} darkMode={darkMode} />
          <StatPill
            icon={Rows3}
            label="Fields cached"
            value={`${loadedFieldTotal} · ${Object.keys(cachedFieldCounts).length}/${tables.length || 0} tbl`}
            darkMode={darkMode}
          />
          <ExportMenu
            darkMode={darkMode}
            accent={accent}
            tableCount={tables.length}
            exportState={exportState}
            onExport={handleExport}
            onCancel={cancelExport}
          />
          <button
            type="button"
            onClick={() => loadTables()}
            disabled={loadingTables}
            className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-sans font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: accent.btn }}
          >
            <RefreshCw size={13} className={loadingTables ? 'animate-spin' : ''} />
            {loadingTables ? 'Loading…' : 'Refresh tables'}
          </button>
        </div>
      </div>

      {error && (
        <div className={`mb-4 flex shrink-0 items-start gap-3 rounded-lg border px-4 py-3 text-sm ${darkMode ? 'border-rose-500/30 bg-rose-500/10 text-rose-300' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1 break-words">{error}</div>
          <button type="button" onClick={() => setError('')} className="shrink-0 opacity-70 hover:opacity-100" aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}

      {loadingTables ? (
        <div className={`flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-sm ${darkMode ? 'border-neutral-800 text-neutral-400' : 'border-neutral-300 text-neutral-600'}`}>
          <RefreshCw size={18} className="animate-spin" style={{ color: accent.text }} />
          Loading table inventory…
        </div>
      ) : tables.length === 0 ? (
        <div className={`flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-10 text-center text-sm ${darkMode ? 'border-neutral-800 text-neutral-400' : 'border-neutral-300 text-neutral-600'}`}>
          <Database size={22} />
          No tables loaded yet. Add a valid token and click Refresh tables.
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-4" style={{ gridTemplateColumns: 'minmax(280px, 380px) minmax(0, 1fr)' }}>
          <TableList
            darkMode={darkMode}
            accent={accent}
            inputCls={inputCls}
            mutedCls={mutedCls}
            tables={tables}
            filteredTables={filteredTables}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            selectedTable={selectedTable}
            onSelect={(table) => fetchTableFields(table)}
            cachedFieldCounts={cachedFieldCounts}
            copiedKey={copiedKey}
            onCopy={handleCopy}
          />

          {selectedTable ? (
            <TableDetails
              key={selectedTable.pk}
              darkMode={darkMode}
              accent={accent}
              inputCls={inputCls}
              mutedCls={mutedCls}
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
            <div className={`flex h-full items-center justify-center rounded-xl border p-8 text-sm ${mutedCls} ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-white'}`}>
              Select a table to view its schema.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
