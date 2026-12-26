using System;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Utilities;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Attached to NetworkPlayer.prefab (with NetworkObject).
    /// All authoritative gameplay variables are server-write only; clients submit intent RPCs.
    /// </summary>
    [RequireComponent(typeof(NetworkObject))]
    public sealed class NetworkPlayerState : NetworkBehaviour
    {
        public readonly NetworkVariable<FixedString32Bytes> DisplayName = new NetworkVariable<FixedString32Bytes>(
            new FixedString32Bytes("Player"), NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<TeamId> Team = new NetworkVariable<TeamId>(
            TeamId.None, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Health = new NetworkVariable<int>(
            100, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Ammo = new NetworkVariable<int>(
            20, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsReloading = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Kills = new NetworkVariable<int>(
            0, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Deaths = new NetworkVariable<int>(
            0, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsAlive = new NetworkVariable<bool>(
            true, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsReady = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsCalibrated = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<PlayerLifecycleState> LifecycleState = new NetworkVariable<PlayerLifecycleState>(
            PlayerLifecycleState.Connected, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<TrackingQuality> RemoteTrackingQuality = new NetworkVariable<TrackingQuality>(
            TrackingQuality.Unavailable, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<Vector3> AuthoritativeSharedPosition = new NetworkVariable<Vector3>(
            Vector3.zero, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<Quaternion> AuthoritativeSharedRotation = new NetworkVariable<Quaternion>(
            Quaternion.identity, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        // Server-side validation state
        private uint _lastPoseSequence;
        private double _lastShotServerTime = -10.0;
        private double _lastHeartbeatServerTime;
        private uint _lastProcessedShotId;
        private float _reloadEndServerTime;
        private bool _hasAcceptedPose;

        public GameStateMachine LocalFsm { get; } = new GameStateMachine();
        public event Action<SharedPosePacket> OnRemotePoseReceived;
        public event Action<ShotResultPacket> OnShotFeedbackReceived;

        public double LastHeartbeatServerTime => _lastHeartbeatServerTime;
        public bool HasAcceptedPose => _hasAcceptedPose;

        public override void OnNetworkSpawn()
        {
            base.OnNetworkSpawn();
            if (IsServer)
            {
                GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
                Health.Value = cfg != null ? cfg.PlayerMaxHealth : 100;
                Ammo.Value = cfg != null ? cfg.MagazineCapacity : 20;
                IsAlive.Value = true;
                LifecycleState.Value = PlayerLifecycleState.Lobby;
                _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;

                TeamManager teamManager = FindFirstObjectByType<TeamManager>();
                teamManager?.RegisterPlayer(this);
            }

            LifecycleState.OnValueChanged += (prev, next) =>
            {
                if (next == PlayerLifecycleState.Disconnected)
                {
                    LocalFsm.ForceResetToDisconnected();
                }
                else
                {
                    LocalFsm.TryTransitionTo(next, "Host state sync");
                }
            };
        }

        public override void OnNetworkDespawn()
        {
            if (IsServer)
            {
                TeamManager teamManager = FindFirstObjectByType<TeamManager>();
                teamManager?.UnregisterPlayer(this);
            }
            base.OnNetworkDespawn();
        }

        private void Update()
        {
            if (!IsServer) return;

            if (IsReloading.Value && Time.realtimeSinceStartup >= _reloadEndServerTime)
            {
                GameConfig cfg = GameManager.Instance.Config;
                Ammo.Value = cfg.MagazineCapacity;
                IsReloading.Value = false;
            }
        }

        private bool IsOwnerSender(RpcParams rpcParams)
        {
            return rpcParams.Receive.SenderClientId == OwnerClientId;
        }

        /// <summary>Client asks Host to toggle lobby ready status.</summary>
        [Rpc(SendTo.Server)]
        public void SetReadyServerRpc(bool ready, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            if (LifecycleState.Value != PlayerLifecycleState.Lobby && LifecycleState.Value != PlayerLifecycleState.Ready)
            {
                return;
            }

            IsReady.Value = ready;
            LifecycleState.Value = ready ? PlayerLifecycleState.Ready : PlayerLifecycleState.Lobby;
            FindFirstObjectByType<MatchManager>()?.EvaluateMatchStartReadiness();
        }

        /// <summary>Client reports whether shared marker calibration succeeded on its device.</summary>
        [Rpc(SendTo.Server)]
        public void SetCalibrationStatusServerRpc(bool calibrated, TrackingQuality quality, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            IsCalibrated.Value = calibrated;
            RemoteTrackingQuality.Value = quality;
            if (calibrated && (LifecycleState.Value == PlayerLifecycleState.Ready || LifecycleState.Value == PlayerLifecycleState.Lobby))
            {
                LifecycleState.Value = PlayerLifecycleState.Calibrating;
            }
            FindFirstObjectByType<MatchManager>()?.EvaluateMatchStartReadiness();
        }

        /// <summary>Periodic keep-alive ping to detect silent Android Wi-Fi drops.</summary>
        [Rpc(SendTo.Server, Delivery = RpcDelivery.Unreliable)]
        public void HeartbeatServerRpc(RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;
        }

        /// <summary>
        /// High-frequency unreliable pose report in shared marker coordinates (default 15 Hz).
        /// Host validates sequence monotonicity, finite floats, and impossible jump distances.
        /// </summary>
        [Rpc(SendTo.Server, Delivery = RpcDelivery.Unreliable)]
        public void SubmitSharedPoseServerRpc(SharedPosePacket packet, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;

            if (!SpatialMath.IsFinite(packet.Position) || !SpatialMath.IsFinite(packet.Rotation))
            {
                return;
            }

            if (_hasAcceptedPose && packet.SequenceNumber <= _lastPoseSequence)
            {
                return; // drop duplicate or out-of-order stale frame
            }

            GameConfig cfg = GameManager.Instance.Config;
            if (_hasAcceptedPose)
            {
                float jump = Vector3.Distance(AuthoritativeSharedPosition.Value, packet.Position);
                if (jump > cfg.MaxAllowedPoseJumpMeters && packet.Quality >= (byte)TrackingQuality.Good)
                {
                    AegisLogger.Warn(LogChannel.Spatial, $"Rejected pose jump ({jump:F2}m) from player {OwnerClientId}.");
                    return;
                }
            }

            _lastPoseSequence = packet.SequenceNumber;
            _hasAcceptedPose = true;

            AuthoritativeSharedPosition.Value = packet.Position;
            AuthoritativeSharedRotation.Value = RigidPose.NormalizeSafe(packet.Rotation);
            RemoteTrackingQuality.Value = (TrackingQuality)packet.Quality;

            packet.PlayerId = OwnerClientId;
            RelayPoseClientRpc(packet);
        }

        [Rpc(SendTo.NotServer, Delivery = RpcDelivery.Unreliable)]
        private void RelayPoseClientRpc(SharedPosePacket packet)
        {
            OnRemotePoseReceived?.Invoke(packet);
        }

        /// <summary>Client requests a reload. Host controls ammo and reload completion timer.</summary>
        [Rpc(SendTo.Server)]
        public void RequestReloadServerRpc(RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            if (!IsAlive.Value || IsReloading.Value) return;
            if (!GameStateMachine.IsAllowedToFire(LifecycleState.Value)) return;

            GameConfig cfg = GameManager.Instance.Config;
            if (Ammo.Value >= cfg.MagazineCapacity) return;

            IsReloading.Value = true;
            _reloadEndServerTime = Time.realtimeSinceStartup + cfg.ReloadDurationSeconds;
        }

        /// <summary>Client submits a shooting intent. Host validates every rule and resolves hit detection.</summary>
        [Rpc(SendTo.Server)]
        public void RequestShotServerRpc(ShotRequestPacket request, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            GameConfig cfg = GameManager.Instance.Config;
            MatchManager matchManager = FindFirstObjectByType<MatchManager>();

            if (matchManager == null || matchManager.CurrentPhase.Value != MatchPhase.InProgress) return;
            if (!IsAlive.Value || !GameStateMachine.IsAllowedToFire(LifecycleState.Value)) return;
            if (IsReloading.Value || Ammo.Value <= 0) return;

            // Duplicate shot ID check
            if (request.ShotId != 0 && request.ShotId <= _lastProcessedShotId) return;

            // Server-enforced fire rate check
            double now = NetworkManager.ServerTime.Time;
            if (now - _lastShotServerTime < cfg.MinSecondsBetweenShots * 0.90)
            {
                return;
            }

            if (!SpatialMath.IsFinite(request.Origin) || !SpatialMath.IsFinite(request.Direction) || request.Direction.sqrMagnitude < 0.01f)
            {
                return;
            }

            // Validate origin is reasonably close to shooter's tracked shared pose
            float originDelta = Vector3.Distance(request.Origin, AuthoritativeSharedPosition.Value);
            if (_hasAcceptedPose && originDelta > cfg.MaxAllowedShotOriginDeltaMeters)
            {
                AegisLogger.Warn(LogChannel.Combat, $"Shot rejected: origin delta {originDelta:F2}m exceeds tolerance for player {OwnerClientId}.");
                return;
            }

            _lastShotServerTime = now;
            _lastProcessedShotId = request.ShotId;
            Ammo.Value = Mathf.Max(0, Ammo.Value - 1);

            HitDetection hitDetection = FindFirstObjectByType<HitDetection>();
            ShotResultPacket result = hitDetection != null
                ? hitDetection.ResolveShotOnHost(this, request, cfg)
                : new ShotResultPacket { ShotId = request.ShotId, ShooterId = OwnerClientId };

            BroadcastShotResultClientRpc(result);
        }

        [Rpc(SendTo.ClientsAndHost)]
        private void BroadcastShotResultClientRpc(ShotResultPacket result)
        {
            OnShotFeedbackReceived?.Invoke(result);
        }

        /// <summary>Server-only mutation helper used by DamageSystem.</summary>
        public void ApplyAuthoritativeDamage(int amount)
        {
            if (!IsServer || !IsAlive.Value) return;
            Health.Value = Mathf.Max(0, Health.Value - Mathf.Max(0, amount));
        }

        /// <summary>Server-only helper executed when RespawnManager revives the player.</summary>
        public void RestoreAfterRespawn(int maxHealth, int magCapacity)
        {
            if (!IsServer) return;
            Health.Value = maxHealth;
            Ammo.Value = magCapacity;
            IsReloading.Value = false;
            IsAlive.Value = true;
            LifecycleState.Value = PlayerLifecycleState.Playing;
        }
    }
}
