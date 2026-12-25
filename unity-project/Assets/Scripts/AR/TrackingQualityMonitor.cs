using System;
using AegisAR.Networking;
using UnityEngine;

namespace AegisAR.AR
{
    /// <summary>
    /// Continuously aggregates ARCore session state, image marker lock, and calibration validity
    /// to surface honest tracking quality to the HUD and network layer.
    /// </summary>
    public sealed class TrackingQualityMonitor : MonoBehaviour
    {
        [SerializeField] private WorldTracking worldTracking;
        [SerializeField] private MarkerTracking markerTracking;

        public TrackingQuality CurrentQuality { get; private set; } = TrackingQuality.Unavailable;
        public event Action<TrackingQuality> OnQualityChanged;

        private float _nextSampleTime;

        private void Update()
        {
            if (Time.realtimeSinceStartup < _nextSampleTime) return;
            _nextSampleTime = Time.realtimeSinceStartup + 0.15f;

            TrackingQuality computed = EvaluateQuality();
            if (computed != CurrentQuality)
            {
                CurrentQuality = computed;
                OnQualityChanged?.Invoke(CurrentQuality);
            }
        }

        private TrackingQuality EvaluateQuality()
        {
            if (worldTracking == null) return TrackingQuality.Unavailable;

            TrackingQuality worldQ = worldTracking.GetCurrentWorldTrackingQuality();
            if (worldQ == TrackingQuality.Unavailable || worldQ == TrackingQuality.Lost)
            {
                return worldQ;
            }

            bool calibrated = SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated;
            if (markerTracking != null && markerTracking.IsMarkerCurrentlyTracked && calibrated)
            {
                return TrackingQuality.Locked;
            }

            if (calibrated && worldQ == TrackingQuality.Good)
            {
                return TrackingQuality.Good;
            }

            return TrackingQuality.Limited;
        }
    }
}
