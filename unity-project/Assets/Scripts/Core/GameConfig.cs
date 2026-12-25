using UnityEngine;

namespace AegisAR.Core
{
    /// <summary>
    /// Central ScriptableObject configuration controlling match rules, combat balance,
    /// AR calibration thresholds, and local networking parameters.
    /// Create via Assets > Create > AegisAR > GameConfig and assign to GameBootstrap.
    /// </summary>
    [CreateAssetMenu(fileName = "DefaultGameConfig", menuName = "AegisAR/GameConfig")]
    public sealed class GameConfig : ScriptableObject
    {
        [Header("Match Settings")]
        [Min(2)] public int MaxPlayers = 2;
        [Min(2)] public int MinPlayers = 2;
        [Min(30)] public float MatchDurationSeconds = 300.0f;
        [Min(0.5f)] public float RespawnDelaySeconds = 3.0f;
        public bool FriendlyFireEnabled = false;
        public bool PauseOnDisconnect = true;
        [Min(1f)] public float DisconnectGraceSeconds = 10.0f;

        [Header("Combat & Weapon Settings")]
        [Min(1)] public int PlayerMaxHealth = 100;
        [Min(1)] public int WeaponDamage = 25;
        [Min(0.5f)] public float FireRatePerSecond = 4.0f;
        [Min(1)] public int MagazineCapacity = 20;
        [Min(0.2f)] public float ReloadDurationSeconds = 2.00f;
        public bool EnableHeadshotBonus = false;
        [Min(1f)] public float HeadshotMultiplier = 1.50f;
        [Min(1f)] public float MaxWeaponRangeMeters = 40.0f;
        [Min(0.1f)] public float MaxAllowedShotOriginDeltaMeters = 0.75f;

        [Header("Local Networking Settings")]
        public ushort DefaultPort = 7777;
        public ushort DiscoveryPort = 47777;
        public int ProtocolVersion = 1;
        [Range(5, 30)] public int PoseSendRateHz = 15;
        [Min(1f)] public float PoseInterpolationSpeed = 12.0f;
        [Min(0.5f)] public float MaxAllowedPoseJumpMeters = 2.50f;
        [Min(1f)] public float HeartbeatIntervalSeconds = 1.5f;
        [Min(2f)] public float HeartbeatTimeoutSeconds = 8.0f;
        [Min(2f)] public float ConnectionTimeoutSeconds = 10.0f;
        public float DiscoveryBroadcastIntervalSeconds = 1.0f;
        public float DiscoveryEntryExpirySeconds = 4.0f;

        [Header("AR Shared Coordinate Settings")]
        [Tooltip("Exact physical width in meters of the printed reference image marker.")]
        [Min(0.05f)] public float MarkerPhysicalWidthMeters = 0.200f;
        [Tooltip("Number of consecutive stable tracking frames required to complete initial calibration.")]
        [Min(3)] public int MinStableMarkerFrames = 12;
        [Range(0.05f, 1f)] public float DriftCorrectionAlpha = 0.35f;
        [Tooltip("Vertical offset from tracked phone camera to avatar center in meters.")]
        public float AvatarHeightOffsetMeters = -0.35f;
        public float MarkerReacquireCooldownSeconds = 0.5f;
        public float MinDriftCorrectionMeters = 0.04f;
        public float MinDriftCorrectionDegrees = 2.0f;

        [Header("Audio & Feedback")]
        public float DamageFlashDurationSeconds = 0.18f;
        public float HitMarkerDurationSeconds = 0.14f;
        public float MuzzleFlashDurationSeconds = 0.06f;

        public float MinSecondsBetweenShots => 1.0f / Mathf.Max(0.1f, FireRatePerSecond);
        public float PoseSendIntervalSeconds => 1.0f / Mathf.Clamp(PoseSendRateHz, 5, 30);

        public void ValidateValues()
        {
            MaxPlayers = Mathf.Max(2, MaxPlayers);
            MinPlayers = Mathf.Clamp(MinPlayers, 2, MaxPlayers);
            MatchDurationSeconds = Mathf.Max(30f, MatchDurationSeconds);
            PlayerMaxHealth = Mathf.Max(1, PlayerMaxHealth);
            WeaponDamage = Mathf.Max(1, WeaponDamage);
            FireRatePerSecond = Mathf.Max(0.5f, FireRatePerSecond);
            MagazineCapacity = Mathf.Max(1, MagazineCapacity);
            ReloadDurationSeconds = Mathf.Max(0.2f, ReloadDurationSeconds);
            RespawnDelaySeconds = Mathf.Max(0.5f, RespawnDelaySeconds);
            PoseSendRateHz = Mathf.Clamp(PoseSendRateHz, 5, 30);
            MarkerPhysicalWidthMeters = Mathf.Max(0.05f, MarkerPhysicalWidthMeters);
            MinStableMarkerFrames = Mathf.Max(3, MinStableMarkerFrames);
            DriftCorrectionAlpha = Mathf.Clamp(DriftCorrectionAlpha, 0.05f, 1f);
        }

        private void OnValidate()
        {
            ValidateValues();
        }
    }
}
