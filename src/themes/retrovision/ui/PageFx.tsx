// The cassette pages are a web page laid over the TV, so the 3D room's own CRT and PS2 effects never touch them and
// they looked sharper and cleaner than everything else. These give them the same treatment, as CSS/SVG filters:
//  · PS2 look: the page drawn in chunky pixels (about the TV's own resolution) and cut to 15-bit colour
//  · CRT glass: scanlines, a little glow, darker corners (no bulge: it smeared the page's edges into a dark band)
import { useEffect, useState } from "react";

export const NOISE = (() => {
  // a tile of static for the noise layer
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c.toDataURL();
  } catch {
    return "";
  }
})();

// Keep every moving layer on the glass, above the page and volume OSD.
// Translate the strips rather than repainting a page-sized gradient every frame.
const GLASS = `
.rw-glass-bands{position:absolute;inset:-40px 0 0;background:repeating-linear-gradient(180deg,rgba(255,255,255,.045) 0 14px,transparent 14px 40px);animation:rw-glass-roll 2s linear infinite}
@keyframes rw-glass-roll{to{transform:translateY(40px)}}
.rw-glass-track{position:absolute;inset:0;background:linear-gradient(transparent 0%,rgba(223,230,255,.07) 3%,rgba(255,255,255,.14) 4%,transparent 8%);animation:rw-glass-track 11s linear infinite}
@keyframes rw-glass-track{0%,70%{transform:translateY(-10%)}100%{transform:translateY(100%)}}
.rw-glass-noise{position:absolute;inset:-10%;background:url(${NOISE});opacity:.05;animation:rw-glass-grain .25s steps(4) infinite}
@keyframes rw-glass-grain{0%{transform:none}25%{transform:translate(-7%,3%)}50%{transform:translate(4%,-6%)}75%{transform:translate(-3%,-2%)}}
.rw-glass-noise.start{animation:rw-glass-grain .12s steps(3) infinite,rw-glass-start .7s ease-out}
@keyframes rw-glass-start{0%{opacity:1}55%{opacity:.85}100%{opacity:.05}}
`;

const STEPS = Array.from({ length: 32 }, (_, i) => (i / 31).toFixed(3)).join(" ");

/** the filter (to put on the page) and the overlay (scanlines, glow, corners) for a page of w × h */
export function usePageFx(w: number, h: number, ps2: boolean, crt: boolean, full: boolean) {
  // the pixel: on the TV the page is shrunk to the glass, so its pixels are bigger in page units
  const px = full ? 2 : 4;
  const id = `rw-pagefx-${w}-${h}-${ps2 ? 1 : 0}${crt ? 1 : 0}${px}`;
  const on = ps2 || crt;
  const defs = !on ? null : (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <filter id={id} x="0" y="0" width={w} height={h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feOffset in="SourceGraphic" dx="0" dy="0" result="src" />
        {ps2 && (
          <>
            <feFlood x={px / 2} y={px / 2} width="1" height="1" floodColor="#fff" />
            <feComposite width={px} height={px} />
            <feTile result="grid" />
            <feComposite in="src" in2="grid" operator="in" />
            <feMorphology operator="dilate" radius={px / 2} />
            <feComponentTransfer result="src">
              <feFuncR type="discrete" tableValues={STEPS} />
              <feFuncG type="discrete" tableValues={STEPS} />
              <feFuncB type="discrete" tableValues={STEPS} />
            </feComponentTransfer>
          </>
        )}
        {crt && (
          <>
            {/* a soft glow of its own light round bright things */}
            <feGaussianBlur in="src" stdDeviation={full ? 2 : 3} result="glow" />
            <feComposite in="src" in2="glow" operator="arithmetic" k1="0" k2="1" k3="0.28" k4="0" />
          </>
        )}
      </filter>
    </svg>
  );
  const filter = on ? `url(#${id})` : undefined;
  // Also expire insertion snow while a hidden page's animations are suspended.
  const [snow, setSnow] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSnow(false), 800);
    return () => clearTimeout(timer);
  }, []);
  const lines = full ? 3 : 4;
  const overlay = !crt ? null : (
    <div
      aria-hidden
      data-retrovision-glass=""
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 1,
        overflow: "hidden",
        // scanlines, then the corners falling off and the glass's sheen
        background: [
          `repeating-linear-gradient(to bottom, rgba(0,0,0,0.22) 0, rgba(0,0,0,0.22) ${lines * 0.4}px, transparent ${lines * 0.4}px, transparent ${lines}px)`,
          "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.5) 100%)",
          "radial-gradient(ellipse at 30% 18%, rgba(255,255,255,0.06), transparent 45%)",
        ].join(","),
      }}
    >
      <div className="rw-glass-bands" />
      <div className="rw-glass-track" />
      <div className={snow ? "rw-glass-noise start" : "rw-glass-noise"} />
    </div>
  );
  return { defs, filter, overlay };
}

/** the page inside its TV treatment (as the settings have it) */
export function PageFx(p: { w: number; h: number; ps2: boolean; crt: boolean; full: boolean; children: React.ReactNode }) {
  const { defs, filter, overlay } = usePageFx(p.w, p.h, p.ps2, p.crt, p.full);
  return (
    <>
      <style>{GLASS}</style>
      {defs}
      <div className={p.crt ? "rw-crt-on" : undefined} style={{ position: "absolute", inset: 0, zIndex: 0, filter }}>{p.children}</div>
      {overlay}
    </>
  );
}
