// Types for papercraft's paper-sound.js (MIT, third-party/papercraft-LICENSE.txt).
export function hashSeed(...parts: unknown[]): number;
export const FLAP_PRESETS: Record<string, any>;
export class PaperSound {
  constructor(o?: { spacing?: number; spacingJitter?: number; maxVoices?: number; falloff?: number; volume?: number; groupWindow?: number; flap?: any });
  ctx: AudioContext | null;
  unlock(): void;
  flap(o?: { size?: number; up?: boolean; pan?: number; distance?: number; seed?: number | null; key?: string | null }): void;
  [k: string]: any;
}
