import { Sun, Moon, Terminal, Network, Database } from 'lucide-react';
import { PROJECT_ENV_CONFIG } from '../config/projects';

const PAGES = [
  { value: 'logs', label: 'Logs', icon: Terminal },
  { value: 'explorer', label: 'Vendis API', icon: Network },
  { value: 'tables', label: 'Tables Info', icon: Database },
];

// Terminal chrome header — project picker, page switcher, theme toggle.
export default function AppHeader({ darkMode, setDarkMode, page, setPage, project, setProject, accent, panel, inputCls, mutedCls }) {
  return (
    <header className={`rounded-t-xl border px-4 py-3 flex items-center justify-between gap-3 flex-wrap ${panel}`}>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
        </div>
        <label className={`flex items-center gap-2 text-[12px] font-sans font-bold uppercase tracking-[0.18em] ${mutedCls}`}>
          <span>Project name</span>
          <select
            value={project}
            onChange={(e) => setProject(e.target.value)}
            className={`rounded-lg border px-2 py-1 text-[12px] font-sans font-semibold outline-none ${inputCls}`}
          >
            {Object.keys(PROJECT_ENV_CONFIG).map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2">
        {/* Page switcher */}
        <div className={`flex items-center p-1 rounded-lg border text-xs font-sans font-bold ${darkMode ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-100 border-neutral-200'
          }`}>
          {PAGES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => setPage(value)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all text-[12px]"
              style={page === value
                ? {
                    backgroundColor: accent.btn,
                    color: '#ffffff',
                  }
                : {
                    color: darkMode ? '#8b5cf6' : '#6b7280',
                  }}
            >
              <Icon size={12} /> {label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setDarkMode(!darkMode)}
          className={`p-2 rounded-lg border transition-colors ${darkMode
            ? 'bg-neutral-950 border-neutral-800 text-amber-400 hover:bg-neutral-800'
            : 'bg-neutral-50 border-neutral-300 text-neutral-600 hover:bg-neutral-100'
            }`}
          aria-label="Toggle theme"
        >
          {darkMode ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </div>
    </header>
  );
}
