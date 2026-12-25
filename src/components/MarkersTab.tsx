import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { downloadTextFile } from '../utils/exportZip';

interface MarkersTabProps {
  defaultPort: number;
  markerPhysicalWidthMeters: number;
}

function drawHighFeatureARMarker(canvas: HTMLCanvasElement, seed: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  // Crisp matte-white quiet margin
  ctx.fillStyle = '#F7F7F5';
  ctx.fillRect(0, 0, w, h);

  // Outer registration border with asymmetric corner notches for unambiguous orientation
  const pad = Math.round(w * 0.055);
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = Math.round(w * 0.022);
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  // Deterministic PRNG (Mulberry32)
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Asymmetric landmark triangles in 3 corners + solid circle in 4th so ARCore locks yaw cleanly
  const inner = pad + Math.round(w * 0.045);
  const corner = Math.round(w * 0.14);

  ctx.fillStyle = '#11161D';
  // Top-left: double triangle
  ctx.beginPath();
  ctx.moveTo(inner, inner);
  ctx.lineTo(inner + corner, inner);
  ctx.lineTo(inner, inner + corner);
  ctx.closePath();
  ctx.fill();

  // Top-right: notched polygon
  ctx.beginPath();
  ctx.moveTo(w - inner - corner, inner);
  ctx.lineTo(w - inner, inner);
  ctx.lineTo(w - inner, inner + corner);
  ctx.lineTo(w - inner - corner * 0.45, inner + corner * 0.45);
  ctx.closePath();
  ctx.fill();

  // Bottom-left: L-bracket
  ctx.fillRect(inner, h - inner - corner, corner * 0.32, corner);
  ctx.fillRect(inner, h - inner - corner * 0.32, corner, corner * 0.32);

  // Bottom-right: concentric ring + dot
  const cx = w - inner - corner * 0.48;
  const cy = h - inner - corner * 0.48;
  ctx.beginPath();
  ctx.arc(cx, cy, corner * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F7F7F5';
  ctx.beginPath();
  ctx.arc(cx, cy, corner * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11161D';
  ctx.beginPath();
  ctx.arc(cx, cy, corner * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Rich non-repeating high-contrast multi-scale interior polygons (avoids periodic grid ambiguity)
  const regionLeft = pad + w * 0.09;
  const regionTop = pad + h * 0.09;
  const regionSize = w - (pad + w * 0.09) * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(regionLeft, regionTop, regionSize, regionSize);
  ctx.clip();

  // Layered angular shards & triangles across varied scales
  const palettes = ['#10141A', '#242C37', '#0A0D12', '#F7F7F5'];
  for (let i = 0; i < 68; i++) {
    const px = regionLeft + rand() * regionSize;
    const py = regionTop + rand() * regionSize;
    const r = (0.04 + rand() * 0.12) * regionSize;
    const sides = i % 3 === 0 ? 3 : 4;
    const rot = rand() * Math.PI * 2;

    ctx.fillStyle = i % 4 === 3 ? '#F7F7F5' : palettes[i % 3];
    ctx.beginPath();
    for (let k = 0; k < sides; k++) {
      const a = rot + (k * Math.PI * 2) / sides + (rand() - 0.5) * 0.45;
      const rad = r * (0.65 + rand() * 0.5);
      const x = px + Math.cos(a) * rad;
      const y = py + Math.sin(a) * rad;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Sharp fine diagonal feature lines for high Harris/FAST corner density
  ctx.strokeStyle = '#F7F7F5';
  ctx.lineWidth = Math.max(2, Math.round(w * 0.008));
  for (let i = 0; i < 20; i++) {
    const x1 = regionLeft + rand() * regionSize;
    const y1 = regionTop + rand() * regionSize;
    const len = (0.1 + rand() * 0.28) * regionSize;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Crisp asymmetric central diamond anchor
  ctx.translate(w / 2, h / 2);
  ctx.rotate(0.28);
  const d = w * 0.13;
  ctx.fillStyle = '#F7F7F5';
  ctx.fillRect(-d, -d, d * 2, d * 2);
  ctx.fillStyle = '#10141A';
  ctx.fillRect(-d * 0.72, -d * 0.72, d * 1.44, d * 1.44);
  ctx.fillStyle = '#F7F7F5';
  ctx.beginPath();
  ctx.moveTo(-d * 0.42, -d * 0.42);
  ctx.lineTo(d * 0.42, -d * 0.12);
  ctx.lineTo(-d * 0.15, d * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle North indicator printed outside feature region
  ctx.fillStyle = '#11161D';
  ctx.font = `600 ${Math.round(w * 0.026)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('TOP / +Z ARENA REFERENCE — AEGIS AR', w / 2, pad * 0.65);
}

function isPrivateLanIPv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  if (nums[0] === 10) return true;
  if (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) return true;
  if (nums[0] === 192 && nums[1] === 168) return true;
  if (nums[0] === 169 && nums[1] === 254) return true;
  return false;
}

export function MarkersTab({ defaultPort, markerPhysicalWidthMeters }: MarkersTabProps) {
  const markerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [markerSeed, setMarkerSeed] = useState(202612);

  // Separate LAN QR Connection Payload state
  const [hostIp, setHostIp] = useState('192.168.1.42');
  const [port, setPort] = useState(defaultPort);
  const [roomId, setRoomId] = useState('AEG7K2');
  const [sessionToken, setSessionToken] = useState('k9P2mX7vL4qR8nW1');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrTestInput, setQrTestInput] = useState('');
  const [copiedPayload, setCopiedPayload] = useState(false);

  useEffect(() => {
    if (markerCanvasRef.current) {
      drawHighFeatureARMarker(markerCanvasRef.current, markerSeed);
    }
  }, [markerSeed]);

  const payloadObject = useMemo(
    () => ({
      schema: 'aegis-ar-lan/v1',
      protocolVersion: 1,
      hostIp: hostIp.trim(),
      port: Number(port),
      roomId: roomId.trim().toUpperCase(),
      sessionToken: sessionToken.trim(),
    }),
    [hostIp, port, roomId, sessionToken],
  );

  const payloadJson = useMemo(() => JSON.stringify(payloadObject), [payloadObject]);

  const validatePayload = (jsonStr: string): { valid: boolean; error?: string } => {
    if (!jsonStr.trim() || jsonStr.length > 512) {
      return { valid: false, error: 'Payload is empty or exceeds 512 bytes.' };
    }
    try {
      const p = JSON.parse(jsonStr);
      if (p.schema !== 'aegis-ar-lan/v1') return { valid: false, error: 'Schema must equal "aegis-ar-lan/v1".' };
      if (p.protocolVersion !== 1) return { valid: false, error: 'Protocol version mismatch (expected 1).' };
      if (!isPrivateLanIPv4(String(p.hostIp ?? ''))) return { valid: false, error: 'Host IP must be a private RFC1918 LAN IPv4 address.' };
      if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) return { valid: false, error: 'Port must be an integer between 1024 and 65535.' };
      if (typeof p.roomId !== 'string' || p.roomId.length < 4 || p.roomId.length > 12) return { valid: false, error: 'roomId must be 4–12 characters.' };
      if (typeof p.sessionToken !== 'string' || p.sessionToken.length < 8 || p.sessionToken.length > 64) return { valid: false, error: 'sessionToken must be 8–64 characters.' };
      return { valid: true };
    } catch {
      return { valid: false, error: 'Malformed JSON syntax.' };
    }
  };

  const liveValidation = useMemo(() => validatePayload(payloadJson), [payloadJson]);
  const testValidation = useMemo(
    () => (qrTestInput.trim() ? validatePayload(qrTestInput) : null),
    [qrTestInput],
  );

  useEffect(() => {
    if (!liveValidation.valid) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(payloadJson, {
      width: 320,
      margin: 2,
      color: { dark: '#0B0F14', light: '#F7F7F5' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [payloadJson, liveValidation.valid]);

  const handleDownloadMarker = () => {
    const canvas = markerCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `AegisArenaMarker_${Math.round(markerPhysicalWidthMeters * 100)}cm.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = `AegisLAN_Room_${roomId.toUpperCase()}.png`;
    link.href = qrDataUrl;
    link.click();
  };

  const regenerateRoomCreds = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const tokenChars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let r = '';
    let t = '';
    const arr = new Uint8Array(22);
    crypto.getRandomValues(arr);
    for (let i = 0; i < 6; i++) r += chars[arr[i] % chars.length];
    for (let i = 6; i < 22; i++) t += tokenChars[arr[i] % tokenChars.length];
    setRoomId(r);
    setSessionToken(t);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E2633] pb-5">
        <h1 className="text-2xl font-semibold text-[#F0F6FC]">AR Marker Studio &amp; LAN QR Payload</h1>
        <p className="text-sm text-[#8B9BB0] mt-1">
          These are two intentionally separate systems: the high-feature geometric image anchors ARCore shared coordinates, while the QR code carries validated local network join details.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
        {/* 1. ARCore Reference Image Marker */}
        <section className="rounded-md border border-[#1E2633] bg-[#0F141B] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F0F6FC]">1. Physical ARCore Image Marker</h2>
              <p className="text-xs text-[#8B9BB0] mt-1">
                Non-QR, asymmetric natural-feature pattern sized for <span className="font-mono text-[#E6EDF3]">{(markerPhysicalWidthMeters * 100).toFixed(0)} cm</span> printed width.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMarkerSeed((s) => s + 17)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Variant
              </button>
              <button
                onClick={handleDownloadMarker}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#2F81F7] text-white hover:bg-[#3B8BFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
            </div>
          </div>

          <div className="bg-[#0B0F14] border border-[#1E2633] rounded-md p-4 flex justify-center">
            <canvas
              ref={markerCanvasRef}
              width={1024}
              height={1024}
              className="w-full max-w-[380px] aspect-square rounded-sm border border-[#2B3648]"
            />
          </div>

          <div className="space-y-2 text-xs text-[#9AA8B8] border-t border-[#1E2633] pt-4">
            <p><span className="text-[#E6EDF3] font-medium">Reference Name:</span> <span className="font-mono">AegisArenaMarker</span></p>
            <p><span className="text-[#E6EDF3] font-medium">Print Instructions:</span> Print matte (avoid glossy lamination glare) at exactly {(markerPhysicalWidthMeters * 100).toFixed(0)} cm × {(markerPhysicalWidthMeters * 100).toFixed(0)} cm, tape flat on a well-lit table or floor.</p>
            <p><span className="text-[#E6EDF3] font-medium">Unity Library Check:</span> Enable &ldquo;Specify Size&rdquo; in <span className="font-mono">AegisMarkerLibrary.asset</span> and verify the physical ruler measurement matches <span className="font-mono">GameConfig.MarkerPhysicalWidthMeters</span>.</p>
          </div>
        </section>

        {/* 2. Separate LAN Connection QR Code */}
        <section className="rounded-md border border-[#1E2633] bg-[#0F141B] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F0F6FC]">2. LAN Room Connection QR Code</h2>
              <p className="text-xs text-[#8B9BB0] mt-1">
                Matches <span className="font-mono text-[#E6EDF3]">QRConnectionPayload.cs</span> validation rules (never used for AR tracking).
              </p>
            </div>
            <button
              onClick={regenerateRoomCreds}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              New Token
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#9AA8B8]">Host Private IPv4</span>
              <input
                type="text"
                value={hostIp}
                onChange={(e) => setHostIp(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#9AA8B8]">UDP Port</span>
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#9AA8B8]">Room Code</span>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#9AA8B8]">Session Token</span>
              <input
                type="text"
                value={sessionToken}
                onChange={(e) => setSessionToken(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#2F81F7]"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#0B0F14] border border-[#1E2633] rounded-md p-4">
            <div className="w-[160px] h-[160px] shrink-0 flex items-center justify-center bg-[#131922] border border-[#232D3B] rounded-sm overflow-hidden">
              {liveValidation.valid && qrDataUrl ? (
                <img src={qrDataUrl} alt="LAN Room Connection QR Code" className="w-full h-full object-contain" />
              ) : (
                <p className="text-[11px] text-[#E56B6F] text-center px-3">
                  {liveValidation.error || 'Invalid payload'}
                </p>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-3 w-full">
              <p className={`text-xs font-medium ${liveValidation.valid ? 'text-[#4FB477]' : 'text-[#E56B6F]'}`}>
                {liveValidation.valid ? 'Payload valid — safe for ClientController.ConnectFromQRJson()' : liveValidation.error}
              </p>
              <pre className="p-2.5 rounded bg-[#0F141B] border border-[#1E2633] font-mono text-[11px] text-[#9AA8B8] break-all whitespace-pre-wrap">
                {payloadJson}
              </pre>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(payloadJson);
                    setCopiedPayload(true);
                    setTimeout(() => setCopiedPayload(false), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedPayload ? <Check className="w-3.5 h-3.5 text-[#4FB477]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPayload ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  onClick={handleDownloadQR}
                  disabled={!liveValidation.valid}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save QR PNG
                </button>
                <button
                  onClick={() => downloadTextFile(`room_${roomId}.json`, payloadJson, 'application/json')}
                  disabled={!liveValidation.valid}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3648] text-[#C5D1DF] hover:bg-[#151C26] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save JSON
                </button>
              </div>
            </div>
          </div>

          {/* Validator Test Box */}
          <div className="space-y-2 border-t border-[#1E2633] pt-4">
            <label className="block text-xs font-medium text-[#C5D1DF]">
              Test Untrusted QR Payload Against Security Validator
            </label>
            <textarea
              rows={2}
              value={qrTestInput}
              onChange={(e) => setQrTestInput(e.target.value)}
              placeholder='Paste JSON (e.g. {"schema":"aegis-ar-lan/v1","protocolVersion":1,"hostIp":"8.8.8.8","port":7777,"roomId":"TEST12","sessionToken":"12345678"})'
              className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F14] border border-[#232D3B] rounded-md text-[#E6EDF3] placeholder:text-[#5C697B] focus:outline-none focus:border-[#2F81F7]"
            />
            {testValidation && (
              <p className={`text-xs ${testValidation.valid ? 'text-[#4FB477]' : 'text-[#E56B6F]'}`}>
                {testValidation.valid
                  ? 'ACCEPTED: Matches schema, protocol v1, private RFC1918 IP, valid port, and token constraints.'
                  : `REJECTED: ${testValidation.error}`}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
