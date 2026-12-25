import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import type { UnityFile, UnityFileCategory } from '../data/types';
import { downloadTextFile } from '../utils/exportZip';

interface FilesTabProps {
  files: UnityFile[];
  onDownloadZip: () => void;
  isExporting: boolean;
}

const CATEGORIES: Array<'All' | UnityFileCategory> = [
  'All',
  'Config',
  'Core',
  'Networking',
  'AR',
  'Player',
  'Combat',
  'GameMode',
  'UI',
  'Utilities',
  'CI/CD',
  'Docs',
];

function renderLineColor(line: string, lang: UnityFile['language']): string {
  const trimmed = line.trim();
  if (lang === 'csharp') {
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      return 'text-[#6A7B8E]';
    }
    if (trimmed.startsWith('using ') || trimmed.startsWith('namespace ')) {
      return 'text-[#8EC0FF]';
    }
    if (trimmed.startsWith('[')) {
      return 'text-[#D8B26E]';
    }
    if (trimmed.startsWith('#if') || trimmed.startsWith('#endif') || trimmed.startsWith('#else')) {
      return 'text-[#C594C5]';
    }
  } else if (lang === 'xml') {
    if (trimmed.startsWith('<!--')) return 'text-[#6A7B8E]';
    if (trimmed.startsWith('<')) return 'text-[#8EC0FF]';
  } else if (lang === 'markdown') {
    if (trimmed.startsWith('#')) return 'text-[#8EC0FF] font-semibold';
  } else if (lang === 'yaml') {
    if (trimmed.startsWith('#')) return 'text-[#6A7B8E]';
    if (trimmed.includes(':')) return 'text-[#8EC0FF]';
  }
  return 'text-[#D6E0EB]';
}

export function FilesTab({ files, onDownloadZip, isExporting }: FilesTabProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | UnityFileCategory>('All');
  const [phaseFilter, setPhaseFilter] = useState<number | 'all'>('all');
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (phaseFilter !== 'all' && f.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q)
      );
    });
  }, [files, search, category, phaseFilter]);

  const activeFile = useMemo(() => {
    return (
      filteredFiles.find((f) => f.path === selectedPath) ||
      filteredFiles[0] ||
      files[0]
    );
  }, [filteredFiles, selectedPath, files]);

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadSingle = () => {
    if (!activeFile) return;
    downloadTextFile(activeFile.name, activeFile.content);
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2633] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F0F6FC]">Unity 6 Project Source Explorer</h1>
          <p className="text-sm text-[#8B9BB0] mt-1">
            {files.length} complete project files ready to inspect, copy, or export as a Unity-ready archive.
          </p>
        </div>
        <button
          onClick={onDownloadZip}
          disabled={isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {isExporting ? 'Packaging...' : 'Download Full Zip'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B798C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scripts, paths, or responsibilities..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#0F141B] border border-[#232D3B] rounded-md text-[#E6EDF3] placeholder:text-[#637083] focus:outline-none focus:border-[#2F81F7]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0F141B] border border-[#1E2633] rounded-md">
            {(['all', 1, 2, 3, 4, 5] as const).map((p) => (
              <button
                key={String(p)}
                onClick={() => setPhaseFilter(p)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  phaseFilter === p
                    ? 'bg-[#1D2838] text-[#F0F6FC]'
                    : 'text-[#7D8B9D] hover:text-[#C5D1DF]'
                }`}
              >
                {p === 'all' ? 'All Phases' : `P${p}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-[#152236] border-[#2F81F7] text-[#8EC0FF]'
                : 'bg-[#0F141B] border-[#1E2633] text-[#8B9BB0] hover:text-[#E6EDF3] hover:border-[#2B3648]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Split Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#1E2633] rounded-md overflow-hidden bg-[#0F141B] min-h-[600px]">
        {/* File List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#1E2633] max-h-[320px] lg:max-h-[720px] overflow-y-auto divide-y divide-[#171E29]">
          {filteredFiles.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-[#9AA8B8]">No files match the active filters.</p>
              <button
                onClick={() => {
                  setSearch('');
                  setCategory('All');
                  setPhaseFilter('all');
                }}
                className="text-xs text-[#4C9AFF] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isSelected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#152030]' : 'hover:bg-[#131922]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-xs font-medium truncate ${isSelected ? 'text-[#8EC0FF]' : 'text-[#E6EDF3]'}`}>
                      {file.name}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B798C] shrink-0">
                      P{file.phase} · {file.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7D8B9D] truncate mt-0.5">{file.path}</p>
                </button>
              );
            })
          )}
        </div>

        {/* Code Viewer */}
        <div className="lg:col-span-8 flex flex-col min-w-0">
          {activeFile && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#1E2633] bg-[#0C1016]">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#E6EDF3] font-medium truncate">{activeFile.path}</p>
                  <p className="text-xs text-[#8B9BB0] mt-0.5 line-clamp-2">{activeFile.summary}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#4FB477]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    onClick={handleDownloadSingle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save File
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto max-h-[620px] p-4 bg-[#0B0F14] font-mono text-xs leading-relaxed">
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-[#121822]">
                        <td className="pr-4 text-right select-none text-[#4A5668] tabular-nums align-top w-10">
                          {idx + 1}
                        </td>
                        <td className={`whitespace-pre ${renderLineColor(line, activeFile.language)}`}>
                          {line || ' '}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
