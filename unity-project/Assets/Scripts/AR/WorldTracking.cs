using AegisAR.Networking;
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
