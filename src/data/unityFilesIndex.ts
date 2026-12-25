import type { GameConfigValues, UnityFile } from './types';
import { buildCoreAndNetworkingFiles } from './unityFilesCoreNet';
import { buildArPlayerCombatFiles } from './unityFilesArPlayerCombat';
import { buildGameModeUiAndDocFiles } from './unityFilesGameModeUI';
import { buildCiAndEditorFiles } from './unityFilesCi';

export function buildAllUnityFiles(config: GameConfigValues, projectPath = '.'): UnityFile[] {
  return [
    ...buildCoreAndNetworkingFiles(config),
    ...buildArPlayerCombatFiles(),
    ...buildGameModeUiAndDocFiles(),
    ...buildCiAndEditorFiles(projectPath),
  ];
}
