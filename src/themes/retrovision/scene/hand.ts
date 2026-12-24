// Handwriting made from pen strokes instead of fonts. Every letter is a few strokes (points in a box one cap-height
// tall: the baseline at y 0, capitals reach -1, small letters -0.6, descenders +0.35). A label's writer gets a hand of
// their own, seeded per tape: a slant, how wide and how far apart they write, how shaky, how the line drifts. Each
// stroke is then drawn the way the pen in hand would draw it: a fat bleeding marker, a felt-tip, a skipping ballpoint,
// grainy pencil, or a fountain nib that's thick on the down-strokes and hairline across. No two letters come out the
// same, even in one word.

type Glyph = { w: number; s: [number, number][][] };

const RAW: Record<string, [number, string]> = {
  A: [0.7, "0,0 .35,-1 .7,0 | .14,-.38 .56,-.38"],
  B: [0.6, "0,0 0,-1 | 0,-1 .38,-1 .52,-.92 .52,-.62 .36,-.52 0,-.52 | 0,-.52 .42,-.52 .58,-.38 .58,-.14 .42,0 0,0"],
  C: [0.65, ".62,-.85 .48,-1 .25,-.98 .06,-.78 0,-.5 .06,-.2 .25,-.02 .48,0 .64,-.15"],
  D: [0.65, "0,0 0,-1 | 0,-1 .3,-1 .55,-.85 .64,-.5 .55,-.15 .3,0 0,0"],
  E: [0.55, ".55,-1 0,-1 0,0 .55,0 | 0,-.52 .42,-.52"],
  F: [0.52, ".52,-1 0,-1 0,0 | 0,-.52 .4,-.52"],
  G: [0.7, ".62,-.85 .48,-1 .25,-.98 .06,-.78 0,-.5 .06,-.2 .25,-.02 .48,0 .66,-.12 .68,-.42 .4,-.42"],
  H: [0.65, "0,-1 0,0 | .65,-1 .65,0 | 0,-.52 .65,-.52"],
  I: [0.3, ".15,-1 .15,0 | 0,-1 .3,-1 | 0,0 .3,0"],
  J: [0.5, ".5,-1 .5,-.25 .4,-.04 .22,0 .05,-.12"],
  K: [0.6, "0,-1 0,0 | .58,-1 0,-.42 | .16,-.55 .6,0"],
  L: [0.5, "0,-1 0,0 .5,0"],
  M: [0.82, "0,0 .05,-1 .41,-.35 .77,-1 .82,0"],
  N: [0.66, "0,0 0,-1 .66,0 .66,-1"],
  O: [0.72, ".36,-1 .1,-.88 0,-.5 .1,-.12 .36,0 .62,-.12 .72,-.5 .62,-.88 .36,-1 .3,-.98"],
  P: [0.58, "0,0 0,-1 .38,-1 .56,-.88 .56,-.62 .38,-.48 0,-.48"],
  Q: [0.74, ".36,-1 .1,-.88 0,-.5 .1,-.12 .36,0 .62,-.12 .72,-.5 .62,-.88 .36,-1 .3,-.98 | .42,-.25 .74,.06"],
  R: [0.6, "0,0 0,-1 .38,-1 .56,-.88 .56,-.62 .38,-.48 0,-.48 | .26,-.48 .6,0"],
  S: [0.58, ".54,-.86 .4,-1 .16,-.98 .03,-.84 .06,-.64 .3,-.52 .52,-.38 .56,-.16 .42,-.02 .18,0 .02,-.14"],
  T: [0.64, "0,-1 .64,-1 | .32,-1 .32,0"],
  U: [0.64, "0,-1 0,-.3 .1,-.06 .32,0 .54,-.06 .64,-.3 .64,-1"],
  V: [0.66, "0,-1 .33,0 .66,-1"],
  W: [0.9, "0,-1 .22,0 .45,-.7 .68,0 .9,-1"],
  X: [0.62, "0,-1 .62,0 | .62,-1 0,0"],
  Y: [0.62, "0,-1 .31,-.5 .62,-1 | .31,-.5 .31,0"],
  Z: [0.6, "0,-1 .6,-1 0,0 .6,0"],
  a: [0.5, ".46,-.5 .34,-.6 .14,-.58 .02,-.4 .02,-.16 .14,-.02 .32,0 .46,-.14 | .48,-.6 .48,0"],
  b: [0.5, "0,-1 0,0 | 0,-.38 .14,-.56 .32,-.6 .46,-.46 .48,-.24 .38,-.05 .2,0 0,-.08"],
  c: [0.44, ".42,-.5 .28,-.6 .1,-.56 0,-.34 .04,-.12 .2,0 .42,-.08"],
  d: [0.5, ".46,-.5 .34,-.6 .14,-.58 .02,-.4 .02,-.16 .14,-.02 .32,0 .46,-.14 | .48,-1 .48,0"],
  e: [0.48, ".02,-.32 .44,-.34 .4,-.52 .26,-.6 .1,-.56 0,-.36 .04,-.12 .2,0 .42,-.08"],
  f: [0.36, ".36,-.94 .26,-1 .14,-.96 .12,-.8 .12,0 | 0,-.58 .3,-.58"],
  g: [0.5, ".46,-.5 .34,-.6 .14,-.58 .02,-.4 .04,-.18 .2,-.08 .38,-.14 .48,-.3 | .48,-.6 .48,.2 .38,.34 .18,.36 .04,.26"],
  h: [0.5, "0,-1 0,0 | 0,-.38 .14,-.56 .32,-.6 .46,-.5 .48,-.3 .48,0"],
  i: [0.14, ".07,-.6 .07,0 | .07,-.82 .075,-.8"],
  j: [0.3, ".24,-.6 .24,.22 .16,.34 0,.32 | .24,-.82 .245,-.8"],
  k: [0.46, "0,-1 0,0 | .42,-.6 0,-.25 | .14,-.35 .46,0"],
  l: [0.14, ".07,-1 .07,-.1 .14,0"],
  m: [0.74, "0,-.6 0,0 | 0,-.4 .1,-.56 .22,-.6 .34,-.5 .36,-.3 .36,0 | .36,-.4 .46,-.56 .58,-.6 .7,-.5 .72,-.3 .72,0"],
  n: [0.48, "0,-.6 0,0 | 0,-.4 .12,-.56 .28,-.6 .42,-.5 .46,-.3 .46,0"],
  o: [0.5, ".25,-.6 .06,-.52 0,-.3 .06,-.08 .25,0 .44,-.08 .5,-.3 .44,-.52 .25,-.6 .2,-.58"],
  p: [0.5, "0,-.6 0,.35 | 0,-.38 .14,-.56 .32,-.6 .46,-.46 .48,-.24 .38,-.05 .2,0 0,-.08"],
  q: [0.56, ".46,-.5 .34,-.6 .14,-.58 .02,-.4 .02,-.16 .14,-.02 .32,0 .46,-.14 | .48,-.6 .48,.35 .56,.28"],
  r: [0.36, "0,-.6 0,0 | 0,-.36 .12,-.54 .24,-.6 .36,-.56"],
  s: [0.42, ".4,-.52 .28,-.6 .1,-.58 .02,-.46 .1,-.34 .3,-.26 .4,-.14 .34,-.02 .16,0 0,-.08"],
  t: [0.34, ".14,-.86 .14,-.12 .22,0 .34,-.04 | 0,-.58 .32,-.58"],
  u: [0.48, "0,-.6 0,-.2 .1,-.04 .24,0 .38,-.06 .46,-.2 | .46,-.6 .46,0"],
  v: [0.46, "0,-.6 .23,0 .46,-.6"],
  w: [0.7, "0,-.6 .16,0 .35,-.45 .54,0 .7,-.6"],
  x: [0.44, "0,-.6 .44,0 | .44,-.6 0,0"],
  y: [0.46, "0,-.6 .22,-.04 | .46,-.6 .2,.18 .12,.32 0,.34"],
  z: [0.44, "0,-.6 .44,-.6 0,0 .44,0"],
  "0": [0.56, ".28,-1 .08,-.86 0,-.5 .08,-.14 .28,0 .48,-.14 .56,-.5 .48,-.86 .28,-1"],
  "1": [0.3, ".02,-.8 .2,-1 .2,0"],
  "2": [0.54, ".04,-.78 .16,-.96 .32,-1 .48,-.9 .52,-.7 .4,-.46 0,0 .54,0"],
  "3": [0.52, ".04,-.9 .2,-1 .4,-.98 .5,-.84 .46,-.66 .26,-.54 | .26,-.54 .46,-.46 .52,-.26 .44,-.08 .26,0 .04,-.08"],
  "4": [0.56, ".42,0 .42,-1 0,-.32 .56,-.32"],
  "5": [0.52, ".5,-1 .08,-1 .04,-.56 .22,-.62 .42,-.58 .52,-.4 .5,-.16 .36,-.02 .18,0 .02,-.1"],
  "6": [0.52, ".46,-.94 .3,-1 .12,-.9 .02,-.6 .02,-.26 .12,-.06 .28,0 .44,-.08 .52,-.28 .44,-.46 .26,-.52 .08,-.44 .02,-.3"],
  "7": [0.52, "0,-1 .52,-1 .2,0"],
  "8": [0.52, ".26,-.54 .08,-.62 .04,-.82 .14,-.96 .26,-1 .4,-.96 .48,-.82 .44,-.62 .26,-.54 .06,-.44 0,-.24 .1,-.06 .26,0 .42,-.06 .52,-.24 .46,-.44 .26,-.54"],
  "9": [0.52, ".5,-.7 .42,-.52 .24,-.46 .08,-.54 .02,-.74 .1,-.94 .28,-1 .44,-.94 .5,-.7 .48,-.3 .4,-.08 .24,0 .08,-.06"],
  ":": [0.12, ".06,-.5 .065,-.48 | .06,-.08 .065,-.06"],
  ";": [0.12, ".06,-.5 .065,-.48 | .07,-.06 .03,.14"],
  ".": [0.12, ".06,-.04 .065,-.02"],
  ",": [0.12, ".07,-.06 .03,.14"],
  "'": [0.1, ".06,-1 .05,-.8"],
  "’": [0.1, ".06,-1 .05,-.8"],
  '"': [0.2, ".05,-1 .04,-.8 | .16,-1 .15,-.8"],
  "-": [0.36, ".02,-.4 .34,-.4"],
  "–": [0.46, ".02,-.4 .44,-.4"],
  "_": [0.5, "0,.04 .5,.04"],
  "!": [0.12, ".06,-1 .06,-.25 | .06,-.04 .065,-.02"],
  "?": [0.46, ".04,-.82 .16,-.98 .34,-.98 .44,-.84 .4,-.66 .22,-.52 .22,-.3 | .22,-.04 .225,-.02"],
  "&": [0.62, ".6,0 .14,-.62 .12,-.86 .24,-1 .38,-.94 .38,-.78 .06,-.44 .02,-.2 .14,-.02 .34,0 .56,-.32"],
  "/": [0.4, ".4,-1 0,.1"],
  "(": [0.22, ".2,-1.05 .06,-.8 .02,-.45 .06,-.1 .2,.15"],
  ")": [0.22, ".02,-1.05 .16,-.8 .2,-.45 .16,-.1 .02,.15"],
  "+": [0.44, ".22,-.66 .22,-.18 | 0,-.42 .44,-.42"],
  "#": [0.46, ".14,-.9 .1,-.1 | .34,-.9 .3,-.1 | 0,-.62 .46,-.62 | 0,-.36 .44,-.36"],
  "%": [0.56, ".52,-1 .04,0 | .12,-1 .02,-.9 .12,-.78 .22,-.9 .12,-1 | .44,-.22 .34,-.12 .44,0 .54,-.12 .44,-.22"],
  "$": [0.58, ".54,-.86 .4,-1 .16,-.98 .03,-.84 .06,-.64 .3,-.52 .52,-.38 .56,-.16 .42,-.02 .18,0 .02,-.14 | .29,-1.1 .29,.1"],
  "*": [0.36, ".18,-1 .18,-.6 | .02,-.9 .34,-.7 | .34,-.9 .02,-.7"],
};

const GLYPHS: Record<string, Glyph> = {};
for (const [ch, [w, src]] of Object.entries(RAW)) {
  GLYPHS[ch] = { w, s: src.split("|").map((st) => st.trim().split(/\s+/).map((p) => p.split(",").map(Number) as [number, number])) };
}

/** look a character up, falling back to its unaccented letter (é → e), then its other case */
function glyph(ch: string): Glyph | null {
  if (GLYPHS[ch]) return GLYPHS[ch];
  const plain = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (GLYPHS[plain]) return GLYPHS[plain];
  return GLYPHS[ch.toUpperCase()] ?? GLYPHS[ch.toLowerCase()] ?? null;
}

export type HandTool = "marker" | "ballpoint" | "fountain" | "pencil" | "felt";
export const HAND_TOOLS: string[] = ["marker", "ballpoint", "fountain", "pencil", "felt"];

/** one writer's hand */
export interface Hand {
  slant: number;
  wide: number;
  gap: number;
  shake: number;
  drift: number;
  driftF: number;
  ph: number;
  /** capitals a touch bigger or smaller than this writer's small letters suggest */
  capK: number;
}

/** the chosen hands (world.ts FONTS, the typewriter aside): print, capitals, scrawl, slanted, round */
const STYLES: Partial<Hand>[] = [
  { slant: 0.04, wide: 1, gap: 0.1, shake: 0.016, drift: 0.025 },
  { slant: 0.02, wide: 1.06, gap: 0.12, shake: 0.018, drift: 0.02 },
  { slant: 0.14, wide: 0.88, gap: 0.04, shake: 0.048, drift: 0.085 },
  { slant: 0.36, wide: 0.84, gap: 0.035, shake: 0.014, drift: 0.03 },
  { slant: -0.04, wide: 1.22, gap: 0.13, shake: 0.014, drift: 0.02 },
];

export function makeHand(r: () => number, tool: string, style?: number): Hand {
  const base = makeHand0(r, tool);
  return style !== undefined && STYLES[style] ? { ...base, ...STYLES[style] } : base;
}

function makeHand0(r: () => number, tool: string): Hand {
  return {
    slant: tool === "fountain" ? 0.18 + r() * 0.16 : -0.06 + r() * 0.26,
    wide: 0.86 + r() * 0.3,
    gap: 0.05 + r() * 0.12,
    shake: (tool === "marker" ? 0.028 : 0.018) + r() * 0.02,
    drift: 0.02 + r() * 0.06,
    driftF: 0.6 + r() * 1.4,
    ph: r() * 6,
    capK: 0.94 + r() * 0.12,
  };
}

const SPACE = 0.44;

/** how wide `s` comes out at cap height `cap` */
export function handWidth(s: string, cap: number, h: Hand) {
  let x = 0;
  for (const ch of s) {
    const gl = glyph(ch);
    x += ch === " " ? SPACE : gl ? gl.w * h.wide + h.gap : 0.5;
  }
  return x * cap;
}

/** a smooth line through the points (Catmull-Rom) */
function smooth(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 4; k++) {
      const t = k / 4, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** lay one stroke down in the pen's manner (points already in canvas pixels) */
function ink(g: CanvasRenderingContext2D, tool: string, col: string, pts: [number, number][], cap: number, r: () => number) {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = col;
  g.fillStyle = col;
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  };
  switch (tool) {
    case "marker":
      // a fat chisel of ink that bleeds a little into the paper
      g.lineWidth = Math.max(2.2, cap * 0.17);
      g.shadowColor = col;
      g.shadowBlur = 1.4;
      g.globalAlpha = 0.94;
      path();
      g.stroke();
      break;
    case "felt":
      g.lineWidth = Math.max(1.6, cap * 0.11);
      g.shadowColor = col;
      g.shadowBlur = 0.6;
      path();
      g.stroke();
      break;
    case "fountain": {
      // a nib held at 40°: broad going down, a hairline going across; ink pools where the stroke starts
      const nib = 0.7;
      const base = Math.max(1.6, cap * 0.13);
      for (let i = 1; i < pts.length; i++) {
        const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
        g.lineWidth = base * (0.22 + 0.78 * Math.abs(Math.sin(a - nib)));
        g.beginPath();
        g.moveTo(pts[i - 1][0], pts[i - 1][1]);
        g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
      }
      g.globalAlpha = 0.5;
      g.beginPath();
      g.arc(pts[0][0], pts[0][1], base * 0.45, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case "pencil":
      // graphite: a light line, broken where the paper's tooth shows through
      g.lineWidth = Math.max(1, cap * 0.06);
      g.globalAlpha = 0.7;
      path();
      g.stroke();
      g.globalCompositeOperation = "destination-out";
      for (let i = 1; i < pts.length; i++)
        for (let k = 0; k < 3; k++) {
          const t = r();
          g.globalAlpha = 0.2 + r() * 0.5;
          g.fillRect(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t + (r() - 0.5) * 2, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + (r() - 0.5) * 2, 1, 1);
        }
      break;
    default: {
      // ballpoint: thin, with the pressure (and the ink) coming and going along the stroke
      g.lineWidth = Math.max(1, cap * 0.055);
      for (let i = 1; i < pts.length; i++) {
        g.globalAlpha = 0.72 + r() * 0.28;
        g.beginPath();
        g.moveTo(pts[i - 1][0], pts[i - 1][1]);
        g.lineTo(pts[i][0], pts[i][1]);
        g.stroke();
      }
    }
  }
  g.restore();
}

/**
 * Write `s` by hand with its left end at (x, y) — y is the middle of the capitals, as with a "middle" text baseline —
 * at cap height `cap`. Returns the width written. Characters the hand doesn't know are written with `fallbackFont`.
 */
export function writeHand(g: CanvasRenderingContext2D, s: string, x: number, y: number, cap: number, h: Hand, tool: string, col: string, r: () => number, fallbackFont: string) {
  let cx = 0;
  const base = y + cap * 0.5;
  let i = 0;
  for (const ch of s) {
    i++;
    if (ch === " ") {
      cx += SPACE;
      continue;
    }
    const gl = glyph(ch);
    const ox = x + cx * cap;
    // where the line has drifted to, and this letter's own little differences
    const dy = Math.sin(h.ph + i * 0.55 * h.driftF) * h.drift * cap + (r() - 0.5) * cap * 0.05;
    if (!gl) {
      g.save();
      g.fillStyle = col;
      g.font = `${Math.round(cap * 1.35)}px ${fallbackFont}`;
      g.textBaseline = "alphabetic";
      g.fillText(ch, ox, base + dy);
      cx += 0.5;
      g.restore();
      continue;
    }
    const k = (ch >= "A" && ch <= "Z" ? h.capK : 1) * (1 + (r() - 0.5) * 0.1);
    const rot = (r() - 0.5) * 0.08;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (const st of gl.s) {
      const pts = smooth(
        st.map(([px, py]) => {
          let u = px * h.wide + (r() - 0.5) * h.shake * 2;
          let v = py + (r() - 0.5) * h.shake * 2;
          u -= v * h.slant;
          [u, v] = [u * cs - v * sn, u * sn + v * cs];
          return [ox + u * cap * k, base + dy + v * cap * k] as [number, number];
        }),
      );
      // a stroke that's a dot (the i's, full stops) gets a little length so it shows
      if (pts.length === 2 && Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) < cap * 0.06) pts[1] = [pts[0][0] + cap * 0.05, pts[0][1] + cap * 0.02];
      ink(g, tool, col, pts, cap, r);
    }
    cx += gl.w * h.wide + h.gap;
  }
  return cx * cap;
}
