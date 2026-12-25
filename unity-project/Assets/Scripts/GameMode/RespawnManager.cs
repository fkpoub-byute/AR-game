using System.Collections.Generic;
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
