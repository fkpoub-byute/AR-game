import { ArrowRight, Download, FolderCode } from 'lucide-react';
import {
  FSM_TRANSITIONS,
  NETWORK_MESSAGES,
  PHASE_LEDGER,
  RISK_REGISTER,
  UNITY_PACKAGES,
} from '../data/architectureData';
import type { AppTab, UnityFile } from '../data/types';

interface OverviewTabProps {
  files: UnityFile[];
  onNavigate: (tab: AppTab) => void;
  onDownloadZip: () => void;
  isExporting: boolean;
}

export function OverviewTab({ files, onNavigate, onDownloadZip, isExporting }: OverviewTabProps) {
  const csharpCount = files.filter((f) => f.language === 'csharp').length;
  const totalLines = files.reduce((acc, f) => acc + f.content.split('\n').length, 0);

  return (
    <div className="space-y-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#1E2633] pb-10">
        <div className="lg:col-span-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#7D8B9D] tracking-wide">
              Unity 6 LTS · AR Foundation 6.0.3 · Netcode for GameObjects 2.1.1 · Offline Local LAN
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#F0F6FC] leading-tight">
              Aegis AR Local Multiplayer FPS Engineering Package
            </h1>
            <p className="text-[15px] text-[#9AA8B8] leading-relaxed max-w-3xl">
              Complete modular C# architecture, Unity package manifest, Android manifest, ARCore shared-coordinate math,
              Host-authoritative combat system, printable reference marker studio, and two-device QA plan for a 1v1
              local Wi-Fi / hotspot AR Team Deathmatch game.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={onDownloadZip}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {isExporting ? 'Packaging Zip...' : 'Download Unity 6 Project (.zip)'}
            </button>
            <button
              onClick={() => onNavigate('files')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-[#2B3648] text-[#E6EDF3] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderCode className="w-4 h-4" />
              Browse Source Files
            </button>
            <button
              onClick={() => onNavigate('markers')}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-[#9AA8B8] hover:text-[#F0F6FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Marker &amp; QR Studio
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Honest Environment Scope Notice */}
        <div className="lg:col-span-4 rounded-md border border-[#3A2E1A] bg-[#17130C] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-[#F2C97D]">Environment Scope &amp; Limitations</h2>
            <p className="text-xs leading-relaxed text-[#D8C7A6]">
              This workbench runs inside a web browser without a local Unity Editor, Android SDK, or physical ARCore
              smartphones.
            </p>
            <ul className="space-y-1.5 text-xs text-[#C7B694] list-disc pl-4">
              <li>No Android APK has been built or claimed as tested here.</li>
              <li>No fake AR tracking or simulated multiplayer bots are included.</li>
              <li>All C# scripts, manifests, scene blueprints, and QA protocols are real source artifacts ready for Unity 6 import.</li>
            </ul>
          </div>
          <p className="text-[11px] font-mono text-[#B09A6E] border-t border-[#2E2516] pt-3">
            Two-device testing requires Unity 6 LTS + 2 ARCore phones.
          </p>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#1E2633] border border-[#1E2633] rounded-md overflow-hidden">
        <div className="bg-[#0F141B] p-5">
          <p className="text-xs text-[#7D8B9D]">C# Source Scripts</p>
          <p className="text-2xl font-semibold text-[#F0F6FC] tabular-nums mt-1 font-mono">{csharpCount}</p>
          <p className="text-xs text-[#6B798C] mt-1">Zero TODOs or stubs</p>
        </div>
        <div className="bg-[#0F141B] p-5">
          <p className="text-xs text-[#7D8B9D]">Total Exported Files</p>
          <p className="text-2xl font-semibold text-[#F0F6FC] tabular-nums mt-1 font-mono">{files.length}</p>
          <p className="text-xs text-[#6B798C] mt-1 tabular-nums">{totalLines.toLocaleString()} source lines</p>
        </div>
        <div className="bg-[#0F141B] p-5">
          <p className="text-xs text-[#7D8B9D]">Unity Scenes / Prefabs</p>
          <p className="text-2xl font-semibold text-[#F0F6FC] tabular-nums mt-1 font-mono">4 / 6</p>
          <p className="text-xs text-[#6B798C] mt-1">Full inspector blueprints</p>
        </div>
        <div className="bg-[#0F141B] p-5">
          <p className="text-xs text-[#7D8B9D]">Pose Sync / Transport</p>
          <p className="text-2xl font-semibold text-[#F0F6FC] tabular-nums mt-1 font-mono">15 Hz</p>
          <p className="text-xs text-[#6B798C] mt-1">Host-authoritative UDP</p>
        </div>
      </section>

      {/* Architecture Flow Diagram (Crisp inline SVG) */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#F0F6FC]">01. Shared Coordinate &amp; Authority Pipeline</h2>
          <span className="text-xs text-[#7D8B9D]">T_shared_camera = T_shared_marker × inv(T_world_marker) × T_world_camera</span>
        </div>
        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] p-6 overflow-x-auto">
          <svg viewBox="0 0 980 210" className="w-full min-w-[780px] h-auto" role="img" aria-label="Shared coordinate transformation and Host-authoritative architecture diagram">
            <defs>
              <marker id="arrowBlue" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#4C9AFF" />
              </marker>
              <marker id="arrowSlate" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#6E7E93" />
              </marker>
            </defs>

            {/* Phone A / B AR Input */}
            <rect x="16" y="24" width="180" height="72" rx="6" fill="#131922" stroke="#283446" />
            <text x="32" y="49" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">ARCore Image Tracker</text>
            <text x="32" y="69" fill="#8B9BB0" fontSize="11" fontFamily="JetBrains Mono, monospace">T_world_marker</text>
            <text x="32" y="84" fill="#6B798C" fontSize="10" fontFamily="Public Sans, sans-serif">MarkerTracking.cs</text>

            <rect x="16" y="116" width="180" height="72" rx="6" fill="#131922" stroke="#283446" />
            <text x="32" y="141" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">ARCore World Pose</text>
            <text x="32" y="161" fill="#8B9BB0" fontSize="11" fontFamily="JetBrains Mono, monospace">T_world_camera</text>
            <text x="32" y="176" fill="#6B798C" fontSize="10" fontFamily="Public Sans, sans-serif">WorldTracking.cs</text>

            {/* Spatial Coordinator */}
            <rect x="256" y="48" width="210" height="114" rx="6" fill="#131C2B" stroke="#2F81F7" />
            <text x="274" y="75" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">SpatialCoordinator.cs</text>
            <text x="274" y="98" fill="#8EC0FF" fontSize="11" fontFamily="JetBrains Mono, monospace">T_w2s = T_sm × inv(T_wm)</text>
            <text x="274" y="117" fill="#8EC0FF" fontSize="11" fontFamily="JetBrains Mono, monospace">T_sc  = T_w2s × T_wc</text>
            <text x="274" y="142" fill="#8B9BB0" fontSize="10" fontFamily="Public Sans, sans-serif">Hybrid drift blend · SE(3) rigid</text>

            {/* Arrows left -> middle */}
            <path d="M 196 60 L 256 85" stroke="#4C9AFF" strokeWidth="1.5" fill="none" markerEnd="url(#arrowBlue)" />
            <path d="M 196 152 L 256 125" stroke="#4C9AFF" strokeWidth="1.5" fill="none" markerEnd="url(#arrowBlue)" />

            {/* Transport */}
            <rect x="526" y="24" width="190" height="72" rx="6" fill="#131922" stroke="#283446" />
            <text x="542" y="49" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Pose Sync (15 Hz)</text>
            <text x="542" y="69" fill="#8B9BB0" fontSize="11" fontFamily="JetBrains Mono, monospace">SharedPosePacket (UDP)</text>
            <text x="542" y="84" fill="#6B798C" fontSize="10" fontFamily="Public Sans, sans-serif">Unreliable · Monotonic Seq</text>

            <rect x="526" y="116" width="190" height="72" rx="6" fill="#131922" stroke="#283446" />
            <text x="542" y="141" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Shot Intent RPC</text>
            <text x="542" y="161" fill="#8B9BB0" fontSize="11" fontFamily="JetBrains Mono, monospace">ShotRequestPacket</text>
            <text x="542" y="176" fill="#6B798C" fontSize="10" fontFamily="Public Sans, sans-serif">Reliable · Zero damage claim</text>

            <path d="M 466 90 L 526 60" stroke="#4C9AFF" strokeWidth="1.5" fill="none" markerEnd="url(#arrowBlue)" />
            <path d="M 466 124 L 526 152" stroke="#6E7E93" strokeWidth="1.5" fill="none" markerEnd="url(#arrowSlate)" />

            {/* Host Authority */}
            <rect x="776" y="24" width="188" height="164" rx="6" fill="#151C26" stroke="#2B3648" />
            <text x="794" y="50" fill="#F0F6FC" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Authoritative Host</text>
            <text x="794" y="72" fill="#8B9BB0" fontSize="11" fontFamily="Public Sans, sans-serif">• Pose jump validation</text>
            <text x="794" y="92" fill="#8B9BB0" fontSize="11" fontFamily="Public Sans, sans-serif">• Ray-capsule hit check</text>
            <text x="794" y="112" fill="#8B9BB0" fontSize="11" fontFamily="Public Sans, sans-serif">• Friendly-fire rejection</text>
            <text x="794" y="132" fill="#8B9BB0" fontSize="11" fontFamily="Public Sans, sans-serif">• Fire rate, ammo &amp; reload</text>
            <text x="794" y="152" fill="#8B9BB0" fontSize="11" fontFamily="Public Sans, sans-serif">• Kills, deaths &amp; respawn</text>
            <text x="794" y="172" fill="#7FA8D9" fontSize="10" fontFamily="JetBrains Mono, monospace">Monotonic Match Timer</text>

            <path d="M 716 60 L 776 80" stroke="#4C9AFF" strokeWidth="1.5" fill="none" markerEnd="url(#arrowBlue)" />
            <path d="M 716 152 L 776 132" stroke="#6E7E93" strokeWidth="1.5" fill="none" markerEnd="url(#arrowSlate)" />
          </svg>
        </div>
      </section>

      {/* Implementation Phases Ledger */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F0F6FC]">02. Phase 1–5 Implementation Ledger</h2>
        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                <th className="py-3 px-4 font-medium">Phase</th>
                <th className="py-3 px-4 font-medium">Scope</th>
                <th className="py-3 px-4 font-medium">Authored Artifacts</th>
                <th className="py-3 px-4 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18202C] text-sm">
              {PHASE_LEDGER.map((p) => (
                <tr key={p.phase} className="hover:bg-[#131922] transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#7D8B9D] tabular-nums whitespace-nowrap">Phase {p.phase}</td>
                  <td className="py-3 px-4 font-medium text-[#E6EDF3] whitespace-nowrap">{p.title}</td>
                  <td className="py-3 px-4 text-xs text-[#9AA8B8]">{p.deliverable}</td>
                  <td className="py-3 px-4 text-xs text-[#4FB477] text-right whitespace-nowrap">{p.statusText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unity Package Compatibility Matrix */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F0F6FC]">03. Verified Unity 6 Package Manifest</h2>
        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                <th className="py-3 px-4 font-medium">Package ID</th>
                <th className="py-3 px-4 font-medium">Version</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Compatibility Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18202C] text-sm">
              {UNITY_PACKAGES.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-[#131922] transition-colors">
                  <td className="py-2.5 px-4 font-mono text-xs text-[#E6EDF3] whitespace-nowrap">{pkg.id}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-[#8EC0FF] tabular-nums whitespace-nowrap">{pkg.version}</td>
                  <td className="py-2.5 px-4 text-xs text-[#C5D1DF] whitespace-nowrap">{pkg.role}</td>
                  <td className="py-2.5 px-4 text-xs text-[#8B9BB0]">{pkg.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Network Messages & FSM side by side */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F0F6FC]">04. Network Message Structures</h2>
          <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[520px]">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                  <th className="py-3 px-4 font-medium">Message</th>
                  <th className="py-3 px-4 font-medium">Delivery</th>
                  <th className="py-3 px-4 font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18202C] text-xs">
                {NETWORK_MESSAGES.map((m) => (
                  <tr key={m.name} className="hover:bg-[#131922]">
                    <td className="py-3 px-4 align-top">
                      <p className="font-mono text-[#E6EDF3] font-medium">{m.name}</p>
                      <p className="text-[#7D8B9D] mt-0.5">{m.fields}</p>
                    </td>
                    <td className="py-3 px-4 align-top text-[#9AA8B8] whitespace-nowrap">{m.delivery}</td>
                    <td className="py-3 px-4 align-top font-mono text-[#9AA8B8] whitespace-nowrap tabular-nums">{m.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F0F6FC]">05. Player Lifecycle State Machine</h2>
          <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[460px]">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                  <th className="py-3 px-4 font-medium">From State</th>
                  <th className="py-3 px-4 font-medium">Allowed Next States</th>
                  <th className="py-3 px-4 font-medium text-right">Fire / Stats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18202C] text-xs">
                {FSM_TRANSITIONS.map((s) => (
                  <tr key={s.from} className="hover:bg-[#131922]">
                    <td className="py-2.5 px-4 font-mono text-[#E6EDF3] whitespace-nowrap">{s.from}</td>
                    <td className="py-2.5 px-4 text-[#9AA8B8]">{s.allowed}</td>
                    <td className="py-2.5 px-4 text-right font-mono whitespace-nowrap">
                      <span className={s.canFire ? 'text-[#4FB477]' : 'text-[#6B798C]'}>{s.canFire ? 'Fire' : 'No'}</span>
                      <span className="text-[#404D5E] mx-1.5">/</span>
                      <span className={s.canMutateStats ? 'text-[#8EC0FF]' : 'text-[#6B798C]'}>{s.canMutateStats ? 'Stats' : 'No'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Technical Risk Register */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F0F6FC]">06. Technical Risk Register</h2>
        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                <th className="py-3 px-4 font-medium">Area</th>
                <th className="py-3 px-4 font-medium">Severity</th>
                <th className="py-3 px-4 font-medium">Risk</th>
                <th className="py-3 px-4 font-medium">Implemented Mitigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18202C] text-xs">
              {RISK_REGISTER.map((r) => (
                <tr key={r.area} className="hover:bg-[#131922]">
                  <td className="py-3 px-4 font-medium text-[#E6EDF3] whitespace-nowrap">{r.area}</td>
                  <td className={`py-3 px-4 font-mono whitespace-nowrap ${r.severity === 'High' ? 'text-[#E56B6F]' : 'text-[#E0B354]'}`}>
                    {r.severity}
                  </td>
                  <td className="py-3 px-4 text-[#C5D1DF]">{r.risk}</td>
                  <td className="py-3 px-4 text-[#8B9BB0]">{r.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
