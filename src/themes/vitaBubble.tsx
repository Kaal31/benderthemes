// PS Vita bubble renderer with several selectable styles. The styles were
// tuned by rendering them onto a real Vita home capture and comparing:
//   lens    – glass sphere + slight lens bulge
//   orb     – WebGL glass (vitaGlass.ts), with a CSS fallback for unavailable textures
//   rounded – hemisphere shading, separate reflections and stable crop
//   glass   – same glass shading, no bulge
//   gloss   – brighter, earlier "glossy" look
//   classic – strong top dome highlight
//   flat    – plain circular icon (emulator-style)
import { CSSProperties, ReactNode, useMemo } from "react";

export type BubbleStyle = "lens" | "orb" | "rounded" | "glass" | "gloss" | "classic" | "flat";
export const BUBBLE_STYLES: { id: BubbleStyle; name: string }[] = [
  { id: "lens", name: "Vita glass + lens" },
  { id: "orb", name: "Vita sphere" },
  { id: "rounded", name: "Rounded glass" },
  { id: "glass", name: "Vita glass" },
  { id: "gloss", name: "Glossy" },
  { id: "classic", name: "Classic dome" },
  { id: "flat", name: "Flat" },
];

interface Spec {
  zoom: number;
  layers: string[];
  mask?: string;
  glow?: string;
  outline?: string;
  lens?: number | "sphere";
  shadow: string;
  specular?: number[]; // layer indexes that are light reflections (move against the drift)
}

// Independent shading: the top of the sphere is lit,
// the lower part sits in its own shade, the rim darkens with curvature while the
// glass shell catches light, and light pools along the lower inner edge.
const ROUNDED_LAYERS = [
  "background:radial-gradient(circle at 50% 50%,rgb(4,5,6) 0%,rgb(4,5,6) 74%,rgb(30,42,50) 90%,rgb(90,120,135) 98%,rgb(110,140,155) 100%);mix-blend-mode:screen",
  "background:radial-gradient(circle at 50% 30%,rgba(0,0,0,0) 66%,rgba(150,215,240,.5) 71%,rgba(0,0,0,0) 74%),radial-gradient(ellipse 58% 20% at 50% 100%,rgba(140,205,230,.65),rgba(140,205,230,0) 100%);mix-blend-mode:screen",
  "box-shadow:inset 0 1px 2px rgba(255,255,255,.12),inset 0 -2px 2px rgba(205,244,255,.58)",
  "background:radial-gradient(ellipse 49% 48% at 50% 49%,transparent 86%,rgba(215,249,255,.18) 91%,rgba(235,253,255,.42) 96%,transparent 100%);mask-image:linear-gradient(transparent 68%,#000 90%);mix-blend-mode:screen",
];
const VITA_LAYERS = [
  "background:linear-gradient(180deg,#f8f8f8 0%,#f4f4f4 30%,#e2e2e2 46%,#d8d8d8 100%);mix-blend-mode:multiply",
  "background:radial-gradient(circle at 50% 46%,#fff 0%,#fff 66%,#ececec 76%,#b4b4b4 91%,#6e6e6e 99%,#5a5a5a 100%);mix-blend-mode:multiply",
  "background:radial-gradient(circle at 50% 50%,rgb(4,5,6) 0%,rgb(4,5,6) 74%,rgb(30,42,50) 90%,rgb(90,120,135) 98%,rgb(110,140,155) 100%);mix-blend-mode:screen",
  "background:radial-gradient(circle at 50% 30%,rgba(0,0,0,0) 66%,rgba(150,215,240,.5) 71%,rgba(0,0,0,0) 74%),radial-gradient(ellipse 58% 20% at 50% 100%,rgba(140,205,230,.65),rgba(140,205,230,0) 100%);mix-blend-mode:screen",
  "box-shadow:inset 0 1px 2px rgba(255,255,255,.12),inset 0 -2px 2px rgba(205,244,255,.58)",
  "background:radial-gradient(ellipse 49% 48% at 50% 49%,transparent 86%,rgba(215,249,255,.18) 91%,rgba(235,253,255,.42) 96%,transparent 100%);mask-image:linear-gradient(transparent 68%,#000 90%);mix-blend-mode:screen",
];
// The outer few percent of the sphere is see-through glass: the wallpaper shows
// through it, which is the faint coloured halo around real bubbles.
const RIM_MASK = "radial-gradient(circle at 50% 50%,#000 0%,#000 88%,rgba(0,0,0,.7) 95%,rgba(0,0,0,.35) 100%)";
const RIM_GLOW = "0 0 5px 1px rgba(200,240,255,.3)";
const SHADOW = "drop-shadow(0 6px 7px rgba(0,20,50,.42))";
// Cover art edge. The zoom puts the edge of the picture (often a printed title) right at the
// rim, where slivers of it read as glitches.
//   blend – the art fades into a blurred copy of itself: clean rim, same colours (default)
//   fade  – the art fades into the bubble's dark base
//   off   – art runs to the rim
export type ArtEdge = "blend" | "fade" | "off";
export const ART_EDGES: { id: ArtEdge; name: string }[] = [
  { id: "blend", name: "Blend (clean, same colours)" },
  { id: "fade", name: "Fade (darker rim)" },
  { id: "off", name: "Off (art to the edge)" },
];
export const ART_FADE = "radial-gradient(circle closest-side, #000 91%, rgba(0,0,0,.65) 96%, transparent 100%)";
/** Art clipped to a circle with a clean edge (folder minis use this too). */
export function EdgeArt({ children, edge, zoom = 1 }: { children: ReactNode; edge: ArtEdge; zoom?: number }) {
  const z = zoom !== 1 ? `scale(${zoom})` : undefined;
  return (
    <>
      {edge === "blend" && (
        <div className="dht-bubble-artblur" style={{ position: "absolute", inset: 0, filter: "blur(3px)", transform: `scale(${zoom * 1.12})` }}>
          {children}
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, WebkitMaskImage: edge === "off" ? undefined : ART_FADE, maskImage: edge === "off" ? undefined : ART_FADE }}>
        <div style={{ position: "absolute", inset: 0, transform: z }}>{children}</div>
      </div>
    </>
  );
}

const SPECS: Record<BubbleStyle, Spec> = {
  orb: {
    zoom: 1.01, lens: "sphere", shadow: "drop-shadow(0 2px 2px rgba(0,14,45,.16))", specular: [1],
    mask: "radial-gradient(circle closest-side, #000 93%, rgba(0,0,0,.87) 98%, rgba(0,0,0,.38) 100%)",
    layers: [
      "background:radial-gradient(ellipse 55% 30% at 50% 109%,rgba(206,245,255,.85),transparent 70%),radial-gradient(circle closest-side,transparent 90%,rgba(155,204,255,.21) 98%,rgba(211,240,255,.42))",
      "background:radial-gradient(ellipse 23% 17% at var(--vita-light-x,50%) 22%,rgba(255,255,255,.46),rgba(245,250,255,.18) 38%,transparent 100%);mix-blend-mode:screen",
    ],
  },
  lens: { zoom: 1.08, layers: VITA_LAYERS, specular: [5], mask: RIM_MASK, glow: RIM_GLOW, outline: "0 0 0 1px rgba(0,25,60,.35)", lens: 0.12, shadow: SHADOW },
  rounded: { zoom: 1.035, layers: ROUNDED_LAYERS, specular: [3], mask: RIM_MASK, glow: RIM_GLOW, outline: "0 0 0 1px rgba(0,25,60,.35)", lens: 0.09, shadow: SHADOW },
  glass: { zoom: 1.12, layers: VITA_LAYERS, specular: [5], mask: RIM_MASK, glow: RIM_GLOW, outline: "0 0 0 1px rgba(0,25,60,.35)", shadow: SHADOW },
  gloss: {
    zoom: 1.12,
    specular: [1],
    outline: "0 0 0 1px rgba(0,25,60,.35)",
    shadow: SHADOW,
    layers: [
      "background:radial-gradient(circle at 50% 40%,rgba(0,15,35,0) 55%,rgba(0,15,35,.14) 74%,rgba(0,15,35,.38) 93%),linear-gradient(180deg,rgba(0,10,25,0) 40%,rgba(0,10,25,.08) 70%,rgba(0,10,25,.12) 100%);mix-blend-mode:multiply",
      "background:radial-gradient(ellipse 49% 48% at 50% 49%,transparent 84%,rgba(225,250,255,.25) 91%,rgba(245,255,255,.52) 96%,transparent 100%);mask-image:linear-gradient(transparent 66%,#000 88%);mix-blend-mode:screen",
      "background:radial-gradient(circle at 50% 50%,rgba(200,238,255,0) 80%,rgba(200,238,255,.16) 89%,rgba(225,247,255,.42) 97%,rgba(255,255,255,.55) 100%);mix-blend-mode:screen",
      "background:radial-gradient(circle at 50% 22%,rgba(255,255,255,0) 72%,rgba(235,250,255,.55) 76.5%,rgba(235,250,255,0) 79%),radial-gradient(ellipse 55% 16% at 50% 99%,rgba(190,240,255,.45),rgba(190,240,255,0) 100%);mix-blend-mode:screen",
      "box-shadow:inset 0 1px 2px rgba(255,255,255,.12),inset 0 -2px 3px rgba(220,250,255,.6)",
    ],
  },
  classic: {
    zoom: 1.08,
    specular: [5, 6],
    mask: RIM_MASK,
    glow: RIM_GLOW,
    shadow: SHADOW,
    layers: [
      ...VITA_LAYERS,
      "left:8%;right:8%;top:2%;bottom:auto;height:44%;border-radius:50%/50% 50% 46% 46%;background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.1) 70%,rgba(255,255,255,0));mix-blend-mode:screen",
    ],
  },
  flat: { zoom: 1.0, layers: [], shadow: "drop-shadow(0 3px 4px rgba(0,20,50,.35))" },
};

// Hemisphere normals give the whole surface consistent volume. The reflection is
// an environment window seen in a convex surface, rather than a white disc laid over the icon.
interface SurfaceMaps { shade: string; reflection: string }
const surfaceCache = new Map<string, SurfaceMaps>();
function surfaceMaps(d: number, orb: boolean): SurfaceMaps {
  const size = Math.max(1, Math.round(d * 2));
  const key = `${size}:${orb}`;
  const hit = surfaceCache.get(key);
  if (hit) return hit;
  const empty = { shade: "", reflection: "" };
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return empty;
    const shade = ctx.createImageData(size, size);
    const reflection = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5) / size * 2 - 1;
        const ny = (y + 0.5) / size * 2 - 1;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const nz = Math.sqrt(1 - r2);
        const diffuse = Math.max(0, -0.38 * nx - 0.48 * ny + 0.79 * nz);
        const rim = Math.max(0, (Math.sqrt(r2) - 0.82) / 0.18);
        const light = orb
          ? Math.min(1, .57 + .34 * diffuse + .11 * nz - .16 * rim * rim)
          : Math.min(1, (0.72 + 0.28 * diffuse) * (1 - 0.13 * rim * rim));
        const i = (y * size + x) * 4;
        shade.data[i] = shade.data[i + 1] = shade.data[i + 2] = Math.round(light * 255);
        shade.data[i + 3] = 255;
        // Reflect the view direction around the hemisphere normal to sample a soft light box.
        const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
        if (orb) {
          // The upper light and the horizon on the far side are reflected at
          // different depths. Keep the middle clear so small artwork stays legible.
          const sky = Math.max(0, -ry) ** 4;
          const horizon = Math.max(0, .65 * ry - .76 * rz) ** 16;
          reflection.data[i] = 255 * (.08 * sky + .18 * horizon);
          reflection.data[i + 1] = 255 * (.10 * sky + .24 * horizon);
          reflection.data[i + 2] = 255 * (.14 * sky + .29 * horizon);
          reflection.data[i + 3] = 255;
          continue;
        }
        const window = Math.exp(-Math.pow((rx + 0.46) / 0.28, 4) - Math.pow((ry + 0.57) / 0.24, 4));
        const softbox = Math.exp(-Math.pow((rx + 0.2) / 0.8, 2) - Math.pow((ry + 0.76) / 0.38, 2));
        const shine = (window * 0.34 + softbox * 0.09) * Math.max(0, Math.min(1, rz * 4));
        reflection.data[i] = 240;
        reflection.data[i + 1] = 250;
        reflection.data[i + 2] = 255;
        reflection.data[i + 3] = Math.round(shine * 255);
      }
    }
    ctx.putImageData(shade, 0, 0);
    const shadeUrl = canvas.toDataURL();
    ctx.putImageData(reflection, 0, 0);
    const result = { shade: shadeUrl, reflection: canvas.toDataURL() };
    surfaceCache.set(key, result);
    return result;
  } catch {
    return empty;
  }
}

// ───── lens bulge: an SVG displacement map, generated once per size ─────
const lensCache = new Map<string, { url: string; scale: number }>();
function lensMap(size: number, k: NonNullable<Spec["lens"]>) {
  const key = `${size}:${k}`;
  const hit = lensCache.get(key);
  if (hit) return hit;
  let out = { url: "", scale: 0 };
  try {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    const s = size * 0.25;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const nx = ((x + 0.5) / size) * 2 - 1;
        const ny = ((y + 0.5) / size) * 2 - 1;
        const r = Math.hypot(nx, ny);
        let dx = 0;
        let dy = 0;
        if (r < 1) {
          // centre magnified, edges compressed back to the rim
          // Blend a flat print with an equidistant spherical projection.
          // The last band of art wraps around the edge without a crop jump.
          // Reserve a small margin at the rim for the artwork to roll into.
          const f = k === "sphere" ? .80 + .12 * (r ? Math.asin(r) / r : 1) * 2 / Math.PI : 1 - k + k * r * r;
          dx = ((nx * f - nx) * size) / 2;
          dy = ((ny * f - ny) * size) / 2;
        }
        const i = (y * size + x) * 4;
        img.data[i] = 255 * Math.max(0, Math.min(1, dx / s + 0.5));
        img.data[i + 1] = 255 * Math.max(0, Math.min(1, dy / s + 0.5));
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    out = { url: c.toDataURL(), scale: s };
  } catch {
    /* no canvas: no lens */
  }
  lensCache.set(key, out);
  return out;
}

/** Put once per screen: the shared lens filter for bubbles of size `d`. */
export function BubbleDefs({ d, style }: { d: number; style: BubbleStyle }) {
  const spec = SPECS[style];
  const m = useMemo(() => (spec.lens ? lensMap(d, spec.lens) : null), [d, spec.lens]);
  return (
    <>
      <style>{MOTION_CSS}</style>
      {m && m.url && (
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
          <filter id={`dht-lens-${d}`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
            <feImage href={m.url} result="map" width={d} height={d} preserveAspectRatio="none" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={m.scale} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
    </>
  );
}

// ───── 3D motion ─────
// Tilting the Deck (gyro → --dht-tilt-x/y,
// −1…1, relative to how you hold it) turns each sphere: the icon wrapped on it
// rotates in perspective and slides under the glass, the highlight and a
// reflection band slide the other way, and the whole bubble sways a little on
// its own spring (--dht-sway-k varies per bubble). Held still, it settles back.
// A single rotating tilt vector drives every slot. Its dot product with the
// slot offset gives that slot's change in depth. Keep the pivot in the centre
// of the disc and let the caption rest on the page, independent of the orbit.
function orbitFrames(name: string, transform: (x: number, y: number) => string) {
  const steps = 24;
  return `@keyframes ${name}{${Array.from({ length: steps + 1 }, (_, i) => {
    const angle = 2 * Math.PI * i / steps;
    return `${i * 100 / steps}%{transform:${transform(+Math.cos(angle).toFixed(5), +Math.sin(angle).toFixed(5))}}`;
  }).join("")}}`;
}
const ORBIT_CSS = [
  orbitFrames("dhtVitaOrbit", (x, y) => {
    const depth = `((var(--orb-x)*${x} + var(--orb-y)*${y})*var(--orb-depth))`;
    return `translate(calc(var(--orb-x)*${depth}*var(--orb-unit)),calc(var(--orb-y)*${depth}*var(--orb-unit))) scale(calc(1 + ${depth})) perspective(var(--orb-camera)) rotateX(calc(var(--orb-angle)*${-y})) rotateY(calc(var(--orb-angle)*${x}))`;
  }),
  // Only the shallow convex face travels relative to the rotating shell.
  orbitFrames("dhtVitaRoll", (x, y) =>
    `translate(calc(var(--orb-roll)*${x}),calc(var(--orb-roll)*${y}))`),
  orbitFrames("dhtVitaGlint", (x, y) => `translate(${-8*x}%,${-8*y}%)`),
].join("\n");
const MOTION_CSS = `
${ORBIT_CSS}
@media (prefers-reduced-motion:no-preference) {
  .dht-vita-orbit {
    --orb-duration: 12.56637s; --orb-depth: calc(.15 / 1700); --orb-roll: 2.5%; --orb-angle: .15rad;
    --orb-camera: calc(900 * var(--orb-unit));
    --orb-loop: var(--orb-duration) linear var(--orb-phase, 0ms) infinite;
    animation: dhtVitaOrbit var(--orb-loop);
  }
  .dht-vita-orbit[data-sway=lively] {
    --orb-duration: 8s; --orb-depth: calc(.19 / 1700); --orb-roll: 3.2%; --orb-angle: .19rad;
  }
  /* The mesh performs its own rotation. CSS keeps the slot projection. */
  .dht-vita-orbit:has(.dht-vita-mesh[data-drawn]) { --orb-angle: 0rad }
  .dht-vita-orbit .dht-bubble-spin { animation: dhtVitaRoll var(--orb-loop) }
  .dht-vita-orbit .dht-bubble-spec > i { animation: dhtVitaGlint var(--orb-loop) }
}
.dht-vita-mesh { display:none;position:absolute;inset:0;width:100%;height:100%;pointer-events:none }
.dht-vita-mesh[data-drawn] { display:block }
.dht-bubble-icon:has(> .dht-vita-mesh[data-drawn]) .dht-bubble-float { visibility:hidden }
.dht-bubble-icon:has(> .dht-vita-mesh[data-drawn]) :is(.dht-bubble-spin,.dht-bubble-spec > i) { animation:none }
@keyframes dhtBubbleFloat { 0%,100% {transform:translateY(0) rotate(calc(var(--dht-float-angle) * -1))} 50% {transform:translateY(calc(var(--dht-float-distance) * -1)) rotate(var(--dht-float-angle))} }
@media(prefers-reduced-motion:reduce){.dht-bubble-float{animation:none!important}.dht-bubble-sway,.dht-bubble-tilt,.dht-bubble-spec,.dht-bubble-env{transform:none!important;transition:none!important}}
@keyframes dhtFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
.dht-bubble-sway { transform: translate(calc(var(--dht-tilt-x, 0) * var(--dht-sway-k, 1) * 7px), calc(var(--dht-tilt-y, 0) * var(--dht-sway-k, 1) * 7px)); transition: transform 180ms ease-out; }
.dht-bubble-tilt { transform: perspective(var(--dht-bubble-persp, 300px)) rotateY(calc(var(--dht-tilt-x, 0) * 26deg)) rotateX(calc(var(--dht-tilt-y, 0) * -26deg)) translate(calc(var(--dht-tilt-x, 0) * -8%), calc(var(--dht-tilt-y, 0) * -8%)); transition: transform 140ms linear; }
.dht-bubble-style--rounded .dht-bubble-tilt { transform: perspective(var(--dht-bubble-persp, 300px)) rotateY(calc(var(--dht-tilt-x, 0) * 12deg)) rotateX(calc(var(--dht-tilt-y, 0) * -12deg)) translate(calc(var(--dht-tilt-x, 0) * -3%), calc(var(--dht-tilt-y, 0) * -3%)); }
.dht-bubble-style--orb .dht-bubble-tilt { transform: translate(calc(var(--dht-tilt-x, 0) * -2%), calc(var(--dht-tilt-y, 0) * -2%)); }
.dht-bubble-style--orb .dht-bubble-spec { transform: translate(calc(var(--dht-tilt-x, 0) * 3%), calc(var(--dht-tilt-y, 0) * 3%)); }
.dht-bubble-spec { transform: translate(calc(var(--dht-tilt-x, 0) * 7%), calc(var(--dht-tilt-y, 0) * 7%)); transition: transform 140ms linear; }
.dht-bubble-env { opacity: calc(0.15 + (var(--dht-tilt-x, 0) * var(--dht-tilt-x, 0) + var(--dht-tilt-y, 0) * var(--dht-tilt-y, 0)) * 0.6); transform: translate(calc(var(--dht-tilt-x, 0) * 22%), calc(var(--dht-tilt-y, 0) * 22%)); transition: transform 140ms linear, opacity 140ms linear; }
`;

function parse(css: string): CSSProperties {
  const o: any = { position: "absolute", inset: 0, borderRadius: "50%", display: "block", pointerEvents: "none" };
  for (const decl of css.split(/;(?![^(]*\))/)) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const k = decl.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    o[k] = decl.slice(i + 1).trim();
  }
  if (o.left || o.top || o.right || o.width) {
    if (o.bottom === "auto") o.bottom = "auto";
  }
  return o;
}
const parsedCache = new Map<string, CSSProperties>();
const layerStyle = (css: string) => {
  let v = parsedCache.get(css);
  if (!v) parsedCache.set(css, (v = parse(css)));
  return v;
};

/**
 * One bubble. `children` is the icon (square image); `zoomArt` = false for
 * built-in glyph bubbles and folders that must not be enlarged or bulged.
 */
export function VitaBubble({
  d,
  style,
  children,
  bg,
  zoomArt = true,
  motion = false,
  phase = 0,
  sway = "off",
  edge = "blend",
}: {
  edge?: ArtEdge;
  d: number;
  style: BubbleStyle;
  children: ReactNode;
  bg?: string;
  zoomArt?: boolean;
  motion?: boolean; // 3D drift + tilt response
  sway?: "off" | "gentle" | "lively";
  phase?: number; // per-bubble variation, so they don't all sway identically
}) {
  const spec = SPECS[style];
  const orb = style === "orb";
  const lens = zoomArt && spec.lens ? `url(#dht-lens-${d})` : undefined;
  // Both sphere styles keep a stable crop across motion settings.
  const zoom = (zoomArt ? spec.zoom : 1) * (motion && style !== "rounded" && !orb ? 1.22 : 1);
  const swayK = 0.75 + ((phase * 7.3) % 1) * 0.5;
  const spec2 = spec.specular ?? [];
  const surface = useMemo(() => style === "rounded" || orb ? surfaceMaps(d, orb) : null, [d, style, orb]);
  return (
    <div className="dht-bubble-float" data-sway={sway} style={{width:d,height:d,animation:sway === "off" || (orb && motion) ? "none" : `dhtBubbleFloat ${sway === "gentle" ? 7.5 : 5.5}s ease-in-out ${-phase}s infinite`, ["--dht-float-distance" as any]: sway === "lively" ? "5px" : "2px", ["--dht-float-angle" as any]: sway === "lively" ? "1.3deg" : ".55deg"}}>
    <div className={`dht-bubble-sphere dht-bubble-style--${style}${motion ? " dht-bubble-sway" : ""}`} style={{ width: d, height: d, position: "relative", filter: `var(--dht-bubble-shadow, ${spec.shadow})`, ["--dht-sway-k" as any]: swayK, ["--dht-bubble-persp" as any]: `${Math.round(d * 1.6)}px` }}>
      {spec.glow && <div className="dht-bubble-glow" style={{ position: "absolute", inset: 0, borderRadius: "50%", boxShadow: `var(--dht-bubble-glow, ${spec.glow})` }} />}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          overflow: "hidden",
          isolation: "isolate",
          background: bg ?? "#0d2a4a",
          boxShadow: spec.outline,
          WebkitMaskImage: spec.mask,
          maskImage: spec.mask,
        }}
      >
        <div className="dht-bubble-art" style={{ position: "absolute", inset: 0, filter: lens, overflow: "hidden", borderRadius: "50%" }}>
          <div className={motion ? "dht-bubble-tilt" : undefined} style={{ position: "absolute", inset: 0 }}>
            <div className="dht-bubble-spin" style={{ position: "absolute", inset: 0 }}>
              {zoomArt ? (
                <EdgeArt edge={edge} zoom={zoom}>{children}</EdgeArt>
              ) : (
                <div style={{ position: "absolute", inset: 0, transform: zoom !== 1 ? `scale(${zoom})` : undefined }}>{children}</div>
              )}
            </div>
          </div>
        </div>
        {surface?.shade && <div className="dht-bubble-volume" style={{position:"absolute",inset:0,borderRadius:"50%",pointerEvents:"none",backgroundImage:`url(${surface.shade})`,backgroundSize:"100% 100%",mixBlendMode:"multiply"}}/>}
        {surface?.reflection && <div className={`dht-bubble-surface-reflection${motion && !orb ? " dht-bubble-spec" : ""}`} style={{position:"absolute",inset:0,borderRadius:"50%",pointerEvents:"none",backgroundImage:`url(${surface.reflection})`,backgroundSize:"100% 100%",mixBlendMode:"screen"}}/>}
        {motion && !orb && (
          // a soft window reflection that slides across the glass as the sphere turns
          <div className="dht-bubble-env" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <i style={{ position: "absolute", left: "8%", top: "4%", width: "60%", height: "40%", borderRadius: "50%", background: "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.16), rgba(255,255,255,0) 70%)", transform: "rotate(-24deg)", display: "block" }} />
          </div>
        )}
        {(style === "rounded" || style === "lens" || style === "glass" || style === "gloss") && <div className={`dht-bubble-clearcoat${motion ? " dht-bubble-spec" : ""}`} style={{position:"absolute",inset:0,borderRadius:"50%",pointerEvents:"none",mixBlendMode:"screen",background:"radial-gradient(ellipse 40% 7% at 48% 95%,rgba(240,253,255,.55),rgba(210,243,255,.12) 48%,transparent 100%),radial-gradient(ellipse 17% 4% at 33% 90%,rgba(255,255,255,.4),transparent 100%)",opacity:.65}}/>}
        {spec.layers.map((l, i) =>
          spec2.includes(i) && motion ? (
            <div key={i} className="dht-bubble-spec" style={{ position: "absolute", inset: 0 }}>
              <i className={`dht-bubble-shade dht-bubble-shade-${i + 1}`} style={layerStyle(l)} />
            </div>
          ) : (
            <i key={i} className={`dht-bubble-shade dht-bubble-shade-${i + 1}`} style={layerStyle(l)} />
          ),
        )}
      </div>
    </div>
    </div>
  );
}
