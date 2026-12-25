using System;
using AegisAR.Core;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.AR
{
    /// <summary>
    /// Owns the transformation between ARCore local world coordinates and the shared marker frame.
    /// Conceptual math:
    ///   T_world_to_shared = T_shared_marker * inverse(T_world_marker)
    ///   T_shared_camera   = T_world_to_shared * T_world_camera
    ///   T_world_opponent  = inverse(T_world_to_shared) * T_shared_opponent
    /// </summary>
    public sealed class SpatialCoordinator : MonoBehaviour
    {
        public static SpatialCoordinator Instance { get; private set; }

        [Tooltip("Canonical shared pose of the physical marker (normally Origin with identity rotation).")]
        [SerializeField] private Vector3 sharedMarkerOrigin = Vector3.zero;
        [SerializeField] private Vector3 sharedMarkerEuler = Vector3.zero;

        public bool IsCalibrated { get; private set; }
        public RigidPose WorldToSharedTransform { get; private set; } = RigidPose.Identity;
        public double LastCalibrationTimestamp { get; private set; }
        public int DriftCorrectionCount { get; private set; }

        public event Action<bool> OnCalibrationStateChanged;

        private GameConfig _config;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            _config = GameManager.Instance != null
                ? GameManager.Instance.Config
                : ScriptableObject.CreateInstance<GameConfig>();
        }

        private void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        public RigidPose GetCanonicalSharedMarkerPose()
        {
            return new RigidPose(sharedMarkerOrigin, Quaternion.Euler(sharedMarkerEuler));
        }

        /// <summary>
        /// Establishes the initial shared frame from a verified marker observation.
        /// Rejects non-finite poses.
        /// </summary>
        public bool SetInitialCalibration(RigidPose observedWorldMarkerPose)
        {
            if (!observedWorldMarkerPose.IsFinite())
            {
                AegisLogger.Error(LogChannel.Spatial, "Rejected non-finite marker pose during calibration.");
                return false;
            }

            WorldToSharedTransform = SpatialMath.ComputeWorldToSharedTransform(
                observedWorldMarkerPose,
                GetCanonicalSharedMarkerPose());

            IsCalibrated = true;
            LastCalibrationTimestamp = Time.realtimeSinceStartupAsDouble;
            DriftCorrectionCount = 0;

            AegisLogger.Info(LogChannel.Spatial, $"Shared coordinate frame calibrated: {WorldToSharedTransform}");
            OnCalibrationStateChanged?.Invoke(true);
            return true;
        }

        /// <summary>
        /// Refines the existing transform when the marker is reliably re-observed,
        /// preventing sudden jumps while reducing ARCore inertial drift.
        /// </summary>
        public void ApplyDriftObservation(RigidPose observedWorldMarkerPose)
        {
            if (!IsCalibrated || !observedWorldMarkerPose.IsFinite()) return;

            RigidPose candidate = SpatialMath.ComputeWorldToSharedTransform(
                observedWorldMarkerPose,
                GetCanonicalSharedMarkerPose());

            float alpha = _config != null ? _config.DriftCorrectionAlpha : 0.35f;
            float minPos = _config != null ? _config.MinDriftCorrectionMeters : 0.04f;
            float minDeg = _config != null ? _config.MinDriftCorrectionDegrees : 2.0f;

            RigidPose blended = SpatialMath.BlendDriftCorrection(
                WorldToSharedTransform,
                candidate,
                alpha,
                minPos,
                minDeg,
                out bool applied);

            if (applied)
            {
                WorldToSharedTransform = blended;
                DriftCorrectionCount++;
                LastCalibrationTimestamp = Time.realtimeSinceStartupAsDouble;
                AegisLogger.Info(LogChannel.Spatial, $"Applied drift correction #{DriftCorrectionCount}.");
            }
        }

        public RigidPose WorldToShared(RigidPose worldPose)
        {
            return IsCalibrated ? SpatialMath.WorldToShared(worldPose, WorldToSharedTransform) : worldPose;
        }

        public RigidPose SharedToWorld(RigidPose sharedPose)
        {
            return IsCalibrated ? SpatialMath.SharedToWorld(sharedPose, WorldToSharedTransform) : sharedPose;
        }

        public Vector3 WorldDirectionToShared(Vector3 worldDirection)
        {
            return IsCalibrated ? (WorldToSharedTransform.Rotation * worldDirection).normalized : worldDirection.normalized;
        }

        public void ResetCalibration()
        {
            IsCalibrated = false;
            WorldToSharedTransform = RigidPose.Identity;
            DriftCorrectionCount = 0;
            OnCalibrationStateChanged?.Invoke(false);
            AegisLogger.Info(LogChannel.Spatial, "Shared coordinate calibration reset.");
        }
    }
}
