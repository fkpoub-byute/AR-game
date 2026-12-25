export interface PackageSpec {
  id: string;
  version: string;
  role: string;
  notes: string;
}

export const UNITY_PACKAGES: PackageSpec[] = [
  { id: 'Unity Editor', version: '6000.0.x LTS', role: 'Game Engine', notes: 'ARM64 IL2CPP Android build support required' },
  { id: 'com.unity.xr.arfoundation', version: '6.0.3', role: 'AR Framework', notes: 'Uses AR TrackablesChanged event API' },
  { id: 'com.unity.xr.arcore', version: '6.0.3', role: 'Android ARCore Plugin', notes: 'Matches AR Foundation 6.0.x minor version' },
  { id: 'com.unity.xr.core-utils', version: '2.3.0', role: 'XR Origin Support', notes: 'Provides XROrigin component' },
  { id: 'com.unity.xr.management', version: '4.5.0', role: 'XR Loader', notes: 'Enables ARCore loader for Android target' },
  { id: 'com.unity.netcode.gameobjects', version: '2.1.1', role: 'Multiplayer Netcode', notes: 'Host-authoritative NGO 2.x unified [Rpc] API' },
  { id: 'com.unity.transport', version: '2.4.0', role: 'UDP Transport', notes: 'Direct local IPv4 networking (no Relay)' },
  { id: 'com.unity.render-pipelines.universal', version: '17.0.3', role: 'Render Pipeline', notes: 'Paired with OpenGLES3 for AR camera stability' },
  { id: 'com.unity.ugui', version: '2.0.0', role: 'UI & TextMeshPro', notes: 'Unified Canvas + TMP package in Unity 6' },
  { id: 'com.unity.inputsystem', version: '1.11.2', role: 'Mobile Input', notes: 'EventSystem input module integration' },
];

export interface NetworkMessageSpec {
  name: string;
  direction: string;
  delivery: string;
  rate: string;
  fields: string;
}

export const NETWORK_MESSAGES: NetworkMessageSpec[] = [
  {
    name: 'ConnectionApprovalPayload',
    direction: 'Client -> Host',
    delivery: 'Reliable (Handshake)',
    rate: 'Once per join',
    fields: 'protocolVersion, roomCode, sessionToken, playerDisplayName, arSupported',
  },
  {
    name: 'LanDiscoveryBeacon',
    direction: 'Host -> LAN Broadcast',
    delivery: 'UDP Broadcast (47777)',
    rate: '1 Hz',
    fields: 'schema, protocolVersion, roomId, hostName, hostIp, port, currentPlayers, maxPlayers',
  },
  {
    name: 'SharedPosePacket',
    direction: 'Peer -> Host -> Opponent',
    delivery: 'Unreliable Sequenced',
    rate: '15 Hz (configurable)',
    fields: 'PlayerId, Position, Rotation, Quality, TrackingTimestamp, SequenceNumber',
  },
  {
    name: 'ShotRequestPacket',
    direction: 'Client -> Host',
    delivery: 'Reliable RPC',
    rate: 'Max 4/sec gated',
    fields: 'ShotId, Origin, Direction, ClientTimestamp, PoseSequenceNumber (no damage claims)',
  },
  {
    name: 'ShotResultPacket',
    direction: 'Host -> All',
    delivery: 'Reliable RPC',
    rate: 'Per accepted shot',
    fields: 'ShotId, ShooterId, VictimId, HitConfirmed, WasHeadshot, CausedElimination, DamageApplied, HitPoint',
  },
  {
    name: 'MatchResultPacket',
    direction: 'Host -> All',
    delivery: 'Reliable RPC',
    rate: 'End of match',
    fields: 'Outcome, RedKills, RedDeaths, BlueKills, BlueDeaths, ElapsedSeconds',
  },
];

export interface StateTransitionRow {
  from: string;
  allowed: string;
  canFire: boolean;
  canMutateStats: boolean;
}

export const FSM_TRANSITIONS: StateTransitionRow[] = [
  { from: 'Disconnected', allowed: 'Connected', canFire: false, canMutateStats: false },
  { from: 'Connected', allowed: 'Lobby, Disconnected', canFire: false, canMutateStats: false },
  { from: 'Lobby', allowed: 'Ready, Calibrating, Disconnected', canFire: false, canMutateStats: false },
  { from: 'Ready', allowed: 'Lobby, Calibrating, Disconnected', canFire: false, canMutateStats: false },
  { from: 'Calibrating', allowed: 'Playing, Lobby, Ready, Disconnected', canFire: false, canMutateStats: false },
  { from: 'Playing', allowed: 'Eliminated, Calibrating, MatchFinished, Disconnected', canFire: true, canMutateStats: true },
  { from: 'Eliminated', allowed: 'Respawning, MatchFinished, Disconnected', canFire: false, canMutateStats: true },
  { from: 'Respawning', allowed: 'Playing, MatchFinished, Disconnected', canFire: false, canMutateStats: true },
  { from: 'MatchFinished', allowed: 'Lobby, Calibrating, Disconnected', canFire: false, canMutateStats: false },
];

export interface RiskItem {
  area: string;
  risk: string;
  severity: 'High' | 'Medium' | 'Low';
  mitigation: string;
}

export const RISK_REGISTER: RiskItem[] = [
  {
    area: 'AR Drift',
    risk: 'ARCore inertial drift accumulates after 2+ minutes away from the marker.',
    severity: 'High',
    mitigation: 'Hybrid tracking blends marker re-observations smoothly via DriftCorrectionAlpha instead of resetting the scene.',
  },
  {
    area: 'Hotspot Broadcast',
    risk: 'Android mobile hotspots often block UDP subnet broadcasts (255.255.255.255).',
    severity: 'High',
    mitigation: 'QR code connection payload and manual IPv4 input remain primary connection paths alongside UDP discovery.',
  },
  {
    area: 'Physical Size Mismatch',
    risk: 'Wrong marker width in XRReferenceImageLibrary introduces metric scale error across devices.',
    severity: 'High',
    mitigation: 'Specify exact printed width in meters (default 0.20 m) and verify with a physical ruler before testing.',
  },
  {
    area: 'No Body Skeleton',
    risk: 'ARCore tracks the phone camera pose, not full human body posture.',
    severity: 'Medium',
    mitigation: 'Use upright Y-locked avatar torso with configurable vertical offset and clear MVP documentation.',
  },
  {
    area: 'Physical Occlusion',
    risk: 'Real furniture/walls do not block virtual avatars or hitscan rays in the MVP.',
    severity: 'Medium',
    mitigation: 'Explicitly documented limitation; optional ARCore Depth API occlusion deferred outside core MVP path.',
  },
  {
    area: 'Graphics API',
    risk: 'Vulkan may produce black AR camera backgrounds on certain mid-range Android GPUs.',
    severity: 'Medium',
    mitigation: 'Disable Auto Graphics API and force OpenGLES3 in Android Player Settings.',
  },
];

export interface PhaseDelivery {
  phase: number;
  title: string;
  deliverable: string;
  statusText: string;
}

export const PHASE_LEDGER: PhaseDelivery[] = [
  { phase: 1, title: 'Project Foundation & Local Networking', deliverable: 'manifest.json, AndroidManifest.xml, Core FSM, GameConfig, Host/Client/Discovery/QR payload', statusText: 'Source authored' },
  { phase: 2, title: 'AR Foundation & Shared Coordinates', deliverable: 'ARSessionController, MarkerTracking (AR Foundation 6), WorldTracking, SpatialCoordinator, SpatialMath', statusText: 'Source authored' },
  { phase: 3, title: 'Shared Player Representation', deliverable: 'NetworkPlayerState, PlayerController, PlayerPoseSynchronizer (15 Hz), PlayerVisual', statusText: 'Source authored' },
  { phase: 4, title: 'Combat & Host-Authoritative Validation', deliverable: 'WeaponController, ShootingSystem, HitDetection, DamageSystem, HitboxController, AmmoManager, RespawnManager', statusText: 'Source authored' },
  { phase: 5, title: 'Complete 1v1 Match Loop & UI', deliverable: 'TeamManager, ScoreManager, MatchManager, MainMenuUI, LobbyUI, ARCalibrationUI, GameHUD, MatchResultUI', statusText: 'Source authored' },
];
