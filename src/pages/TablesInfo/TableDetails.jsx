import { useMemo, useState } from 'react';
import { Search, X, KeyRound, Link2, ArrowUpRight, ListChecks, FileCode2, Check, Table2 } from 'lucide-react';
import IconCopyButton from './IconCopyButton';
import { fieldCategory, typeBadgeClasses } from './fieldTypes';
import { foreignKeyLabel, resolveForeignTable } from '../../utils/schemaExport';

function MetaChip({ label, value, copyKey, copiedKey, onCopy, darkMode, mutedCls }) {
  return (
    <div className={`group flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 ${darkMode ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-neutral-50'}`}>
      <div className="min-w-0 flex-1">
        <div className={`text-[10px] font-sans font-bold uppercase tracking-[0.18em] ${mutedCls}`}>{label}</div>
        <div className="mt-0.5 truncate text-[13px] font-sans font-semibold" title={value || ''}>{value || '—'}</div>
      </div>
      {value ? (
        <IconCopyButton
          text={value}
          copyKey={copyKey}
          copiedKey={copiedKey}
          onCopy={onCopy}
          darkMode={darkMode}
          size="sm"
          className={copiedKey === copyKey ? '' : 'opacity-0 group-hover:opacity-100'}
        />
      ) : null}
    </div>
  );
}

function SkeletonRows({ darkMode }) {
  return Array.from({ length: 8 }).map((_, i) => (
    <tr key={i} className={darkMode ? 'border-neutral-800' : 'border-neutral-200'}>
      {[24, 160, 80, 120, 120].map((w, j) => (
        <td key={j} className="px-3 py-3">
          <div className={`h-3 animate-pulse rounded ${darkMode ? 'bg-neutral-800' : 'bg-neutral-200'}`} style={{ width: w }} />
        </td>
      ))}
      <td />
    </tr>
  ));
}

export default function TableDetails({
  darkMode, accent, inputCls, mutedCls,
  table, fields, loadingFields, allTables, onSelectTable,
  copiedKey, onCopy, onCopySql,
}) {
  const [fieldSearch, setFieldSearch] = useState('');

  const filteredFields = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    if (!q) return fields;
    return fields.filter((field) =>
      [field.name, field.type, field.actual_type, foreignKeyLabel(field.foreign_key)]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [fields, fieldSearch]);

  const relationCount = useMemo(() => fields.filter((f) => foreignKeyLabel(f.foreign_key)).length, [fields]);
  const borderCls = darkMode ? 'border-neutral-800' : 'border-neutral-200';

  return (
    <div className={`flex h-full min-h-0 flex-col overflow-hidden rounded-xl border ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-white'}`}>
      {/* Header */}
      <div className={`shrink-0 border-b p-4 ${borderCls}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className={`text-[10px] font-sans font-bold uppercase tracking-[0.18em] ${mutedCls}`}>Selected table</div>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <Table2 size={18} style={{ color: accent.text }} className="shrink-0" />
              <span className="truncate font-mono text-lg font-bold" style={{ color: accent.text }} title={table.table_name}>
                {table.table_name}
              </span>
              <IconCopyButton text={table.table_name} copyKey={`selected-${table.pk}`} copiedKey={copiedKey} onCopy={onCopy} darkMode={darkMode} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-md border px-2 py-1 font-mono text-[11px] ${darkMode ? 'border-neutral-800 bg-neutral-900 text-neutral-300' : 'border-neutral-200 bg-neutral-50 text-neutral-700'}`}>
              pk #{table.pk}
            </span>
            <button
              type="button"
              disabled={loadingFields || fields.length === 0}
              onClick={() => onCopySql(`sql-${table.pk}`)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-sans font-bold transition-colors disabled:opacity-40 ${darkMode ? 'border-neutral-800 hover:bg-neutral-900' : 'border-neutral-200 hover:bg-neutral-100'}`}
              title="Copy CREATE TABLE statement"
            >
              {copiedKey === `sql-${table.pk}` ? <Check size={12} /> : <FileCode2 size={12} />}
              {copiedKey === `sql-${table.pk}` ? 'Copied' : 'Copy SQL'}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <MetaChip label="Entity" value={table.entity_name} copyKey={`meta-${table.pk}-entity`} copiedKey={copiedKey} onCopy={onCopy} darkMode={darkMode} mutedCls={mutedCls} />
          <MetaChip label="Alias" value={table.alias_name} copyKey={`meta-${table.pk}-alias`} copiedKey={copiedKey} onCopy={onCopy} darkMode={darkMode} mutedCls={mutedCls} />
          <MetaChip label="App label" value={table.app_label} copyKey={`meta-${table.pk}-app`} copiedKey={copiedKey} onCopy={onCopy} darkMode={darkMode} mutedCls={mutedCls} />
          <MetaChip label="Model" value={table.model} copyKey={`meta-${table.pk}-model`} copiedKey={copiedKey} onCopy={onCopy} darkMode={darkMode} mutedCls={mutedCls} />
        </div>
      </div>

      {/* Fields toolbar */}
      <div className={`flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-2.5 ${borderCls}`}>
        <div className="flex items-center gap-2 text-[10px] font-sans font-bold uppercase tracking-[0.18em]">
          <span className={mutedCls}>Fields</span>
          <span className="rounded-full px-2 py-0.5 text-white" style={{ backgroundColor: accent.btn }}>
            {loadingFields ? '…' : fields.length}
          </span>
          {relationCount > 0 && (
            <span className={`inline-flex items-center gap-1 normal-case tracking-normal ${mutedCls}`}>
              <Link2 size={11} /> {relationCount} relation{relationCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="relative ml-auto w-full max-w-[260px]">
          <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedCls}`} />
          <input
            type="text"
            value={fieldSearch}
            onChange={(event) => setFieldSearch(event.target.value)}
            placeholder="Filter fields…"
            className={`w-full rounded-md border py-1.5 pl-8 pr-7 text-xs outline-none ${inputCls}`}
          />
          {fieldSearch && (
            <button type="button" onClick={() => setFieldSearch('')} className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedCls}`} aria-label="Clear field filter">
              <X size={12} />
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={fields.length === 0}
          onClick={() => onCopy(fields.map((f) => f.name).join('\n'), `all-fields-${table.pk}`)}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-sans font-bold transition-colors disabled:opacity-40 ${darkMode ? 'border-neutral-800 hover:bg-neutral-900' : 'border-neutral-200 hover:bg-neutral-100'}`}
        >
          {copiedKey === `all-fields-${table.pk}` ? <Check size={12} /> : <ListChecks size={12} />}
          {copiedKey === `all-fields-${table.pk}` ? 'Copied' : 'Copy names'}
        </button>
      </div>

      {/* Fields table */}
      <div className="log-scroll min-h-0 flex-1 overflow-auto">
        {!loadingFields && fields.length === 0 ? (
          <div className={`flex h-full min-h-[200px] items-center justify-center p-8 text-sm font-sans ${mutedCls}`}>
            No field metadata available for this table.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className={`sticky top-0 z-10 ${darkMode ? 'bg-neutral-900' : 'bg-neutral-50'}`}>
              <tr className={`border-b font-sans text-[10px] font-bold uppercase tracking-[0.14em] ${borderCls} ${mutedCls}`}>
                <th className="w-10 px-3 py-2 text-right">#</th>
                <th className="px-3 py-2">Field</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Actual type</th>
                <th className="px-3 py-2">Foreign key</th>
                <th className="w-10 px-3 py-2" />
              </tr>
            </thead>
            <tbody className={`divide-y ${darkMode ? 'divide-neutral-800/70' : 'divide-neutral-100'}`}>
              {loadingFields ? (
                <SkeletonRows darkMode={darkMode} />
              ) : filteredFields.length === 0 ? (
                <tr>
                  <td colSpan={6} className={`p-8 text-center font-sans ${mutedCls}`}>No fields match “{fieldSearch}”.</td>
                </tr>
              ) : (
                filteredFields.map((field, index) => {
                  const category = fieldCategory(field);
                  const fkText = foreignKeyLabel(field.foreign_key);
                  const fkTarget = fkText ? resolveForeignTable(field.foreign_key, allTables) : null;
                  const isPk = field.name === 'id' || field.name === 'pk';
                  const copyKey = `field-${table.pk}-${field.name}`;
                  return (
                    <tr
                      key={`${field.name}-${index}`}
                      className={`group transition-colors ${darkMode ? 'hover:bg-neutral-900/70' : 'hover:bg-neutral-50'}`}
                    >
                      <td className={`px-3 py-2 text-right font-mono text-[10px] ${mutedCls}`}>{index + 1}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5 font-mono text-[13px] font-semibold">
                          {isPk && <KeyRound size={12} className="shrink-0 text-amber-400" title="Primary key" />}
                          <span className="break-all">{field.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-block rounded-full border px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.08em] ${typeBadgeClasses(category, darkMode)}`}>
                          {field.type || 'unknown'}
                        </span>
                      </td>
                      <td className={`px-3 py-2 font-mono text-[11px] ${mutedCls}`}>{field.actual_type || '—'}</td>
                      <td className="px-3 py-2">
                        {!fkText ? (
                          <span className={mutedCls}>—</span>
                        ) : fkTarget ? (
                          <button
                            type="button"
                            onClick={() => onSelectTable(fkTarget)}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold hover:underline"
                            style={{ color: accent.text, backgroundColor: `${accent.btn}1a` }}
                            title={`Open ${fkTarget.table_name}`}
                          >
                            <Link2 size={11} />
                            {fkText}
                            <ArrowUpRight size={11} />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Link2 size={11} className={mutedCls} />
                            {fkText}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <IconCopyButton
                          text={field.name}
                          copyKey={copyKey}
                          copiedKey={copiedKey}
                          onCopy={onCopy}
                          darkMode={darkMode}
                          size="sm"
                          className={copiedKey === copyKey ? '' : 'opacity-0 group-hover:opacity-100'}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
