using AegisAR.AR;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.Networking;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Player
{
    /// <summary>
    /// Coordinates local vs. remote player presentation on NetworkPlayer.prefab.
    /// Owners transmit AR camera poses and send combat inputs; remote peers render OpponentAvatar.
    /// </summary>
    [RequireComponent(typeof(NetworkPlayerState))]
    public sealed class PlayerController : NetworkBehaviour
    {
        [SerializeField] private PlayerVisual playerVisual;
        [SerializeField] private PlayerPoseSynchronizer poseSynchronizer;

        private NetworkPlayerState _netState;
        private float _nextHeartbeatTime;

        public NetworkPlayerState NetState => _netState;

        private void Awake()
        {
            _netState = GetComponent<NetworkPlayerState>();
        }

        public override void OnNetworkSpawn()
        {
            base.OnNetworkSpawn();

            if (IsOwner)
            {
                if (playerVisual != null) playerVisual.SetAvatarVisible(false);

                WorldTracking wt = FindFirstObjectByType<WorldTracking>();
                TrackingQualityMonitor qm = FindFirstObjectByType<TrackingQualityMonitor>();
                poseSynchronizer?.ConfigureAsLocalSender(_netState, wt, qm);

                WeaponController weapon = FindFirstObjectByType<WeaponController>();
                weapon?.BindLocalPlayer(_netState, wt);
            }
            else
            {
                if (playerVisual != null)
                {
                    playerVisual.SetAvatarVisible(true);
                    playerVisual.ApplyTeamColor(_netState.Team.Value);
                }

                poseSynchronizer?.ConfigureAsRemoteReceiver(_netState);
                _netState.Team.OnValueChanged += HandleTeamChanged;
                _netState.Health.OnValueChanged += HandleHealthChanged;
                _netState.IsAlive.OnValueChanged += HandleAliveChanged;
            }
        }

        public override void OnNetworkDespawn()
        {
            if (!IsOwner && _netState != null)
            {
                _netState.Team.OnValueChanged -= HandleTeamChanged;
                _netState.Health.OnValueChanged -= HandleHealthChanged;
                _netState.IsAlive.OnValueChanged -= HandleAliveChanged;
            }
            base.OnNetworkDespawn();
        }

        private void Update()
        {
            if (!IsOwner || _netState == null) return;

            GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            float interval = cfg != null ? cfg.HeartbeatIntervalSeconds : 1.5f;
            if (Time.realtimeSinceStartup >= _nextHeartbeatTime)
            {
                _nextHeartbeatTime = Time.realtimeSinceStartup + interval;
                _netState.HeartbeatServerRpc();
            }
        }

        private void HandleTeamChanged(TeamId previous, TeamId next)
        {
            playerVisual?.ApplyTeamColor(next);
        }

        private void HandleHealthChanged(int previous, int next)
        {
            GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            int maxHp = cfg != null ? cfg.PlayerMaxHealth : 100;
            playerVisual?.UpdateHealthBar((float)next / Mathf.Max(1, maxHp));
            if (next < previous)
            {
                playerVisual?.PlayDamageFlash();
            }
        }

        private void HandleAliveChanged(bool previous, bool next)
        {
            if (next)
            {
                playerVisual?.SetAvatarVisible(true);
            }
            else
            {
                playerVisual?.PlayEliminationEffect();
            }
        }
    }
}
