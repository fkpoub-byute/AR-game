import type { UnityFile } from './types';

export function buildGameModeUiAndDocFiles(): UnityFile[] {
  return [
    {
      path: 'Assets/Scripts/GameMode/TeamManager.cs',
      name: 'TeamManager.cs',
      category: 'GameMode',
      phase: 5,
      language: 'csharp',
      summary: 'Host-controlled Team Red / Team Blue assignment enforcing alternating 1v1 teams and exposing registered player references.',
      content: `using System.Collections.Generic;
using AegisAR.Networking;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Tracks active players and performs Host-authoritative Team Red / Team Blue assignment.
    /// </summary>
    public sealed class TeamManager : MonoBehaviour
    {
        private readonly List<NetworkPlayerState> _players = new List<NetworkPlayerState>();
        public IReadOnlyList<NetworkPlayerState> RegisteredPlayers => _players;

        public void RegisterPlayer(NetworkPlayerState player)
        {
            if (player == null || _players.Contains(player)) return;
            _players.Add(player);

            if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
            {
                AssignInitialTeam(player);
            }

            AegisLogger.Info(LogChannel.Match, $"Registered player {player.OwnerClientId} on team {player.Team.Value}.");
        }

        public void UnregisterPlayer(NetworkPlayerState player)
        {
            if (player == null) return;
            _players.Remove(player);
            AegisLogger.Info(LogChannel.Match, $"Unregistered player {player.OwnerClientId}.");
        }

        private void AssignInitialTeam(NetworkPlayerState player)
        {
            int redCount = CountPlayersOnTeam(TeamId.Red);
            int blueCount = CountPlayersOnTeam(TeamId.Blue);
            player.Team.Value = redCount <= blueCount ? TeamId.Red : TeamId.Blue;
        }

        public void SwapTeamsOnHost()
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer) return;
            for (int i = 0; i < _players.Count; i++)
            {
                NetworkPlayerState p = _players[i];
                if (p == null) continue;
                p.Team.Value = p.Team.Value == TeamId.Red ? TeamId.Blue : TeamId.Red;
            }
            AegisLogger.Info(LogChannel.Match, "Host swapped team assignments.");
        }

        public int CountPlayersOnTeam(TeamId team)
        {
            int count = 0;
            for (int i = 0; i < _players.Count; i++)
            {
                if (_players[i] != null && _players[i].Team.Value == team) count++;
            }
            return count;
        }

        public NetworkPlayerState FindOpponent(NetworkPlayerState localPlayer)
        {
            if (localPlayer == null) return null;
            for (int i = 0; i < _players.Count; i++)
            {
                if (_players[i] != null && _players[i].OwnerClientId != localPlayer.OwnerClientId)
                {
                    return _players[i];
                }
            }
            return null;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/GameMode/ScoreManager.cs',
      name: 'ScoreManager.cs',
      category: 'GameMode',
      phase: 5,
      language: 'csharp',
      summary: 'Maintains authoritative kill/death statistics per team and produces the final MatchResultPacket.',
      content: `using AegisAR.Networking;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Host-authoritative kill/death scoreboard for 1v1 Team Deathmatch.
    /// </summary>
    public sealed class ScoreManager : MonoBehaviour
    {
        public void RecordElimination(NetworkPlayerState attacker, NetworkPlayerState victim)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer) return;
            if (attacker != null)
            {
                attacker.Kills.Value += 1;
            }
            if (victim != null)
            {
                victim.Deaths.Value += 1;
            }
        }

        public void ResetAllScores(TeamManager teamManager)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer || teamManager == null) return;
            var players = teamManager.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                if (players[i] == null) continue;
                players[i].Kills.Value = 0;
                players[i].Deaths.Value = 0;
            }
        }

        public MatchResultPacket BuildFinalResult(TeamManager teamManager, float elapsedSeconds)
        {
            int redKills = 0, redDeaths = 0, blueKills = 0, blueDeaths = 0;
            if (teamManager != null)
            {
                var players = teamManager.RegisteredPlayers;
                for (int i = 0; i < players.Count; i++)
                {
                    NetworkPlayerState p = players[i];
                    if (p == null) continue;
                    if (p.Team.Value == TeamId.Red)
                    {
                        redKills += p.Kills.Value;
                        redDeaths += p.Deaths.Value;
                    }
                    else if (p.Team.Value == TeamId.Blue)
                    {
                        blueKills += p.Kills.Value;
                        blueDeaths += p.Deaths.Value;
                    }
                }
            }

            MatchOutcome outcome = redKills > blueKills
                ? MatchOutcome.RedWins
                : (blueKills > redKills ? MatchOutcome.BlueWins : MatchOutcome.Draw);

            return new MatchResultPacket
            {
                Outcome = outcome,
                RedKills = redKills,
                RedDeaths = redDeaths,
                BlueKills = blueKills,
                BlueDeaths = blueDeaths,
                ElapsedSeconds = elapsedSeconds
            };
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/GameMode/RespawnManager.cs',
      name: 'RespawnManager.cs',
      category: 'GameMode',
      phase: 4,
      language: 'csharp',
      summary: 'Schedules Host-authoritative 3-second respawn timers restoring HP and magazine without physically teleporting players.',
      content: `using System.Collections.Generic;
using AegisAR.Core;
using AegisAR.Networking;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Tracks eliminated players and revives them in-place after the configured respawn delay.
    /// Players are never physically teleported.
    /// </summary>
    public sealed class RespawnManager : MonoBehaviour
    {
        private struct PendingRespawn
        {
            public NetworkPlayerState Player;
            public float ReviveAtRealtime;
        }

        private readonly List<PendingRespawn> _pending = new List<PendingRespawn>();

        public void ScheduleRespawn(NetworkPlayerState victim, float delaySeconds)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer || victim == null) return;
            victim.LifecycleState.Value = PlayerLifecycleState.Respawning;
            _pending.Add(new PendingRespawn
            {
                Player = victim,
                ReviveAtRealtime = Time.realtimeSinceStartup + Mathf.Max(0.5f, delaySeconds)
            });
        }

        public void ClearAll()
        {
            _pending.Clear();
        }

        private void Update()
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer || _pending.Count == 0) return;

            GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            int maxHp = cfg != null ? cfg.PlayerMaxHealth : 100;
            int magCap = cfg != null ? cfg.MagazineCapacity : 20;
            float now = Time.realtimeSinceStartup;

            for (int i = _pending.Count - 1; i >= 0; i--)
            {
                PendingRespawn entry = _pending[i];
                if (entry.Player == null || !entry.Player.IsSpawned)
                {
                    _pending.RemoveAt(i);
                    continue;
                }

                if (now >= entry.ReviveAtRealtime)
                {
                    entry.Player.RestoreAfterRespawn(maxHp, magCap);
                    _pending.RemoveAt(i);
                }
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/GameMode/MatchManager.cs',
      name: 'MatchManager.cs',
      category: 'GameMode',
      phase: 5,
      language: 'csharp',
      summary: 'Authoritative match timer using monotonic time, readiness gating (both connected + ready + calibrated), disconnect pause, and rematch flow.',
      content: `using System;
using AegisAR.Core;
using AegisAR.Networking;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Host-authoritative match orchestrator using Time.realtimeSinceStartupAsDouble (monotonic)
    /// rather than device wall clocks.
    /// </summary>
    [RequireComponent(typeof(NetworkObject))]
    public sealed class MatchManager : NetworkBehaviour
    {
        [SerializeField] private TeamManager teamManager;
        [SerializeField] private ScoreManager scoreManager;
        [SerializeField] private RespawnManager respawnManager;

        public readonly NetworkVariable<MatchPhase> CurrentPhase = new NetworkVariable<MatchPhase>(
            MatchPhase.WaitingForPlayers, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<float> RemainingSeconds = new NetworkVariable<float>(
            300f, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> CanStartMatch = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public event Action<MatchResultPacket> OnMatchFinished;

        private GameConfig _config;
        private double _matchEndMonotonic;
        private double _matchStartMonotonic;
        private float _pauseDeadline;

        private void Start()
        {
            _config = GameManager.Instance != null ? GameManager.Instance.Config : ScriptableObject.CreateInstance<GameConfig>();
            if (IsServer)
            {
                RemainingSeconds.Value = _config.MatchDurationSeconds;
            }
        }

        public void EvaluateMatchStartReadiness()
        {
            if (!IsServer || teamManager == null) return;

            var players = teamManager.RegisteredPlayers;
            if (players.Count < _config.MinPlayers)
            {
                CanStartMatch.Value = false;
                return;
            }

            bool allReady = true;
            bool allCalibrated = true;
            for (int i = 0; i < players.Count; i++)
            {
                if (!players[i].IsReady.Value) allReady = false;
                if (!players[i].IsCalibrated.Value) allCalibrated = false;
            }

            CanStartMatch.Value = allReady && allCalibrated;
        }

        public bool TryStartMatch()
        {
            if (!IsServer) return false;
            EvaluateMatchStartReadiness();
            if (!CanStartMatch.Value)
            {
                AegisLogger.Warn(LogChannel.Match, "Cannot start match: both players must be connected, ready, and AR-calibrated.");
                return false;
            }

            scoreManager?.ResetAllScores(teamManager);
            respawnManager?.ClearAll();

            var players = teamManager.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                players[i].RestoreAfterRespawn(_config.PlayerMaxHealth, _config.MagazineCapacity);
            }

            _matchStartMonotonic = Time.realtimeSinceStartupAsDouble;
            _matchEndMonotonic = _matchStartMonotonic + _config.MatchDurationSeconds;
            RemainingSeconds.Value = _config.MatchDurationSeconds;
            CurrentPhase.Value = MatchPhase.InProgress;

            AegisLogger.Info(LogChannel.Match, "Match started.");
            return true;
        }

        public void RequestRematch()
        {
            if (!IsServer) return;
            TryStartMatch();
        }

        private void Update()
        {
            if (!IsServer) return;

            if (CurrentPhase.Value == MatchPhase.InProgress)
            {
                // Detect disconnected peer or heartbeat timeout
                var players = teamManager.RegisteredPlayers;
                if (players.Count < _config.MinPlayers)
                {
                    if (_config.PauseOnDisconnect)
                    {
                        CurrentPhase.Value = MatchPhase.PausedDisconnect;
                        _pauseDeadline = Time.realtimeSinceStartup + _config.DisconnectGraceSeconds;
                        AegisLogger.Warn(LogChannel.Match, "Match paused: waiting for peer reconnection.");
                    }
                    else
                    {
                        FinishMatch(true);
                    }
                    return;
                }

                double remaining = _matchEndMonotonic - Time.realtimeSinceStartupAsDouble;
                RemainingSeconds.Value = Mathf.Max(0f, (float)remaining);
                if (remaining <= 0.0)
                {
                    FinishMatch(false);
                }
            }
            else if (CurrentPhase.Value == MatchPhase.PausedDisconnect)
            {
                if (teamManager.RegisteredPlayers.Count >= _config.MinPlayers)
                {
                    _matchEndMonotonic = Time.realtimeSinceStartupAsDouble + RemainingSeconds.Value;
                    CurrentPhase.Value = MatchPhase.InProgress;
                    AegisLogger.Info(LogChannel.Match, "Peer reconnected; resuming match.");
                }
                else if (Time.realtimeSinceStartup >= _pauseDeadline)
                {
                    FinishMatch(true);
                }
            }
        }

        private void FinishMatch(bool aborted)
        {
            CurrentPhase.Value = MatchPhase.Finished;
            respawnManager?.ClearAll();

            var players = teamManager.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                players[i].LifecycleState.Value = PlayerLifecycleState.MatchFinished;
            }

            float elapsed = (float)(Time.realtimeSinceStartupAsDouble - _matchStartMonotonic);
            MatchResultPacket result = scoreManager != null
                ? scoreManager.BuildFinalResult(teamManager, elapsed)
                : new MatchResultPacket { Outcome = MatchOutcome.Draw, ElapsedSeconds = elapsed };

            if (aborted) result.Outcome = MatchOutcome.Aborted;

            BroadcastMatchResultClientRpc(result);
            AegisLogger.Info(LogChannel.Match, $"Match finished: {result.Outcome} (Red {result.RedKills} - Blue {result.BlueKills})");
        }

        [Rpc(SendTo.ClientsAndHost)]
        private void BroadcastMatchResultClientRpc(MatchResultPacket result)
        {
            OnMatchFinished?.Invoke(result);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/UI/MainMenuUI.cs',
      name: 'MainMenuUI.cs',
      category: 'UI',
      phase: 1,
      language: 'csharp',
      summary: 'Main menu button bindings for Play, Create Room, Join Room, Settings, About, and Exit with portrait layout.',
      content: `using AegisAR.Core;
using AegisAR.Networking;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Wires all Main Menu buttons to real GameManager and NetworkManagerController actions.
    /// </summary>
    public sealed class MainMenuUI : MonoBehaviour
    {
        [SerializeField] private TMP_InputField playerNameInput;
        [SerializeField] private Button playButton;
        [SerializeField] private Button createRoomButton;
        [SerializeField] private Button joinRoomButton;
        [SerializeField] private Button settingsButton;
        [SerializeField] private Button aboutButton;
        [SerializeField] private Button exitButton;
        [SerializeField] private GameObject settingsPanel;
        [SerializeField] private GameObject aboutPanel;
        [SerializeField] private TMP_Text statusFeedbackText;

        private void Awake()
        {
            playButton?.onClick.AddListener(HandleCreateRoom);
            createRoomButton?.onClick.AddListener(HandleCreateRoom);
            joinRoomButton?.onClick.AddListener(HandleJoinRoom);
            settingsButton?.onClick.AddListener(() => TogglePanel(settingsPanel));
            aboutButton?.onClick.AddListener(() => TogglePanel(aboutPanel));
            exitButton?.onClick.AddListener(() => GameManager.Instance?.QuitApplication());
        }

        private void Start()
        {
            if (settingsPanel != null) settingsPanel.SetActive(false);
            if (aboutPanel != null) aboutPanel.SetActive(false);
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnUserError += ShowError;
            }
        }

        private void OnDestroy()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnUserError -= ShowError;
            }
        }

        private void HandleCreateRoom()
        {
            string name = playerNameInput != null ? playerNameInput.text : "Host";
            if (NetworkManagerController.Instance == null)
            {
                ShowError("Network controller unavailable.");
                return;
            }

            if (NetworkManagerController.Instance.StartHost(name))
            {
                GameManager.Instance?.LoadLobby();
            }
            else
            {
                ShowError(NetworkManagerController.Instance.Session.LastError);
            }
        }

        private void HandleJoinRoom()
        {
            GameManager.Instance?.LoadLobby();
        }

        private void TogglePanel(GameObject panel)
        {
            if (panel != null) panel.SetActive(!panel.activeSelf);
        }

        private void ShowError(string msg)
        {
            if (statusFeedbackText != null) statusFeedbackText.text = msg;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/UI/LobbyUI.cs',
      name: 'LobbyUI.cs',
      category: 'UI',
      phase: 5,
      language: 'csharp',
      summary: 'Handles Create Room info (Host IP, room code, QR JSON export), Join Room (manual IP, QR paste/scan, LAN discovery list), player slots, ready toggle, and team swap.',
      content: `using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using AegisAR.Utilities;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Controls Host Create Room panel, Client Join panel (QR JSON / Manual IP / UDP Discovery),
    /// and shared two-slot Team Red / Team Blue Lobby view.
    /// </summary>
    public sealed class LobbyUI : MonoBehaviour
    {
        [Header("Panels")]
        [SerializeField] private GameObject hostPanel;
        [SerializeField] private GameObject clientPanel;

        [Header("Host Display")]
        [SerializeField] private TMP_Text hostIpText;
        [SerializeField] private TMP_Text roomCodeText;
        [SerializeField] private TMP_Text qrPayloadText;
        [SerializeField] private TMP_Text connectionStatusText;
        [SerializeField] private TMP_Text playerCountText;

        [Header("Client Join Inputs")]
        [SerializeField] private TMP_InputField manualIpInput;
        [SerializeField] private TMP_InputField manualPortInput;
        [SerializeField] private TMP_InputField manualRoomCodeInput;
        [SerializeField] private TMP_InputField qrPayloadInput;
        [SerializeField] private Button connectManualButton;
        [SerializeField] private Button connectQRButton;
        [SerializeField] private Button refreshDiscoveryButton;
        [SerializeField] private TMP_Text discoveredListText;

        [Header("Lobby Slots & Actions")]
        [SerializeField] private TMP_Text redSlotText;
        [SerializeField] private TMP_Text blueSlotText;
        [SerializeField] private Button readyButton;
        [SerializeField] private Button swapTeamsButton;
        [SerializeField] private Button proceedToCalibrationButton;
        [SerializeField] private Button backButton;

        private bool _localReady;

        private void Awake()
        {
            connectManualButton?.onClick.AddListener(HandleManualJoin);
            connectQRButton?.onClick.AddListener(HandleQRJoin);
            refreshDiscoveryButton?.onClick.AddListener(StartDiscoveryScan);
            readyButton?.onClick.AddListener(HandleToggleReady);
            swapTeamsButton?.onClick.AddListener(() => FindFirstObjectByType<TeamManager>()?.SwapTeamsOnHost());
            proceedToCalibrationButton?.onClick.AddListener(() => GameManager.Instance?.LoadARCalibration());
            backButton?.onClick.AddListener(HandleLeaveLobby);
        }

        private void Start()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;

            bool isHost = net.Session.Role == NetworkSessionRole.Host;
            if (hostPanel != null) hostPanel.SetActive(isHost);
            if (clientPanel != null) clientPanel.SetActive(!isHost);

            if (isHost)
            {
                RefreshHostMetadata(net.Session);
            }
            else
            {
                StartDiscoveryScan();
            }

            if (net.Discovery != null) net.Discovery.OnHostListChanged += RenderDiscoveredHosts;
            net.Session.OnStatusChanged += HandleStatusChanged;
        }

        private void OnDestroy()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;
            if (net.Discovery != null) net.Discovery.OnHostListChanged -= RenderDiscoveredHosts;
            net.Session.OnStatusChanged -= HandleStatusChanged;
        }

        private void Update()
        {
            UpdatePlayerSlots();
        }

        private void RefreshHostMetadata(NetworkSession session)
        {
            if (hostIpText != null) hostIpText.text = $"{session.HostIp}:{session.Port}";
            if (roomCodeText != null) roomCodeText.text = session.RoomCode;
            if (connectionStatusText != null) connectionStatusText.text = session.Status.ToString();
            if (playerCountText != null) playerCountText.text = $"{session.ConnectedPlayerCount} / 2";
            if (qrPayloadText != null && GameManager.Instance != null)
            {
                qrPayloadText.text = session.BuildQRPayload(GameManager.Instance.Config.ProtocolVersion).ToJson();
            }
        }

        private void StartDiscoveryScan()
        {
            var net = NetworkManagerController.Instance;
            var cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            if (net?.Discovery != null && cfg != null)
            {
                net.Discovery.StartListening(cfg.DiscoveryPort);
            }
        }

        private void RenderDiscoveredHosts()
        {
            if (discoveredListText == null || NetworkManagerController.Instance?.Discovery == null) return;
            var hosts = NetworkManagerController.Instance.Discovery.DiscoveredHosts;
            if (hosts.Count == 0)
            {
                discoveredListText.text = "No hosts discovered via UDP broadcast. Use manual IP or QR payload.";
                return;
            }

            var sb = new System.Text.StringBuilder();
            foreach (var entry in hosts.Values)
            {
                sb.AppendLine($"{entry.Beacon.hostName} — {entry.Beacon.hostIp}:{entry.Beacon.port} [Room {entry.Beacon.roomId}]");
            }
            discoveredListText.text = sb.ToString();
        }

        private void HandleManualJoin()
        {
            string ip = manualIpInput != null ? manualIpInput.text : string.Empty;
            string room = manualRoomCodeInput != null ? manualRoomCodeInput.text : string.Empty;
            ushort port = 7777;
            if (manualPortInput != null && ushort.TryParse(manualPortInput.text, out ushort parsed))
            {
                port = parsed;
            }

            NetworkManagerController.Instance?.JoinByManualIp(ip, port, room, "Player 2", true);
        }

        private void HandleQRJoin()
        {
            string json = qrPayloadInput != null ? qrPayloadInput.text : string.Empty;
            NetworkManagerController.Instance?.JoinByQR(json, "Player 2", true);
        }

        private void HandleToggleReady()
        {
            if (NetworkManager.Singleton?.LocalClient?.PlayerObject == null) return;
            _localReady = !_localReady;
            var state = NetworkManager.Singleton.LocalClient.PlayerObject.GetComponent<NetworkPlayerState>();
            state?.SetReadyServerRpc(_localReady);
        }

        private void HandleStatusChanged(ConnectionStatus status, string error)
        {
            if (connectionStatusText != null)
            {
                connectionStatusText.text = string.IsNullOrEmpty(error) ? status.ToString() : $"{status}: {error}";
            }
        }

        private void UpdatePlayerSlots()
        {
            TeamManager tm = FindFirstObjectByType<TeamManager>();
            if (tm == null) return;

            string redText = "Red Slot: Waiting...";
            string blueText = "Blue Slot: Waiting...";

            var players = tm.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                NetworkPlayerState p = players[i];
                if (p == null) continue;
                string label = $"{p.DisplayName.Value} · {(p.IsReady.Value ? "Ready" : "Not Ready")} · {(p.IsCalibrated.Value ? "Calibrated" : "Needs AR")}";
                if (p.Team.Value == TeamId.Red) redText = $"Team Red: {label}";
                if (p.Team.Value == TeamId.Blue) blueText = $"Team Blue: {label}";
            }

            if (redSlotText != null) redSlotText.text = redText;
            if (blueSlotText != null) blueSlotText.text = blueText;
            if (playerCountText != null) playerCountText.text = $"{players.Count} / 2";
            if (proceedToCalibrationButton != null)
            {
                proceedToCalibrationButton.interactable = players.Count >= 1 && NetworkManager.Singleton != null && NetworkManager.Singleton.IsConnectedClient;
            }
        }

        private void HandleLeaveLobby()
        {
            NetworkManagerController.Instance?.DisconnectAndReset();
            GameManager.Instance?.LoadMainMenu();
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/UI/ARCalibrationUI.cs',
      name: 'ARCalibrationUI.cs',
      category: 'UI',
      phase: 2,
      language: 'csharp',
      summary: 'Dedicated AR calibration screen displaying marker lock state, tracking quality, progress bar, recalibrate action, and enter-match gate.',
      content: `using AegisAR.AR;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Displays live ARCore calibration status and prevents players from entering a match
    /// without a verified shared coordinate system.
    /// </summary>
    public sealed class ARCalibrationUI : MonoBehaviour
    {
        [SerializeField] private ARSessionController sessionController;
        [SerializeField] private MarkerTracking markerTracking;
        [SerializeField] private TrackingQualityMonitor qualityMonitor;
        [SerializeField] private SpatialCalibration spatialCalibration;

        [SerializeField] private TMP_Text arStatusText;
        [SerializeField] private TMP_Text markerStatusText;
        [SerializeField] private TMP_Text trackingQualityText;
        [SerializeField] private TMP_Text sharedCoordStatusText;
        [SerializeField] private Slider progressBar;
        [SerializeField] private Button recalibrateButton;
        [SerializeField] private Button enterMatchButton;

        private void Awake()
        {
            recalibrateButton?.onClick.AddListener(() => spatialCalibration?.BeginRecalibration());
            enterMatchButton?.onClick.AddListener(HandleEnterMatch);
        }

        private void Update()
        {
            if (arStatusText != null && sessionController != null)
            {
                arStatusText.text = sessionController.StatusMessage;
            }

            if (markerStatusText != null && markerTracking != null)
            {
                markerStatusText.text = markerTracking.IsMarkerCurrentlyTracked
                    ? "Marker detected"
                    : "Point camera at the printed arena marker";
            }

            if (trackingQualityText != null && qualityMonitor != null)
            {
                trackingQualityText.text = $"Tracking: {qualityMonitor.CurrentQuality}";
            }

            bool calibrated = SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated;
            if (sharedCoordStatusText != null)
            {
                sharedCoordStatusText.text = calibrated
                    ? "Shared coordinate system locked"
                    : "Waiting for stable marker lock";
            }

            if (progressBar != null && spatialCalibration != null)
            {
                progressBar.value = spatialCalibration.CalibrationProgress;
            }

            if (enterMatchButton != null)
            {
                enterMatchButton.interactable = calibrated;
            }
        }

        private void HandleEnterMatch()
        {
            if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
            {
                MatchManager mm = FindFirstObjectByType<MatchManager>();
                mm?.TryStartMatch();
            }
            GameManager.Instance?.LoadGame();
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/UI/GameHUD.cs',
      name: 'GameHUD.cs',
      category: 'UI',
      phase: 5,
      language: 'csharp',
      summary: 'Clean first-person mobile HUD displaying crosshair, hit marker, health, ammo, kills/deaths, monotonic timer, tracking/connection quality, Fire/Reload/Pause buttons.',
      content: `using AegisAR.AR;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Binds real-time HUD readouts directly from authoritative NetworkPlayerState and MatchManager values.
    /// </summary>
    public sealed class GameHUD : MonoBehaviour
    {
        [SerializeField] private WeaponController weaponController;
        [SerializeField] private TrackingQualityMonitor qualityMonitor;

        [Header("Indicators")]
        [SerializeField] private Image hitMarkerImage;
        [SerializeField] private Slider healthBar;
        [SerializeField] private TMP_Text healthText;
        [SerializeField] private TMP_Text ammoText;
        [SerializeField] private TMP_Text killsText;
        [SerializeField] private TMP_Text deathsText;
        [SerializeField] private TMP_Text timerText;
        [SerializeField] private TMP_Text opponentStatusText;
        [SerializeField] private TMP_Text trackingStatusText;
        [SerializeField] private TMP_Text connectionStatusText;
        [SerializeField] private GameObject eliminatedOverlay;

        [Header("Controls")]
        [SerializeField] private Button fireButton;
        [SerializeField] private Button reloadButton;
        [SerializeField] private Button pauseButton;
        [SerializeField] private GameObject pausePanel;

        private NetworkPlayerState _localPlayer;
        private MatchManager _matchManager;
        private TeamManager _teamManager;
        private float _hideHitMarkerAt;

        private void Awake()
        {
            fireButton?.onClick.AddListener(() => weaponController?.TriggerFire());
            reloadButton?.onClick.AddListener(() => weaponController?.TriggerReload());
            pauseButton?.onClick.AddListener(() =>
            {
                if (pausePanel != null) pausePanel.SetActive(!pausePanel.activeSelf);
            });
            if (pausePanel != null) pausePanel.SetActive(false);
            if (hitMarkerImage != null) hitMarkerImage.gameObject.SetActive(false);
        }

        private void Start()
        {
            _matchManager = FindFirstObjectByType<MatchManager>();
            _teamManager = FindFirstObjectByType<TeamManager>();
            if (weaponController != null)
            {
                weaponController.OnHitMarker += ShowHitMarker;
            }
        }

        private void OnDestroy()
        {
            if (weaponController != null)
            {
                weaponController.OnHitMarker -= ShowHitMarker;
            }
        }

        private void ShowHitMarker(bool eliminated)
        {
            if (hitMarkerImage == null) return;
            hitMarkerImage.color = eliminated ? new Color(0.95f, 0.25f, 0.22f) : Color.white;
            hitMarkerImage.gameObject.SetActive(true);
            _hideHitMarkerAt = Time.realtimeSinceStartup + 0.14f;
        }

        private void Update()
        {
            if (_localPlayer == null && NetworkManager.Singleton?.LocalClient?.PlayerObject != null)
            {
                _localPlayer = NetworkManager.Singleton.LocalClient.PlayerObject.GetComponent<NetworkPlayerState>();
            }

            if (hitMarkerImage != null && hitMarkerImage.gameObject.activeSelf && Time.realtimeSinceStartup >= _hideHitMarkerAt)
            {
                hitMarkerImage.gameObject.SetActive(false);
            }

            if (_localPlayer != null)
            {
                GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
                int maxHp = cfg != null ? cfg.PlayerMaxHealth : 100;
                int magCap = cfg != null ? cfg.MagazineCapacity : 20;

                if (healthBar != null) healthBar.value = (float)_localPlayer.Health.Value / Mathf.Max(1, maxHp);
                if (healthText != null) healthText.text = $"{_localPlayer.Health.Value}";
                if (ammoText != null) ammoText.text = _localPlayer.IsReloading.Value ? "RELOAD" : $"{_localPlayer.Ammo.Value} / {magCap}";
                if (killsText != null) killsText.text = $"{_localPlayer.Kills.Value}";
                if (deathsText != null) deathsText.text = $"{_localPlayer.Deaths.Value}";
                if (eliminatedOverlay != null) eliminatedOverlay.SetActive(!_localPlayer.IsAlive.Value);
            }

            if (_matchManager != null && timerText != null)
            {
                int sec = Mathf.CeilToInt(_matchManager.RemainingSeconds.Value);
                timerText.text = $"{sec / 60:00}:{sec % 60:00}";
            }

            if (_teamManager != null && _localPlayer != null && opponentStatusText != null)
            {
                NetworkPlayerState opp = _teamManager.FindOpponent(_localPlayer);
                opponentStatusText.text = opp == null
                    ? "Opponent: Disconnected"
                    : (opp.IsAlive.Value ? $"Opponent: Active ({opp.Health.Value} HP)" : "Opponent: Respawning");
            }

            if (trackingStatusText != null && qualityMonitor != null)
            {
                trackingStatusText.text = $"AR: {qualityMonitor.CurrentQuality}";
            }

            if (connectionStatusText != null && NetworkManagerController.Instance != null)
            {
                connectionStatusText.text = NetworkManagerController.Instance.Session.Status.ToString();
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/UI/MatchResultUI.cs',
      name: 'MatchResultUI.cs',
      category: 'UI',
      phase: 5,
      language: 'csharp',
      summary: 'Displays authoritative match outcome, final kill/death counts, duration, and Rematch / Return to Lobby / Main Menu actions.',
      content: `using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Displays the end-of-match report populated strictly from the Host's MatchResultPacket.
    /// </summary>
    public sealed class MatchResultUI : MonoBehaviour
    {
        [SerializeField] private GameObject rootPanel;
        [SerializeField] private TMP_Text outcomeText;
        [SerializeField] private TMP_Text redStatsText;
        [SerializeField] private TMP_Text blueStatsText;
        [SerializeField] private TMP_Text durationText;
        [SerializeField] private Button rematchButton;
        [SerializeField] private Button returnToLobbyButton;
        [SerializeField] private Button mainMenuButton;

        private MatchManager _matchManager;

        private void Awake()
        {
            if (rootPanel != null) rootPanel.SetActive(false);

            rematchButton?.onClick.AddListener(() =>
            {
                if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
                {
                    _matchManager?.RequestRematch();
                    if (rootPanel != null) rootPanel.SetActive(false);
                }
            });

            returnToLobbyButton?.onClick.AddListener(() => GameManager.Instance?.LoadLobby());
            mainMenuButton?.onClick.AddListener(() =>
            {
                NetworkManagerController.Instance?.DisconnectAndReset();
                GameManager.Instance?.LoadMainMenu();
            });
        }

        private void Start()
        {
            _matchManager = FindFirstObjectByType<MatchManager>();
            if (_matchManager != null)
            {
                _matchManager.OnMatchFinished += ShowResult;
            }
        }

        private void OnDestroy()
        {
            if (_matchManager != null)
            {
                _matchManager.OnMatchFinished -= ShowResult;
            }
        }

        public void ShowResult(MatchResultPacket result)
        {
            if (rootPanel != null) rootPanel.SetActive(true);
            if (outcomeText != null) outcomeText.text = FormatOutcome(result.Outcome);
            if (redStatsText != null) redStatsText.text = $"Red: {result.RedKills} Kills / {result.RedDeaths} Deaths";
            if (blueStatsText != null) blueStatsText.text = $"Blue: {result.BlueKills} Kills / {result.BlueDeaths} Deaths";

            int sec = Mathf.RoundToInt(result.ElapsedSeconds);
            if (durationText != null) durationText.text = $"Duration: {sec / 60:00}:{sec % 60:00}";

            if (rematchButton != null)
            {
                rematchButton.interactable = NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer;
            }
        }

        private static string FormatOutcome(MatchOutcome outcome)
        {
            switch (outcome)
            {
                case MatchOutcome.RedWins: return "Team Red Wins";
                case MatchOutcome.BlueWins: return "Team Blue Wins";
                case MatchOutcome.Draw: return "Match Draw";
                case MatchOutcome.Aborted: return "Match Aborted (Disconnect)";
                default: return "Match Complete";
            }
        }
    }
}
`,
    },
    {
      path: 'README_UNITY_SETUP.md',
      name: 'README_UNITY_SETUP.md',
      category: 'Docs',
      phase: 1,
      language: 'markdown',
      summary: 'Complete step-by-step Unity 6 project import, Android Build Settings, ARCore XR Plugin configuration, and APK build instructions.',
      content: `# Aegis AR — Unity 6 Local Multiplayer AR FPS Setup Guide

## Important Environment Note
This source bundle was authored and packaged in a web workbench environment without a local Unity Editor, Android SDK, or physical ARCore devices.
- No APK has been compiled or tested here.
- Two-device AR spatial synchronization has NOT been claimed as verified until you run the included 2-device QA checklist on physical Android phones.

## 1. Prerequisites
- **Unity 6 LTS** (\`6000.0.x\`) with **Android Build Support**, **OpenJDK**, and **Android SDK & NDK Tools**.
- **Two ARCore-supported Android smartphones** running Android 10+ (API 29+), ARM64.
- **Printed AR Reference Marker** (generated from the AR Marker Studio tab — DO NOT use a QR code for AR tracking).
- Same **Wi-Fi router** or **Android mobile hotspot** (no internet access required).

## 2. Import Package into Unity 6
1. Create a new **3D (URP)** project in Unity 6 LTS.
2. Close Unity, copy \`Packages/manifest.json\` and \`Assets/\` from this zip into your project root.
3. Re-open Unity so Package Manager resolves AR Foundation 6.0.3, ARCore XR Plugin 6.0.3, NGO 2.1.1, and Unity Transport 2.4.0.

## 3. XR Plug-in Management (Android)
1. Open **Edit → Project Settings → XR Plug-in Management → Android**.
2. Enable **Google ARCore**.
3. Open **XR Plug-in Management → ARCore**: set **Requirement = Required**.
4. Disable **Depth** for initial MVP stability (optional future feature).

## 4. Android Player & Build Settings
1. Open **File → Build Profiles → Android → Switch Platform**.
2. Under **Player Settings → Other Settings**:
   - **Auto Graphics API**: Off → remove **Vulkan**, keep **OpenGLES3** (most reliable with ARCore camera shaders).
   - **Color Space**: Linear (or Gamma on older devices).
   - **Minimum API Level**: Android 10.0 (API 29) or higher (ARCore requires API 24+).
   - **Scripting Backend**: **IL2CPP**.
   - **Target Architectures**: Check **ARM64**, uncheck ARMv7.
   - **Active Input Handling**: Both (or Input System Package).
   - **Internet Access**: Require (for local LAN sockets).
3. Under **Publishing Settings**: check **Custom Main Manifest** and confirm \`Assets/Plugins/Android/AndroidManifest.xml\` is active.

## 5. Create Config & AR Reference Image Library
1. Right-click in Project → **Create → AegisAR → GameConfig** (\`Assets/Settings/DefaultGameConfig.asset\`).
2. Right-click in Project → **Create → XR → Reference Image Library** (\`Assets/Settings/AegisMarkerLibrary.asset\`).
3. Add the printed PNG from the AR Marker Studio tab:
   - **Name**: \`AegisArenaMarker\` (must match \`MarkerTracking.targetReferenceImageName\`).
   - **Specify Size**: Enabled → **X = 0.20** meters (measure your actual printed marker width!).
   - **Keep Texture at Runtime**: Optional (off reduces APK memory).

## 6. Build Order (Scenes)
Add all four scenes in **Build Profiles → Scene List** in exact order:
0. \`Assets/Scenes/MainMenu.unity\`
1. \`Assets/Scenes/Lobby.unity\`
2. \`Assets/Scenes/ARCalibration.unity\`
3. \`Assets/Scenes/Game.unity\`

## 7. Build APK & Two-Device Test
1. Connect Phone A and Phone B via USB debugging (\`adb devices\`).
2. Build **APK** (ARM64) and install on both phones (\`adb install -r AegisAR.apk\`).
3. Run Test 1 (LAN / Hotspot) → Test 2 (Shared Marker) → Test 3 (Pose Sync) → Test 4 (Combat) → Test 5 (Performance).
`,
    },
    {
      path: 'ARCHITECTURE_AND_QA.md',
      name: 'ARCHITECTURE_AND_QA.md',
      category: 'Docs',
      phase: 5,
      language: 'markdown',
      summary: 'Concise engineering reference covering the shared coordinate transform equation, network messages, security rules, and troubleshooting matrix.',
      content: `# Aegis AR — Architecture & Troubleshooting Reference

## Shared Coordinate Pipeline
1. Each smartphone independently estimates the physical marker pose in its own ARCore world frame: \`T_world_marker\`.
2. We define the canonical shared marker pose as \`T_shared_marker\` (default origin \`(0,0,0)\`, identity rotation).
3. Calibration computes:
   \`T_world_to_shared = T_shared_marker * inverse(T_world_marker)\`
4. Each frame transmitted at 15 Hz:
   \`T_shared_camera = T_world_to_shared * T_world_camera\`
5. When rendering the opponent:
   \`T_world_opponent = inverse(T_world_to_shared) * T_shared_opponent\`

## Host-Authoritative Security Rules
- Client NEVER sends: health, damage, kill count, death count, ammo, team ID, or match time.
- Host validates: connection approval (protocol version, room code, session token, max players, AR support), finite floats, monotonic pose sequences, max pose jump distance, fire rate cooldown, ammo count, duplicate shot IDs, shot origin delta vs tracked pose, alive status, and friendly fire check.

## Common Android Troubleshooting
- **Camera preview stays black**: Confirm OpenGLES3 is selected (Vulkan disabled) and \`com.google.ar.core\` metadata is present.
- **Hotspot client cannot discover host**: Android hotspots frequently drop UDP broadcasts. Enter Host IPv4 manually or scan/paste the room QR payload.
- **Opponent floats offset from real player**: Confirm both phones measured the exact same physical width of the printed marker in meters (\`Specify Size\`) and both completed calibration on a flat well-lit surface.
- **High jitter**: Increase \`DriftCorrectionAlpha\` slightly only if drift pops occur, or verify lighting eliminates motion blur.
`,
    },
  ];
}
