// Paper for the home, made once in code with papercraft's paperSheet (fibres, mottle, tooth, specks): no image files.
// Every sheet is a seamless tile handed to CSS as a custom property, so nothing is repainted while things move.
import { paperSheet, rng } from "./paperkit-2d.js";

export const INK = "#4e3222";
export const PAGE = "#efe0c2";
export const CORE = "#fbf6ea";
export const ACCENT = "#a4512f";
export const TEAL = "#4d8a86";
export const KRAFT = "#b58a5c";

let cache: Record<string, string> | null = null;

/** CSS custom properties: --kraft, --page, --card, --teal, --cardboard (url(...) tiles). */
export function paperVars(): Record<string, string> {
  if (cache) return cache;
  const url = (c: HTMLCanvasElement) => {
    try {
      return `url(${c.toDataURL("image/png")})`;
    } catch {
      return "none";
    }
  };
  const out: Record<string, string> = {};
  try {
    // the table: corrugated-box kraft, long fibres
    out["--kraft"] = url(paperSheet({ size: 384, color: "#b9905f", seed: 11, fibres: 1.6, mottle: 0.09, tooth: 0.06 }));
    // cream cartridge paper for sheets and panels
    out["--page"] = url(paperSheet({ size: 384, color: PAGE, seed: 7, fibres: 1, mottle: 0.05 }));
    // the face of a cover card (a little warmer, prints sit on it)
    out["--card"] = url(paperSheet({ size: 256, color: "#e8d6b2", seed: 23, fibres: 0.8, mottle: 0.05 }));
    // coloured construction paper for the top strip and the selected tab
    out["--teal"] = url(paperSheet({ size: 384, color: TEAL, seed: 31, fibres: 1.2, mottle: 0.08, tooth: 0.08 }));
    out["--rust"] = url(paperSheet({ size: 256, color: ACCENT, seed: 41, fibres: 1.1, mottle: 0.08 }));
    // a grey-white veil multiplied over every print, so pictures look printed in the paper, not pasted on a screen
    out["--grain"] = url(paperSheet({ size: 256, color: "#f4efe6", seed: 5, fibres: 0.9, mottle: 0.06, tooth: 0.1 }));
  } catch (e) {
    console.error("[Paper Home] paper", e);
  }
  cache = out;
  return out;
}

export interface TornEdges {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

/**
 * A hand-torn outline as a CSS polygon in percent, for a box w×h px. Each edge's number is the tear depth in px
 * (0 or missing = a clean scissor cut). Smooth wander plus a fine tooth, both from a seed, so the tear never changes.
 */
export function torn(w: number, h: number, seed: number, e: TornEdges): string {
  return `polygon(${tornPts(w, h, seed, e).map(([x, y]) => `${((x / w) * 100).toFixed(2)}% ${((y / h) * 100).toFixed(2)}%`).join(",")})`;
}

/** the same torn outline as points in px */
export function tornPts(w: number, h: number, seed: number, e: TornEdges): [number, number][] {
  const r = rng(seed);
  const pts: [number, number][] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number, depth: number, nx: number, ny: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / (depth ? 7 : len)));
    // three octaves of smooth wander
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    const fq = [(2 + r() * 2) / len, (7 + r() * 4) / len, (19 + r() * 8) / len];
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const s = t * len;
      let d = 0;
      if (depth) {
        d = 0.5 + 0.28 * Math.sin(s * fq[0] * 6.28 + ph[0]) + 0.14 * Math.sin(s * fq[1] * 6.28 + ph[1]) + 0.08 * Math.sin(s * fq[2] * 6.28 + ph[2]);
        d = depth * Math.min(1, Math.max(0, d + (r() - 0.5) * 0.35));
      }
      pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  edge(0, 0, w, 0, e.top ?? 0, 0, 1);
  edge(w, 0, w, h, e.right ?? 0, -1, 0);
  edge(w, h, 0, h, e.bottom ?? 0, 0, -1);
  edge(0, h, 0, 0, e.left ?? 0, 1, 0);
  return pts;
}
