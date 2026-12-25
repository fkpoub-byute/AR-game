using AegisAR.AR;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Displays live ARCore calibration status and prevents players from entering a match
    /// without a verified shared coordinate system.
    /// </summary>
    public sealed class ARCalibrationUI : MonoBehaviour
    {
        [SerializeField] private ARSessionController sessionController;
        [SerializeField] private MarkerTracking markerTracking;
        [SerializeField] private TrackingQualityMonitor qualityMonitor;
        [SerializeField] private SpatialCalibration spatialCalibration;

        [SerializeField] private TMP_Text arStatusText;
        [SerializeField] private TMP_Text markerStatusText;
        [SerializeField] private TMP_Text trackingQualityText;
        [SerializeField] private TMP_Text sharedCoordStatusText;
        [SerializeField] private Slider progressBar;
        [SerializeField] private Button recalibrateButton;
        [SerializeField] private Button enterMatchButton;

        private void Awake()
        {
            recalibrateButton?.onClick.AddListener(() => spatialCalibration?.BeginRecalibration());
            enterMatchButton?.onClick.AddListener(HandleEnterMatch);
        }

        private void Update()
        {
            if (arStatusText != null && sessionController != null)
            {
                arStatusText.text = sessionController.StatusMessage;
            }

            if (markerStatusText != null && markerTracking != null)
            {
                markerStatusText.text = markerTracking.IsMarkerCurrentlyTracked
                    ? "Marker detected"
                    : "Point camera at the printed arena marker";
            }

            if (trackingQualityText != null && qualityMonitor != null)
            {
                trackingQualityText.text = $"Tracking: {qualityMonitor.CurrentQuality}";
            }

            bool calibrated = SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated;
            if (sharedCoordStatusText != null)
            {
                sharedCoordStatusText.text = calibrated
                    ? "Shared coordinate system locked"
                    : "Waiting for stable marker lock";
            }

            if (progressBar != null && spatialCalibration != null)
            {
                progressBar.value = spatialCalibration.CalibrationProgress;
            }

            if (enterMatchButton != null)
            {
                enterMatchButton.interactable = calibrated;
            }
        }

        private void HandleEnterMatch()
        {
            if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
            {
                MatchManager mm = FindFirstObjectByType<MatchManager>();
                mm?.TryStartMatch();
            }
            GameManager.Instance?.LoadGame();
        }
    }
}
