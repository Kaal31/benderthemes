// A background being drawn: the picture is revealed under strokes that are drawn one after another, each one growing
// along its length like a pencil line (SVG mask paths with an animated dash). First the pencil sketch, hatched in
// from left to right; then the colour, washed in with a few broad brush strokes. Drawn at half size and scaled up:
// it's pencil and wash, the softness is welcome, and it halves the work while it animates (~1.6 s, then it's still).
import { CSSProperties } from "react";

const HATCH = 18; // pencil strokes
const WASH = 6; // brush strokes for the colour
export const HATCH_T = { start: 0.32, step: 0.055, dur: 0.3 };
export const WASH_T = { start: 0.95, step: 0.09, dur: 0.42 };

function rng(seed: number) {
  let r = (seed % 233280) + 1;
  return () => (r = (r * 9301 + 49297) % 233280) / 233280;
}

/** diagonal hatching across the sheet, alternating direction like a hand going back and forth */
function hatch(W: number, H: number, seed: number): string[] {
  const rnd = rng(seed);
  const lean = H * 0.55;
  const span = W + lean + 80;
  const out: string[] = [];
  for (let i = 0; i < HATCH; i++) {
    const x = -40 + (i + 0.5) * (span / HATCH) + (rnd() - 0.5) * 14;
    const top: [number, number] = [x, -30];
    const bot: [number, number] = [x - lean, H + 30];
    const [a, b] = i % 2 ? [bot, top] : [top, bot];
    const bow = (rnd() - 0.5) * 60;
    const mx = (a[0] + b[0]) / 2 + bow;
    const my = (a[1] + b[1]) / 2;
    out.push(`M${a[0].toFixed(0)} ${a[1]} Q${mx.toFixed(0)} ${my.toFixed(0)} ${b[0].toFixed(0)} ${b[1]}`);
  }
  return out;
}

/** broad, slightly wavy horizontal brush strokes, top to bottom */
function wash(W: number, H: number, seed: number): string[] {
  const rnd = rng(seed + 77);
  const out: string[] = [];
  for (let i = 0; i < WASH; i++) {
    const y = (i + 0.5) * (H / WASH) + (rnd() - 0.5) * 10;
    const ltr = i % 2 === 0;
    const x0 = ltr ? -60 : W + 60;
    const x1 = ltr ? W + 60 : -60;
    const c1 = y + (rnd() - 0.5) * 50;
    const c2 = y + (rnd() - 0.5) * 50;
    out.push(`M${x0} ${y.toFixed(0)} C${(x0 + (x1 - x0) * 0.33).toFixed(0)} ${c1.toFixed(0)} ${(x0 + (x1 - x0) * 0.66).toFixed(0)} ${c2.toFixed(0)} ${x1} ${y.toFixed(0)}`);
  }
  return out;
}

/** where a picture sits on the sheet: background-size cover, positioned center 30% (as the printed art is) */
function cover(W: number, H: number, ar: number) {
  const iw = 1000;
  const ih = 1000 * ar;
  const s = Math.max(W / iw, H / ih);
  const dw = iw * s;
  const dh = ih * s;
  return { x: (W - dw) * 0.5, y: (H - dh) * 0.3, w: dw, h: dh };
}

export function DrawnArt({ id, W, H, sketch, art, ar, seed }: { id: string; W: number; H: number; sketch: string | null | undefined; art: string; ar: number; seed: number }) {
  const r = cover(W, H, ar || 0.5);
  const hs = hatch(W, H, seed);
  const ws = wash(W, H, seed);
  const half: CSSProperties = { width: W / 2, height: H / 2 };
  const pen = (d: string, i: number, w: number, t: typeof HATCH_T) => (
    <path
      key={i}
      d={d}
      pathLength={1}
      className="ph-stroke"
      fill="none"
      stroke="#fff"
      strokeWidth={w}
      strokeLinecap="round"
      style={{ animationDelay: `${(t.start + i * t.step).toFixed(3)}s`, animationDuration: `${t.dur}s` }}
    />
  );
  const sid = `ph-sk-${id}`;
  const wid = `ph-wa-${id}`;
  return (
    <>
      <svg className={`print sk${sketch ? "" : " raw"}`} style={half} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <mask id={sid} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            {hs.map((d, i) => pen(d, i, ((W + H * 0.55) / HATCH) * 1.5, HATCH_T))}
          </mask>
        </defs>
        <image href={sketch || art} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" mask={`url(#${sid})`} />
      </svg>
      <svg className="print col" style={half} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <mask id={wid} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            {ws.map((d, i) => pen(d, i, (H / WASH) * 1.7, WASH_T))}
          </mask>
        </defs>
        <image href={art} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" mask={`url(#${wid})`} />
      </svg>
    </>
  );
}

export const DRAWN_CSS = `
.ph-hero .sheet.draw svg.print{position:absolute;left:0;top:0;transform:scale(2);transform-origin:0 0;background:none}
.ph-hero .sheet.draw svg.print.sk{opacity:.6;filter:none;animation:ph-skout .9s ease-in-out 2.1s forwards}
.ph-hero .sheet.draw svg.print.sk.raw{filter:grayscale(1) contrast(1.8) brightness(1.2) sepia(.25)}
.ph-hero .sheet.draw svg.print.col{animation:none}
.ph-stroke{stroke-dasharray:1 1;stroke-dashoffset:1;animation-name:ph-pen;animation-timing-function:cubic-bezier(.45,.05,.4,1);animation-fill-mode:forwards}
@keyframes ph-pen{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion: reduce){.ph-stroke{animation:none;stroke-dashoffset:0}}
`;
