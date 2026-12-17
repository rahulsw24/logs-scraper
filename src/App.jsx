import { useState, useMemo, useEffect } from 'react';
import { Analytics } from "@vercel/analytics/react"
import { PROJECT_ENV_CONFIG } from './config/projects';
import { buildAccentPalette } from './utils/color';
import AppHeader from './components/AppHeader';
import LogStreamPage from './pages/LogStreamPage';
import ApiExplorerPage from './pages/ApiExplorerPage';
import TablesInfoPage from './pages/TablesInfo/TablesInfoPage';

// ===========================================================================
// Root App — shared chrome, theme, and page switcher
// ===========================================================================

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [page, setPage] = useState('logs'); // 'logs' | 'explorer' | 'tables'
  const [project, setProject] = useState('Vendis');
  const [environment, setEnvironment] = useState('prod');

  useEffect(() => {
    const availableEnvironments = Object.keys(PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis);
    if (!availableEnvironments.includes(environment)) {
      setEnvironment(availableEnvironments[0] || 'prod');
    }
  }, [project, environment]);

  const accent = useMemo(() => buildAccentPalette(project, environment, darkMode), [project, environment, darkMode]);

  const bg = darkMode ? 'bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900';
  const panel = darkMode ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200';
  const panelSoft = darkMode ? 'bg-neutral-900/60 border-neutral-800' : 'bg-neutral-50 border-neutral-200';
  const inputCls = darkMode
    ? 'bg-neutral-950 border-neutral-800 text-neutral-100'
    : 'bg-white border-neutral-300 text-neutral-900';
  const labelCls = darkMode ? 'text-neutral-500' : 'text-neutral-500';
  const mutedCls = darkMode ? 'text-neutral-500' : 'text-neutral-500';

  return (
    <div className={`min-h-screen font-mono transition-colors duration-150 overflow-x-hidden ${bg}`}>
      {/* Signature accent rail — tints with the active page/environment */}
      <div className="h-1 w-full transition-colors duration-300" style={{ backgroundColor: accent.topbar }} />

      <div className="w-full px-6 py-6">
        <AppHeader
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          page={page}
          setPage={setPage}
          project={project}
          setProject={setProject}
          accent={accent}
          panel={panel}
          inputCls={inputCls}
          mutedCls={mutedCls}
        />

        {page === 'logs' ? (
          <LogStreamPage
            darkMode={darkMode}
            environment={environment}
            setEnvironment={setEnvironment}
            project={project}
            panel={panel}
            panelSoft={panelSoft}
            inputCls={inputCls}
            labelCls={labelCls}
            mutedCls={mutedCls}
          />
        ) : page === 'tables' ? (
          <TablesInfoPage
            darkMode={darkMode}
            project={project}
            environment={environment}
            panel={panel}
            panelSoft={panelSoft}
            inputCls={inputCls}
            labelCls={labelCls}
            mutedCls={mutedCls}
          />
        ) : (
          <ApiExplorerPage
            darkMode={darkMode}
            panel={panel}
            panelSoft={panelSoft}
            inputCls={inputCls}
            labelCls={labelCls}
            mutedCls={mutedCls}
          />
        )}
      </div>

      <style>{`
        .log-scroll { scrollbar-width: thin; scrollbar-color: ${darkMode ? '#404040 transparent' : '#c7c7c7 transparent'}; }
        .log-scroll::-webkit-scrollbar { height: 5px; }
        .log-scroll::-webkit-scrollbar-track { background: transparent; }
        .log-scroll::-webkit-scrollbar-thumb { background: ${darkMode ? '#404040' : '#c7c7c7'}; border-radius: 9999px; }
      `}</style>
      <Analytics />
    </div>
  );
}