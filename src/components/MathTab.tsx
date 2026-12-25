import { useMemo, useState } from 'react';
import {
  computeWorldToShared,
  eulerDegToQuat,
  invPose,
  lenVec,
  mulPose,
  quatToEulerDeg,
  rayIntersectsSphere,
  rayIntersectsVerticalCapsule,
  rotateVec,
  subVec,
  type RigidPose,
} from '../utils/spatialMath';

interface PoseInputs {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

function toRigidPose(p: PoseInputs): RigidPose {
  return {
    position: { x: p.x, y: p.y, z: p.z },
    rotation: eulerDegToQuat(0, p.yaw, 0),
  };
}

function PoseInputGroup({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: PoseInputs;
  onChange: (next: PoseInputs) => void;
}) {
  return (
    <div className="rounded-md border border-[#1E2633] bg-[#0F141B] p-4 space-y-3">
      <div>
        <h3 className="text-xs font-semibold text-[#F0F6FC]">{title}</h3>
        <p className="text-[11px] text-[#7D8B9D]">{subtitle}</p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(['x', 'y', 'z', 'yaw'] as const).map((k) => (
          <label key={k} className="block space-y-1">
            <span className="text-[11px] font-mono text-[#8B9BB0]">{k === 'yaw' ? 'yaw°' : `${k} (m)`}</span>
            <input
              type="number"
              step={k === 'yaw' ? 5 : 0.2}
              value={value[k]}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) onChange({ ...value, [k]: n });
              }}
              className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-[#0B0F14] border border-[#232D3B] rounded text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function MathTab() {
  // Mathematical verification inputs — NOT fake AR tracking!
  const [phoneAMarker, setPhoneAMarker] = useState<PoseInputs>({ x: 0.2, y: 0, z: 1.5, yaw: 15 });
  const [phoneACam, setPhoneACam] = useState<PoseInputs>({ x: -0.4, y: 1.4, z: 0.0, yaw: 0 });
  const [phoneBMarker, setPhoneBMarker] = useState<PoseInputs>({ x: -0.5, y: 0, z: 2.2, yaw: -110 });
  const [phoneBCam, setPhoneBCam] = useState<PoseInputs>({ x: 1.2, y: 1.35, z: 1.6, yaw: 75 });

  const canonicalSharedMarker: RigidPose = {
    position: { x: 0, y: 0, z: 0 },
    rotation: eulerDegToQuat(0, 0, 0),
  };

  const results = useMemo(() => {
    const aWm = toRigidPose(phoneAMarker);
    const aWc = toRigidPose(phoneACam);
    const aW2S = computeWorldToShared(aWm, canonicalSharedMarker);
    const aShared = mulPose(aW2S, aWc);

    const bWm = toRigidPose(phoneBMarker);
    const bWc = toRigidPose(phoneBCam);
    const bW2S = computeWorldToShared(bWm, canonicalSharedMarker);
    const bShared = mulPose(bW2S, bWc);

    // Round-trip residual check for Phone A
    const aRecovered = mulPose(invPose(aW2S), aShared);
    const aResidualMeters = lenVec(subVec(aRecovered.position, aWc.position));

    // Distance between players in shared coordinates
    const separation = lenVec(subVec(bShared.position, aShared.position));

    // Test hitscan ray fired forward from Phone A toward Phone B hitbox
    const aForward = rotateVec(aShared.rotation, { x: 0, y: 0, z: 1 });
    const headCenter = { x: bShared.position.x, y: bShared.position.y + 0.04, z: bShared.position.z };
    const bodyBottom = { x: bShared.position.x, y: bShared.position.y - 1.25, z: bShared.position.z };
    const bodyTop = { x: bShared.position.x, y: bShared.position.y - 0.15, z: bShared.position.z };

    const headCheck = rayIntersectsSphere(aShared.position, aForward, 40, headCenter, 0.16);
    const bodyCheck = rayIntersectsVerticalCapsule(aShared.position, aForward, 40, bodyBottom, bodyTop, 0.28);

    return {
      aShared,
      bShared,
      aEuler: quatToEulerDeg(aShared.rotation),
      bEuler: quatToEulerDeg(bShared.rotation),
      aResidualMeters,
      separation,
      aForward,
      headCheck,
      bodyCheck,
      bForward: rotateVec(bShared.rotation, { x: 0, y: 0, z: 1 }),
    };
  }, [phoneAMarker, phoneACam, phoneBMarker, phoneBCam]);

  // Top-down XZ SVG projection mapping meters -> pixels
  const scale = 68;
  const cx = 220;
  const cy = 220;
  const mapX = (x: number) => cx + x * scale;
  const mapZ = (z: number) => cy - z * scale;

  const ax = mapX(results.aShared.position.x);
  const az = mapZ(results.aShared.position.z);
  const bx = mapX(results.bShared.position.x);
  const bz = mapZ(results.bShared.position.z);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E2633] pb-5">
        <h1 className="text-2xl font-semibold text-[#F0F6FC]">Coordinate Transform &amp; Hitbox Math Verifier</h1>
        <p className="text-sm text-[#8B9BB0] mt-1">
          Pure mathematical unit verifier executing the exact SE(3) quaternion equations from <span className="font-mono text-[#E6EDF3]">SpatialMath.cs</span>.
          Enter two independent ARCore local poses to confirm both map cleanly into the shared marker frame. This is a formula verifier, not AR tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Inputs */}
        <div className="xl:col-span-6 space-y-4">
          <PoseInputGroup
            title="Phone A — T_world_marker"
            subtitle="Where Phone A's ARCore sees the physical marker"
            value={phoneAMarker}
            onChange={setPhoneAMarker}
          />
          <PoseInputGroup
            title="Phone A — T_world_camera"
            subtitle="Phone A's local camera pose in its own AR world"
            value={phoneACam}
            onChange={setPhoneACam}
          />
          <PoseInputGroup
            title="Phone B — T_world_marker"
            subtitle="Where Phone B's ARCore sees the same marker (different local origin)"
            value={phoneBMarker}
            onChange={setPhoneBMarker}
          />
          <PoseInputGroup
            title="Phone B — T_world_camera"
            subtitle="Phone B's local camera pose in its own AR world"
            value={phoneBCam}
            onChange={setPhoneBCam}
          />
        </div>

        {/* Outputs & Top-Down Shared Frame Plot */}
        <div className="xl:col-span-6 space-y-5">
          <div className="rounded-md border border-[#1E2633] bg-[#0F141B] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F0F6FC]">Shared Marker Frame (XZ Top-Down Plot)</span>
              <span className="font-mono text-[#7D8B9D]">1 grid cell = 1.0 m</span>
            </div>
            <div className="flex justify-center bg-[#0B0F14] border border-[#1E2633] rounded-md p-2 overflow-hidden">
              <svg viewBox="0 0 440 440" className="w-full max-w-[420px] h-auto" role="img" aria-label="Shared XZ coordinate frame plot">
                {/* 1m Grid lines */}
                {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
                  <g key={i}>
                    <line x1={cx + i * scale} y1={0} x2={cx + i * scale} y2={440} stroke={i === 0 ? '#2B3648' : '#161D28'} strokeWidth={i === 0 ? 1.5 : 1} />
                    <line x1={0} y1={cy - i * scale} x2={440} y2={cy - i * scale} stroke={i === 0 ? '#2B3648' : '#161D28'} strokeWidth={i === 0 ? 1.5 : 1} />
                  </g>
                ))}

                {/* Marker at origin (0,0) */}
                <rect x={cx - 10} y={cy - 10} width={20} height={20} fill="#1E293B" stroke="#E0B354" strokeWidth={2} />
                <text x={cx + 14} y={cy + 4} fill="#E0B354" fontSize="11" fontFamily="JetBrains Mono, monospace">Marker (0,0)</text>

                {/* Phone A ray preview */}
                <line
                  x1={ax}
                  y1={az}
                  x2={ax + results.aForward.x * 260}
                  y2={az - results.aForward.z * 260}
                  stroke="#E56B6F"
                  strokeWidth={1.2}
                  strokeDasharray="4 4"
                  opacity={0.75}
                />

                {/* Phone A point */}
                <circle cx={ax} cy={az} r={7} fill="#E56B6F" />
                <text x={ax + 11} y={az - 8} fill="#F29B9E" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  Team Red ({results.aShared.position.x.toFixed(2)}, {results.aShared.position.z.toFixed(2)})
                </text>

                {/* Phone B forward tick */}
                <line
                  x1={bx}
                  y1={bz}
                  x2={bx + results.bForward.x * 36}
                  y2={bz - results.bForward.z * 36}
                  stroke="#4C9AFF"
                  strokeWidth={2}
                />

                {/* Phone B point */}
                <circle cx={bx} cy={bz} r={7} fill="#4C9AFF" />
                <text x={bx + 11} y={bz + 14} fill="#8EC0FF" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  Team Blue ({results.bShared.position.x.toFixed(2)}, {results.bShared.position.z.toFixed(2)})
                </text>
              </svg>
            </div>
          </div>

          {/* Numeric Readout Table */}
          <div className="rounded-md border border-[#1E2633] bg-[#0F141B] overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <tbody className="divide-y divide-[#18202C]">
                <tr>
                  <td className="py-2.5 px-4 text-[#8B9BB0]">Phone A Shared Pose</td>
                  <td className="py-2.5 px-4 font-mono text-[#E6EDF3] text-right tabular-nums">
                    ({results.aShared.position.x.toFixed(3)}, {results.aShared.position.y.toFixed(3)}, {results.aShared.position.z.toFixed(3)}) m · {results.aEuler.y.toFixed(1)}°
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#8B9BB0]">Phone B Shared Pose</td>
                  <td className="py-2.5 px-4 font-mono text-[#E6EDF3] text-right tabular-nums">
                    ({results.bShared.position.x.toFixed(3)}, {results.bShared.position.y.toFixed(3)}, {results.bShared.position.z.toFixed(3)}) m · {results.bEuler.y.toFixed(1)}°
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#8B9BB0]">Shared Separation Distance</td>
                  <td className="py-2.5 px-4 font-mono text-[#8EC0FF] text-right tabular-nums">
                    {results.separation.toFixed(3)} m
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#8B9BB0]">Round-Trip Inverse Error</td>
                  <td className="py-2.5 px-4 font-mono text-[#4FB477] text-right tabular-nums">
                    {results.aResidualMeters.toExponential(2)} m
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#8B9BB0]">Ray-vs-Hitbox (Red → Blue)</td>
                  <td className="py-2.5 px-4 font-mono text-right tabular-nums">
                    {results.headCheck.hit ? (
                      <span className="text-[#E56B6F]">Head hit @ {results.headCheck.distance.toFixed(2)} m</span>
                    ) : results.bodyCheck.hit ? (
                      <span className="text-[#E0B354]">Body hit @ {results.bodyCheck.distance.toFixed(2)} m</span>
                    ) : (
                      <span className="text-[#7D8B9D]">Miss (adjust yaw/position)</span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
