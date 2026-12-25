import { useEffect, useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { QA_TEST_CASES } from '../data/setupAndQaData';
import type { QAResultStatus, QATestRecord } from '../data/types';
import { downloadTextFile } from '../utils/exportZip';

const STORAGE_KEY = 'aegis_ar_qa_report_v1';

interface QAState {
  deviceA: string;
  deviceB: string;
  unityVersion: string;
  networkMode: string;
  records: Record<string, QATestRecord>;
}

const DEFAULT_QA_STATE: QAState = {
  deviceA: 'Android Phone A (ARCore)',
  deviceB: 'Android Phone B (ARCore)',
  unityVersion: '6000.0.x LTS',
  networkMode: 'Wi-Fi Router (Offline LAN)',
  records: {},
};

const SUITES: Array<'All' | typeof QA_TEST_CASES[number]['suite']> = [
  'All',
  'Local Network',
  'AR Tracking',
  'Multiplayer Sync',
  'Combat',
  'Performance',
];

export function QATab() {
  const [qa, setQa] = useState<QAState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_QA_STATE;
    } catch {
      return DEFAULT_QA_STATE;
    }
  });
  const [suiteFilter, setSuiteFilter] = useState<typeof SUITES[number]>('All');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(qa));
    } catch {
      // Ignore storage errors
    }
  }, [qa]);

  const setRecord = (id: string, patch: Partial<QATestRecord>) => {
    setQa((prev) => ({
      ...prev,
      records: {
        ...prev.records,
        [id]: {
          status: prev.records[id]?.status ?? 'untested',
          notes: prev.records[id]?.notes ?? '',
          ...patch,
        },
      },
    }));
  };

  const counts = useMemo(() => {
    let pass = 0, fail = 0, blocked = 0, untested = 0;
    for (const tc of QA_TEST_CASES) {
      const st = qa.records[tc.id]?.status ?? 'untested';
      if (st === 'pass') pass++;
      else if (st === 'fail') fail++;
      else if (st === 'blocked') blocked++;
      else untested++;
    }
    return { pass, fail, blocked, untested };
  }, [qa.records]);

  const visibleCases = useMemo(
    () => (suiteFilter === 'All' ? QA_TEST_CASES : QA_TEST_CASES.filter((c) => c.suite === suiteFilter)),
    [suiteFilter],
  );

  const exportMarkdown = () => {
    const lines: string[] = [
      '# Aegis AR — Two-Device Physical QA Report',
      '',
      `- **Date**: ${new Date().toISOString().slice(0, 10)}`,
      `- **Unity Version**: ${qa.unityVersion}`,
      `- **Device A (Host)**: ${qa.deviceA}`,
      `- **Device B (Client)**: ${qa.deviceB}`,
      `- **Network Mode**: ${qa.networkMode}`,
      `- **Summary**: ${counts.pass} Pass / ${counts.fail} Fail / ${counts.blocked} Blocked / ${counts.untested} Untested`,
      '',
      '| ID | Suite | Test Case | Status | Notes |',
      '| --- | --- | --- | --- | --- |',
    ];

    for (const tc of QA_TEST_CASES) {
      const rec = qa.records[tc.id];
      const st = (rec?.status ?? 'untested').toUpperCase();
      const notes = (rec?.notes ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');
      lines.push(`| ${tc.id} | ${tc.suite} | ${tc.title} | ${st} | ${notes} |`);
    }

    downloadTextFile('AegisAR_2Device_QA_Report.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  const statusColor = (status: QAResultStatus) => {
    if (status === 'pass') return 'text-[#4FB477]';
    if (status === 'fail') return 'text-[#E56B6F]';
    if (status === 'blocked') return 'text-[#E0B354]';
    return 'text-[#7D8B9D]';
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2633] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F0F6FC]">Two-Device Physical QA Report Builder</h1>
          <p className="text-sm text-[#8B9BB0] mt-1">
            All {QA_TEST_CASES.length} acceptance tests start untested until executed on two real ARCore Android smartphones.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setQa(DEFAULT_QA_STATE)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Report
          </button>
          <button
            onClick={exportMarkdown}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Markdown Report
          </button>
        </div>
      </div>

      {/* Test Environment Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-md border border-[#1E2633] bg-[#0F141B] p-5">
        <label className="block space-y-1">
          <span className="text-xs text-[#8B9BB0]">Device A (Host)</span>
          <input
            type="text"
            value={qa.deviceA}
            onChange={(e) => setQa((p) => ({ ...p, deviceA: e.target.value }))}
            className="w-full px-3 py-1.5 text-xs bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-[#8B9BB0]">Device B (Client)</span>
          <input
            type="text"
            value={qa.deviceB}
            onChange={(e) => setQa((p) => ({ ...p, deviceB: e.target.value }))}
            className="w-full px-3 py-1.5 text-xs bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-[#8B9BB0]">Unity Version</span>
          <input
            type="text"
            value={qa.unityVersion}
            onChange={(e) => setQa((p) => ({ ...p, unityVersion: e.target.value }))}
            className="w-full px-3 py-1.5 text-xs bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-[#8B9BB0]">Network Setup</span>
          <input
            type="text"
            value={qa.networkMode}
            onChange={(e) => setQa((p) => ({ ...p, networkMode: e.target.value }))}
            className="w-full px-3 py-1.5 text-xs bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
          />
        </label>
      </div>

      {/* Summary & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {SUITES.map((s) => (
            <button
              key={s}
              onClick={() => setSuiteFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                suiteFilter === s
                  ? 'bg-[#152236] border-[#2F81F7] text-[#8EC0FF]'
                  : 'bg-[#0F141B] border-[#1E2633] text-[#8B9BB0] hover:text-[#E6EDF3]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <p className="text-xs font-mono tabular-nums text-[#8B9BB0]">
          <span className="text-[#4FB477]">{counts.pass} pass</span>
          <span className="mx-2 text-[#404D5E]">·</span>
          <span className="text-[#E56B6F]">{counts.fail} fail</span>
          <span className="mx-2 text-[#404D5E]">·</span>
          <span className="text-[#E0B354]">{counts.blocked} blocked</span>
          <span className="mx-2 text-[#404D5E]">·</span>
          <span>{counts.untested} untested</span>
        </p>
      </div>

      {/* QA Table */}
      <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
              <th className="py-3 px-4 font-medium w-20">ID</th>
              <th className="py-3 px-4 font-medium">Test &amp; Procedure</th>
              <th className="py-3 px-4 font-medium w-44">Result</th>
              <th className="py-3 px-4 font-medium w-64">Observed Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#18202C] text-xs">
            {visibleCases.map((tc) => {
              const rec = qa.records[tc.id] ?? { status: 'untested' as QAResultStatus, notes: '' };
              return (
                <tr key={tc.id} className="hover:bg-[#131922] align-top">
                  <td className="py-3.5 px-4 font-mono text-[#7D8B9D] whitespace-nowrap">{tc.id}</td>
                  <td className="py-3.5 px-4 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-[#E6EDF3]">{tc.title}</span>
                      <span className="text-[11px] text-[#6B798C]">{tc.suite}</span>
                    </div>
                    <p className="text-[#9AA8B8]">{tc.procedure}</p>
                    <p className="text-[#7D8B9D]">Expected: {tc.expectedResult}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={rec.status}
                      onChange={(e) => setRecord(tc.id, { status: e.target.value as QAResultStatus })}
                      className={`w-full px-2.5 py-1.5 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded focus:outline-none focus:border-[#2F81F7] ${statusColor(rec.status)}`}
                    >
                      <option value="untested" className="text-[#9AA8B8]">Untested</option>
                      <option value="pass" className="text-[#4FB477]">Pass</option>
                      <option value="fail" className="text-[#E56B6F]">Fail</option>
                      <option value="blocked" className="text-[#E0B354]">Blocked</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4">
                    <input
                      type="text"
                      value={rec.notes}
                      onChange={(e) => setRecord(tc.id, { notes: e.target.value })}
                      placeholder="FPS, latency, drift notes..."
                      className="w-full px-2.5 py-1.5 text-xs bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] placeholder:text-[#525E70] focus:outline-none focus:border-[#2F81F7]"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
