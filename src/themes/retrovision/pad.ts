// Steam's raw controller state (SteamClient.Input.RegisterForControllerStateChanges, wired in index.tsx). The home's
// buttons come through Steam's focus system (Home.tsx); this is only for the right stick (turning a tape over, nudging
// the camera) and for B while the cable page has the screen and Steam's focus.
export const BIT = { rt: 0, lt: 1, rb: 2, lb: 3, y: 4, b: 5, x: 6, a: 7, up: 8, right: 9, left: 10, down: 11, view: 12, start: 14 } as const;

export const pad = { lx: 0, ly: 0, rx: 0, ry: 0, lpx: 0, lpy: 0, rpx: 0, rpy: 0, bits: 0, t: 0 };
const s16 = (v: unknown) => Math.max(-1, Math.min(1, Number(v ?? 0) / 32767));

export function pushPad(changes: any) {
  const rows: any[] = Array.isArray(changes) ? changes : [changes];
  for (const row of rows) {
    if (!row) continue;
    pad.lx = s16(row.sLeftStickX);
    pad.ly = s16(row.sLeftStickY);
    pad.rx = s16(row.sRightStickX);
    pad.ry = s16(row.sRightStickY);
    pad.lpx = s16(row.sLeftPadX);
    pad.lpy = s16(row.sLeftPadY);
    pad.rpx = s16(row.sRightPadX);
    pad.rpy = s16(row.sRightPadY);
    pad.bits = Number(row.ulButtons ?? 0);
    pad.t = performance.now();
  }
}

export const padDown = (b: keyof typeof BIT) => Math.floor(pad.bits / 2 ** BIT[b]) % 2 === 1;
export const dz = (v: number, d = 0.14) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

/** a trackpad is touched when Steam reports a finger bit or a position off dead centre */
const TOUCH_BIT = { left: 19, right: 20 };
export function padTouch(side: "left" | "right"): [number, number] | null {
  const x = side === "left" ? pad.lpx : pad.rpx;
  const y = side === "left" ? pad.lpy : pad.rpy;
  const bitOn = Math.floor(pad.bits / 2 ** TOUCH_BIT[side]) % 2 === 1;
  return bitOn || x !== 0 || y !== 0 ? [x, y] : null;
}
