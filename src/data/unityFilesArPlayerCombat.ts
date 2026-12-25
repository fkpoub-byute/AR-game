import type { UnityFile } from './types';

export function buildArPlayerCombatFiles(): UnityFile[] {
  return [
    {
      path: 'Assets/Scripts/AR/ARSessionController.cs',
      name: 'ARSessionController.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'Checks ARCore device support, requests Android camera permission, starts ARSession, and reports initialization errors to UI.',
      content: `using System;
using System.Collections;
using AegisAR.Utilities;
using UnityEngine;
using UnityEngine.Android;
using UnityEngine.XR.ARFoundation;

namespace AegisAR.AR
{
    public enum ARInitStatus
    {
        Uninitialized,
        CheckingSupport,
        RequestingPermission,
        Initializing,
        Ready,
        Unsupported,
        PermissionDenied,
        Failed
    }

    /// <summary>
    /// Manages ARCore availability check, runtime Android camera permission,
    /// ARSession startup, and interruption reporting. Never silently swallows AR failures.
    /// </summary>
    public sealed class ARSessionController : MonoBehaviour
    {
        [SerializeField] private ARSession arSession;
        [SerializeField] private ARCameraManager arCameraManager;

        public ARInitStatus Status { get; private set; } = ARInitStatus.Uninitialized;
        public string StatusMessage { get; private set; } = "AR not initialized.";
        public bool IsARSupported => Status == ARInitStatus.Ready || Status == ARInitStatus.Initializing;

        public event Action<ARInitStatus, string> OnStatusChanged;

        private void Start()
        {
            StartCoroutine(InitializeARCoroutine());
        }

        public void RetryInitialization()
        {
            StopAllCoroutines();
            StartCoroutine(InitializeARCoroutine());
        }

        private IEnumerator InitializeARCoroutine()
        {
            SetStatus(ARInitStatus.CheckingSupport, "Checking ARCore availability...");

#if UNITY_ANDROID && !UNITY_EDITOR
            if (!Permission.HasUserAuthorizedPermission(Permission.Camera))
            {
                SetStatus(ARInitStatus.RequestingPermission, "Requesting camera permission...");
                bool completed = false;
                var callbacks = new PermissionCallbacks();
                callbacks.PermissionGranted += _ => completed = true;
                callbacks.PermissionDenied += _ => completed = true;
                callbacks.PermissionDeniedAndDontAskAgain += _ => completed = true;
                Permission.RequestUserPermission(Permission.Camera, callbacks);

                float timeout = Time.realtimeSinceStartup + 20f;
                while (!completed && Time.realtimeSinceStartup < timeout)
                {
                    yield return null;
                }

                if (!Permission.HasUserAuthorizedPermission(Permission.Camera))
                {
                    SetStatus(ARInitStatus.PermissionDenied, "Camera permission denied. Enable Camera access in Android App Settings.");
                    yield break;
                }
            }
#endif

            yield return ARSession.CheckAvailability();

            if (ARSession.state == ARSessionState.NeedsInstall)
            {
                SetStatus(ARInitStatus.Initializing, "Installing Google Play Services for AR...");
                yield return ARSession.Install();
            }

            if (ARSession.state == ARSessionState.Unsupported)
            {
                SetStatus(ARInitStatus.Unsupported, "This device does not support ARCore.");
                yield break;
            }

            if (ARSession.state == ARSessionState.None)
            {
                SetStatus(ARInitStatus.Failed, "ARCore session failed to start.");
                yield break;
            }

            if (arSession != null)
            {
                arSession.enabled = true;
            }

            if (arCameraManager != null)
            {
                arCameraManager.enabled = true;
            }

            SetStatus(ARInitStatus.Initializing, "Starting camera tracking...");

            float waitDeadline = Time.realtimeSinceStartup + 10f;
            while (ARSession.state != ARSessionState.SessionTracking && Time.realtimeSinceStartup < waitDeadline)
            {
                if (ARSession.state == ARSessionState.Unsupported)
                {
                    SetStatus(ARInitStatus.Unsupported, "ARCore became unsupported.");
                    yield break;
                }
                yield return null;
            }

            if (ARSession.state == ARSessionState.SessionTracking)
            {
                SetStatus(ARInitStatus.Ready, "ARCore tracking active.");
            }
            else
            {
                SetStatus(ARInitStatus.Failed, $"AR tracking failed to lock (state: {ARSession.state}). Ensure bright lighting and textured surfaces.");
            }
        }

        private void OnEnable()
        {
            ARSession.stateChanged += HandleARSessionStateChanged;
        }

        private void OnDisable()
        {
            ARSession.stateChanged -= HandleARSessionStateChanged;
        }

        private void HandleARSessionStateChanged(ARSessionStateChangedEventArgs args)
        {
            if (args.state == ARSessionState.SessionTracking && Status != ARInitStatus.Ready)
            {
                SetStatus(ARInitStatus.Ready, "ARCore tracking resumed.");
            }
            else if (args.state == ARSessionState.SessionInitializing && Status == ARInitStatus.Ready)
            {
                SetStatus(ARInitStatus.Initializing, "ARCore relocalizing...");
            }
            else if (args.state == ARSessionState.Unsupported)
            {
                SetStatus(ARInitStatus.Unsupported, "Device does not support ARCore.");
            }
        }

        private void SetStatus(ARInitStatus status, string message)
        {
            Status = status;
            StatusMessage = message;
            if (status == ARInitStatus.Failed || status == ARInitStatus.PermissionDenied || status == ARInitStatus.Unsupported)
            {
                AegisLogger.Error(LogChannel.AR, message);
            }
            else
            {
                AegisLogger.Info(LogChannel.AR, message);
            }
            OnStatusChanged?.Invoke(status, message);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/AR/MarkerTracking.cs',
      name: 'MarkerTracking.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'ARTrackedImageManager (AR Foundation 6 trackablesChanged API) handler detecting the configured reference image with cooldown and relocalization.',
      content: `using System;
using AegisAR.Utilities;
using UnityEngine;
using UnityEngine.XR.ARFoundation;
using UnityEngine.XR.ARSubsystems;

namespace AegisAR.AR
{
    public readonly struct MarkerObservation
    {
        public readonly string ReferenceName;
        public readonly RigidPose WorldPose;
        public readonly TrackingState State;
        public readonly double Timestamp;

        public MarkerObservation(string referenceName, RigidPose worldPose, TrackingState state, double timestamp)
        {
            ReferenceName = referenceName;
            WorldPose = worldPose;
            State = state;
            Timestamp = timestamp;
        }
    }

    /// <summary>
    /// Tracks a high-feature physical reference image marker via AR Foundation 6 ARTrackedImageManager.
    /// Does NOT use basic QR codes for tracking — assign a textured geometric image in XRReferenceImageLibrary.
    /// </summary>
    [RequireComponent(typeof(ARTrackedImageManager))]
    public sealed class MarkerTracking : MonoBehaviour
    {
        [SerializeField] private ARTrackedImageManager trackedImageManager;
        [SerializeField] private string targetReferenceImageName = "AegisArenaMarker";
        [SerializeField] private float minUpdateIntervalSeconds = 0.05f;

        public bool IsMarkerCurrentlyTracked { get; private set; }
        public MarkerObservation LastObservation { get; private set; }
        public int ConsecutiveGoodFrames { get; private set; }

        public event Action<MarkerObservation> OnMarkerPoseObserved;
        public event Action OnMarkerLost;

        private float _lastEmitTime;
        private bool _hasInitializedMarker;

        private void Awake()
        {
            if (trackedImageManager == null)
            {
                trackedImageManager = GetComponent<ARTrackedImageManager>();
            }
        }

        private void OnEnable()
        {
            if (trackedImageManager != null)
            {
                trackedImageManager.trackablesChanged.AddListener(OnTrackablesChanged);
            }
        }

        private void OnDisable()
        {
            if (trackedImageManager != null)
            {
                trackedImageManager.trackablesChanged.RemoveListener(OnTrackablesChanged);
            }
        }

        public void ResetMarkerObservation()
        {
            IsMarkerCurrentlyTracked = false;
            ConsecutiveGoodFrames = 0;
            _hasInitializedMarker = false;
        }

        private void OnTrackablesChanged(ARTrackablesChangedEventArgs<ARTrackedImage> args)
        {
            for (int i = 0; i < args.added.Count; i++)
            {
                ProcessImage(args.added[i]);
            }

            for (int i = 0; i < args.updated.Count; i++)
            {
                ProcessImage(args.updated[i]);
            }

            for (int i = 0; i < args.removed.Count; i++)
            {
                ARTrackedImage removed = args.removed[i].Value;
                if (removed != null && IsMatchingMarker(removed))
                {
                    MarkLost();
                }
            }
        }

        private void ProcessImage(ARTrackedImage image)
        {
            if (image == null || !IsMatchingMarker(image)) return;

            if (image.trackingState == TrackingState.Tracking)
            {
                ConsecutiveGoodFrames++;
                IsMarkerCurrentlyTracked = true;

                if (!_hasInitializedMarker)
                {
                    _hasInitializedMarker = true;
                    AegisLogger.Info(LogChannel.AR, $"Detected reference marker '{targetReferenceImageName}'.");
                }

                float now = Time.realtimeSinceStartup;
                if (now - _lastEmitTime >= minUpdateIntervalSeconds)
                {
                    _lastEmitTime = now;
                    var pose = new RigidPose(image.transform.position, image.transform.rotation);
                    if (pose.IsFinite())
                    {
                        var obs = new MarkerObservation(image.referenceImage.name, pose, image.trackingState, Time.realtimeSinceStartupAsDouble);
                        LastObservation = obs;
                        OnMarkerPoseObserved?.Invoke(obs);
                    }
                }
            }
            else if (image.trackingState == TrackingState.Limited || image.trackingState == TrackingState.None)
            {
                MarkLost();
            }
        }

        private void MarkLost()
        {
            if (IsMarkerCurrentlyTracked)
            {
                IsMarkerCurrentlyTracked = false;
                ConsecutiveGoodFrames = 0;
                AegisLogger.Warn(LogChannel.AR, "Marker tracking lost. Continuing with ARCore world tracking.");
                OnMarkerLost?.Invoke();
            }
        }

        private bool IsMatchingMarker(ARTrackedImage image)
        {
            if (string.IsNullOrEmpty(targetReferenceImageName)) return true;
            return string.Equals(image.referenceImage.name, targetReferenceImageName, StringComparison.OrdinalIgnoreCase);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/AR/WorldTracking.cs',
      name: 'WorldTracking.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'Extracts the live smartphone camera pose and ARCore session tracking state every frame without allocations.',
      content: `using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;
using UnityEngine.XR.ARFoundation;

namespace AegisAR.AR
{
    /// <summary>
    /// Reads the live AR camera transform and ARSession state for hybrid tracking.
    /// </summary>
    public sealed class WorldTracking : MonoBehaviour
    {
        [SerializeField] private Camera arCamera;

        public Camera ARCamera => arCamera;

        public RigidPose GetCurrentCameraWorldPose()
        {
            if (arCamera == null)
            {
                return RigidPose.Identity;
            }
            Transform t = arCamera.transform;
            return new RigidPose(t.position, t.rotation);
        }

        public TrackingQuality GetCurrentWorldTrackingQuality()
        {
            switch (ARSession.state)
            {
                case ARSessionState.SessionTracking:
                    return TrackingQuality.Good;
                case ARSessionState.SessionInitializing:
                case ARSessionState.CheckingAvailability:
                case ARSessionState.Installing:
                    return TrackingQuality.Limited;
                case ARSessionState.Unsupported:
                    return TrackingQuality.Unavailable;
                default:
                    return TrackingQuality.Lost;
            }
        }

        public bool TryGetCameraRay(out Vector3 worldOrigin, out Vector3 worldForward)
        {
            if (arCamera == null)
            {
                worldOrigin = Vector3.zero;
                worldForward = Vector3.forward;
                return false;
            }
            Transform t = arCamera.transform;
            worldOrigin = t.position;
            worldForward = t.forward;
            return true;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/AR/SpatialCoordinator.cs',
      name: 'SpatialCoordinator.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'Maintains the shared marker coordinate transform T_world_to_shared, performs drift blending, and converts poses between local world and shared space.',
      content: `using System;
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
`,
    },
    {
      path: 'Assets/Scripts/AR/TrackingQualityMonitor.cs',
      name: 'TrackingQualityMonitor.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'Combines ARCore world tracking, marker state, and calibration validity into a single unified TrackingQuality signal.',
      content: `using System;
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
`,
    },
    {
      path: 'Assets/Scripts/AR/SpatialCalibration.cs',
      name: 'SpatialCalibration.cs',
      category: 'AR',
      phase: 2,
      language: 'csharp',
      summary: 'Orchestrates multi-frame marker lock calibration (0..100%), prevents unverified overwrites, and reports calibration status to Host.',
      content: `using System;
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
`,
    },
    {
      path: 'Assets/Scripts/Player/PlayerState.cs',
      name: 'PlayerState.cs',
      category: 'Player',
      phase: 3,
      language: 'csharp',
      summary: 'Local presentation snapshot struct separating UI/render state from NGO NetworkVariables.',
      content: `using AegisAR.Core;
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
`,
    },
    {
      path: 'Assets/Scripts/Player/PlayerController.cs',
      name: 'PlayerController.cs',
      category: 'Player',
      phase: 3,
      language: 'csharp',
      summary: 'Binds local owner AR camera + weapon input and hides local avatar mesh while keeping remote opponent avatar visible.',
      content: `using AegisAR.AR;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.Networking;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Player
{
    /// <summary>
    /// Coordinates local vs. remote player presentation on NetworkPlayer.prefab.
    /// Owners transmit AR camera poses and send combat inputs; remote peers render OpponentAvatar.
    /// </summary>
    [RequireComponent(typeof(NetworkPlayerState))]
    public sealed class PlayerController : NetworkBehaviour
    {
        [SerializeField] private PlayerVisual playerVisual;
        [SerializeField] private PlayerPoseSynchronizer poseSynchronizer;

        private NetworkPlayerState _netState;
        private float _nextHeartbeatTime;

        public NetworkPlayerState NetState => _netState;

        private void Awake()
        {
            _netState = GetComponent<NetworkPlayerState>();
        }

        public override void OnNetworkSpawn()
        {
            base.OnNetworkSpawn();

            if (IsOwner)
            {
                if (playerVisual != null) playerVisual.SetAvatarVisible(false);

                WorldTracking wt = FindFirstObjectByType<WorldTracking>();
                TrackingQualityMonitor qm = FindFirstObjectByType<TrackingQualityMonitor>();
                poseSynchronizer?.ConfigureAsLocalSender(_netState, wt, qm);

                WeaponController weapon = FindFirstObjectByType<WeaponController>();
                weapon?.BindLocalPlayer(_netState, wt);
            }
            else
            {
                if (playerVisual != null)
                {
                    playerVisual.SetAvatarVisible(true);
                    playerVisual.ApplyTeamColor(_netState.Team.Value);
                }

                poseSynchronizer?.ConfigureAsRemoteReceiver(_netState);
                _netState.Team.OnValueChanged += HandleTeamChanged;
                _netState.Health.OnValueChanged += HandleHealthChanged;
                _netState.IsAlive.OnValueChanged += HandleAliveChanged;
            }
        }

        public override void OnNetworkDespawn()
        {
            if (!IsOwner && _netState != null)
            {
                _netState.Team.OnValueChanged -= HandleTeamChanged;
                _netState.Health.OnValueChanged -= HandleHealthChanged;
                _netState.IsAlive.OnValueChanged -= HandleAliveChanged;
            }
            base.OnNetworkDespawn();
        }

        private void Update()
        {
            if (!IsOwner || _netState == null) return;

            GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            float interval = cfg != null ? cfg.HeartbeatIntervalSeconds : 1.5f;
            if (Time.realtimeSinceStartup >= _nextHeartbeatTime)
            {
                _nextHeartbeatTime = Time.realtimeSinceStartup + interval;
                _netState.HeartbeatServerRpc();
            }
        }

        private void HandleTeamChanged(TeamId previous, TeamId next)
        {
            playerVisual?.ApplyTeamColor(next);
        }

        private void HandleHealthChanged(int previous, int next)
        {
            GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            int maxHp = cfg != null ? cfg.PlayerMaxHealth : 100;
            playerVisual?.UpdateHealthBar((float)next / Mathf.Max(1, maxHp));
            if (next < previous)
            {
                playerVisual?.PlayDamageFlash();
            }
        }

        private void HandleAliveChanged(bool previous, bool next)
        {
            if (next)
            {
                playerVisual?.SetAvatarVisible(true);
            }
            else
            {
                playerVisual?.PlayEliminationEffect();
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Player/PlayerPoseSynchronizer.cs',
      name: 'PlayerPoseSynchronizer.cs',
      category: 'Player',
      phase: 3,
      language: 'csharp',
      summary: 'Transmits shared-space camera poses at configurable 15 Hz and smoothly interpolates remote opponent poses back into local AR world space.',
      content: `using AegisAR.AR;
using AegisAR.Core;
using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Player
{
    /// <summary>
    /// Converts local AR camera pose -> shared space (15 Hz unreliable RPC)
    /// and converts received opponent shared poses -> local AR world space with smoothing.
    /// </summary>
    public sealed class PlayerPoseSynchronizer : MonoBehaviour
    {
        [SerializeField] private float interpolationSpeed = 12f;
        [SerializeField] private float avatarHeightOffsetMeters = -0.35f;

        private bool _isLocalSender;
        private bool _hasTargetPose;
        private NetworkPlayerState _netState;
        private WorldTracking _worldTracking;
        private TrackingQualityMonitor _qualityMonitor;
        private GameConfig _config;

        private float _nextSendTime;
        private uint _sequenceNumber;
        private RigidPose _targetSharedPose = RigidPose.Identity;

        public uint LastSentSequenceNumber => _sequenceNumber;

        private void Start()
        {
            _config = GameManager.Instance != null ? GameManager.Instance.Config : null;
            if (_config != null)
            {
                interpolationSpeed = _config.PoseInterpolationSpeed;
                avatarHeightOffsetMeters = _config.AvatarHeightOffsetMeters;
            }
        }

        public void ConfigureAsLocalSender(NetworkPlayerState netState, WorldTracking worldTracking, TrackingQualityMonitor qualityMonitor)
        {
            _isLocalSender = true;
            _netState = netState;
            _worldTracking = worldTracking;
            _qualityMonitor = qualityMonitor;
        }

        public void ConfigureAsRemoteReceiver(NetworkPlayerState netState)
        {
            _isLocalSender = false;
            _netState = netState;
            _netState.OnRemotePoseReceived += HandleRemotePosePacket;
            _targetSharedPose = new RigidPose(_netState.AuthoritativeSharedPosition.Value, _netState.AuthoritativeSharedRotation.Value);
            _hasTargetPose = true;
        }

        private void OnDestroy()
        {
            if (_netState != null)
            {
                _netState.OnRemotePoseReceived -= HandleRemotePosePacket;
            }
        }

        private void HandleRemotePosePacket(SharedPosePacket packet)
        {
            if (!SpatialMath.IsFinite(packet.Position) || !SpatialMath.IsFinite(packet.Rotation)) return;
            _targetSharedPose = new RigidPose(packet.Position, packet.Rotation);
            _hasTargetPose = true;
        }

        private void Update()
        {
            if (_netState == null) return;

            if (_isLocalSender)
            {
                SendPoseIfDue();
            }
            else
            {
                ApplyInterpolatedRemotePose();
            }
        }

        private void SendPoseIfDue()
        {
            if (_worldTracking == null || SpatialCoordinator.Instance == null || !SpatialCoordinator.Instance.IsCalibrated)
            {
                return;
            }

            float interval = _config != null ? _config.PoseSendIntervalSeconds : (1f / 15f);
            if (Time.realtimeSinceStartup < _nextSendTime) return;
            _nextSendTime = Time.realtimeSinceStartup + interval;

            RigidPose worldPose = _worldTracking.GetCurrentCameraWorldPose();
            RigidPose sharedPose = SpatialCoordinator.Instance.WorldToShared(worldPose);
            TrackingQuality q = _qualityMonitor != null ? _qualityMonitor.CurrentQuality : TrackingQuality.Good;

            _sequenceNumber++;
            var packet = new SharedPosePacket
            {
                PlayerId = _netState.OwnerClientId,
                Position = sharedPose.Position,
                Rotation = sharedPose.Rotation,
                Quality = (byte)q,
                TrackingTimestamp = Time.realtimeSinceStartupAsDouble,
                SequenceNumber = _sequenceNumber
            };

            _netState.SubmitSharedPoseServerRpc(packet);
        }

        private void ApplyInterpolatedRemotePose()
        {
            if (!_hasTargetPose) return;

            // Keep position fresh from authoritative NetworkVariable if unreliable packet dropped
            RigidPose worldTarget = SpatialCoordinator.Instance != null && SpatialCoordinator.Instance.IsCalibrated
                ? SpatialCoordinator.Instance.SharedToWorld(_targetSharedPose)
                : _targetSharedPose;

            Vector3 offsetPos = worldTarget.Position + new Vector3(0f, avatarHeightOffsetMeters, 0f);
            float t = 1f - Mathf.Exp(-interpolationSpeed * Time.deltaTime);

            transform.position = Vector3.Lerp(transform.position, offsetPos, t);

            // Keep tactical avatar upright on Y axis so phone pitch doesn't tilt the whole torso sideways
            Vector3 flatForward = worldTarget.Rotation * Vector3.forward;
            flatForward.y = 0f;
            if (flatForward.sqrMagnitude > 0.001f)
            {
                Quaternion uprightRot = Quaternion.LookRotation(flatForward.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, uprightRot, t);
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Player/PlayerVisual.cs',
      name: 'PlayerVisual.cs',
      category: 'Player',
      phase: 3,
      language: 'csharp',
      summary: 'Lightweight stylized tactical avatar visual controller (team tint, floating health bar, subtle idle bob, damage flash, elimination hide).',
      content: `using AegisAR.Networking;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.Player
{
    /// <summary>
    /// Controls the lightweight 3D opponent combat avatar (head, torso, limbs, team accent, health bar).
    /// Note: smartphones track camera pose, not full human skeletons.
    /// </summary>
    public sealed class PlayerVisual : MonoBehaviour
    {
        [SerializeField] private GameObject visualRoot;
        [SerializeField] private Renderer[] teamColorRenderers;
        [SerializeField] private Slider worldHealthSlider;
        [SerializeField] private Color redTeamColor = new Color(0.86f, 0.24f, 0.22f);
        [SerializeField] private Color blueTeamColor = new Color(0.18f, 0.51f, 0.96f);
        [SerializeField] private Color hitFlashColor = Color.white;
        [SerializeField] private float idleBobAmplitude = 0.025f;
        [SerializeField] private float idleBobSpeed = 2.2f;

        private MaterialPropertyBlock _propBlock;
        private Color _activeTeamColor = Color.gray;
        private float _flashEndTime;
        private bool _isFlashing;
        private Vector3 _baseLocalPos;
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");

        private void Awake()
        {
            _propBlock = new MaterialPropertyBlock();
            if (visualRoot != null)
            {
                _baseLocalPos = visualRoot.transform.localPosition;
            }
        }

        public void SetAvatarVisible(bool visible)
        {
            if (visualRoot != null) visualRoot.SetActive(visible);
        }

        public void ApplyTeamColor(TeamId team)
        {
            _activeTeamColor = team == TeamId.Red ? redTeamColor : (team == TeamId.Blue ? blueTeamColor : Color.gray);
            SetRendererColor(_activeTeamColor);
        }

        public void UpdateHealthBar(float normalizedHealth)
        {
            if (worldHealthSlider != null)
            {
                worldHealthSlider.value = Mathf.Clamp01(normalizedHealth);
            }
        }

        public void PlayDamageFlash()
        {
            _isFlashing = true;
            _flashEndTime = Time.realtimeSinceStartup + 0.14f;
            SetRendererColor(hitFlashColor);
        }

        public void PlayEliminationEffect()
        {
            SetAvatarVisible(false);
        }

        private void Update()
        {
            if (visualRoot != null && visualRoot.activeSelf)
            {
                float bob = Mathf.Sin(Time.time * idleBobSpeed) * idleBobAmplitude;
                visualRoot.transform.localPosition = _baseLocalPos + new Vector3(0f, bob, 0f);
            }

            if (_isFlashing && Time.realtimeSinceStartup >= _flashEndTime)
            {
                _isFlashing = false;
                SetRendererColor(_activeTeamColor);
            }
        }

        private void SetRendererColor(Color color)
        {
            if (teamColorRenderers == null) return;
            _propBlock.SetColor(BaseColorId, color);
            for (int i = 0; i < teamColorRenderers.Length; i++)
            {
                if (teamColorRenderers[i] != null)
                {
                    teamColorRenderers[i].SetPropertyBlock(_propBlock);
                }
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Combat/AmmoManager.cs',
      name: 'AmmoManager.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'Read-only client mirror of authoritative ammo & reload state synced from Host NetworkPlayerState.',
      content: `using System;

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
`,
    },
    {
      path: 'Assets/Scripts/Combat/HitboxController.cs',
      name: 'HitboxController.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'Configurable body capsule and head sphere hitbox geometry dimensions in shared coordinates for Host validation.',
      content: `using UnityEngine;

namespace AegisAR.Combat
{
    public enum HitZone
    {
        Body,
        Head
    }

    /// <summary>
    /// Defines configurable capsule/sphere hitbox dimensions relative to the tracked phone camera pose.
    /// Used both for visual prefab colliders and Host-authoritative analytical ray checks.
    /// </summary>
    public sealed class HitboxController : MonoBehaviour
    {
        [Header("Body Capsule (relative to phone camera)")]
        [SerializeField] private float bodyBottomOffsetY = -1.25f;
        [SerializeField] private float bodyTopOffsetY = -0.15f;
        [SerializeField] private float bodyRadius = 0.28f;

        [Header("Head Sphere (relative to phone camera)")]
        [SerializeField] private float headOffsetY = 0.04f;
        [SerializeField] private float headRadius = 0.16f;

        public float BodyBottomOffsetY => bodyBottomOffsetY;
        public float BodyTopOffsetY => bodyTopOffsetY;
        public float BodyRadius => bodyRadius;
        public float HeadOffsetY => headOffsetY;
        public float HeadRadius => headRadius;

        public void GetWorldGeometry(Vector3 cameraSharedPosition, out Vector3 bodyBottom, out Vector3 bodyTop, out Vector3 headCenter)
        {
            bodyBottom = cameraSharedPosition + new Vector3(0f, bodyBottomOffsetY, 0f);
            bodyTop = cameraSharedPosition + new Vector3(0f, bodyTopOffsetY, 0f);
            headCenter = cameraSharedPosition + new Vector3(0f, headOffsetY, 0f);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Combat/HitDetection.cs',
      name: 'HitDetection.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'Host-authoritative analytical hitscan validator using shared coordinates, friendly-fire rejection, and DamageSystem invocation.',
      content: `using System.Collections.Generic;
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
`,
    },
    {
      path: 'Assets/Scripts/Combat/DamageSystem.cs',
      name: 'DamageSystem.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'Applies Host-validated damage, increments kills/deaths via ScoreManager, and triggers RespawnManager timer on elimination.',
      content: `using AegisAR.Core;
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
`,
    },
    {
      path: 'Assets/Scripts/Combat/ShootingSystem.cs',
      name: 'ShootingSystem.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'Converts camera-center aim into a shared-coordinate ShotRequestPacket with monotonic shot IDs.',
      content: `using AegisAR.AR;
using AegisAR.Networking;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Combat
{
    /// <summary>
    /// Builds and transmits hitscan shot requests in shared coordinates.
    /// Never transmits damage or target claims.
    /// </summary>
    public sealed class ShootingSystem : MonoBehaviour
    {
        private uint _nextShotId;

        public bool TrySendShot(NetworkPlayerState localPlayer, WorldTracking worldTracking, uint poseSequence)
        {
            if (localPlayer == null || worldTracking == null) return false;
            if (SpatialCoordinator.Instance == null || !SpatialCoordinator.Instance.IsCalibrated)
            {
                AegisLogger.Warn(LogChannel.Combat, "Cannot fire before AR calibration completes.");
                return false;
            }

            if (!worldTracking.TryGetCameraRay(out Vector3 worldOrigin, out Vector3 worldForward))
            {
                return false;
            }

            RigidPose sharedOriginPose = SpatialCoordinator.Instance.WorldToShared(
                new RigidPose(worldOrigin, Quaternion.LookRotation(worldForward, Vector3.up)));
            Vector3 sharedDirection = SpatialCoordinator.Instance.WorldDirectionToShared(worldForward);

            _nextShotId++;
            var req = new ShotRequestPacket
            {
                ShotId = _nextShotId,
                Origin = sharedOriginPose.Position,
                Direction = sharedDirection,
                ClientTimestamp = Time.realtimeSinceStartupAsDouble,
                PoseSequenceNumber = poseSequence
            };

            localPlayer.RequestShotServerRpc(req);
            return true;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Combat/WeaponController.cs',
      name: 'WeaponController.cs',
      category: 'Combat',
      phase: 4,
      language: 'csharp',
      summary: 'First-person virtual assault rifle controller with pooled muzzle flash, procedural recoil, hit audio, reload audio, and fire-rate gating.',
      content: `using System;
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
`,
    },
  ];
}
