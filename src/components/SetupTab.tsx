import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, RotateCcw, Square } from 'lucide-react';
import {
  PREFAB_BLUEPRINTS,
  SCENE_BLUEPRINTS,
  SETUP_CHECKLIST_ITEMS,
} from '../data/setupAndQaData';

const STORAGE_KEY = 'aegis_ar_setup_checklist_v1';

export function SetupTab() {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [selectedSceneId, setSelectedSceneId] = useState(SCENE_BLUEPRINTS[0].id);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedIds]);

  const toggle = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = SETUP_CHECKLIST_ITEMS.filter((item) => checkedIds[item.id]).length;
  const activeScene = useMemo(
    () => SCENE_BLUEPRINTS.find((s) => s.id === selectedSceneId) || SCENE_BLUEPRINTS[0],
    [selectedSceneId],
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2633] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F0F6FC]">Unity Editor Scene, Prefab &amp; Android Setup</h1>
          <p className="text-sm text-[#8B9BB0] mt-1">
            Exact reproducible GameObject hierarchies, Inspector references, NetworkObject placement, and Android build settings. Progress saves locally.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-[#8EC0FF] tabular-nums">
            {completedCount} / {SETUP_CHECKLIST_ITEMS.length} verified
          </span>
          <button
            onClick={() => setCheckedIds({})}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Checklist */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F0F6FC]">01. Build &amp; Project Setup Checklist</h2>
        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] divide-y divide-[#18202C]">
          {SETUP_CHECKLIST_ITEMS.map((item) => {
            const done = !!checkedIds[item.id];
            return (
              <button
                key={item.id}
                onClick={() => toggle(item.id)}
                className="w-full text-left px-4 py-3.5 flex items-start gap-3.5 hover:bg-[#131922] transition-colors cursor-pointer"
              >
                {done ? (
                  <CheckSquare className="w-4 h-4 text-[#4FB477] mt-0.5 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-[#5A6778] mt-0.5 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className={`text-sm font-medium ${done ? 'text-[#7D8B9D] line-through' : 'text-[#E6EDF3]'}`}>
                      {item.title}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B798C]">{item.section}</span>
                  </div>
                  <p className="text-xs text-[#8B9BB0] mt-0.5">{item.details}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Scene Blueprints */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#F0F6FC]">02. Scene Hierarchy Blueprints</h2>
          <div className="flex items-center gap-1 p-1 bg-[#0F141B] border border-[#1E2633] rounded-md">
            {SCENE_BLUEPRINTS.map((scene) => (
              <button
                key={scene.id}
                onClick={() => setSelectedSceneId(scene.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSceneId === scene.id
                    ? 'bg-[#1D2838] text-[#F0F6FC]'
                    : 'text-[#8B9BB0] hover:text-[#E6EDF3]'
                }`}
              >
                {scene.sceneName}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E2633] bg-[#0C1016] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-sm text-[#E6EDF3] font-medium">{activeScene.path}</p>
              <p className="text-xs text-[#8B9BB0] mt-0.5">{activeScene.description}</p>
            </div>
            <span className="text-xs font-mono text-[#8EC0FF]">Orientation: {activeScene.orientation}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#7D8B9D]">
                  <th className="py-3 px-4 font-medium">GameObject</th>
                  <th className="py-3 px-4 font-medium">Parent</th>
                  <th className="py-3 px-4 font-medium">Layer / Tag</th>
                  <th className="py-3 px-4 font-medium">Components &amp; Scripts</th>
                  <th className="py-3 px-4 font-medium">Inspector Configuration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18202C] text-xs">
                {activeScene.objects.map((obj) => (
                  <tr key={obj.name} className="hover:bg-[#131922] align-top">
                    <td className="py-3 px-4 font-mono text-[#E6EDF3] font-medium whitespace-nowrap">
                      {obj.name}
                      {obj.isNetworkObject && (
                        <span className="block text-[10px] text-[#E0B354] mt-0.5">NetworkObject Required</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#8B9BB0] whitespace-nowrap">{obj.parent}</td>
                    <td className="py-3 px-4 font-mono text-[#8B9BB0] whitespace-nowrap">{obj.layer} / {obj.tag}</td>
                    <td className="py-3 px-4 font-mono text-[#9EC5FA]">{obj.components.join(', ')}</td>
                    <td className="py-3 px-4 text-[#9AA8B8]">{obj.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Prefab Blueprints */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F0F6FC]">03. Prefab Specifications</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PREFAB_BLUEPRINTS.map((p) => (
            <div key={p.name} className="rounded-md border border-[#1E2633] bg-[#0F141B] p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono text-sm font-semibold text-[#F0F6FC]">{p.name}</h3>
                <span className="text-[11px] font-mono text-[#7D8B9D]">
                  {p.networkObject ? 'NetworkObject' : 'Local Prefab'}
                </span>
              </div>
              <p className="text-xs font-mono text-[#8EC0FF]">{p.components.join(' · ')}</p>
              <pre className="p-3 rounded bg-[#0B0F14] border border-[#18202C] font-mono text-[11px] text-[#9AA8B8] overflow-x-auto">
                {p.hierarchy.join('\n')}
              </pre>
              <p className="text-xs text-[#8B9BB0] leading-relaxed">{p.inspectorNotes}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
