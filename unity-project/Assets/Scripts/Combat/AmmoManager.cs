using System;

namespace AegisAR.Combat
{
    /// <summary>
    /// Tracks local HUD ammunition display mirroring Host-authoritative values.
    /// Does not permit client-side ammo replenishment.
    /// </summary>
    public sealed class AmmoManager
    {
        public int CurrentAmmo { get; private set; }
        public int MagazineCapacity { get; private set; }
        public bool IsReloading { get; private set; }

        public event Action<int, int, bool> OnAmmoChanged;

        public AmmoManager(int magazineCapacity)
        {
            MagazineCapacity = magazineCapacity;
            CurrentAmmo = magazineCapacity;
        }

        public void SyncFromServer(int ammo, bool isReloading)
        {
            CurrentAmmo = ammo;
            IsReloading = isReloading;
            OnAmmoChanged?.Invoke(CurrentAmmo, MagazineCapacity, IsReloading);
        }

        public bool CanAttemptFire()
        {
            return !IsReloading && CurrentAmmo > 0;
        }
    }
}
