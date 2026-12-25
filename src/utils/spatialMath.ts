export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface RigidPose {
  position: Vec3;
  rotation: Quat;
}

export function normalizeQuat(q: Quat): Quat {
  const m = Math.hypot(q.x, q.y, q.z, q.w);
  if (m < 1e-8) return { x: 0, y: 0, z: 0, w: 1 };
  return { x: q.x / m, y: q.y / m, z: q.z / m, w: q.w / m };
}

/** Unity Y-X-Z Euler (degrees) to quaternion matching Quaternion.Euler(x, y, z) */
export function eulerDegToQuat(rx: number, ry: number, rz: number): Quat {
  const d = Math.PI / 180;
  const cx = Math.cos(rx * d * 0.5);
  const sx = Math.sin(rx * d * 0.5);
  const cy = Math.cos(ry * d * 0.5);
  const sy = Math.sin(ry * d * 0.5);
  const cz = Math.cos(rz * d * 0.5);
  const sz = Math.sin(rz * d * 0.5);

  // Unity order: Y * X * Z
  return normalizeQuat({
    x: cy * sx * cz + sy * cx * sz,
    y: sy * cx * cz - cy * sx * sz,
    z: cy * cx * sz - sy * sx * cz,
    w: cy * cx * cz + sy * sx * sz,
  });
}

export function quatToEulerDeg(q: Quat): Vec3 {
  const n = normalizeQuat(q);
  const sinX = 2 * (n.w * n.x - n.y * n.z);
  const rx = Math.abs(sinX) >= 1 ? Math.sign(sinX) * 90 : (Math.asin(sinX) * 180) / Math.PI;
  const ry = (Math.atan2(2 * (n.w * n.y + n.x * n.z), 1 - 2 * (n.x * n.x + n.y * n.y)) * 180) / Math.PI;
  const rz = (Math.atan2(2 * (n.w * n.z + n.x * n.y), 1 - 2 * (n.x * n.x + n.z * n.z)) * 180) / Math.PI;
  return { x: rx, y: ry, z: rz };
}

export function invQuat(q: Quat): Quat {
  const n = normalizeQuat(q);
  return { x: -n.x, y: -n.y, z: -n.z, w: n.w };
}

export function mulQuat(a: Quat, b: Quat): Quat {
  return normalizeQuat({
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  });
}

export function rotateVec(q: Quat, v: Vec3): Vec3 {
  const qv: Quat = { x: v.x, y: v.y, z: v.z, w: 0 };
  const r = mulQuat(mulQuat(q, qv), invQuat(q));
  return { x: r.x, y: r.y, z: r.z };
}

export function addVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function lenVec(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function normVec(v: Vec3): Vec3 {
  const m = lenVec(v);
  if (m < 1e-8) return { x: 0, y: 0, z: 1 };
  return { x: v.x / m, y: v.y / m, z: v.z / m };
}

export function invPose(p: RigidPose): RigidPose {
  const r = invQuat(p.rotation);
  const t = rotateVec(r, { x: -p.position.x, y: -p.position.y, z: -p.position.z });
  return { position: t, rotation: r };
}

export function mulPose(parent: RigidPose, child: RigidPose): RigidPose {
  return {
    position: addVec(parent.position, rotateVec(parent.rotation, child.position)),
    rotation: mulQuat(parent.rotation, child.rotation),
  };
}

export function computeWorldToShared(worldMarker: RigidPose, sharedMarker: RigidPose): RigidPose {
  return mulPose(sharedMarker, invPose(worldMarker));
}

export function rayIntersectsSphere(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  center: Vec3,
  radius: number,
): { hit: boolean; distance: number } {
  const d = normVec(dir);
  const oc = subVec(origin, center);
  const b = dotVec(oc, d);
  const c = dotVec(oc, oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return { hit: false, distance: maxDist };
  let t = -b - Math.sqrt(disc);
  if (t < 0) t = -b + Math.sqrt(disc);
  if (t >= 0 && t <= maxDist) return { hit: true, distance: t };
  return { hit: false, distance: maxDist };
}

export function rayIntersectsVerticalCapsule(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  bottom: Vec3,
  top: Vec3,
  radius: number,
): { hit: boolean; distance: number } {
  const d = normVec(dir);
  const axis = subVec(top, bottom);
  const aa = dotVec(axis, axis);
  if (aa < 1e-6) return rayIntersectsSphere(origin, d, maxDist, bottom, radius);

  const m = subVec(origin, bottom);
  const dd = dotVec(d, d);
  const da = dotVec(d, axis);
  const dm = dotVec(d, m);
  const am = dotVec(axis, m);
  const denom = dd * aa - da * da;

  let tRay = 0;
  let tAxis = 0;
  if (Math.abs(denom) > 1e-6) {
    tRay = Math.max(0, Math.min(maxDist, (da * am - aa * dm) / denom));
    tAxis = Math.max(0, Math.min(1, (da * tRay + am) / aa));
    const segPt = addVec(bottom, { x: axis.x * tAxis, y: axis.y * tAxis, z: axis.z * tAxis });
    tRay = Math.max(0, Math.min(maxDist, dotVec(subVec(segPt, origin), d)));
  } else {
    tAxis = Math.max(0, Math.min(1, am / aa));
    const segPt = addVec(bottom, { x: axis.x * tAxis, y: axis.y * tAxis, z: axis.z * tAxis });
    tRay = Math.max(0, Math.min(maxDist, dotVec(subVec(segPt, origin), d)));
  }

  const closestRay = addVec(origin, { x: d.x * tRay, y: d.y * tRay, z: d.z * tRay });
  const closestAxis = addVec(bottom, { x: axis.x * tAxis, y: axis.y * tAxis, z: axis.z * tAxis });
  const dist = lenVec(subVec(closestRay, closestAxis));
  return { hit: dist <= radius, distance: tRay };
}
