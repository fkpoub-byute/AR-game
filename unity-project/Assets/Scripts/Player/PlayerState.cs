using AegisAR.Core;
using AegisAR.Networking;

namespace AegisAR.Player
{
    /// <summary>
    /// Immutable local presentation snapshot copied from NetworkPlayerState for HUD & visuals.
    /// </summary>
    public struct PlayerPresentationSnapshot
    {
        public ulong ClientId;
        public string DisplayName;
        public TeamId Team;
        public int Health;
        public int MaxHealth;
        public int Ammo;
        public int MagazineCapacity;
        public bool IsReloading;
        public int Kills;
        public int Deaths;
        public bool IsAlive;
        public bool IsReady;
        public bool IsCalibrated;
        public PlayerLifecycleState LifecycleState;
        public TrackingQuality TrackingQuality;
    }
}
