using System;
using AegisAR.Core;
using AegisAR.Networking;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.AR
{
    /// <summary>
    /// Drives initial shared-space calibration and ongoing hybrid drift correction.
    /// Requires MinStableMarkerFrames consecutive valid frames before locking the coordinate system.
    /// </summary>
    public sealed class SpatialCalibration : MonoBehaviour
    {
        [SerializeField] private MarkerTracking markerTracking;
        [SerializeField] private TrackingQualityMonitor qualityMonitor;

        public float CalibrationProgress { get; private set; }
        public bool IsCalibrationComplete => SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated;

        public event Action<float> OnProgressChanged;
        public event Action OnCalibrationCompleted;

        private GameConfig _config;
        private int _requiredFrames = 12;

        private void Start()
        {
            _config = GameManager.Instance != null ? GameManager.Instance.Config : null;
            _requiredFrames = _config != null ? _config.MinStableMarkerFrames : 12;

            if (markerTracking != null)
            {
                markerTracking.OnMarkerPoseObserved += HandleMarkerObserved;
            }
        }

        private void OnDestroy()
        {
            if (markerTracking != null)
            {
                markerTracking.OnMarkerPoseObserved -= HandleMarkerObserved;
            }
        }

        public void BeginRecalibration()
        {
            CalibrationProgress = 0f;
            SpatialCoordinator.Instance?.ResetCalibration();
            markerTracking?.ResetMarkerObservation();
            OnProgressChanged?.Invoke(0f);
            NotifyLocalPlayerCalibrationState(false);
        }

        private void HandleMarkerObserved(MarkerObservation observation)
        {
            if (SpatialCoordinator.Instance == null) return;

            if (!SpatialCoordinator.Instance.IsCalibrated)
            {
                float progress = Mathf.Clamp01((float)markerTracking.ConsecutiveGoodFrames / Mathf.Max(1, _requiredFrames));
                CalibrationProgress = progress;
                OnProgressChanged?.Invoke(progress);

                if (markerTracking.ConsecutiveGoodFrames >= _requiredFrames)
                {
                    if (SpatialCoordinator.Instance.SetInitialCalibration(observation.WorldPose))
                    {
                        CalibrationProgress = 1f;
                        OnProgressChanged?.Invoke(1f);
                        NotifyLocalPlayerCalibrationState(true);
                        OnCalibrationCompleted?.Invoke();
                    }
                }
            }
            else
            {
                // Hybrid tracking: gently correct drift only after stable re-acquisition.
                if (markerTracking.ConsecutiveGoodFrames >= 4)
                {
                    SpatialCoordinator.Instance.ApplyDriftObservation(observation.WorldPose);
                }
            }
        }

        private void NotifyLocalPlayerCalibrationState(bool calibrated)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsConnectedClient) return;
            if (NetworkManager.Singleton.LocalClient?.PlayerObject == null) return;

            var playerState = NetworkManager.Singleton.LocalClient.PlayerObject.GetComponent<NetworkPlayerState>();
            if (playerState != null)
            {
                TrackingQuality q = qualityMonitor != null ? qualityMonitor.CurrentQuality : TrackingQuality.Good;
                playerState.SetCalibrationStatusServerRpc(calibrated, q);
            }
        }
    }
}
