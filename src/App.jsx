import { useState, useMemo, useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { buildAccentPalette } from './utils/color';
import {
  STORAGE_KEYS,
  readStoredBool,
  writeStoredBool,
  getValidEnvironment,
  loadAppPreferences,
  saveAppPreferences,
} from './utils/storage';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import AppSidebar, { SidebarContent } from './components/AppSidebar';
import AppHeader from './components/AppHeader';
import CommandPalette from './components/CommandPalette';
import LogStreamPage from './pages/LogStreamPage';
import ApiExplorerPage from './pages/ApiExplorerPage';
import TablesInfoPage from './pages/TablesInfo/TablesInfoPage';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => readStoredBool(STORAGE_KEYS.dark, true));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    readStoredBool(STORAGE_KEYS.sidebarCollapsed, false)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [initialAppPrefs] = useState(() => loadAppPreferences());
  const [page, setPage] = useState(initialAppPrefs.page);
  const [project, setProject] = useState(initialAppPrefs.project);
  const [projectEnvs, setProjectEnvs] = useState(initialAppPrefs.projectEnvs);
  const environment = getValidEnvironment(project, projectEnvs[project]);

  const handleSetEnvironment = (nextEnv) => {
    const validEnv = getValidEnvironment(project, nextEnv);
    setProjectEnvs((prev) => ({ ...prev, [project]: validEnv }));
  };

  const handleSetProject = (nextProject) => {
    setProject(nextProject);
    setProjectEnvs((prev) => {
      if (prev[nextProject] && getValidEnvironment(nextProject, prev[nextProject]) === prev[nextProject]) {
        return prev;
      }
      return { ...prev, [nextProject]: getValidEnvironment(nextProject, prev[nextProject]) };
    });
  };

  useEffect(() => {
    saveAppPreferences({ page, project, projectEnvs });
  }, [page, project, projectEnvs]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    writeStoredBool(STORAGE_KEYS.dark, darkMode);
  }, [darkMode]);

  useEffect(() => {
    writeStoredBool(STORAGE_KEYS.sidebarCollapsed, sidebarCollapsed);
  }, [sidebarCollapsed]);

  const accent = useMemo(
    () => buildAccentPalette(project, environment, darkMode),
    [project, environment, darkMode]
  );

  // Sync dynamic project/environment accent tokens cleanly onto :root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-accent', accent.btn);
    root.style.setProperty('--brand-accent-fg', accent.btnText);
    root.style.setProperty('--brand-accent-text', accent.text);
    root.style.setProperty('--brand-accent-soft', accent.softBg);
    root.style.setProperty('--brand-accent-border', accent.softBorder);
    root.style.setProperty('--brand-accent-ring', accent.ring);
  }, [accent]);

  const handleSelectProjectEnv = (nextProject, nextEnv) => {
    const validEnv = getValidEnvironment(nextProject, nextEnv);
    setProject(nextProject);
    setProjectEnvs((prev) => ({ ...prev, [nextProject]: validEnv }));
  };

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={250}>
        <div className="flex min-h-screen w-full bg-background text-foreground overflow-x-clip">
          {/* Desktop persistent sidebar */}
          <AppSidebar
            page={page}
            setPage={setPage}
            project={project}
            setProject={handleSetProject}
            environment={environment}
            setEnvironment={handleSetEnvironment}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            onOpenCommand={() => setCommandOpen(true)}
          />

          {/* Mobile slide-over sidebar */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetContent side="left" className="p-0" hideClose aria-describedby={undefined}>
              <SheetTitle className="sr-only">Navigation menu</SheetTitle>
              <SidebarContent
                page={page}
                setPage={setPage}
                project={project}
                setProject={handleSetProject}
                environment={environment}
                setEnvironment={handleSetEnvironment}
                isMobile
                onNavigate={() => setMobileMenuOpen(false)}
                onOpenCommand={() => setCommandOpen(true)}
              />
            </SheetContent>
          </Sheet>

          {/* Main column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              page={page}
              project={project}
              environment={environment}
              onOpenCommand={() => setCommandOpen(true)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />

            <main className="flex-1 min-w-0 px-3 py-3 lg:px-4 lg:py-3.5">
              <div className="w-full">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={page}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {page === 'logs' ? (
                      <LogStreamPage
                        key={project}
                        darkMode={darkMode}
                        environment={environment}
                        setEnvironment={handleSetEnvironment}
                        project={project}
                      />
                    ) : page === 'tables' ? (
                      <TablesInfoPage
                        key={`${project}:${environment}`}
                        darkMode={darkMode}
                        project={project}
                        environment={environment}
                        onSwitchProjectEnv={handleSelectProjectEnv}
                      />
                    ) : (
                      <ApiExplorerPage darkMode={darkMode} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </div>
        </div>

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          page={page}
          setPage={setPage}
          project={project}
          setProject={handleSetProject}
          environment={environment}
          setEnvironment={handleSetEnvironment}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />

        <Toaster
          theme={darkMode ? 'dark' : 'light'}
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            className: 'font-sans text-xs border border-border',
          }}
        />
        <Analytics />
      </TooltipProvider>
    </MotionConfig>
  );
}
