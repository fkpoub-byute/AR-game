# Aegis AR — Architecture & Troubleshooting Reference

## Shared Coordinate Pipeline
1. Each smartphone independently estimates the physical marker pose in its own ARCore world frame: `T_world_marker`.
2. We define the canonical shared marker pose as `T_shared_marker` (default origin `(0,0,0)`, identity rotation).
3. Calibration computes:
   `T_world_to_shared = T_shared_marker * inverse(T_world_marker)`
4. Each frame transmitted at 15 Hz:
   `T_shared_camera = T_world_to_shared * T_world_camera`
5. When rendering the opponent:
   `T_world_opponent = inverse(T_world_to_shared) * T_shared_opponent`

## Host-Authoritative Security Rules
- Client NEVER sends: health, damage, kill count, death count, ammo, team ID, or match time.
- Host validates: connection approval (protocol version, room code, session token, max players, AR support), finite floats, monotonic pose sequences, max pose jump distance, fire rate cooldown, ammo count, duplicate shot IDs, shot origin delta vs tracked pose, alive status, and friendly fire check.

## Common Android Troubleshooting
- **Camera preview stays black**: Confirm OpenGLES3 is selected (Vulkan disabled) and `com.google.ar.core` metadata is present.
- **Hotspot client cannot discover host**: Android hotspots frequently drop UDP broadcasts. Enter Host IPv4 manually or scan/paste the room QR payload.
- **Opponent floats offset from real player**: Confirm both phones measured the exact same physical width of the printed marker in meters (`Specify Size`) and both completed calibration on a flat well-lit surface.
- **High jitter**: Increase `DriftCorrectionAlpha` slightly only if drift pops occur, or verify lighting eliminates motion blur.
