using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Combat
{
    /// <summary>
    /// Central server-side damage and elimination processor.
    /// </summary>
    public sealed class DamageSystem : MonoBehaviour
    {
        [SerializeField] private ScoreManager scoreManager;
        [SerializeField] private RespawnManager respawnManager;

        /// <summary>
        /// Applies validated damage from attacker to victim. Returns true if the hit eliminated the victim.
        /// </summary>
        public bool ApplyValidatedDamage(NetworkPlayerState attacker, NetworkPlayerState victim, int damage, GameConfig config)
        {
            if (attacker == null || victim == null || !victim.IsAlive.Value) return false;
            if (!GameStateMachine.IsAllowedToModifyMatchStats(victim.LifecycleState.Value)) return false;
            if (!config.FriendlyFireEnabled && attacker.Team.Value == victim.Team.Value) return false;

            victim.ApplyAuthoritativeDamage(damage);
            AegisLogger.Info(LogChannel.Combat, $"Player {attacker.OwnerClientId} hit {victim.OwnerClientId} for {damage} HP (remaining: {victim.Health.Value}).");

            if (victim.Health.Value <= 0)
            {
                victim.IsAlive.Value = false;
                victim.LifecycleState.Value = PlayerLifecycleState.Eliminated;

                scoreManager?.RecordElimination(attacker, victim);
                respawnManager?.ScheduleRespawn(victim, config.RespawnDelaySeconds);
                return true;
            }

            return false;
        }
    }
}
