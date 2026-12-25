using System;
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
