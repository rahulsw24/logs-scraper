import { useEffect, useRef, useState } from 'react';
import { Download, ChevronDown, X, FileCode2, FileJson, FileSpreadsheet, Workflow } from 'lucide-react';
import { EXPORT_FORMATS } from '../../utils/schemaExport';

const FORMAT_ICONS = { sql: FileCode2, dbml: Workflow, json: FileJson, csv: FileSpreadsheet };

export default function ExportMenu({ darkMode, accent, tableCount, exportState, onExport, onCancel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handle = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  if (exportState) {
    const pct = exportState.total ? Math.round((exportState.done / exportState.total) * 100) : 0;
    return (
      <div className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-sans font-bold ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-neutral-50'}`}>
        <div className="flex flex-col gap-1 min-w-[160px]">
          <span>Exporting {exportState.format.toUpperCase()} · {exportState.done}/{exportState.total}</span>
          <div className={`h-1 w-full overflow-hidden rounded-full ${darkMode ? 'bg-neutral-800' : 'bg-neutral-200'}`}>
            <div className="h-full transition-all duration-200" style={{ width: `${pct}%`, backgroundColor: accent.btn }} />
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className={`rounded-md p-1 ${darkMode ? 'hover:bg-neutral-800' : 'hover:bg-neutral-200'}`}
          aria-label="Cancel export"
          title="Cancel export"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={tableCount === 0}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-sans font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${darkMode
          ? 'border-neutral-800 bg-neutral-950 text-neutral-200 hover:border-neutral-600'
          : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400'
          }`}
      >
        <Download size={13} />
        Export schema
        <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className={`absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-xl border shadow-2xl ${darkMode ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'}`}>
          <div className={`border-b px-3 py-2 text-[11px] font-sans ${darkMode ? 'border-neutral-800 text-neutral-400' : 'border-neutral-200 text-neutral-500'}`}>
            Exports all <strong>{tableCount}</strong> tables with every field. Missing field metadata is fetched first.
          </div>
          {EXPORT_FORMATS.map((fmt) => {
            const Icon = FORMAT_ICONS[fmt.value] || FileCode2;
            return (
              <button
                key={fmt.value}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExport(fmt.value);
                }}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs font-sans transition-colors ${darkMode ? 'hover:bg-neutral-800' : 'hover:bg-neutral-100'}`}
              >
                <Icon size={15} style={{ color: accent.text }} />
                <span className="flex-1 font-semibold">{fmt.label}</span>
                <span className={`font-mono text-[10px] ${darkMode ? 'text-neutral-500' : 'text-neutral-400'}`}>.{fmt.ext}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
