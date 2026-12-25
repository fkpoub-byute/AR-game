using System;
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
