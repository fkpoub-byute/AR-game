using System;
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
