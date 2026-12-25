using System.Collections.Generic;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Combat
{
    /// <summary>
    /// Performs authoritative Host-side ray-vs-hitbox evaluation directly in shared marker space.
    /// Rejects friendly fire when GameConfig.FriendlyFireEnabled is false.
    /// </summary>
    public sealed class HitDetection : MonoBehaviour
    {
        [SerializeField] private DamageSystem damageSystem;
        [SerializeField] private TeamManager teamManager;

        [Header("Default Hitbox Dimensions (meters)")]
        [SerializeField] private float bodyBottomOffsetY = -1.25f;
        [SerializeField] private float bodyTopOffsetY = -0.15f;
        [SerializeField] private float bodyRadius = 0.28f;
        [SerializeField] private float headOffsetY = 0.04f;
        [SerializeField] private float headRadius = 0.16f;

        public ShotResultPacket ResolveShotOnHost(NetworkPlayerState shooter, ShotRequestPacket request, GameConfig config)
        {
            Vector3 normalizedDir = request.Direction.normalized;
            float closestDist = config.MaxWeaponRangeMeters;
            NetworkPlayerState hitTarget = null;
            bool wasHeadshot = false;
            Vector3 hitPoint = request.Origin + normalizedDir * closestDist;

            IReadOnlyList<NetworkPlayerState> players = teamManager != null
                ? teamManager.RegisteredPlayers
                : System.Array.Empty<NetworkPlayerState>();

            for (int i = 0; i < players.Count; i++)
            {
                NetworkPlayerState candidate = players[i];
                if (candidate == null || candidate.OwnerClientId == shooter.OwnerClientId) continue;
                if (!candidate.IsAlive.Value || !candidate.HasAcceptedPose) continue;

                // Authoritative friendly fire check
                if (!config.FriendlyFireEnabled && candidate.Team.Value == shooter.Team.Value)
                {
                    continue;
                }

                Vector3 targetPos = candidate.AuthoritativeSharedPosition.Value;
                Vector3 headCenter = targetPos + new Vector3(0f, headOffsetY, 0f);
                Vector3 bodyBottom = targetPos + new Vector3(0f, bodyBottomOffsetY, 0f);
                Vector3 bodyTop = targetPos + new Vector3(0f, bodyTopOffsetY, 0f);

                if (SpatialMath.RayIntersectsSphere(request.Origin, normalizedDir, closestDist, headCenter, headRadius, out float headDist))
                {
                    closestDist = headDist;
                    hitTarget = candidate;
                    wasHeadshot = true;
                    hitPoint = request.Origin + normalizedDir * headDist;
                }
                else if (SpatialMath.RayIntersectsVerticalCapsule(request.Origin, normalizedDir, closestDist, bodyBottom, bodyTop, bodyRadius, out float bodyDist))
                {
                    closestDist = bodyDist;
                    hitTarget = candidate;
                    wasHeadshot = false;
                    hitPoint = request.Origin + normalizedDir * bodyDist;
                }
            }

            var result = new ShotResultPacket
            {
                ShotId = request.ShotId,
                ShooterId = shooter.OwnerClientId,
                HitPoint = hitPoint
            };

            if (hitTarget != null && damageSystem != null)
            {
                int damage = config.WeaponDamage;
                if (wasHeadshot && config.EnableHeadshotBonus)
                {
                    damage = Mathf.RoundToInt(damage * config.HeadshotMultiplier);
                }

                bool eliminated = damageSystem.ApplyValidatedDamage(shooter, hitTarget, damage, config);
                result.HitConfirmed = true;
                result.VictimId = hitTarget.OwnerClientId;
                result.WasHeadshot = wasHeadshot;
                result.DamageApplied = damage;
                result.CausedElimination = eliminated;
            }

            return result;
        }
    }
}
