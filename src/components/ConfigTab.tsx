import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { DEFAULT_GAME_CONFIG, type GameConfigValues } from '../data/types';
import { generateGameConfigCs } from '../data/unityFilesCoreNet';
import { downloadTextFile } from '../utils/exportZip';

interface ConfigTabProps {
  config: GameConfigValues;
  onChange: (next: GameConfigValues) => void;
}

interface NumericFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
  onChange: (v: number) => void;
}

function NumericField({ label, value, min, max, step, unit, hint, onChange }: NumericFieldProps) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#C5D1DF] font-medium">{label}</span>
        <span className="font-mono text-[#8EC0FF] tabular-nums">
          {value}{unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) {
            onChange(Math.max(min, Math.min(max, parsed)));
          }
        }}
        className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
      />
      {hint && <p className="text-[11px] text-[#6B798C]">{hint}</p>}
    </label>
  );
}

export function ConfigTab({ config, onChange }: ConfigTabProps) {
  const [copied, setCopied] = useState(false);

  const generatedCs = useMemo(() => generateGameConfigCs(config), [config]);
  const timeToKillSeconds = useMemo(() => {
    const shotsNeeded = Math.ceil(config.playerMaxHealth / Math.max(1, config.weaponDamage));
    return ((shotsNeeded - 1) / Math.max(0.1, config.fireRatePerSecond)).toFixed(2);
  }, [config]);

  const shotsToKill = Math.ceil(config.playerMaxHealth / Math.max(1, config.weaponDamage));

  const update = <K extends keyof GameConfigValues>(key: K, val: GameConfigValues[K]) => {
    onChange({ ...config, [key]: val });
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generatedCs);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2633] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F0F6FC]">Central GameConfig.cs Generator</h1>
          <p className="text-sm text-[#8B9BB0] mt-1">
            Changes update <span className="font-mono text-[#C5D1DF]">Assets/Scripts/Core/GameConfig.cs</span> immediately and are bundled into the exported Unity project zip.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onChange(DEFAULT_GAME_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={() => downloadTextFile('GameConfig.cs', generatedCs)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download GameConfig.cs
          </button>
        </div>
      </div>

      {/* Derived Balance Readout */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#1E2633] border border-[#1E2633] rounded-md overflow-hidden">
        <div className="bg-[#0F141B] p-4">
          <p className="text-xs text-[#7D8B9D]">Shots to Eliminate</p>
          <p className="text-xl font-mono font-semibold text-[#F0F6FC] tabular-nums mt-1">{shotsToKill}</p>
        </div>
        <div className="bg-[#0F141B] p-4">
          <p className="text-xs text-[#7D8B9D]">Min Time to Kill</p>
          <p className="text-xl font-mono font-semibold text-[#F0F6FC] tabular-nums mt-1">{timeToKillSeconds}s</p>
        </div>
        <div className="bg-[#0F141B] p-4">
          <p className="text-xs text-[#7D8B9D]">Shot Interval</p>
          <p className="text-xl font-mono font-semibold text-[#F0F6FC] tabular-nums mt-1">
            {(1000 / Math.max(0.1, config.fireRatePerSecond)).toFixed(0)} ms
          </p>
        </div>
        <div className="bg-[#0F141B] p-4">
          <p className="text-xs text-[#7D8B9D]">Pose Send Interval</p>
          <p className="text-xl font-mono font-semibold text-[#F0F6FC] tabular-nums mt-1">
            {(1000 / Math.max(1, config.poseSendRateHz)).toFixed(1)} ms
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Editable Parameters */}
        <div className="xl:col-span-6 space-y-6">
          <section className="rounded-md border border-[#1E2633] bg-[#0F141B] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F0F6FC]">Match &amp; Rules</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumericField label="Match Duration" value={config.matchDurationSeconds} min={30} max={1800} step={30} unit="s" onChange={(v) => update('matchDurationSeconds', v)} />
              <NumericField label="Respawn Delay" value={config.respawnDelaySeconds} min={0.5} max={15} step={0.5} unit="s" onChange={(v) => update('respawnDelaySeconds', v)} />
              <NumericField label="Max Players" value={config.maxPlayers} min={2} max={8} step={1} onChange={(v) => update('maxPlayers', v)} />
              <NumericField label="Disconnect Grace" value={config.disconnectGraceSeconds} min={2} max={60} step={1} unit="s" onChange={(v) => update('disconnectGraceSeconds', v)} />
            </div>
            <label className="flex items-center gap-3 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={config.friendlyFireEnabled}
                onChange={(e) => update('friendlyFireEnabled', e.target.checked)}
                className="w-4 h-4 rounded border-[#2B3648] bg-[#0B0F14] accent-[#2F81F7]"
              />
              <span className="text-xs text-[#C5D1DF]">Enable Friendly Fire (recommended OFF for Team Deathmatch)</span>
            </label>
          </section>

          <section className="rounded-md border border-[#1E2633] bg-[#0F141B] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F0F6FC]">Combat &amp; Assault Rifle</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumericField label="Player Health" value={config.playerMaxHealth} min={10} max={500} step={10} unit="HP" onChange={(v) => update('playerMaxHealth', v)} />
              <NumericField label="Weapon Damage" value={config.weaponDamage} min={1} max={200} step={5} unit="HP" onChange={(v) => update('weaponDamage', v)} />
              <NumericField label="Fire Rate" value={config.fireRatePerSecond} min={0.5} max={15} step={0.5} unit="/s" onChange={(v) => update('fireRatePerSecond', v)} />
              <NumericField label="Magazine Capacity" value={config.magazineCapacity} min={1} max={100} step={1} unit="rds" onChange={(v) => update('magazineCapacity', v)} />
              <NumericField label="Reload Duration" value={config.reloadDurationSeconds} min={0.2} max={6} step={0.1} unit="s" onChange={(v) => update('reloadDurationSeconds', v)} />
              <NumericField label="Max Shot Origin Delta" value={config.maxAllowedShotOriginDeltaMeters} min={0.1} max={3} step={0.05} unit="m" hint="Host anti-tamper tolerance vs tracked pose" onChange={(v) => update('maxAllowedShotOriginDeltaMeters', v)} />
            </div>
            <label className="flex items-center gap-3 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enableHeadshotBonus}
                onChange={(e) => update('enableHeadshotBonus', e.target.checked)}
                className="w-4 h-4 rounded border-[#2B3648] bg-[#0B0F14] accent-[#2F81F7]"
              />
              <span className="text-xs text-[#C5D1DF]">Enable Headshot Damage Multiplier ({config.headshotMultiplier.toFixed(2)}×)</span>
            </label>
          </section>

          <section className="rounded-md border border-[#1E2633] bg-[#0F141B] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F0F6FC]">Local Networking &amp; AR Calibration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumericField label="Game UDP Port" value={config.defaultPort} min={1024} max={65535} step={1} onChange={(v) => update('defaultPort', v)} />
              <NumericField label="Discovery Port" value={config.discoveryPort} min={1024} max={65535} step={1} onChange={(v) => update('discoveryPort', v)} />
              <NumericField label="Pose Send Rate" value={config.poseSendRateHz} min={5} max={30} step={1} unit="Hz" onChange={(v) => update('poseSendRateHz', v)} />
              <NumericField label="Interpolation Speed" value={config.poseInterpolationSpeed} min={1} max={30} step={1} onChange={(v) => update('poseInterpolationSpeed', v)} />
              <NumericField label="Marker Physical Width" value={config.markerPhysicalWidthMeters} min={0.05} max={1.0} step={0.01} unit="m" hint="Must match printed sheet width exactly" onChange={(v) => update('markerPhysicalWidthMeters', v)} />
              <NumericField label="Drift Correction Alpha" value={config.driftCorrectionAlpha} min={0.05} max={1.0} step={0.05} onChange={(v) => update('driftCorrectionAlpha', v)} />
              <NumericField label="Stable Marker Frames" value={config.minStableMarkerFrames} min={3} max={60} step={1} onChange={(v) => update('minStableMarkerFrames', v)} />
              <NumericField label="Avatar Height Offset" value={config.avatarHeightOffsetMeters} min={-1.5} max={0.5} step={0.05} unit="m" onChange={(v) => update('avatarHeightOffsetMeters', v)} />
            </div>
          </section>
        </div>

        {/* Live C# Preview */}
        <div className="xl:col-span-6 rounded-md border border-[#1E2633] bg-[#0F141B] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#1E2633] bg-[#0C1016]">
            <span className="font-mono text-xs text-[#E6EDF3]">Assets/Scripts/Core/GameConfig.cs</span>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#4FB477]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
          </div>
          <pre className="p-4 overflow-auto max-h-[760px] text-xs leading-relaxed font-mono text-[#D6E0EB] bg-[#0B0F14]">
            {generatedCs}
          </pre>
        </div>
      </div>
    </div>
  );
}
