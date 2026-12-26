import type { GameConfigValues, UnityFile } from './types';

export function generateGameConfigCs(c: GameConfigValues): string {
  return `using UnityEngine;

namespace AegisAR.Core
{
    /// <summary>
    /// Central ScriptableObject configuration controlling match rules, combat balance,
    /// AR calibration thresholds, and local networking parameters.
    /// Create via Assets > Create > AegisAR > GameConfig and assign to GameBootstrap.
    /// </summary>
    [CreateAssetMenu(fileName = "DefaultGameConfig", menuName = "AegisAR/GameConfig")]
    public sealed class GameConfig : ScriptableObject
    {
        [Header("Match Settings")]
        [Min(2)] public int MaxPlayers = ${c.maxPlayers};
        [Min(2)] public int MinPlayers = ${c.minPlayers};
        [Min(30)] public float MatchDurationSeconds = ${c.matchDurationSeconds.toFixed(1)}f;
        [Min(0.5f)] public float RespawnDelaySeconds = ${c.respawnDelaySeconds.toFixed(1)}f;
        public bool FriendlyFireEnabled = ${c.friendlyFireEnabled ? 'true' : 'false'};
        public bool PauseOnDisconnect = true;
        [Min(1f)] public float DisconnectGraceSeconds = ${c.disconnectGraceSeconds.toFixed(1)}f;

        [Header("Combat & Weapon Settings")]
        [Min(1)] public int PlayerMaxHealth = ${c.playerMaxHealth};
        [Min(1)] public int WeaponDamage = ${c.weaponDamage};
        [Min(0.5f)] public float FireRatePerSecond = ${c.fireRatePerSecond.toFixed(1)}f;
        [Min(1)] public int MagazineCapacity = ${c.magazineCapacity};
        [Min(0.2f)] public float ReloadDurationSeconds = ${c.reloadDurationSeconds.toFixed(2)}f;
        public bool EnableHeadshotBonus = ${c.enableHeadshotBonus ? 'true' : 'false'};
        [Min(1f)] public float HeadshotMultiplier = ${c.headshotMultiplier.toFixed(2)}f;
        [Min(1f)] public float MaxWeaponRangeMeters = ${c.maxWeaponRangeMeters.toFixed(1)}f;
        [Min(0.1f)] public float MaxAllowedShotOriginDeltaMeters = ${c.maxAllowedShotOriginDeltaMeters.toFixed(2)}f;

        [Header("Local Networking Settings")]
        public ushort DefaultPort = ${c.defaultPort};
        public ushort DiscoveryPort = ${c.discoveryPort};
        public int ProtocolVersion = 1;
        [Range(5, 30)] public int PoseSendRateHz = ${c.poseSendRateHz};
        [Min(1f)] public float PoseInterpolationSpeed = ${c.poseInterpolationSpeed.toFixed(1)}f;
        [Min(0.5f)] public float MaxAllowedPoseJumpMeters = ${c.maxAllowedPoseJumpMeters.toFixed(2)}f;
        [Min(1f)] public float HeartbeatIntervalSeconds = 1.5f;
        [Min(2f)] public float HeartbeatTimeoutSeconds = ${c.heartbeatTimeoutSeconds.toFixed(1)}f;
        [Min(2f)] public float ConnectionTimeoutSeconds = 10.0f;
        public float DiscoveryBroadcastIntervalSeconds = 1.0f;
        public float DiscoveryEntryExpirySeconds = 4.0f;

        [Header("AR Shared Coordinate Settings")]
        [Tooltip("Exact physical width in meters of the printed reference image marker.")]
        [Min(0.05f)] public float MarkerPhysicalWidthMeters = ${c.markerPhysicalWidthMeters.toFixed(3)}f;
        [Tooltip("Number of consecutive stable tracking frames required to complete initial calibration.")]
        [Min(3)] public int MinStableMarkerFrames = ${c.minStableMarkerFrames};
        [Range(0.05f, 1f)] public float DriftCorrectionAlpha = ${c.driftCorrectionAlpha.toFixed(2)}f;
        [Tooltip("Vertical offset from tracked phone camera to avatar center in meters.")]
        public float AvatarHeightOffsetMeters = ${c.avatarHeightOffsetMeters.toFixed(2)}f;
        public float MarkerReacquireCooldownSeconds = 0.5f;
        public float MinDriftCorrectionMeters = 0.04f;
        public float MinDriftCorrectionDegrees = 2.0f;

        [Header("Audio & Feedback")]
        public float DamageFlashDurationSeconds = 0.18f;
        public float HitMarkerDurationSeconds = 0.14f;
        public float MuzzleFlashDurationSeconds = 0.06f;

        public float MinSecondsBetweenShots => 1.0f / Mathf.Max(0.1f, FireRatePerSecond);
        public float PoseSendIntervalSeconds => 1.0f / Mathf.Clamp(PoseSendRateHz, 5, 30);

        public void ValidateValues()
        {
            MaxPlayers = Mathf.Max(2, MaxPlayers);
            MinPlayers = Mathf.Clamp(MinPlayers, 2, MaxPlayers);
            MatchDurationSeconds = Mathf.Max(30f, MatchDurationSeconds);
            PlayerMaxHealth = Mathf.Max(1, PlayerMaxHealth);
            WeaponDamage = Mathf.Max(1, WeaponDamage);
            FireRatePerSecond = Mathf.Max(0.5f, FireRatePerSecond);
            MagazineCapacity = Mathf.Max(1, MagazineCapacity);
            ReloadDurationSeconds = Mathf.Max(0.2f, ReloadDurationSeconds);
            RespawnDelaySeconds = Mathf.Max(0.5f, RespawnDelaySeconds);
            PoseSendRateHz = Mathf.Clamp(PoseSendRateHz, 5, 30);
            MarkerPhysicalWidthMeters = Mathf.Max(0.05f, MarkerPhysicalWidthMeters);
            MinStableMarkerFrames = Mathf.Max(3, MinStableMarkerFrames);
            DriftCorrectionAlpha = Mathf.Clamp(DriftCorrectionAlpha, 0.05f, 1f);
        }

        private void OnValidate()
        {
            ValidateValues();
        }
    }
}
`;
}

export function buildCoreAndNetworkingFiles(config: GameConfigValues): UnityFile[] {
  return [
    {
      path: 'Packages/manifest.json',
      name: 'manifest.json',
      category: 'Config',
      phase: 1,
      language: 'json',
      summary: 'Unity 6 (6000.0.x LTS) package dependency manifest with AR Foundation 6, ARCore XR Plugin 6, NGO 2, Unity Transport 2, and URP.',
      content: `{
  "dependencies": {
    "com.unity.xr.arfoundation": "6.0.3",
    "com.unity.xr.arcore": "6.0.3",
    "com.unity.xr.core-utils": "2.3.0",
    "com.unity.xr.management": "4.5.0",
    "com.unity.netcode.gameobjects": "2.1.1",
    "com.unity.transport": "2.4.0",
    "com.unity.render-pipelines.universal": "17.0.3",
    "com.unity.ugui": "2.0.0",
    "com.unity.inputsystem": "1.11.2",
    "com.unity.modules.androidjni": "1.0.0",
    "com.unity.modules.audio": "1.0.0",
    "com.unity.modules.imageconversion": "1.0.0",
    "com.unity.modules.jsonserialize": "1.0.0",
    "com.unity.modules.physics": "1.0.0",
    "com.unity.modules.physics2d": "1.0.0",
    "com.unity.modules.ui": "1.0.0",
    "com.unity.modules.uielements": "1.0.0",
    "com.unity.modules.xr": "1.0.0"
  }
}
`,
    },
    {
      path: 'Assets/Plugins/Android/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      category: 'Config',
      phase: 1,
      language: 'xml',
      summary: 'Android permissions and ARCore required metadata for camera, local Wi-Fi, multicast discovery, and ARM64 deployment.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools"
    package="com.aegisar.localfps">

    <!-- Required for ARCore camera feed and QR room scanner -->
    <uses-permission android:name="android.permission.CAMERA" />
    <!-- Required for local TCP/UDP socket networking and LAN broadcast discovery -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <uses-feature android:name="android.hardware.camera.ar" android:required="true" />
    <uses-feature android:name="android.hardware.camera" android:required="true" />
    <uses-feature android:name="android.hardware.wifi" android:required="false" />

    <application
        android:allowBackup="false"
        android:extractNativeLibs="true"
        android:usesCleartextTraffic="false"
        tools:replace="android:allowBackup">

        <!-- Unity Player Activity -->
        <activity
            android:name="com.unity3d.player.UnityPlayerGameActivity"
            android:theme="@style/BaseUnityGameActivityTheme"
            android:exported="true"
            android:screenOrientation="fullSensor"
            android:configChanges="mcc|mnc|locale|touchscreen|keyboard|keyboardHidden|navigation|orientation|screenLayout|uiMode|screenSize|smallestScreenSize|fontScale|layoutDirection|density">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <meta-data android:name="unityplayer.UnityActivity" android:value="true" />
        </activity>

        <!-- Required by Google Play Services for AR -->
        <meta-data android:name="com.google.ar.core" android:value="required" />
    </application>
</manifest>
`,
    },
    {
      path: 'Assets/Scripts/Utilities/Logger.cs',
      name: 'Logger.cs',
      category: 'Utilities',
      phase: 1,
      language: 'csharp',
      summary: 'Structured, level-filtered diagnostic logger with channel prefixes and user-facing error event forwarding.',
      content: `using System;
using UnityEngine;

namespace AegisAR.Utilities
{
    public enum LogChannel
    {
        Core,
        Network,
        AR,
        Spatial,
        Player,
        Combat,
        Match,
        UI
    }

    public enum LogSeverity
    {
        Info,
        Warning,
        Error
    }

    /// <summary>
    /// Centralized diagnostic logger. Emits structured messages to Unity Console
    /// and forwards warnings/errors to UI listeners without allocating in steady state.
    /// </summary>
    public static class AegisLogger
    {
        public static bool EnableVerboseLogs = true;

        /// <summary>Raised when a Warning or Error occurs so UI can display clear feedback.</summary>
        public static event Action<LogChannel, LogSeverity, string> OnDiagnosticMessage;

        public static void Info(LogChannel channel, string message)
        {
            if (!EnableVerboseLogs) return;
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.Log(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Info, message);
        }

        public static void Warn(LogChannel channel, string message)
        {
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.LogWarning(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Warning, message);
        }

        public static void Error(LogChannel channel, string message)
        {
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.LogError(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Error, message);
        }

        public static void Exception(LogChannel channel, Exception ex, string context)
        {
            string message = $"{context}: {ex.GetType().Name} - {ex.Message}";
            Debug.LogError($"[AegisAR:{channel}] {message}\\n{ex.StackTrace}");
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Error, message);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Utilities/SpatialMath.cs',
      name: 'SpatialMath.cs',
      category: 'Utilities',
      phase: 2,
      language: 'csharp',
      summary: 'Pure 3D rigid-body transform math for T_shared_camera = T_shared_marker * inv(T_world_marker) * T_world_camera, drift blending, and pose validation.',
      content: `using UnityEngine;

namespace AegisAR.Utilities
{
    /// <summary>
    /// Immutable rigid-body pose (position + unit quaternion rotation, uniform scale = 1).
    /// All transformations use Unity's left-handed Y-up world coordinate convention.
    /// </summary>
    public readonly struct RigidPose
    {
        public readonly Vector3 Position;
        public readonly Quaternion Rotation;

        public static readonly RigidPose Identity = new RigidPose(Vector3.zero, Quaternion.identity);

        public RigidPose(Vector3 position, Quaternion rotation)
        {
            Position = position;
            Rotation = NormalizeSafe(rotation);
        }

        public RigidPose Inverse()
        {
            Quaternion invRot = Quaternion.Inverse(Rotation);
            Vector3 invPos = invRot * (-Position);
            return new RigidPose(invPos, invRot);
        }

        /// <summary>Composes parent * child rigid transformations.</summary>
        public static RigidPose Multiply(RigidPose parent, RigidPose child)
        {
            Vector3 pos = parent.Position + parent.Rotation * child.Position;
            Quaternion rot = NormalizeSafe(parent.Rotation * child.Rotation);
            return new RigidPose(pos, rot);
        }

        public static RigidPose Lerp(RigidPose a, RigidPose b, float t)
        {
            t = Mathf.Clamp01(t);
            return new RigidPose(
                Vector3.Lerp(a.Position, b.Position, t),
                Quaternion.Slerp(a.Rotation, b.Rotation, t)
            );
        }

        public bool IsFinite()
        {
            return SpatialMath.IsFinite(Position) && SpatialMath.IsFinite(Rotation);
        }

        public static Quaternion NormalizeSafe(Quaternion q)
        {
            float sqrMag = q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w;
            if (sqrMag < 1e-8f || float.IsNaN(sqrMag) || float.IsInfinity(sqrMag))
            {
                return Quaternion.identity;
            }
            float inv = 1.0f / Mathf.Sqrt(sqrMag);
            return new Quaternion(q.x * inv, q.y * inv, q.z * inv, q.w * inv);
        }

        public override string ToString()
        {
            Vector3 euler = Rotation.eulerAngles;
            return $"Pos({Position.x:F3}, {Position.y:F3}, {Position.z:F3}) Rot({euler.x:F1}, {euler.y:F1}, {euler.z:F1})";
        }
    }

    /// <summary>
    /// Shared-space coordinate transformation helpers for marker-anchored AR multiplayer.
    /// Avoids non-uniform scale distortion by operating exclusively on RigidPose (SE(3)).
    /// </summary>
    public static class SpatialMath
    {
        /// <summary>
        /// Computes T_world_to_shared = T_shared_marker * inverse(T_world_marker).
        /// Applying this transform maps any ARCore local-world pose into the shared arena frame.
        /// </summary>
        public static RigidPose ComputeWorldToSharedTransform(RigidPose worldMarkerPose, RigidPose sharedMarkerPose)
        {
            RigidPose markerFromWorld = worldMarkerPose.Inverse();
            return RigidPose.Multiply(sharedMarkerPose, markerFromWorld);
        }

        /// <summary>
        /// Transforms the local AR camera pose into shared coordinates:
        /// T_shared_camera = T_shared_marker * T_marker_camera
        /// where T_marker_camera = inverse(T_world_marker) * T_world_camera.
        /// </summary>
        public static RigidPose WorldToShared(RigidPose worldCameraPose, RigidPose worldToShared)
        {
            return RigidPose.Multiply(worldToShared, worldCameraPose);
        }

        /// <summary>
        /// Transforms a pose received in shared coordinates back into this device's AR local world space:
        /// T_world_target = inverse(T_world_to_shared) * T_shared_target.
        /// </summary>
        public static RigidPose SharedToWorld(RigidPose sharedPose, RigidPose worldToShared)
        {
            RigidPose sharedToWorld = worldToShared.Inverse();
            return RigidPose.Multiply(sharedToWorld, sharedPose);
        }

        /// <summary>
        /// Computes the marker pose relative to the camera frame: T_marker_camera = inv(T_world_marker) * T_world_camera.
        /// </summary>
        public static RigidPose ComputeMarkerToCamera(RigidPose worldMarkerPose, RigidPose worldCameraPose)
        {
            return RigidPose.Multiply(worldMarkerPose.Inverse(), worldCameraPose);
        }

        /// <summary>
        /// Smoothly blends an existing calibration transform toward a newly verified observation
        /// to prevent sudden visual pops while correcting ARCore inertial drift.
        /// </summary>
        public static RigidPose BlendDriftCorrection(
            RigidPose currentWorldToShared,
            RigidPose observedWorldToShared,
            float alpha,
            float minPositionDeltaMeters,
            float minAngleDeltaDegrees,
            out bool appliedCorrection)
        {
            float posDelta = Vector3.Distance(currentWorldToShared.Position, observedWorldToShared.Position);
            float angDelta = Quaternion.Angle(currentWorldToShared.Rotation, observedWorldToShared.Rotation);

            if (posDelta < minPositionDeltaMeters && angDelta < minAngleDeltaDegrees)
            {
                appliedCorrection = false;
                return currentWorldToShared;
            }

            appliedCorrection = true;
            return RigidPose.Lerp(currentWorldToShared, observedWorldToShared, Mathf.Clamp01(alpha));
        }

        /// <summary>
        /// Returns the closest distance from a point to a line segment AB (used for server ray-capsule hit validation).
        /// </summary>
        public static float PointToSegmentDistanceSqr(Vector3 point, Vector3 segA, Vector3 segB)
        {
            Vector3 ab = segB - segA;
            float abSqr = Vector3.Dot(ab, ab);
            if (abSqr < 1e-6f)
            {
                return (point - segA).sqrMagnitude;
            }
            float t = Mathf.Clamp01(Vector3.Dot(point - segA, ab) / abSqr);
            Vector3 closest = segA + ab * t;
            return (point - closest).sqrMagnitude;
        }

        /// <summary>
        /// Authoritative mathematical ray-vs-vertical-capsule intersection test in shared coordinates.
        /// Avoids relying on Physics scene sync order during Host-side hit validation.
        /// </summary>
        public static bool RayIntersectsVerticalCapsule(
            Vector3 rayOrigin,
            Vector3 rayDirection,
            float maxDistance,
            Vector3 capsuleBottom,
            Vector3 capsuleTop,
            float radius,
            out float hitDistance)
        {
            hitDistance = maxDistance;
            Vector3 d = rayDirection.normalized;
            Vector3 axis = capsuleTop - capsuleBottom;
            float axisLen = axis.magnitude;
            if (axisLen < 1e-5f)
            {
                return RayIntersectsSphere(rayOrigin, d, maxDistance, capsuleBottom, radius, out hitDistance);
            }

            // Sample closest distance between ray and capsule axis segment using analytical 2-segment approach.
            Vector3 m = rayOrigin - capsuleBottom;
            float dd = Vector3.Dot(d, d);
            float aa = Vector3.Dot(axis, axis);
            float da = Vector3.Dot(d, axis);
            float dm = Vector3.Dot(d, m);
            float am = Vector3.Dot(axis, m);

            float denom = dd * aa - da * da;
            float tRay;
            float tAxis;

            if (Mathf.Abs(denom) > 1e-6f)
            {
                tRay = Mathf.Clamp((da * am - aa * dm) / denom, 0f, maxDistance);
                tAxis = Mathf.Clamp((da * tRay + am) / aa, 0f, 1f);
                // Re-project tRay onto clamped capsule segment point
                Vector3 segPt = capsuleBottom + axis * tAxis;
                tRay = Mathf.Clamp(Vector3.Dot(segPt - rayOrigin, d), 0f, maxDistance);
            }
            else
            {
                tAxis = Mathf.Clamp(am / aa, 0f, 1f);
                Vector3 segPt = capsuleBottom + axis * tAxis;
                tRay = Mathf.Clamp(Vector3.Dot(segPt - rayOrigin, d), 0f, maxDistance);
            }

            Vector3 closestOnRay = rayOrigin + d * tRay;
            Vector3 closestOnAxis = capsuleBottom + axis * tAxis;
            float distSqr = (closestOnRay - closestOnAxis).sqrMagnitude;

            if (distSqr <= radius * radius)
            {
                hitDistance = tRay;
                return true;
            }
            return false;
        }

        public static bool RayIntersectsSphere(
            Vector3 rayOrigin,
            Vector3 normalizedDir,
            float maxDistance,
            Vector3 center,
            float radius,
            out float hitDistance)
        {
            hitDistance = maxDistance;
            Vector3 oc = rayOrigin - center;
            float b = Vector3.Dot(oc, normalizedDir);
            float c = Vector3.Dot(oc, oc) - radius * radius;
            float disc = b * b - c;
            if (disc < 0f) return false;

            float t = -b - Mathf.Sqrt(disc);
            if (t < 0f) t = -b + Mathf.Sqrt(disc);
            if (t >= 0f && t <= maxDistance)
            {
                hitDistance = t;
                return true;
            }
            return false;
        }

        public static bool IsFinite(float value)
        {
            return !float.IsNaN(value) && !float.IsInfinity(value);
        }

        public static bool IsFinite(Vector3 v)
        {
            return IsFinite(v.x) && IsFinite(v.y) && IsFinite(v.z);
        }

        public static bool IsFinite(Quaternion q)
        {
            return IsFinite(q.x) && IsFinite(q.y) && IsFinite(q.z) && IsFinite(q.w);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Utilities/NetworkUtils.cs',
      name: 'NetworkUtils.cs',
      category: 'Utilities',
      phase: 1,
      language: 'csharp',
      summary: 'Local IPv4 detection (Wi-Fi and Android hotspot), RFC1918 private IP validation, port checks, and room code generation.',
      content: `using System;
using System.Collections.Generic;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace AegisAR.Utilities
{
    public readonly struct LocalInterfaceInfo
    {
        public readonly string InterfaceName;
        public readonly string IpAddress;
        public readonly string NetworkTypeLabel;

        public LocalInterfaceInfo(string interfaceName, string ipAddress, string networkTypeLabel)
        {
            InterfaceName = interfaceName;
            IpAddress = ipAddress;
            NetworkTypeLabel = networkTypeLabel;
        }
    }

    /// <summary>
    /// Helpers for discovering local IPv4 addresses across Wi-Fi and Android hotspots,
    /// validating LAN addresses, and creating non-guessable room codes / session tokens.
    /// </summary>
    public static class NetworkUtils
    {
        private const string RoomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

        /// <summary>
        /// Enumerates active private IPv4 addresses on this device.
        /// Prefers wlan/ap interfaces typical of Android Wi-Fi and tethering hotspots.
        /// </summary>
        public static List<LocalInterfaceInfo> GetCandidateLocalAddresses()
        {
            var results = new List<LocalInterfaceInfo>();

            try
            {
                NetworkInterface[] interfaces = NetworkInterface.GetAllNetworkInterfaces();
                for (int i = 0; i < interfaces.Length; i++)
                {
                    NetworkInterface ni = interfaces[i];
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

                    IPInterfaceProperties props = ni.GetIPProperties();
                    foreach (UnicastIPAddressInformation uni in props.UnicastAddresses)
                    {
                        if (uni.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                        string ip = uni.Address.ToString();
                        if (!IsPrivateLanIPv4(ip)) continue;

                        string lowerName = ni.Name.ToLowerInvariant();
                        string label = ni.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 || lowerName.Contains("wlan")
                            ? "Wi-Fi"
                            : (lowerName.Contains("ap") || lowerName.Contains("swlan") || lowerName.Contains("rndis"))
                                ? "Mobile Hotspot"
                                : ni.NetworkInterfaceType.ToString();

                        results.Add(new LocalInterfaceInfo(ni.Name, ip, label));
                    }
                }
            }
            catch (Exception ex)
            {
                AegisLogger.Exception(LogChannel.Network, ex, "Failed to enumerate local network interfaces");
            }

            // Fallback UDP routing trick (does not send packets over the internet)
            if (results.Count == 0)
            {
                try
                {
                    using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
                    socket.Connect("192.168.1.1", 65530);
                    if (socket.LocalEndPoint is IPEndPoint endPoint)
                    {
                        string ip = endPoint.Address.ToString();
                        if (IsPrivateLanIPv4(ip))
                        {
                            results.Add(new LocalInterfaceInfo("default", ip, "Local LAN"));
                        }
                    }
                }
                catch
                {
                    // Safe fallback when offline with no route
                }
            }

            return results;
        }

        public static string GetPrimaryLocalIPv4()
        {
            List<LocalInterfaceInfo> candidates = GetCandidateLocalAddresses();
            for (int i = 0; i < candidates.Count; i++)
            {
                if (candidates[i].NetworkTypeLabel == "Mobile Hotspot" || candidates[i].NetworkTypeLabel == "Wi-Fi")
                {
                    return candidates[i].IpAddress;
                }
            }
            return candidates.Count > 0 ? candidates[0].IpAddress : "127.0.0.1";
        }

        public static bool IsValidIPv4(string ip)
        {
            if (string.IsNullOrWhiteSpace(ip)) return false;
            if (!IPAddress.TryParse(ip.Trim(), out IPAddress parsed)) return false;
            return parsed.AddressFamily == AddressFamily.InterNetwork;
        }

        /// <summary>
        /// Ensures an address belongs to RFC1918 private LAN space or loopback (for testing),
        /// rejecting arbitrary public internet hosts supplied via untrusted QR payloads.
        /// </summary>
        public static bool IsPrivateLanIPv4(string ip)
        {
            if (!IPAddress.TryParse(ip, out IPAddress parsed) || parsed.AddressFamily != AddressFamily.InterNetwork)
            {
                return false;
            }

            byte[] b = parsed.GetAddressBytes();
            if (b[0] == 10) return true;
            if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
            if (b[0] == 192 && b[1] == 168) return true;
            if (b[0] == 169 && b[1] == 254) return true; // link-local hotspot fallback
            return false;
        }

        public static bool IsValidPort(int port)
        {
            return port >= 1024 && port <= 65535;
        }

        public static string GenerateRoomCode(int length = 6)
        {
            var sb = new StringBuilder(length);
            byte[] buffer = new byte[length];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(buffer);
            }
            for (int i = 0; i < length; i++)
            {
                sb.Append(RoomAlphabet[buffer[i] % RoomAlphabet.Length]);
            }
            return sb.ToString();
        }

        public static string GenerateSessionToken(int byteLength = 12)
        {
            byte[] buffer = new byte[byteLength];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(buffer);
            }
            return Convert.ToBase64String(buffer)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Utilities/ObjectPool.cs',
      name: 'ObjectPool.cs',
      category: 'Utilities',
      phase: 4,
      language: 'csharp',
      summary: 'Allocation-free generic component pool for muzzle flashes, hit effects, and tracers on Android.',
      content: `using System.Collections.Generic;
using UnityEngine;

namespace AegisAR.Utilities
{
    /// <summary>
    /// Pre-warmed GameObject pool avoiding runtime Instantiate/Destroy GC spikes on Android.
    /// </summary>
    public sealed class ObjectPool
    {
        private readonly GameObject _prefab;
        private readonly Transform _parent;
        private readonly Queue<GameObject> _available = new Queue<GameObject>();
        private readonly int _maxSize;

        public ObjectPool(GameObject prefab, int initialSize, int maxSize, Transform parent = null)
        {
            _prefab = prefab;
            _parent = parent;
            _maxSize = Mathf.Max(initialSize, maxSize);

            for (int i = 0; i < initialSize; i++)
            {
                GameObject instance = Object.Instantiate(_prefab, _parent);
                instance.SetActive(false);
                _available.Enqueue(instance);
            }
        }

        public GameObject Rent(Vector3 position, Quaternion rotation)
        {
            GameObject instance = _available.Count > 0
                ? _available.Dequeue()
                : Object.Instantiate(_prefab, _parent);

            instance.transform.SetPositionAndRotation(position, rotation);
            instance.SetActive(true);
            return instance;
        }

        public void Return(GameObject instance)
        {
            if (instance == null) return;
            instance.SetActive(false);
            if (_available.Count < _maxSize)
            {
                _available.Enqueue(instance);
            }
            else
            {
                Object.Destroy(instance);
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Utilities/QRConnectionPayload.cs',
      name: 'QRConnectionPayload.cs',
      category: 'Utilities',
      phase: 1,
      language: 'csharp',
      summary: 'Validated JSON payload structure for LAN room connection QR codes (strictly separate from the AR tracking image marker).',
      content: `using System;
using UnityEngine;

namespace AegisAR.Utilities
{
    /// <summary>
    /// Serializable payload encoded inside the room-join QR code.
    /// Used exclusively for LAN connection setup; never used as an AR image marker.
    /// </summary>
    [Serializable]
    public sealed class QRConnectionPayload
    {
        public string schema = "aegis-ar-lan/v1";
        public int protocolVersion = 1;
        public string hostIp = "";
        public int port = ${config.defaultPort};
        public string roomId = "";
        public string sessionToken = "";

        public string ToJson()
        {
            return JsonUtility.ToJson(this);
        }

        /// <summary>
        /// Parses and strictly validates an untrusted QR payload before allowing any connection attempt.
        /// Rejects non-private IP addresses, invalid ports, mismatched protocol versions, and malformed tokens.
        /// </summary>
        public static bool TryParseAndValidate(
            string json,
            int expectedProtocolVersion,
            out QRConnectionPayload payload,
            out string error)
        {
            payload = null;
            error = null;

            if (string.IsNullOrWhiteSpace(json) || json.Length > 512)
            {
                error = "QR payload is empty or exceeds maximum length.";
                return false;
            }

            try
            {
                payload = JsonUtility.FromJson<QRConnectionPayload>(json);
            }
            catch (Exception ex)
            {
                error = $"Invalid QR JSON format: {ex.Message}";
                return false;
            }

            if (payload == null)
            {
                error = "Failed to deserialize QR payload.";
                return false;
            }

            if (payload.schema != "aegis-ar-lan/v1")
            {
                error = "Unrecognized QR schema. Ensure this is an Aegis AR room code.";
                return false;
            }

            if (payload.protocolVersion != expectedProtocolVersion)
            {
                error = $"Protocol mismatch (QR v{payload.protocolVersion}, app v{expectedProtocolVersion}).";
                return false;
            }

            if (!NetworkUtils.IsPrivateLanIPv4(payload.hostIp))
            {
                error = "Host IP must be a valid private local network IPv4 address.";
                return false;
            }

            if (!NetworkUtils.IsValidPort(payload.port))
            {
                error = "Port number is outside the allowed range (1024-65535).";
                return false;
            }

            if (string.IsNullOrWhiteSpace(payload.roomId) || payload.roomId.Length < 4 || payload.roomId.Length > 12)
            {
                error = "Invalid room identifier in QR payload.";
                return false;
            }

            if (string.IsNullOrWhiteSpace(payload.sessionToken) || payload.sessionToken.Length < 8 || payload.sessionToken.Length > 64)
            {
                error = "Invalid session token in QR payload.";
                return false;
            }

            return true;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Core/GameConfig.cs',
      name: 'GameConfig.cs',
      category: 'Core',
      phase: 1,
      language: 'csharp',
      summary: 'Central ScriptableObject holding every gameplay, combat, networking, and AR calibration constant.',
      content: generateGameConfigCs(config),
    },
    {
      path: 'Assets/Scripts/Core/GameStateMachine.cs',
      name: 'GameStateMachine.cs',
      category: 'Core',
      phase: 1,
      language: 'csharp',
      summary: 'Explicit 9-state player lifecycle FSM rejecting invalid transitions (e.g., Disconnected players cannot fire or mutate stats).',
      content: `using System;
using System.Collections.Generic;
using AegisAR.Utilities;

namespace AegisAR.Core
{
    /// <summary>
    /// Complete player lifecycle states defined by the game specification.
    /// </summary>
    public enum PlayerLifecycleState : byte
    {
        Disconnected = 0,
        Connected = 1,
        Lobby = 2,
        Ready = 3,
        Calibrating = 4,
        Playing = 5,
        Eliminated = 6,
        Respawning = 7,
        MatchFinished = 8
    }

    /// <summary>
    /// Deterministic finite state machine enforcing valid lifecycle transitions.
    /// Invalid transitions are logged and rejected without mutating state.
    /// </summary>
    public sealed class GameStateMachine
    {
        private static readonly Dictionary<PlayerLifecycleState, HashSet<PlayerLifecycleState>> AllowedTransitions =
            new Dictionary<PlayerLifecycleState, HashSet<PlayerLifecycleState>>
            {
                { PlayerLifecycleState.Disconnected, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Connected } },
                { PlayerLifecycleState.Connected, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Lobby, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Ready, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Ready, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Calibrating, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Playing, PlayerLifecycleState.Lobby, PlayerLifecycleState.Ready, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Playing, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Eliminated, PlayerLifecycleState.Calibrating, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Eliminated, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Respawning, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Respawning, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Playing, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.MatchFinished, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
            };

        public PlayerLifecycleState CurrentState { get; private set; } = PlayerLifecycleState.Disconnected;

        public event Action<PlayerLifecycleState, PlayerLifecycleState> OnStateChanged;

        public bool CanTransitionTo(PlayerLifecycleState target)
        {
            if (target == CurrentState) return false;
            return AllowedTransitions.TryGetValue(CurrentState, out HashSet<PlayerLifecycleState> allowed)
                && allowed.Contains(target);
        }

        public bool TryTransitionTo(PlayerLifecycleState target, string reason = "")
        {
            if (!CanTransitionTo(target))
            {
                AegisLogger.Warn(LogChannel.Core, $"Rejected invalid transition: {CurrentState} -> {target} ({reason})");
                return false;
            }

            PlayerLifecycleState previous = CurrentState;
            CurrentState = target;
            AegisLogger.Info(LogChannel.Core, $"State transition: {previous} -> {target} ({reason})");
            OnStateChanged?.Invoke(previous, target);
            return true;
        }

        public void ForceResetToDisconnected()
        {
            PlayerLifecycleState previous = CurrentState;
            CurrentState = PlayerLifecycleState.Disconnected;
            if (previous != PlayerLifecycleState.Disconnected)
            {
                OnStateChanged?.Invoke(previous, CurrentState);
            }
        }

        public static bool IsAllowedToFire(PlayerLifecycleState state)
        {
            return state == PlayerLifecycleState.Playing;
        }

        public static bool IsAllowedToModifyMatchStats(PlayerLifecycleState state)
        {
            return state == PlayerLifecycleState.Playing
                || state == PlayerLifecycleState.Eliminated
                || state == PlayerLifecycleState.Respawning;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Core/GameBootstrap.cs',
      name: 'GameBootstrap.cs',
      category: 'Core',
      phase: 1,
      language: 'csharp',
      summary: 'Persistent entry-point initializer configuring frame rate targets, sleep timeout, config validation, and scene loading.',
      content: `using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Core
{
    /// <summary>
    /// Persistent bootstrap object placed in MainMenu scene.
    /// Ensures GameConfig is validated, Android screen stays awake, and frame pacing is configured.
    /// </summary>
    public sealed class GameBootstrap : MonoBehaviour
    {
        [SerializeField] private GameConfig gameConfig;
        [SerializeField] private int targetFrameRate = 60;
        [SerializeField] private bool enableVerboseLogs = true;

        public GameConfig Config => gameConfig;

        private static GameBootstrap _instance;

        private void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }

            _instance = this;
            DontDestroyOnLoad(gameObject);

            AegisLogger.EnableVerboseLogs = enableVerboseLogs;
            Application.targetFrameRate = targetFrameRate;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;

            if (gameConfig == null)
            {
                AegisLogger.Error(LogChannel.Core, "GameConfig asset is missing on GameBootstrap. Creating runtime defaults.");
                gameConfig = ScriptableObject.CreateInstance<GameConfig>();
            }

            gameConfig.ValidateValues();
            AegisLogger.Info(LogChannel.Core, "Aegis AR initialized (offline LAN mode, target FPS: " + targetFrameRate + ").");
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Core/GameManager.cs',
      name: 'GameManager.cs',
      category: 'Core',
      phase: 1,
      language: 'csharp',
      summary: 'Coordinates safe scene transitions, mobile orientation policies (portrait menus / landscape gameplay), and global error banners.',
      content: `using System;
using AegisAR.Utilities;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace AegisAR.Core
{
    public static class SceneNames
    {
        public const string MainMenu = "MainMenu";
        public const string Lobby = "Lobby";
        public const string ARCalibration = "ARCalibration";
        public const string Game = "Game";
    }

    /// <summary>
    /// Lightweight application coordinator handling scene transitions, screen orientation safety,
    /// and global user-facing error notifications.
    /// </summary>
    public sealed class GameManager : MonoBehaviour
    {
        [SerializeField] private GameConfig config;

        public static GameManager Instance { get; private set; }
        public GameConfig Config => config;
        public string ActiveRoomCode { get; private set; } = string.Empty;
        public string ActiveSessionToken { get; private set; } = string.Empty;

        public event Action<string> OnUserError;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            DontDestroyOnLoad(gameObject);

            if (config == null)
            {
                var bootstrap = FindFirstObjectByType<GameBootstrap>();
                config = bootstrap != null ? bootstrap.Config : ScriptableObject.CreateInstance<GameConfig>();
            }

            AegisLogger.OnDiagnosticMessage += HandleDiagnostic;
        }

        private void OnDestroy()
        {
            if (Instance == this)
            {
                AegisLogger.OnDiagnosticMessage -= HandleDiagnostic;
                Instance = null;
            }
        }

        private void HandleDiagnostic(LogChannel channel, LogSeverity severity, string message)
        {
            if (severity == LogSeverity.Error)
            {
                OnUserError?.Invoke($"{channel}: {message}");
            }
        }

        public void SetSessionCredentials(string roomCode, string sessionToken)
        {
            ActiveRoomCode = roomCode ?? string.Empty;
            ActiveSessionToken = sessionToken ?? string.Empty;
        }

        public void LoadMainMenu()
        {
            ApplyOrientation(ScreenOrientation.Portrait);
            SceneManager.LoadScene(SceneNames.MainMenu);
        }

        public void LoadLobby()
        {
            ApplyOrientation(ScreenOrientation.Portrait);
            SceneManager.LoadScene(SceneNames.Lobby);
        }

        public void LoadARCalibration()
        {
            ApplyOrientation(ScreenOrientation.LandscapeLeft);
            SceneManager.LoadScene(SceneNames.ARCalibration);
        }

        public void LoadGame()
        {
            ApplyOrientation(ScreenOrientation.LandscapeLeft);
            SceneManager.LoadScene(SceneNames.Game);
        }

        public void ReportUserError(string message)
        {
            AegisLogger.Error(LogChannel.Core, message);
        }

        private static void ApplyOrientation(ScreenOrientation preferred)
        {
            if (preferred == ScreenOrientation.Portrait)
            {
                Screen.autorotateToPortrait = true;
                Screen.autorotateToPortraitUpsideDown = false;
                Screen.autorotateToLandscapeLeft = false;
                Screen.autorotateToLandscapeRight = false;
                Screen.orientation = ScreenOrientation.Portrait;
            }
            else
            {
                Screen.autorotateToPortrait = false;
                Screen.autorotateToPortraitUpsideDown = false;
                Screen.autorotateToLandscapeLeft = true;
                Screen.autorotateToLandscapeRight = true;
                Screen.orientation = ScreenOrientation.AutoRotation;
            }
        }

        public void QuitApplication()
        {
            AegisLogger.Info(LogChannel.Core, "Exiting application.");
            Application.Quit();
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/NetworkMessages.cs',
      name: 'NetworkMessages.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Compact INetworkSerializable structs for connection handshake, 15 Hz shared poses, shot requests, damage feedback, and match results.',
      content: `using System;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    public enum TeamId : byte
    {
        None = 0,
        Red = 1,
        Blue = 2
    }

    public enum MatchPhase : byte
    {
        WaitingForPlayers = 0,
        Calibrating = 1,
        Countdown = 2,
        InProgress = 3,
        PausedDisconnect = 4,
        Finished = 5
    }

    public enum MatchOutcome : byte
    {
        None = 0,
        RedWins = 1,
        BlueWins = 2,
        Draw = 3,
        Aborted = 4
    }

    public enum TrackingQuality : byte
    {
        Unavailable = 0,
        Lost = 1,
        Limited = 2,
        Good = 3,
        Locked = 4
    }

    /// <summary>
    /// Sent by Client inside NetworkManager connection approval payload.
    /// </summary>
    [Serializable]
    public sealed class ConnectionApprovalPayload
    {
        public int protocolVersion;
        public string roomCode;
        public string sessionToken;
        public string playerDisplayName;
        public bool arSupported;
    }

    /// <summary>
    /// Unreliable sequenced pose packet transmitted from each player to the Host at ~15 Hz.
    /// Coordinates are strictly in the shared marker frame.
    /// </summary>
    public struct SharedPosePacket : INetworkSerializable
    {
        public ulong PlayerId;
        public Vector3 Position;
        public Quaternion Rotation;
        public byte Quality;
        public double TrackingTimestamp;
        public uint SequenceNumber;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref PlayerId);
            serializer.SerializeValue(ref Position);
            serializer.SerializeValue(ref Rotation);
            serializer.SerializeValue(ref Quality);
            serializer.SerializeValue(ref TrackingTimestamp);
            serializer.SerializeValue(ref SequenceNumber);
        }
    }

    /// <summary>
    /// Reliable shot request from Client to Host.
    /// Damage and hit targets are NEVER included — Host computes hits authoritatively.
    /// </summary>
    public struct ShotRequestPacket : INetworkSerializable
    {
        public uint ShotId;
        public Vector3 Origin;
        public Vector3 Direction;
        public double ClientTimestamp;
        public uint PoseSequenceNumber;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ShotId);
            serializer.SerializeValue(ref Origin);
            serializer.SerializeValue(ref Direction);
            serializer.SerializeValue(ref ClientTimestamp);
            serializer.SerializeValue(ref PoseSequenceNumber);
        }
    }

    /// <summary>
    /// Authoritative combat event broadcast by the Host after shot validation.
    /// </summary>
    public struct ShotResultPacket : INetworkSerializable
    {
        public uint ShotId;
        public ulong ShooterId;
        public ulong VictimId;
        public bool HitConfirmed;
        public bool WasHeadshot;
        public bool CausedElimination;
        public int DamageApplied;
        public Vector3 HitPoint;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ShotId);
            serializer.SerializeValue(ref ShooterId);
            serializer.SerializeValue(ref VictimId);
            serializer.SerializeValue(ref HitConfirmed);
            serializer.SerializeValue(ref WasHeadshot);
            serializer.SerializeValue(ref CausedElimination);
            serializer.SerializeValue(ref DamageApplied);
            serializer.SerializeValue(ref HitPoint);
        }
    }

    /// <summary>
    /// Final authoritative match result broadcast when match timer reaches zero.
    /// </summary>
    public struct MatchResultPacket : INetworkSerializable
    {
        public MatchOutcome Outcome;
        public int RedKills;
        public int RedDeaths;
        public int BlueKills;
        public int BlueDeaths;
        public float ElapsedSeconds;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref Outcome);
            serializer.SerializeValue(ref RedKills);
            serializer.SerializeValue(ref RedDeaths);
            serializer.SerializeValue(ref BlueKills);
            serializer.SerializeValue(ref BlueDeaths);
            serializer.SerializeValue(ref ElapsedSeconds);
        }
    }

    /// <summary>
    /// UDP LAN broadcast beacon sent by the Host so nearby clients on the same Wi-Fi can discover it.
    /// </summary>
    [Serializable]
    public sealed class LanDiscoveryBeacon
    {
        public string schema = "aegis-ar-lan/v1";
        public int protocolVersion;
        public string roomId;
        public string hostName;
        public string hostIp;
        public int port;
        public int currentPlayers;
        public int maxPlayers;
    }

    public struct PlayerDisplayEntry : INetworkSerializable, IEquatable<PlayerDisplayEntry>
    {
        public ulong ClientId;
        public FixedString32Bytes DisplayName;
        public TeamId Team;
        public bool IsHost;
        public bool IsReady;
        public bool IsCalibrated;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ClientId);
            serializer.SerializeValue(ref DisplayName);
            serializer.SerializeValue(ref Team);
            serializer.SerializeValue(ref IsHost);
            serializer.SerializeValue(ref IsReady);
            serializer.SerializeValue(ref IsCalibrated);
        }

        public bool Equals(PlayerDisplayEntry other)
        {
            return ClientId == other.ClientId
                && DisplayName.Equals(other.DisplayName)
                && Team == other.Team
                && IsHost == other.IsHost
                && IsReady == other.IsReady
                && IsCalibrated == other.IsCalibrated;
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/NetworkSession.cs',
      name: 'NetworkSession.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Holds current room identity, QR payload generation, connection status, and heartbeat monitoring timestamps.',
      content: `using System;
using AegisAR.Utilities;

namespace AegisAR.Networking
{
    public enum NetworkSessionRole
    {
        None,
        Host,
        Client
    }

    public enum ConnectionStatus
    {
        Idle,
        Hosting,
        Connecting,
        Connected,
        Reconnecting,
        Failed,
        Disconnected
    }

    /// <summary>
    /// Tracks active local multiplayer session credentials, endpoint data, and connection status.
    /// </summary>
    public sealed class NetworkSession
    {
        public NetworkSessionRole Role { get; set; } = NetworkSessionRole.None;
        public ConnectionStatus Status { get; private set; } = ConnectionStatus.Idle;
        public string HostIp { get; set; } = "127.0.0.1";
        public ushort Port { get; set; } = ${config.defaultPort};
        public string RoomCode { get; set; } = string.Empty;
        public string SessionToken { get; set; } = string.Empty;
        public string LastError { get; private set; } = string.Empty;
        public int ConnectedPlayerCount { get; set; }

        public event Action<ConnectionStatus, string> OnStatusChanged;

        public void SetStatus(ConnectionStatus status, string errorMessage = "")
        {
            Status = status;
            LastError = errorMessage ?? string.Empty;
            OnStatusChanged?.Invoke(status, LastError);
        }

        public QRConnectionPayload BuildQRPayload(int protocolVersion)
        {
            return new QRConnectionPayload
            {
                schema = "aegis-ar-lan/v1",
                protocolVersion = protocolVersion,
                hostIp = HostIp,
                port = Port,
                roomId = RoomCode,
                sessionToken = SessionToken
            };
        }

        public void Clear()
        {
            Role = NetworkSessionRole.None;
            RoomCode = string.Empty;
            SessionToken = string.Empty;
            ConnectedPlayerCount = 0;
            SetStatus(ConnectionStatus.Idle);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/HostDiscovery.cs',
      name: 'HostDiscovery.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Non-blocking UDP broadcast responder and listener for automatic LAN discovery on Wi-Fi routers (with graceful hotspot fallback).',
      content: `using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net;
using System.Net.Sockets;
using System.Text;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Networking
{
    public sealed class DiscoveredHost
    {
        public LanDiscoveryBeacon Beacon;
        public float LastSeenRealtime;
    }

    /// <summary>
    /// Broadcasts Host room metadata over local UDP and listens for hosts on the same subnet.
    /// Android mobile hotspots often block broadcast traffic; manual IP and QR scanning remain primary fallbacks.
    /// </summary>
    public sealed class HostDiscovery : MonoBehaviour
    {
        [SerializeField] private ushort discoveryPort = ${config.discoveryPort};
        [SerializeField] private float broadcastIntervalSeconds = 1.0f;
        [SerializeField] private float entryExpirySeconds = 4.0f;

        private UdpClient _broadcastClient;
        private UdpClient _listenClient;
        private bool _isBroadcasting;
        private bool _isListening;
        private float _nextBroadcastTime;
        private LanDiscoveryBeacon _activeBeacon;

        private readonly ConcurrentQueue<string> _incomingMessages = new ConcurrentQueue<string>();
        private readonly Dictionary<string, DiscoveredHost> _discoveredHosts = new Dictionary<string, DiscoveredHost>();

        public IReadOnlyDictionary<string, DiscoveredHost> DiscoveredHosts => _discoveredHosts;
        public event Action OnHostListChanged;

        public void StartBroadcasting(LanDiscoveryBeacon beacon, ushort port)
        {
            StopBroadcasting();
            discoveryPort = port;
            _activeBeacon = beacon;

            try
            {
                _broadcastClient = new UdpClient { EnableBroadcast = true };
                _isBroadcasting = true;
                _nextBroadcastTime = 0f;
                AegisLogger.Info(LogChannel.Network, $"LAN UDP broadcast started on port {discoveryPort}.");
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"UDP broadcast unavailable on this network ({ex.Message}). Use QR or manual IP.");
            }
        }

        public void StopBroadcasting()
        {
            _isBroadcasting = false;
            try
            {
                _broadcastClient?.Close();
                _broadcastClient?.Dispose();
            }
            catch { }
            _broadcastClient = null;
        }

        public void StartListening(ushort port)
        {
            StopListening();
            discoveryPort = port;
            _discoveredHosts.Clear();

            try
            {
                _listenClient = new UdpClient(new IPEndPoint(IPAddress.Any, discoveryPort))
                {
                    EnableBroadcast = true
                };
                _isListening = true;
                _listenClient.BeginReceive(OnReceiveCallback, null);
                AegisLogger.Info(LogChannel.Network, $"Listening for LAN hosts on UDP port {discoveryPort}.");
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"LAN listener could not bind port {discoveryPort} ({ex.Message}). Use QR or manual IP.");
            }
        }

        public void StopListening()
        {
            _isListening = false;
            try
            {
                _listenClient?.Close();
                _listenClient?.Dispose();
            }
            catch { }
            _listenClient = null;
        }

        private void OnReceiveCallback(IAsyncResult ar)
        {
            if (!_isListening || _listenClient == null) return;

            try
            {
                IPEndPoint sender = new IPEndPoint(IPAddress.Any, 0);
                byte[] data = _listenClient.EndReceive(ar, ref sender);
                string json = Encoding.UTF8.GetString(data);
                _incomingMessages.Enqueue(json);
            }
            catch (ObjectDisposedException)
            {
                return;
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"UDP discovery receive error: {ex.Message}");
            }

            if (_isListening && _listenClient != null)
            {
                try
                {
                    _listenClient.BeginReceive(OnReceiveCallback, null);
                }
                catch { }
            }
        }

        private void Update()
        {
            if (_isBroadcasting && _broadcastClient != null && _activeBeacon != null && Time.realtimeSinceStartup >= _nextBroadcastTime)
            {
                _nextBroadcastTime = Time.realtimeSinceStartup + broadcastIntervalSeconds;
                SendBeaconPacket();
            }

            bool dirty = false;
            while (_incomingMessages.TryDequeue(out string json))
            {
                if (TryProcessBeacon(json)) dirty = true;
            }

            if (_discoveredHosts.Count > 0)
            {
                List<string> staleKeys = null;
                float now = Time.realtimeSinceStartup;
                foreach (var kvp in _discoveredHosts)
                {
                    if (now - kvp.Value.LastSeenRealtime > entryExpirySeconds)
                    {
                        staleKeys ??= new List<string>();
                        staleKeys.Add(kvp.Key);
                    }
                }
                if (staleKeys != null)
                {
                    for (int i = 0; i < staleKeys.Count; i++)
                    {
                        _discoveredHosts.Remove(staleKeys[i]);
                    }
                    dirty = true;
                }
            }

            if (dirty)
            {
                OnHostListChanged?.Invoke();
            }
        }

        private void SendBeaconPacket()
        {
            try
            {
                string json = JsonUtility.ToJson(_activeBeacon);
                byte[] bytes = Encoding.UTF8.GetBytes(json);
                IPEndPoint endpoint = new IPEndPoint(IPAddress.Broadcast, discoveryPort);
                _broadcastClient.Send(bytes, bytes.Length, endpoint);
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"Broadcast send failed: {ex.Message}");
            }
        }

        private bool TryProcessBeacon(string json)
        {
            if (string.IsNullOrWhiteSpace(json) || json.Length > 512) return false;
            try
            {
                LanDiscoveryBeacon beacon = JsonUtility.FromJson<LanDiscoveryBeacon>(json);
                if (beacon == null || beacon.schema != "aegis-ar-lan/v1") return false;
                if (!NetworkUtils.IsPrivateLanIPv4(beacon.hostIp) || !NetworkUtils.IsValidPort(beacon.port)) return false;

                string key = $"{beacon.hostIp}:{beacon.port}:{beacon.roomId}";
                _discoveredHosts[key] = new DiscoveredHost
                {
                    Beacon = beacon,
                    LastSeenRealtime = Time.realtimeSinceStartup
                };
                return true;
            }
            catch
            {
                return false;
            }
        }

        private void OnDestroy()
        {
            StopBroadcasting();
            StopListening();
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/HostController.cs',
      name: 'HostController.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Configures UnityTransport listener, generates room credentials, enforces NGO connection approval, and manages local UDP discovery.',
      content: `using System.Text;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Host-side local session controller. Validates incoming clients using protocol version,
    /// room code, session token, max player count, and ARCore compatibility flag.
    /// </summary>
    public sealed class HostController : MonoBehaviour
    {
        [SerializeField] private HostDiscovery hostDiscovery;

        private GameConfig _config;
        private NetworkSession _session;
        private NetworkManager _networkManager;

        public void Initialize(GameConfig config, NetworkSession session, NetworkManager networkManager)
        {
            _config = config;
            _session = session;
            _networkManager = networkManager;
        }

        public bool StartLocalHost(string hostDisplayName)
        {
            if (_networkManager == null || _config == null)
            {
                AegisLogger.Error(LogChannel.Network, "HostController is not initialized.");
                return false;
            }

            if (_networkManager.IsListening)
            {
                AegisLogger.Warn(LogChannel.Network, "NetworkManager is already running.");
                return false;
            }

            string localIp = NetworkUtils.GetPrimaryLocalIPv4();
            string roomCode = NetworkUtils.GenerateRoomCode(6);
            string sessionToken = NetworkUtils.GenerateSessionToken(12);

            UnityTransport transport = _networkManager.GetComponent<UnityTransport>();
            if (transport == null)
            {
                AegisLogger.Error(LogChannel.Network, "UnityTransport component missing on NetworkManager.");
                return false;
            }

            transport.SetConnectionData(localIp, _config.DefaultPort, "0.0.0.0");

            _networkManager.NetworkConfig.ConnectionApproval = true;
            _networkManager.ConnectionApprovalCallback = HandleConnectionApproval;

            _session.Role = NetworkSessionRole.Host;
            _session.HostIp = localIp;
            _session.Port = _config.DefaultPort;
            _session.RoomCode = roomCode;
            _session.SessionToken = sessionToken;

            if (!_networkManager.StartHost())
            {
                _session.SetStatus(ConnectionStatus.Failed, "Failed to start local Host socket. Check Wi-Fi/Hotspot and port availability.");
                AegisLogger.Error(LogChannel.Network, "NetworkManager.StartHost() returned false.");
                return false;
            }

            _session.ConnectedPlayerCount = _networkManager.ConnectedClientsIds.Count;
            _session.SetStatus(ConnectionStatus.Hosting);

            if (hostDiscovery != null)
            {
                var beacon = new LanDiscoveryBeacon
                {
                    protocolVersion = _config.ProtocolVersion,
                    roomId = roomCode,
                    hostName = string.IsNullOrWhiteSpace(hostDisplayName) ? "Aegis Host" : hostDisplayName,
                    hostIp = localIp,
                    port = _config.DefaultPort,
                    currentPlayers = _session.ConnectedPlayerCount,
                    maxPlayers = _config.MaxPlayers
                };
                hostDiscovery.StartBroadcasting(beacon, _config.DiscoveryPort);
            }

            AegisLogger.Info(LogChannel.Network, $"Hosting LAN room {roomCode} at {localIp}:{_config.DefaultPort}");
            return true;
        }

        private void HandleConnectionApproval(
            NetworkManager.ConnectionApprovalRequest request,
            NetworkManager.ConnectionApprovalResponse response)
        {
            // Host always approves itself immediately.
            if (request.ClientNetworkId == _networkManager.LocalClientId)
            {
                response.Approved = true;
                response.CreatePlayerObject = true;
                response.Pending = false;
                return;
            }

            if (_networkManager.ConnectedClientsIds.Count >= _config.MaxPlayers)
            {
                response.Approved = false;
                response.Reason = "Room is full.";
                return;
            }

            if (request.Payload == null || request.Payload.Length == 0 || request.Payload.Length > 512)
            {
                response.Approved = false;
                response.Reason = "Missing or invalid connection credentials.";
                return;
            }

            string json = Encoding.UTF8.GetString(request.Payload);
            ConnectionApprovalPayload payload;
            try
            {
                payload = JsonUtility.FromJson<ConnectionApprovalPayload>(json);
            }
            catch
            {
                response.Approved = false;
                response.Reason = "Malformed handshake payload.";
                return;
            }

            if (payload == null || payload.protocolVersion != _config.ProtocolVersion)
            {
                response.Approved = false;
                response.Reason = "Game version mismatch with Host.";
                return;
            }

            if (payload.roomCode != _session.RoomCode)
            {
                response.Approved = false;
                response.Reason = "Wrong room code.";
                return;
            }

            if (!string.IsNullOrEmpty(_session.SessionToken) && !string.IsNullOrEmpty(payload.sessionToken)
                && payload.sessionToken != _session.SessionToken)
            {
                response.Approved = false;
                response.Reason = "Invalid session token.";
                return;
            }

            if (!payload.arSupported)
            {
                response.Approved = false;
                response.Reason = "Device reported unsupported ARCore tracking.";
                return;
            }

            response.Approved = true;
            response.CreatePlayerObject = true;
            response.Pending = false;
            AegisLogger.Info(LogChannel.Network, $"Approved client {request.ClientNetworkId} ({payload.playerDisplayName}).");
        }

        public void StopHost()
        {
            if (hostDiscovery != null)
            {
                hostDiscovery.StopBroadcasting();
            }
            if (_networkManager != null && _networkManager.IsHost)
            {
                _networkManager.Shutdown();
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/ClientController.cs',
      name: 'ClientController.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Connects to a local Host via validated QR payload, discovered LAN beacon, or manual IPv4 entry with timeout tracking.',
      content: `using System.Text;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Client-side local connection handler supporting QR payload, UDP discovery, and manual IP entry.
    /// </summary>
    public sealed class ClientController : MonoBehaviour
    {
        private GameConfig _config;
        private NetworkSession _session;
        private NetworkManager _networkManager;

        private bool _awaitingConnection;
        private float _connectDeadlineRealtime;

        public void Initialize(GameConfig config, NetworkSession session, NetworkManager networkManager)
        {
            _config = config;
            _session = session;
            _networkManager = networkManager;
        }

        public bool ConnectFromQRJson(string qrJson, string playerDisplayName, bool arSupported)
        {
            if (!QRConnectionPayload.TryParseAndValidate(
                qrJson,
                _config.ProtocolVersion,
                out QRConnectionPayload payload,
                out string error))
            {
                _session.SetStatus(ConnectionStatus.Failed, error);
                AegisLogger.Error(LogChannel.Network, $"QR join rejected: {error}");
                return false;
            }

            return ConnectToHost(payload.hostIp, (ushort)payload.port, payload.roomId, payload.sessionToken, playerDisplayName, arSupported);
        }

        public bool ConnectToHost(
            string hostIp,
            ushort port,
            string roomCode,
            string sessionToken,
            string playerDisplayName,
            bool arSupported)
        {
            if (_networkManager == null || _config == null)
            {
                AegisLogger.Error(LogChannel.Network, "ClientController not initialized.");
                return false;
            }

            string cleanIp = hostIp?.Trim() ?? string.Empty;
            if (!NetworkUtils.IsValidIPv4(cleanIp))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Enter a valid IPv4 address (e.g., 192.168.1.42).");
                return false;
            }

            if (!NetworkUtils.IsValidPort(port))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Port must be between 1024 and 65535.");
                return false;
            }

            if (string.IsNullOrWhiteSpace(roomCode))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Room code is required.");
                return false;
            }

            UnityTransport transport = _networkManager.GetComponent<UnityTransport>();
            if (transport == null)
            {
                _session.SetStatus(ConnectionStatus.Failed, "UnityTransport missing on NetworkManager.");
                return false;
            }

            transport.SetConnectionData(cleanIp, port);

            var payload = new ConnectionApprovalPayload
            {
                protocolVersion = _config.ProtocolVersion,
                roomCode = roomCode.Trim().ToUpperInvariant(),
                sessionToken = sessionToken ?? string.Empty,
                playerDisplayName = string.IsNullOrWhiteSpace(playerDisplayName) ? "Client" : playerDisplayName.Trim(),
                arSupported = arSupported
            };

            _networkManager.NetworkConfig.ConnectionApproval = true;
            _networkManager.NetworkConfig.ConnectionData = Encoding.UTF8.GetBytes(JsonUtility.ToJson(payload));

            _session.Role = NetworkSessionRole.Client;
            _session.HostIp = cleanIp;
            _session.Port = port;
            _session.RoomCode = payload.roomCode;
            _session.SessionToken = payload.sessionToken;
            _session.SetStatus(ConnectionStatus.Connecting);

            if (!_networkManager.StartClient())
            {
                _session.SetStatus(ConnectionStatus.Failed, "Could not start local client socket.");
                return false;
            }

            _awaitingConnection = true;
            _connectDeadlineRealtime = Time.realtimeSinceStartup + _config.ConnectionTimeoutSeconds;
            AegisLogger.Info(LogChannel.Network, $"Connecting to {cleanIp}:{port} (room {payload.roomCode})...");
            return true;
        }

        public void NotifyConnected()
        {
            _awaitingConnection = false;
            _session.SetStatus(ConnectionStatus.Connected);
        }

        public void CancelOrDisconnect()
        {
            _awaitingConnection = false;
            if (_networkManager != null && _networkManager.IsClient)
            {
                _networkManager.Shutdown();
            }
        }

        private void Update()
        {
            if (!_awaitingConnection) return;
            if (Time.realtimeSinceStartup >= _connectDeadlineRealtime)
            {
                _awaitingConnection = false;
                string msg = $"Connection timed out after {_config.ConnectionTimeoutSeconds:F0}s. Verify both devices share the same Wi-Fi or hotspot.";
                _session.SetStatus(ConnectionStatus.Failed, msg);
                AegisLogger.Error(LogChannel.Network, msg);
                if (_networkManager != null && _networkManager.IsListening)
                {
                    _networkManager.Shutdown();
                }
            }
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/NetworkManagerController.cs',
      name: 'NetworkManagerController.cs',
      category: 'Networking',
      phase: 1,
      language: 'csharp',
      summary: 'Wraps Unity Netcode NetworkManager lifecycle callbacks, disconnect reasons, heartbeat timeouts, and clean shutdown.',
      content: `using System;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Top-level facade over Unity Netcode's NetworkManager, HostController, and ClientController.
    /// Keeps connection lifecycle events decoupled from UI screens.
    /// </summary>
    public sealed class NetworkManagerController : MonoBehaviour
    {
        [SerializeField] private NetworkManager networkManager;
        [SerializeField] private HostController hostController;
        [SerializeField] private ClientController clientController;
        [SerializeField] private HostDiscovery hostDiscovery;

        public static NetworkManagerController Instance { get; private set; }
        public NetworkSession Session { get; } = new NetworkSession();
        public HostDiscovery Discovery => hostDiscovery;

        public event Action<ulong> OnClientConnected;
        public event Action<ulong, string> OnClientDisconnected;
        public event Action<int> OnPlayerCountChanged;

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

            if (networkManager == null)
            {
                networkManager = GetComponent<NetworkManager>();
            }
        }

        private void Start()
        {
            _config = GameManager.Instance != null
                ? GameManager.Instance.Config
                : ScriptableObject.CreateInstance<GameConfig>();

            hostController.Initialize(_config, Session, networkManager);
            clientController.Initialize(_config, Session, networkManager);

            networkManager.OnClientConnectedCallback += HandleClientConnected;
            networkManager.OnClientDisconnectCallback += HandleClientDisconnected;
        }

        private void OnDestroy()
        {
            if (networkManager != null)
            {
                networkManager.OnClientConnectedCallback -= HandleClientConnected;
                networkManager.OnClientDisconnectCallback -= HandleClientDisconnected;
            }
            if (Instance == this) Instance = null;
        }

        public bool StartHost(string displayName) => hostController.StartLocalHost(displayName);

        public bool JoinByManualIp(string ip, ushort port, string roomCode, string displayName, bool arSupported)
            => clientController.ConnectToHost(ip, port, roomCode, string.Empty, displayName, arSupported);

        public bool JoinByQR(string qrJson, string displayName, bool arSupported)
            => clientController.ConnectFromQRJson(qrJson, displayName, arSupported);

        public void DisconnectAndReset()
        {
            hostController.StopHost();
            clientController.CancelOrDisconnect();
            Session.Clear();
        }

        private void HandleClientConnected(ulong clientId)
        {
            Session.ConnectedPlayerCount = networkManager.ConnectedClientsIds.Count;
            if (networkManager.IsClient && !networkManager.IsHost && clientId == networkManager.LocalClientId)
            {
                clientController.NotifyConnected();
            }

            AegisLogger.Info(LogChannel.Network, $"Client connected: {clientId} (total: {Session.ConnectedPlayerCount})");
            OnClientConnected?.Invoke(clientId);
            OnPlayerCountChanged?.Invoke(Session.ConnectedPlayerCount);
        }

        private void HandleClientDisconnected(ulong clientId)
        {
            string reason = string.IsNullOrEmpty(networkManager.DisconnectReason)
                ? "Peer disconnected or connection lost."
                : networkManager.DisconnectReason;

            Session.ConnectedPlayerCount = networkManager.ConnectedClientsIds.Count;
            AegisLogger.Warn(LogChannel.Network, $"Client disconnected: {clientId} ({reason})");

            if (clientId == networkManager.LocalClientId && !networkManager.IsHost)
            {
                Session.SetStatus(ConnectionStatus.Disconnected, reason);
            }

            OnClientDisconnected?.Invoke(clientId, reason);
            OnPlayerCountChanged?.Invoke(Session.ConnectedPlayerCount);
        }
    }
}
`,
    },
    {
      path: 'Assets/Scripts/Networking/NetworkPlayerState.cs',
      name: 'NetworkPlayerState.cs',
      category: 'Networking',
      phase: 3,
      language: 'csharp',
      summary: 'Authoritative NetworkBehaviour holding team, health, ammo, kills, deaths, calibration status, and server-validated RPCs.',
      content: `using System;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Utilities;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Attached to NetworkPlayer.prefab (with NetworkObject).
    /// All authoritative gameplay variables are server-write only; clients submit intent RPCs.
    /// </summary>
    [RequireComponent(typeof(NetworkObject))]
    public sealed class NetworkPlayerState : NetworkBehaviour
    {
        public readonly NetworkVariable<FixedString32Bytes> DisplayName = new NetworkVariable<FixedString32Bytes>(
            new FixedString32Bytes("Player"), NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<TeamId> Team = new NetworkVariable<TeamId>(
            TeamId.None, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Health = new NetworkVariable<int>(
            100, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Ammo = new NetworkVariable<int>(
            20, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsReloading = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Kills = new NetworkVariable<int>(
            0, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<int> Deaths = new NetworkVariable<int>(
            0, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsAlive = new NetworkVariable<bool>(
            true, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsReady = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<bool> IsCalibrated = new NetworkVariable<bool>(
            false, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<PlayerLifecycleState> LifecycleState = new NetworkVariable<PlayerLifecycleState>(
            PlayerLifecycleState.Connected, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<TrackingQuality> RemoteTrackingQuality = new NetworkVariable<TrackingQuality>(
            TrackingQuality.Unavailable, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<Vector3> AuthoritativeSharedPosition = new NetworkVariable<Vector3>(
            Vector3.zero, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public readonly NetworkVariable<Quaternion> AuthoritativeSharedRotation = new NetworkVariable<Quaternion>(
            Quaternion.identity, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        // Server-side validation state
        private uint _lastPoseSequence;
        private double _lastShotServerTime = -10.0;
        private double _lastHeartbeatServerTime;
        private uint _lastProcessedShotId;
        private float _reloadEndServerTime;
        private bool _hasAcceptedPose;

        public GameStateMachine LocalFsm { get; } = new GameStateMachine();
        public event Action<SharedPosePacket> OnRemotePoseReceived;
        public event Action<ShotResultPacket> OnShotFeedbackReceived;

        public double LastHeartbeatServerTime => _lastHeartbeatServerTime;
        public bool HasAcceptedPose => _hasAcceptedPose;

        public override void OnNetworkSpawn()
        {
            base.OnNetworkSpawn();
            if (IsServer)
            {
                GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
                Health.Value = cfg != null ? cfg.PlayerMaxHealth : 100;
                Ammo.Value = cfg != null ? cfg.MagazineCapacity : 20;
                IsAlive.Value = true;
                LifecycleState.Value = PlayerLifecycleState.Lobby;
                _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;

                TeamManager teamManager = FindFirstObjectByType<TeamManager>();
                teamManager?.RegisterPlayer(this);
            }

            LifecycleState.OnValueChanged += (prev, next) =>
            {
                if (next == PlayerLifecycleState.Disconnected)
                {
                    LocalFsm.ForceResetToDisconnected();
                }
                else
                {
                    LocalFsm.TryTransitionTo(next, "Host state sync");
                }
            };
        }

        public override void OnNetworkDespawn()
        {
            if (IsServer)
            {
                TeamManager teamManager = FindFirstObjectByType<TeamManager>();
                teamManager?.UnregisterPlayer(this);
            }
            base.OnNetworkDespawn();
        }

        private void Update()
        {
            if (!IsServer) return;

            if (IsReloading.Value && Time.realtimeSinceStartup >= _reloadEndServerTime)
            {
                GameConfig cfg = GameManager.Instance.Config;
                Ammo.Value = cfg.MagazineCapacity;
                IsReloading.Value = false;
            }
        }

        private bool IsOwnerSender(RpcParams rpcParams)
        {
            return rpcParams.Receive.SenderClientId == OwnerClientId;
        }

        /// <summary>Client asks Host to toggle lobby ready status.</summary>
        [Rpc(SendTo.Server)]
        public void SetReadyServerRpc(bool ready, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            if (LifecycleState.Value != PlayerLifecycleState.Lobby && LifecycleState.Value != PlayerLifecycleState.Ready)
            {
                return;
            }

            IsReady.Value = ready;
            LifecycleState.Value = ready ? PlayerLifecycleState.Ready : PlayerLifecycleState.Lobby;
            FindFirstObjectByType<MatchManager>()?.EvaluateMatchStartReadiness();
        }

        /// <summary>Client reports whether shared marker calibration succeeded on its device.</summary>
        [Rpc(SendTo.Server)]
        public void SetCalibrationStatusServerRpc(bool calibrated, TrackingQuality quality, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            IsCalibrated.Value = calibrated;
            RemoteTrackingQuality.Value = quality;
            if (calibrated && (LifecycleState.Value == PlayerLifecycleState.Ready || LifecycleState.Value == PlayerLifecycleState.Lobby))
            {
                LifecycleState.Value = PlayerLifecycleState.Calibrating;
            }
            FindFirstObjectByType<MatchManager>()?.EvaluateMatchStartReadiness();
        }

        /// <summary>Periodic keep-alive ping to detect silent Android Wi-Fi drops.</summary>
        [Rpc(SendTo.Server, Delivery = RpcDelivery.Unreliable)]
        public void HeartbeatServerRpc(RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;
        }

        /// <summary>
        /// High-frequency unreliable pose report in shared marker coordinates (default 15 Hz).
        /// Host validates sequence monotonicity, finite floats, and impossible jump distances.
        /// </summary>
        [Rpc(SendTo.Server, Delivery = RpcDelivery.Unreliable)]
        public void SubmitSharedPoseServerRpc(SharedPosePacket packet, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            _lastHeartbeatServerTime = NetworkManager.ServerTime.Time;

            if (!SpatialMath.IsFinite(packet.Position) || !SpatialMath.IsFinite(packet.Rotation))
            {
                return;
            }

            if (_hasAcceptedPose && packet.SequenceNumber <= _lastPoseSequence)
            {
                return; // drop duplicate or out-of-order stale frame
            }

            GameConfig cfg = GameManager.Instance.Config;
            if (_hasAcceptedPose)
            {
                float jump = Vector3.Distance(AuthoritativeSharedPosition.Value, packet.Position);
                if (jump > cfg.MaxAllowedPoseJumpMeters && packet.Quality >= (byte)TrackingQuality.Good)
                {
                    AegisLogger.Warn(LogChannel.Spatial, $"Rejected pose jump ({jump:F2}m) from player {OwnerClientId}.");
                    return;
                }
            }

            _lastPoseSequence = packet.SequenceNumber;
            _hasAcceptedPose = true;

            AuthoritativeSharedPosition.Value = packet.Position;
            AuthoritativeSharedRotation.Value = RigidPose.NormalizeSafe(packet.Rotation);
            RemoteTrackingQuality.Value = (TrackingQuality)packet.Quality;

            packet.PlayerId = OwnerClientId;
            RelayPoseClientRpc(packet);
        }

        [Rpc(SendTo.NotServer, Delivery = RpcDelivery.Unreliable)]
        private void RelayPoseClientRpc(SharedPosePacket packet)
        {
            OnRemotePoseReceived?.Invoke(packet);
        }

        /// <summary>Client requests a reload. Host controls ammo and reload completion timer.</summary>
        [Rpc(SendTo.Server)]
        public void RequestReloadServerRpc(RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            if (!IsAlive.Value || IsReloading.Value) return;
            if (!GameStateMachine.IsAllowedToFire(LifecycleState.Value)) return;

            GameConfig cfg = GameManager.Instance.Config;
            if (Ammo.Value >= cfg.MagazineCapacity) return;

            IsReloading.Value = true;
            _reloadEndServerTime = Time.realtimeSinceStartup + cfg.ReloadDurationSeconds;
        }

        /// <summary>Client submits a shooting intent. Host validates every rule and resolves hit detection.</summary>
        [Rpc(SendTo.Server)]
        public void RequestShotServerRpc(ShotRequestPacket request, RpcParams rpcParams = default)
        {
            if (!IsOwnerSender(rpcParams)) return;
            GameConfig cfg = GameManager.Instance.Config;
            MatchManager matchManager = FindFirstObjectByType<MatchManager>();

            if (matchManager == null || matchManager.CurrentPhase.Value != MatchPhase.InProgress) return;
            if (!IsAlive.Value || !GameStateMachine.IsAllowedToFire(LifecycleState.Value)) return;
            if (IsReloading.Value || Ammo.Value <= 0) return;

            // Duplicate shot ID check
            if (request.ShotId != 0 && request.ShotId <= _lastProcessedShotId) return;

            // Server-enforced fire rate check
            double now = NetworkManager.ServerTime.Time;
            if (now - _lastShotServerTime < cfg.MinSecondsBetweenShots * 0.90)
            {
                return;
            }

            if (!SpatialMath.IsFinite(request.Origin) || !SpatialMath.IsFinite(request.Direction) || request.Direction.sqrMagnitude < 0.01f)
            {
                return;
            }

            // Validate origin is reasonably close to shooter's tracked shared pose
            float originDelta = Vector3.Distance(request.Origin, AuthoritativeSharedPosition.Value);
            if (_hasAcceptedPose && originDelta > cfg.MaxAllowedShotOriginDeltaMeters)
            {
                AegisLogger.Warn(LogChannel.Combat, $"Shot rejected: origin delta {originDelta:F2}m exceeds tolerance for player {OwnerClientId}.");
                return;
            }

            _lastShotServerTime = now;
            _lastProcessedShotId = request.ShotId;
            Ammo.Value = Mathf.Max(0, Ammo.Value - 1);

            HitDetection hitDetection = FindFirstObjectByType<HitDetection>();
            ShotResultPacket result = hitDetection != null
                ? hitDetection.ResolveShotOnHost(this, request, cfg)
                : new ShotResultPacket { ShotId = request.ShotId, ShooterId = OwnerClientId };

            BroadcastShotResultClientRpc(result);
        }

        [Rpc(SendTo.ClientsAndHost)]
        private void BroadcastShotResultClientRpc(ShotResultPacket result)
        {
            OnShotFeedbackReceived?.Invoke(result);
        }

        /// <summary>Server-only mutation helper used by DamageSystem.</summary>
        public void ApplyAuthoritativeDamage(int amount)
        {
            if (!IsServer || !IsAlive.Value) return;
            Health.Value = Mathf.Max(0, Health.Value - Mathf.Max(0, amount));
        }

        /// <summary>Server-only helper executed when RespawnManager revives the player.</summary>
        public void RestoreAfterRespawn(int maxHealth, int magCapacity)
        {
            if (!IsServer) return;
            Health.Value = maxHealth;
            Ammo.Value = magCapacity;
            IsReloading.Value = false;
            IsAlive.Value = true;
            LifecycleState.Value = PlayerLifecycleState.Playing;
        }
    }
}
`,
    },
  ];
}
