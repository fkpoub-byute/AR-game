using System;
using AegisAR.AR;
using AegisAR.Core;
using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Combat
{
    /// <summary>
    /// Drives first-person weapon visuals, fire rate pacing, recoil recovery,
    /// pooled muzzle flashes, and hit effects for the local player.
    /// </summary>
    public sealed class WeaponController : MonoBehaviour
    {
        [SerializeField] private ShootingSystem shootingSystem;
        [SerializeField] private Transform weaponPivot;
        [SerializeField] private Transform muzzlePoint;
        [SerializeField] private GameObject muzzleFlashPrefab;
        [SerializeField] private GameObject hitEffectPrefab;
        [SerializeField] private AudioSource audioSource;
        [SerializeField] private AudioClip fireClip;
        [SerializeField] private AudioClip reloadClip;
        [SerializeField] private AudioClip hitConfirmClip;
        [SerializeField] private float recoilKickMeters = 0.045f;
        [SerializeField] private float recoilRecoverySpeed = 14f;

        private NetworkPlayerState _localPlayer;
        private WorldTracking _worldTracking;
        private GameConfig _config;
        private ObjectPool _muzzlePool;
        private ObjectPool _hitPool;
        private AmmoManager _ammo;

        private Vector3 _weaponRestLocalPos;
        private float _currentRecoilOffset;
        private float _nextFireTime;
        private GameObject _activeMuzzleObj;
        private float _hideMuzzleAt;

        public AmmoManager Ammo => _ammo;
        public event Action<bool> OnHitMarker;

        private void Awake()
        {
            if (weaponPivot != null) _weaponRestLocalPos = weaponPivot.localPosition;
            if (muzzleFlashPrefab != null) _muzzlePool = new ObjectPool(muzzleFlashPrefab, 2, 4, transform);
            if (hitEffectPrefab != null) _hitPool = new ObjectPool(hitEffectPrefab, 4, 8, transform);
        }

        private void Start()
        {
            _config = GameManager.Instance != null ? GameManager.Instance.Config : ScriptableObject.CreateInstance<GameConfig>();
            _ammo = new AmmoManager(_config.MagazineCapacity);
        }

        public void BindLocalPlayer(NetworkPlayerState localPlayer, WorldTracking worldTracking)
        {
            if (_localPlayer != null)
            {
                _localPlayer.OnShotFeedbackReceived -= HandleShotFeedback;
            }

            _localPlayer = localPlayer;
            _worldTracking = worldTracking;

            if (_localPlayer != null)
            {
                _localPlayer.OnShotFeedbackReceived += HandleShotFeedback;
                _ammo?.SyncFromServer(_localPlayer.Ammo.Value, _localPlayer.IsReloading.Value);
            }
        }

        private void OnDestroy()
        {
            if (_localPlayer != null)
            {
                _localPlayer.OnShotFeedbackReceived -= HandleShotFeedback;
            }
        }

        public void TriggerFire()
        {
            if (_localPlayer == null || !_localPlayer.IsAlive.Value) return;
            if (!GameStateMachine.IsAllowedToFire(_localPlayer.LifecycleState.Value)) return;
            if (_localPlayer.IsReloading.Value || _localPlayer.Ammo.Value <= 0) return;

            float minDelay = _config != null ? _config.MinSecondsBetweenShots : 0.25f;
            if (Time.realtimeSinceStartup < _nextFireTime) return;
            _nextFireTime = Time.realtimeSinceStartup + minDelay;

            if (shootingSystem != null && shootingSystem.TrySendShot(_localPlayer, _worldTracking, 0))
            {
                PlayLocalFireFeedback();
            }
        }

        public void TriggerReload()
        {
            if (_localPlayer == null || !_localPlayer.IsAlive.Value || _localPlayer.IsReloading.Value) return;
            _localPlayer.RequestReloadServerRpc();
            if (audioSource != null && reloadClip != null)
            {
                audioSource.PlayOneShot(reloadClip);
            }
        }

        private void PlayLocalFireFeedback()
        {
            _currentRecoilOffset = recoilKickMeters;

            if (audioSource != null && fireClip != null)
            {
                audioSource.PlayOneShot(fireClip);
            }

            if (_muzzlePool != null && muzzlePoint != null)
            {
                if (_activeMuzzleObj != null) _muzzlePool.Return(_activeMuzzleObj);
                _activeMuzzleObj = _muzzlePool.Rent(muzzlePoint.position, muzzlePoint.rotation);
                _hideMuzzleAt = Time.realtimeSinceStartup + (_config != null ? _config.MuzzleFlashDurationSeconds : 0.06f);
            }
        }

        private void HandleShotFeedback(ShotResultPacket result)
        {
            if (_localPlayer != null && result.ShooterId == _localPlayer.OwnerClientId && result.HitConfirmed)
            {
                if (audioSource != null && hitConfirmClip != null)
                {
                    audioSource.PlayOneShot(hitConfirmClip);
                }
                OnHitMarker?.Invoke(result.CausedElimination);
            }

            if (result.HitConfirmed && _hitPool != null)
            {
                Vector3 worldHit = SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated
                    ? SpatialCoordinator.Instance.SharedToWorld(new RigidPose(result.HitPoint, Quaternion.identity)).Position
                    : result.HitPoint;
                GameObject fx = _hitPool.Rent(worldHit, Quaternion.identity);
                StartCoroutine(ReturnPooledAfterDelay(fx, _hitPool, 0.35f));
            }
        }

        private System.Collections.IEnumerator ReturnPooledAfterDelay(GameObject obj, ObjectPool pool, float delay)
        {
            yield return new WaitForSeconds(delay);
            pool?.Return(obj);
        }

        private void Update()
        {
            if (_localPlayer != null && _ammo != null)
            {
                if (_ammo.CurrentAmmo != _localPlayer.Ammo.Value || _ammo.IsReloading != _localPlayer.IsReloading.Value)
                {
                    _ammo.SyncFromServer(_localPlayer.Ammo.Value, _localPlayer.IsReloading.Value);
                }
            }

            if (weaponPivot != null && _currentRecoilOffset > 0.0001f)
            {
                _currentRecoilOffset = Mathf.Lerp(_currentRecoilOffset, 0f, 1f - Mathf.Exp(-recoilRecoverySpeed * Time.deltaTime));
                weaponPivot.localPosition = _weaponRestLocalPos - new Vector3(0f, 0f, _currentRecoilOffset);
            }

            if (_activeMuzzleObj != null && Time.realtimeSinceStartup >= _hideMuzzleAt)
            {
                _muzzlePool?.Return(_activeMuzzleObj);
                _activeMuzzleObj = null;
            }
        }
    }
}
