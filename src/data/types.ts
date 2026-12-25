export type UnityFileCategory =
  | 'Config'
  | 'Core'
  | 'Networking'
  | 'AR'
  | 'Player'
  | 'Combat'
  | 'GameMode'
  | 'UI'
  | 'Utilities'
  | 'CI/CD'
  | 'Docs';

export type UnityFileLanguage = 'csharp' | 'json' | 'xml' | 'markdown' | 'yaml' | 'text';

export interface UnityFile {
  path: string;
  name: string;
  category: UnityFileCategory;
  phase: 1 | 2 | 3 | 4 | 5;
  language: UnityFileLanguage;
  summary: string;
  content: string;
}

export interface GameConfigValues {
  maxPlayers: number;
  minPlayers: number;
  matchDurationSeconds: number;
  playerMaxHealth: number;
  weaponDamage: number;
  fireRatePerSecond: number;
  magazineCapacity: number;
  reloadDurationSeconds: number;
  respawnDelaySeconds: number;
  friendlyFireEnabled: boolean;
  headshotMultiplier: number;
  enableHeadshotBonus: boolean;
  defaultPort: number;
  discoveryPort: number;
  poseSendRateHz: number;
  poseInterpolationSpeed: number;
  maxAllowedPoseJumpMeters: number;
  maxAllowedShotOriginDeltaMeters: number;
  maxWeaponRangeMeters: number;
  heartbeatTimeoutSeconds: number;
  markerPhysicalWidthMeters: number;
  driftCorrectionAlpha: number;
  minStableMarkerFrames: number;
  avatarHeightOffsetMeters: number;
  disconnectGraceSeconds: number;
}

export const DEFAULT_GAME_CONFIG: GameConfigValues = {
  maxPlayers: 2,
  minPlayers: 2,
  matchDurationSeconds: 300,
  playerMaxHealth: 100,
  weaponDamage: 25,
  fireRatePerSecond: 4,
  magazineCapacity: 20,
  reloadDurationSeconds: 2.0,
  respawnDelaySeconds: 3.0,
  friendlyFireEnabled: false,
  headshotMultiplier: 1.5,
  enableHeadshotBonus: false,
  defaultPort: 7777,
  discoveryPort: 47777,
  poseSendRateHz: 15,
  poseInterpolationSpeed: 12.0,
  maxAllowedPoseJumpMeters: 2.5,
  maxAllowedShotOriginDeltaMeters: 0.75,
  maxWeaponRangeMeters: 40.0,
  heartbeatTimeoutSeconds: 8.0,
  markerPhysicalWidthMeters: 0.20,
  driftCorrectionAlpha: 0.35,
  minStableMarkerFrames: 12,
  avatarHeightOffsetMeters: -0.35,
  disconnectGraceSeconds: 10.0,
};

export type QAResultStatus = 'untested' | 'pass' | 'fail' | 'blocked';

export interface QATestCase {
  id: string;
  suite: 'Local Network' | 'AR Tracking' | 'Multiplayer Sync' | 'Combat' | 'Performance';
  title: string;
  procedure: string;
  expectedResult: string;
}

export interface QATestRecord {
  status: QAResultStatus;
  notes: string;
}

export interface SetupChecklistItem {
  id: string;
  section: string;
  title: string;
  details: string;
}

export interface SceneObjectSpec {
  name: string;
  parent: string;
  layer: string;
  tag: string;
  components: string[];
  notes: string;
  isNetworkObject?: boolean;
}

export interface SceneBlueprint {
  id: string;
  sceneName: string;
  path: string;
  orientation: 'Portrait' | 'Landscape';
  description: string;
  objects: SceneObjectSpec[];
}

export interface PrefabBlueprint {
  name: string;
  path: string;
  rootObject: string;
  networkObject: boolean;
  components: string[];
  hierarchy: string[];
  inspectorNotes: string;
}

export type AppTab =
  | 'overview'
  | 'files'
  | 'config'
  | 'markers'
  | 'math'
  | 'setup'
  | 'qa';
