using AegisAR.AR;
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
