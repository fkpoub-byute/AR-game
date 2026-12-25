using AegisAR.AR;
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
