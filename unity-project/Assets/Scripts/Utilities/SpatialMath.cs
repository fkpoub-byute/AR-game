using UnityEngine;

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
