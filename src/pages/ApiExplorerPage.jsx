import { useState, useMemo, useRef } from 'react';
import { Search, Copy, Check, Network, Upload, Inbox } from 'lucide-react';
import { EMBEDDED_API_DATA } from '../data/apiMappings';
import { methodBadgeClasses } from '../utils/severity';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

// ===========================================================================
// Page 2 — Query ↔ API Explorer
// ===========================================================================

function CopyBtn({ text, k, copiedKey, onCopy, darkMode, mutedCls }) {
  return (
    <button
      onClick={() => onCopy(text, k)}
      className={`inline-flex items-center justify-center w-6 h-6 rounded transition-colors shrink-0 ${copiedKey === k
        ? 'text-emerald-500'
        : darkMode
          ? `${mutedCls} hover:bg-neutral-800 hover:text-sky-400`
          : `${mutedCls} hover:bg-neutral-100 hover:text-sky-600`
        }`}
      title="Copy"
    >
      {copiedKey === k ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

export default function ApiExplorerPage({ darkMode, panel, inputCls, mutedCls }) {
  const [data, setData] = useState(EMBEDDED_API_DATA);
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedKey, handleCopy] = useCopyToClipboard();
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const loadJSON = (text) => {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        alert('Expected a JSON array.');
        return;
      }
      setData(parsed);
      setSearchTerm('');
    } catch (e) {
      alert('Invalid JSON file: ' + e.message);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => loadJSON(ev.target.result);
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => loadJSON(ev.target.result);
    reader.readAsText(file);
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return data;
    return data.filter((item) => {
      if (item.query_title.toLowerCase().includes(q)) return true;
      if (String(item.query_pk).includes(q)) return true;
      return item.apis.some(
        (a) =>
          a.api_name.toLowerCase().includes(q) ||
          a.api_url.toLowerCase().includes(q) ||
          String(a.api_pk).includes(q)
      );
    });
  }, [data, searchTerm]);

  return (
    <>
      <div className={`border-x px-5 py-2 ${darkMode ? 'border-neutral-800' : 'border-neutral-200'}`}>
        <h1 className="text-lg font-sans font-bold tracking-tight flex items-center gap-2">
          <Network size={16} className="text-sky-400" />
          Query ↔ API Explorer
        </h1>
        <p className={`text-xs mt-0.5 font-sans ${mutedCls}`}>Browse query-to-endpoint mappings</p>
      </div>

      {/* Toolbar */}
      <div className={`border-x border-b rounded-b-xl px-5 py-4 mb-6 flex items-center gap-3 flex-wrap ${panel}`}>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
          <input
            className={`w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none border transition-colors ${inputCls}`}
            placeholder="Search queries or APIs…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-sans font-bold transition-colors ${darkMode
            ? 'border-neutral-800 text-neutral-300 hover:border-sky-500 hover:text-sky-400'
            : 'border-neutral-200 text-neutral-700 hover:border-sky-500 hover:text-sky-600'
            }`}
        >
          <Upload size={13} />
          Upload JSON
        </button>
        <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
        <span className={`text-[11px] font-sans font-bold ml-auto ${mutedCls}`}>
          Showing {filtered.length} of {data.length}
        </span>
      </div>

      {data.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-16 text-center cursor-pointer transition-colors ${dragOver
            ? (darkMode ? 'border-sky-500 bg-sky-500/5' : 'border-sky-500 bg-sky-50')
            : (darkMode ? 'border-neutral-800' : 'border-neutral-300')
            }`}
        >
          <Inbox size={32} className={`mx-auto mb-3 ${mutedCls}`} />
          <p className={`text-sm font-sans font-semibold ${darkMode ? 'text-neutral-300' : 'text-neutral-700'}`}>
            Drop your JSON file here
          </p>
          <p className={`text-xs font-sans mt-1 ${mutedCls}`}>
            or click "Upload JSON" above — supports the query_api_mapping format
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`p-16 text-center text-sm font-sans ${mutedCls}`}>No matches found.</div>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {filtered.map((item) => (
            <div
              key={item.query_pk}
              className={`rounded-xl border overflow-hidden flex flex-col transition-colors hover:border-sky-500/50 ${panel}`}
            >
              <div className={`px-4 py-3 border-b flex items-start justify-between gap-2 ${darkMode ? 'border-neutral-800' : 'border-neutral-200'}`}>
                <div className="text-sm font-sans font-bold leading-snug flex-1">{item.query_title}</div>
                <span className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded shrink-0 ${darkMode ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-100 text-neutral-600'
                  }`}>
                  Q#{item.query_pk}
                </span>
              </div>

              <div className="p-4 flex flex-col gap-3">
                <div className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${darkMode ? 'bg-neutral-950' : 'bg-neutral-50'}`}>
                  <span className={`text-[10px] font-sans font-bold uppercase tracking-wide shrink-0 ${mutedCls}`}>Query</span>
                  <span className="flex-1 min-w-0 truncate text-xs">{item.query_title}</span>
                  <CopyBtn text={item.query_title} k={`${item.query_pk}-title`} copiedKey={copiedKey} onCopy={handleCopy} darkMode={darkMode} mutedCls={mutedCls} />
                </div>
                <div className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${darkMode ? 'bg-neutral-950' : 'bg-neutral-50'}`}>
                  <span className={`text-[10px] font-sans font-bold uppercase tracking-wide shrink-0 ${mutedCls}`}>Query PK</span>
                  <span className="flex-1 min-w-0 truncate text-xs">{item.query_pk}</span>
                  <CopyBtn text={String(item.query_pk)} k={`${item.query_pk}-pk`} copiedKey={copiedKey} onCopy={handleCopy} darkMode={darkMode} mutedCls={mutedCls} />
                </div>

                <div className={`text-[10px] font-sans font-bold uppercase tracking-wide flex items-center gap-2 ${mutedCls}`}>
                  {item.apis.length} API{item.apis.length !== 1 ? 's' : ''}
                  <span className={`flex-1 h-px ${darkMode ? 'bg-neutral-800' : 'bg-neutral-200'}`} />
                </div>

                <div className="flex flex-col gap-2">
                  {item.apis.map((api) => (
                    <div
                      key={api.api_pk}
                      className={`rounded-lg border px-2.5 py-2 flex flex-col gap-1.5 ${darkMode ? 'border-neutral-800' : 'border-neutral-200'}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border shrink-0 ${methodBadgeClasses(api.method, darkMode)}`}>
                          {api.method}
                        </span>
                        <span className="flex-1 min-w-0 truncate text-xs font-sans font-semibold">{api.api_name}</span>
                        <span className={`text-[10px] font-mono shrink-0 ${mutedCls}`}>#{api.api_pk}</span>
                        <CopyBtn text={api.api_name} k={`${api.api_pk}-name`} copiedKey={copiedKey} onCopy={handleCopy} darkMode={darkMode} mutedCls={mutedCls} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex-1 min-w-0 truncate text-[11px] font-mono text-sky-400">{api.api_url}</span>
                        <CopyBtn text={api.api_url} k={`${api.api_pk}-url`} copiedKey={copiedKey} onCopy={handleCopy} darkMode={darkMode} mutedCls={mutedCls} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
