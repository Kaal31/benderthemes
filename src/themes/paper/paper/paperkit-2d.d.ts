// Types for the parts of papercraft's paperkit-2d.js (MIT, third-party/papercraft-LICENSE.txt) that Paper Home uses.
export type Pt = [number, number];
export function rng(seed?: number): () => number;
export function paperSheet(o?: { size?: number; color?: string; seed?: number; fibres?: number; mottle?: number; grain?: number; tooth?: number; inclusions?: number; direction?: number }): HTMLCanvasElement;
export const shape: { rect(w: number, h: number): Pt[]; [k: string]: any };
export function roughen(pts: Pt[], r: () => number, o?: { amp?: number | null; step?: number | null; period?: number; tear?: number; keepBase?: boolean }): Pt[];
