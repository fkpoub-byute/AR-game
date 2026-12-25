import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Download,
  FileCode2,
  Layers,
  Menu,
  QrCode,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import { ConfigTab } from './components/ConfigTab';
import { FilesTab } from './components/FilesTab';
import { MarkersTab } from './components/MarkersTab';
import { MathTab } from './components/MathTab';
import { OverviewTab } from './components/OverviewTab';
import { QATab } from './components/QATab';
import { SetupTab } from './components/SetupTab';
import { DEFAULT_GAME_CONFIG, type AppTab, type GameConfigValues } from './data/types';
import { buildAllUnityFiles } from './data/unityFilesIndex';
import { downloadUnityProjectZip } from './utils/exportZip';

const CONFIG_STORAGE_KEY = 'aegis_ar_game_config_v1';

interface NavItem {
  id: AppTab;
  label: string;
  section: string;
  icon: typeof Layers;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Architecture', section: 'Project', icon: Layers },
  { id: 'files', label: 'Source Files', section: 'Project', icon: FileCode2 },
  { id: 'config', label: 'GameConfig', section: 'Engineering', icon: SlidersHorizontal },
  { id: 'markers', label: 'Marker & QR', section: 'Engineering', icon: QrCode },
  { id: 'math', label: 'Coord Math', section: 'Engineering', icon: Compass },
  { id: 'setup', label: 'Unity Setup', section: 'Delivery', icon: Wrench },
  { id: 'qa', label: '2-Device QA', section: 'Delivery', icon: CheckCircle2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [gameConfig, setGameConfig] = useState<GameConfigValues>(() => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      return saved ? { ...DEFAULT_GAME_CONFIG, ...JSON.parse(saved) } : DEFAULT_GAME_CONFIG;
    } catch {
      return DEFAULT_GAME_CONFIG;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(gameConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [gameConfig]);

  const files = useMemo(() => buildAllUnityFiles(gameConfig), [gameConfig]);

  const handleDownloadZip = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadUnityProjectZip(files, 'AegisAR-Unity6-Project.zip');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to create project zip archive.');
    } finally {
      setIsExporting(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E6EDF3] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0F14]/95 backdrop-blur-sm border-b border-[#1E2633] flex items-center justify-between gap-4 px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 -ml-2 text-[#9AA8B8] hover:text-[#F0F6FC] rounded-md cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-semibold text-[15px] tracking-tight text-[#F0F6FC] whitespace-nowrap shrink-0">
            Aegis AR Workbench
          </span>
          <span className="hidden sm:inline text-[#3B4758]">/</span>
          <span className="hidden sm:inline text-sm text-[#8B9BB0] truncate">
            {activeNav.label}
          </span>
        </div>

        <button
          onClick={handleDownloadZip}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {isExporting ? 'Packaging...' : 'Export Unity Zip'}
        </button>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-[#1E2633] bg-[#0D1219] px-3 py-5 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          {(['Project', 'Engineering', 'Delivery'] as const).map((section) => (
            <div key={section} className="mb-6 last:mb-0">
              <p className="px-3 mb-2 text-[11px] font-medium text-[#637083]">{section}</p>
              <nav className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#152030] text-[#F0F6FC]'
                          : 'text-[#8B9BB0] hover:text-[#E6EDF3] hover:bg-[#121822]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#4C9AFF]' : 'text-[#6B798C]'}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}

          <div className="mt-auto pt-4 border-t border-[#1A222E] px-3 space-y-1">
            <p className="text-[11px] font-mono text-[#6B798C] tabular-nums">{files.length} files generated</p>
            <p className="text-[11px] text-[#5C697B]">Offline LAN · Unity 6 LTS</p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-64 max-w-[80vw] bg-[#0D1219] border-r border-[#1E2633] p-4 flex flex-col">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#1E2633]">
                <span className="font-semibold text-sm text-[#F0F6FC]">Aegis AR</span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-[#9AA8B8] hover:text-white cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer ${
                        active ? 'bg-[#152030] text-[#F0F6FC]' : 'text-[#8B9BB0] hover:text-[#E6EDF3]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-[#4C9AFF]' : 'text-[#6B798C]'}`} />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-8 max-w-[1280px] mx-auto w-full">
          {exportError && (
            <div className="mb-6 rounded-md border border-[#5B2A2C] bg-[#1F1213] px-4 py-3 text-xs text-[#F29B9E]">
              Zip export failed: {exportError}
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewTab
              files={files}
              onNavigate={handleSelectTab}
              onDownloadZip={handleDownloadZip}
              isExporting={isExporting}
            />
          )}
          {activeTab === 'files' && (
            <FilesTab
              files={files}
              onDownloadZip={handleDownloadZip}
              isExporting={isExporting}
            />
          )}
          {activeTab === 'config' && (
            <ConfigTab config={gameConfig} onChange={setGameConfig} />
          )}
          {activeTab === 'markers' && (
            <MarkersTab
              defaultPort={gameConfig.defaultPort}
              markerPhysicalWidthMeters={gameConfig.markerPhysicalWidthMeters}
            />
          )}
          {activeTab === 'math' && <MathTab />}
          {activeTab === 'setup' && <SetupTab />}
          {activeTab === 'qa' && <QATab />}
        </main>
      </div>
    </div>
  );
}
