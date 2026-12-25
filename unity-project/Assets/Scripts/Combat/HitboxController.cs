using UnityEngine;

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
