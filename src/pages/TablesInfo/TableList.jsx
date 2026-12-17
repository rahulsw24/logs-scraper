import { Search, X, SearchX } from 'lucide-react';
import IconCopyButton from './IconCopyButton';

function Highlight({ text, query, accentColor }) {
  const value = String(text ?? '');
  const q = query.trim();
  if (!q) return value;
  const index = value.toLowerCase().indexOf(q.toLowerCase());
  if (index < 0) return value;
  return (
    <>
      {value.slice(0, index)}
      <mark className="rounded-sm bg-transparent px-0 underline decoration-2 underline-offset-2" style={{ color: 'inherit', textDecorationColor: accentColor }}>
        {value.slice(index, index + q.length)}
      </mark>
      {value.slice(index + q.length)}
    </>
  );
}

export default function TableList({
  darkMode, accent, inputCls, mutedCls,
  tables, filteredTables, searchTerm, setSearchTerm,
  selectedTable, onSelect, cachedFieldCounts, copiedKey, onCopy,
}) {
  return (
    <div className={`flex h-full min-h-0 flex-col overflow-hidden rounded-xl border ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-white'}`}>
      <div className={`shrink-0 border-b p-3 ${darkMode ? 'border-neutral-800' : 'border-neutral-200'}`}>
        <div className="relative">
          <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, entity, model, pk…"
            className={`w-full rounded-lg border py-2 pl-9 pr-8 text-sm outline-none transition-shadow focus:ring-2 ${inputCls}`}
            style={{ '--tw-ring-color': `${accent.btn}55` }}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className={`absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 ${mutedCls} hover:opacity-80`}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className={`mt-2 flex items-center justify-between text-[10px] font-sans font-bold uppercase tracking-[0.18em] ${mutedCls}`}>
          <span>Tables</span>
          <span>{filteredTables.length === tables.length ? tables.length : `${filteredTables.length} / ${tables.length}`}</span>
        </div>
      </div>

      <div className="log-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {filteredTables.length === 0 ? (
          <div className={`flex flex-col items-center gap-2 p-8 text-center text-xs font-sans ${mutedCls}`}>
            <SearchX size={20} />
            No tables match “{searchTerm}”.
          </div>
        ) : (
          <ul className="space-y-1">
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
                    className={`group relative flex cursor-pointer items-center gap-3 rounded-lg border py-2 pl-3 pr-2 outline-none transition-colors focus-visible:ring-2 ${isSelected
                      ? ''
                      : darkMode
                        ? 'border-transparent hover:border-neutral-800 hover:bg-neutral-900'
                        : 'border-transparent hover:border-neutral-200 hover:bg-neutral-50'
                      }`}
                    style={isSelected
                      ? { borderColor: `${accent.btn}88`, backgroundColor: `${accent.btn}1f`, '--tw-ring-color': `${accent.btn}66` }
                      : { '--tw-ring-color': `${accent.btn}66` }}
                  >
                    {isSelected && (
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full" style={{ backgroundColor: accent.btn }} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate font-mono text-[13px] font-semibold"
                        style={isSelected ? { color: accent.text } : undefined}
                        title={table.table_name}
                      >
                        <Highlight text={table.table_name} query={searchTerm} accentColor={accent.btn} />
                      </div>
                      <div className={`mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-sans ${mutedCls}`}>
                        <span className="truncate"><Highlight text={table.entity_name || table.model} query={searchTerm} accentColor={accent.btn} /></span>
                        {fieldCount !== undefined && (
                          <span className="shrink-0">· {fieldCount} field{fieldCount !== 1 ? 's' : ''}</span>
                        )}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${darkMode ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-100 text-neutral-600'}`}>
                      #{table.pk}
                    </span>
                    <IconCopyButton
                      text={table.table_name}
                      copyKey={`table-${table.pk}-name`}
                      copiedKey={copiedKey}
                      onCopy={onCopy}
                      darkMode={darkMode}
                      size="sm"
                      className={copiedKey === `table-${table.pk}-name` ? '' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'}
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
