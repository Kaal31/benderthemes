// Short synthesized UI sounds: a soft glassy tick for the menu, an airy whoosh when the cards slide, a rising chime to
// launch. No audio files ship with the theme.
import { getSettings } from "../settings";

type Kind = "tick" | "move" | "select" | "back" | "launch" | "flyIn" | "flyOut";
let ctx: AudioContext | null = null;
const audio = (): AudioContext | null => {
  try {
    ctx = ctx ?? new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

function tone(c: AudioContext, f0: number, f1: number, dur: number, gain: number, type: OscillatorType, at = 0) {
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function sweep(c: AudioContext, dur: number, gain: number, f0: number, f1: number) {
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(f0, c.currentTime);
  f.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

function whoosh(c: AudioContext, dur: number, gain: number) {
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(700, c.currentTime);
  f.frequency.exponentialRampToValueAtTime(2600, c.currentTime + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

export function sfx(kind: Kind) {
  const s = getSettings();
  if (!s.sounds || s.volume <= 0) return;
  const v = s.volume / 100;
  const c = audio();
  if (!c) return;
  if (kind === "tick") tone(c, 2400, 2100, 0.05, 0.05 * v, "sine");
  else if (kind === "move") {
    whoosh(c, 0.22, 0.07 * v);
    tone(c, 1500, 1800, 0.07, 0.03 * v, "sine");
  } else if (kind === "select") {
    tone(c, 1200, 1210, 0.09, 0.06 * v, "sine");
    tone(c, 1800, 1810, 0.12, 0.05 * v, "sine", 0.06);
  } else if (kind === "back") tone(c, 1400, 800, 0.1, 0.05 * v, "sine");
  else if (kind === "flyIn") sweep(c, 1.4, 0.09 * v, 3200, 500);
  else if (kind === "flyOut") {
    sweep(c, 1.6, 0.11 * v, 450, 4200);
    tone(c, 70, 240, 1.4, 0.03 * v, "sawtooth");
  } else if (kind === "launch") {
    whoosh(c, 0.7, 0.1 * v);
    [880, 1320, 1760].forEach((f, i) => tone(c, f, f * 1.01, 0.3, 0.05 * v, "sine", i * 0.08));
  }
}
