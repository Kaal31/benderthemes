// A game as a VHS tape: a clamshell sleeve (cover on top, back underneath, the spine towards you) with a black
// cassette inside. The sleeve is painted from the game's Steam art; the cassette gets a hand-written label.
import * as THREE from "three";
import { HAND_TOOLS, handWidth, makeHand, writeHand } from "./hand";
import type { Game } from "../host";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildCassette } from "./cassette";
import { clamshell, CoverStyle, paintEnds, Painted, studio } from "./covers";
import { getSettings } from "../settings";
import { catSticker, drawCatSticker } from "./sticker";
import { scrawl } from "./scrawl";
import { avgColor, canvas, cover, loadImg, printLook, rng, texFrom } from "./tex";

export const TAPE = { l: 0.205, t: 0.03, d: 0.12 };
export { CASSETTE } from "./cassette";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
/** a painted face: always drawn over the case it sits on, at any angle (no fighting with the plastic underneath) */
const skin = () => lam({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });

// plane orientations on the sleeve (see the notes in world.ts): cover art's top edge points to -x
const COVER_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0));
const BACK_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0));

function ellipsize(g: CanvasRenderingContext2D, s: string, max: number) {
  if (g.measureText(s).width <= max) return s;
  while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

/** shorten to fit, measured however the writing is measured */
function fitBy(meas: (s: string) => number, s: string, max: number) {
  if (meas(s) <= max) return s;
  while (s.length > 1 && meas(s + "…") > max) s = s.slice(0, -1);
  return s + "…";
}

function vhsBadge(g: CanvasRenderingContext2D, x: number, y: number, s: number, fg = "#fff", bg = "#000") {
  g.save();
  g.fillStyle = bg;
  g.fillRect(x, y, s * 2.3, s);
  g.strokeStyle = fg;
  g.lineWidth = Math.max(1, s * 0.08);
  g.strokeRect(x + s * 0.08, y + s * 0.08, s * 2.3 - s * 0.16, s - s * 0.16);
  g.fillStyle = fg;
  g.font = `900 ${Math.round(s * 0.62)}px Arial Black, Arial`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("VHS", x + s * 1.15, y + s * 0.54);
  g.restore();
}

const hue = (rgb: [number, number, number], k: number) => `rgb(${rgb.map((v) => Math.round(Math.min(255, v * k))).join(",")})`;

export function paintSpine(name: string, rgb: [number, number, number] | null, idx: number) {
  const W = 768, H = 112;
  const [c, g] = canvas(W, H);
  const base: [number, number, number] = rgb ?? ([[60, 40, 110], [30, 70, 120], [110, 40, 60], [40, 90, 70]][idx % 4] as any);
  g.fillStyle = hue(base, 0.5);
  g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "rgba(255,255,255,0.22)");
  gr.addColorStop(0.5, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(0,0,0,0.35)");
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#f4f1e8";
  g.fillRect(0, 0, W, 6);
  g.fillRect(0, H - 6, W, 6);
  vhsBadge(g, 12, 30, 52);
  // the title as big as the spine allows: shrink only if it won't fit
  const t = name.toUpperCase();
  let size = 66;
  g.font = `900 ${size}px Arial Narrow, Arial`;
  while (size > 34 && g.measureText(t).width > W - 160) {
    size -= 2;
    g.font = `900 ${size}px Arial Narrow, Arial`;
  }
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  g.shadowColor = "#000";
  g.shadowBlur = 4;
  g.fillText(ellipsize(g, t, W - 150), 140, H / 2 + 3);
  g.shadowBlur = 0;
  return c;
}

/** years on a rental shelf: scuffs, whitened corners, yellowed plastic, the clamshell's glare */
function wear(g: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const r = rng(seed);
  g.fillStyle = "rgba(255,226,170,0.07)";
  g.fillRect(0, 0, W, H);
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    const rg = g.createRadialGradient(x, y, 0, x, y, 26 + r() * 30);
    rg.addColorStop(0, "rgba(255,255,255,0.35)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg;
    g.fillRect(x - 60, y - 60, 120, 120);
  }
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.04 + r() * 0.12})`;
    g.lineWidth = r() < 0.8 ? 1 : 2;
    g.beginPath();
    const x = r() * W, y = r() * H, a = r() * Math.PI, l = 6 + r() * 50;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.08})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  const sh = g.createLinearGradient(0, 0, W, H);
  sh.addColorStop(0, "rgba(255,255,255,0.16)");
  sh.addColorStop(0.22, "rgba(255,255,255,0)");
  sh.addColorStop(0.58, "rgba(255,255,255,0)");
  sh.addColorStop(0.61, "rgba(255,255,255,0.1)");
  sh.addColorStop(0.65, "rgba(255,255,255,0)");
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
}

/** rental-store stickers: a round "be kind" one, a price tag, a scrap of a peeled-off one */
function stickers(g: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const r = rng(seed * 7 + 3);
  if (r() < 0.75) {
    const x = r() < 0.5 ? 70 : W - 70, y = H - 150 - r() * 120;
    g.save();
    g.translate(x, y);
    g.rotate((r() - 0.5) * 0.6);
    g.fillStyle = ["#f2a516", "#e8442f", "#2f9be8", "#f0e04a"][Math.floor(r() * 4)];
    g.beginPath();
    g.arc(0, 0, 44, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#1a1a1a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 15px Arial Black, Arial";
    g.fillText("BE KIND", 0, -14);
    g.font = "900 17px Arial Black, Arial";
    g.fillText("PLEASE", 0, 3);
    g.fillText("REWIND", 0, 21);
    g.restore();
  }
  if (r() < 0.6) {
    g.save();
    g.translate(W - 76, 100 + r() * 30);
    g.rotate((r() - 0.5) * 0.25);
    g.fillStyle = "#fbf7ea";
    g.fillRect(-46, -18, 92, 36);
    g.strokeStyle = "#d93a3a";
    g.lineWidth = 2;
    g.strokeRect(-42, -14, 84, 28);
    g.fillStyle = "#d93a3a";
    g.font = "900 20px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(["$2.99", "$1.99", "$3.49", "99¢"][Math.floor(r() * 4)], 0, 1);
    g.restore();
  }
  if (r() < 0.4) {
    g.fillStyle = "rgba(240,236,220,0.55)";
    g.beginPath();
    const x = 20 + r() * (W - 80), y = 80 + r() * (H - 200);
    g.moveTo(x, y);
    g.lineTo(x + 30, y + 4);
    g.lineTo(x + 18, y + 22);
    g.closePath();
    g.fill();
  }
}

export function paintCover(name: string, art: HTMLImageElement | null, seed = 1) {
  const W = 420, H = 716;
  const [c, g] = canvas(W, H);
  const r = rng(seed);
  g.fillStyle = "#0b0b10";
  g.fillRect(0, 0, W, H);
  // top band: the format logo and the striped bar every sleeve of the era had
  const band = 58;
  g.fillStyle = "#101014";
  g.fillRect(0, 0, W, band);
  ["#e8442f", "#f2a516", "#f0e04a", "#3fbf6a", "#2f9be8"].forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(W - 170 + i * 30, 12, 26, 6);
  });
  vhsBadge(g, 14, 12, 34);
  g.fillStyle = "#d9d6cc";
  g.font = "bold 15px Arial";
  g.textAlign = "right";
  g.textBaseline = "middle";
  g.fillText("HI-FI STEREO", W - 16, 38);
  // the art, full bleed between the bands
  const top = band, bot = H - 64;
  if (art) {
    cover(g, art, 0, top, W, bot - top);
    printLook(g, 0, top, W, bot - top, { rim: 10 });
  }
  else {
    const gr = g.createLinearGradient(0, top, 0, bot);
    gr.addColorStop(0, "#2c1f5c");
    gr.addColorStop(1, "#0d0a24");
    g.fillStyle = gr;
    g.fillRect(0, top, W, bot - top);
    g.fillStyle = "#fff";
    g.font = "900 44px Arial";
    g.textAlign = "center";
    const words = name.toUpperCase().split(" ");
    let line = "", y = 300;
    for (const w of words) {
      if (g.measureText(line + " " + w).width > W - 60 && line) {
        g.fillText(line, W / 2, y);
        y += 52;
        line = w;
      } else line = line ? line + " " + w : w;
    }
    g.fillText(line, W / 2, y);
  }
  const sd = g.createLinearGradient(0, top, 0, top + 14);
  sd.addColorStop(0, "rgba(0,0,0,0.5)");
  sd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = sd;
  g.fillRect(0, top, W, 14);
  // bottom band: rating box, title, label
  g.fillStyle = "#101014";
  g.fillRect(0, bot, W, H - bot);
  g.strokeStyle = "#fff";
  g.lineWidth = 2;
  g.strokeRect(14, bot + 14, 38, 36);
  g.fillStyle = "#fff";
  g.font = "900 17px Arial";
  g.textAlign = "center";
  g.fillText(["NR", "PG", "13", "R"][Math.floor(r() * 4)], 33, bot + 33);
  g.textAlign = "left";
  g.font = "bold 18px Arial";
  g.fillText(ellipsize(g, name.toUpperCase(), W - 220), 64, bot + 26);
  g.fillStyle = "#9a97a8";
  g.font = "bold 11px Arial";
  g.fillText("DECK HOME VIDEO", 64, bot + 46);
  g.font = "italic bold 13px Georgia";
  g.textAlign = "right";
  g.fillText("COLOR · 1 CASSETTE", W - 14, bot + 36);
  stickers(g, W, H, seed);
  wear(g, W, H, seed);
  return c;
}

export function paintBack(game: Game, shot: HTMLImageElement | null, rgb: [number, number, number] | null) {
  const W = 420, H = 716;
  const [c, g] = canvas(W, H);
  g.fillStyle = rgb ? hue(rgb, 0.22) : "#141020";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff";
  g.font = "900 26px Arial";
  g.textBaseline = "top";
  g.fillText(ellipsize(g, game.name.toUpperCase(), W - 36), 18, 20);
  g.fillStyle = "#f2a516";
  g.font = "italic bold 15px Georgia";
  g.fillText("The tape everyone has been talking about.", 18, 54);
  if (shot) {
    // three "stills", like the back of every sleeve: one big, two crops
    cover(g, shot, 18, 86, W - 36, 190);
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.strokeRect(18, 86, W - 36, 190);
    const sw = (W - 36 - 12) / 2;
    const iw = shot.naturalWidth || shot.width, ih = shot.naturalHeight || shot.height; // (a painted canvas has no natural size)
    for (let i = 0; i < 2; i++) {
      const x = 18 + i * (sw + 12);
      g.drawImage(shot, iw * (i ? 0.55 : 0.05), ih * (i ? 0.35 : 0.1), iw * 0.4, ih * 0.5, x, 290, sw, 100);
      g.strokeRect(x, 290, sw, 100);
    }
  }
  g.font = "14px Arial";
  g.fillStyle = "#e2def0";
  const hrs = game.mins ? `${(game.mins / 60).toFixed(game.mins < 600 ? 1 : 0)} HOURS ON THE CLOCK` : "STILL IN THE SHRINK-WRAP";
  const lines = [
    hrs,
    game.last ? `LAST WATCHED ${new Date(game.last * 1000).toLocaleDateString()}` : "NEVER PLAYED",
    game.installed ? "READY TO PLAY" : "NOT INSTALLED",
    game.deck === 3 ? "DECK VERIFIED" : game.deck === 2 ? "DECK PLAYABLE" : "",
  ].filter(Boolean);
  lines.forEach((l, i) => g.fillText(l, 18, 408 + i * 22));
  g.fillStyle = "rgba(255,255,255,0.22)";
  for (let i = 0; i < 5; i++) g.fillRect(18, 506 + i * 12, (W - 36) * (0.55 + ((i * 37) % 40) / 100), 5);
  g.fillStyle = "#fff";
  g.fillRect(18, H - 104, 140, 70);
  g.fillStyle = "#000";
  for (let x = 26, i = 0; x < 150; i++) {
    const w = 1 + ((i * 7 + game.appid) % 3);
    g.fillRect(x, H - 96, w, 46);
    x += w + 1 + ((i * 3) % 2);
  }
  g.font = "11px monospace";
  g.fillText(String(game.appid).padStart(11, "0"), 30, H - 46);
  vhsBadge(g, W - 100, H - 92, 36);
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.font = "10px Arial";
  g.fillText("RECORDED IN SP MODE  ·  COLOR  ·  NTSC", 18, H - 22);
  wear(g, W, H, game.appid + 99);
  return c;
}

/** the handwriting on cassette labels: a bundled hand font if there is one, then whatever hand fonts the system has */
export const HAND_FONT = '"Rewind Hand", "Permanent Marker", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const SCRIPT_FONT = '"Rewind Script", "Segoe Script", "Lucida Handwriting", "Brush Script MT", "Apple Chancery", cursive';
const TYPE_FONT = '"Courier New", Courier, "Nimbus Mono PS", "Liberation Mono", monospace';
const DYMO_FONT = '"Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';

export type Tool = "marker" | "ballpoint" | "fountain" | "pencil" | "felt" | "typewriter" | "dymo";
export const TOOLS: Tool[] = ["marker", "ballpoint", "fountain", "pencil", "felt", "dymo", "typewriter"];
export const TOOL_NAMES: Record<Tool, string> = {
  marker: "MARKER", ballpoint: "BALLPOINT", fountain: "FOUNTAIN PEN", pencil: "PENCIL", felt: "FELT-TIP", dymo: "LABEL MAKER", typewriter: "TYPEWRITER",
};
/** the colours each instrument comes in (Y on the nightstand steps through them) */
export const PALETTES: Record<Tool, string[]> = {
  marker: ["#141414", "#b01e1a", "#1e3a9a", "#1c6b34"],
  ballpoint: ["#1d2a8a", "#1a1a22", "#b01e1a", "#1c6b34"],
  fountain: ["#14204f", "#0c0c12", "#5a3416", "#5b1a5e"],
  pencil: ["#5a5a60", "#3a3a40", "#b0402a", "#2a5aa0"],
  felt: ["#d0367a", "#2a8fd6", "#e07a14", "#7a3cc4", "#2aa060"],
  typewriter: ["#1a1a1a", "#a3201c"],
  dymo: ["#1c1c1c", "#b01e1a", "#1e3a9a", "#1c6b34"],
};
interface Pen { tool: Tool; col: string; font: string; weight: string; size: number; caps: boolean; tape?: string }

/**
 * Label stock: 0 a ruled cream index sticker, 1 a plain white sticker, 2 brown kraft paper, 3 a strip of masking tape
 * with torn ends, 4 a pastel coloured sticker, 5 an old factory-printed label with a TITLE line.
 */
function paper(g: CanvasRenderingContext2D, w: number, h: number, kind: number, r: () => number) {
  const grain = (n: number, a: number) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * a})` : `rgba(60,40,20,${r() * a})`;
      g.fillRect(r() * w, r() * h, 1 + r(), 1 + r());
    }
  };
  switch (kind) {
    case 1: // plain white sticker, a soft sheen
      g.fillStyle = "#f7f6f2";
      g.fillRect(0, 0, w, h);
      grain(300, 0.05);
      break;
    case 2: { // kraft paper: brown, fibrous
      g.fillStyle = ["#c9a878", "#bf9d6c", "#d2b386"][Math.floor(r() * 3)];
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        g.strokeStyle = `rgba(90,60,30,${0.05 + r() * 0.1})`;
        g.lineWidth = 1;
        g.beginPath();
        const x = r() * w, y = r() * h;
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 20, y + (r() - 0.5) * 4);
        g.stroke();
      }
      grain(500, 0.08);
      break;
    }
    case 3: { // masking tape: translucent beige, torn at both ends, on the cassette's black plastic
      g.fillStyle = "#1c1c22";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(226,212,170,0.94)";
      g.beginPath();
      g.moveTo(8, 4);
      for (let y = 4; y <= h - 4; y += 6) g.lineTo(4 + r() * 8, y);
      g.lineTo(w - 8, h - 4);
      for (let y = h - 4; y >= 4; y -= 6) g.lineTo(w - 4 - r() * 8, y);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(10, 6, w - 20, 4);
      grain(400, 0.06);
      break;
    }
    case 4: // pastel sticker
      g.fillStyle = ["#f6e98a", "#f5c3d4", "#bfe8cf", "#bcd6f2"][Math.floor(r() * 4)];
      g.fillRect(0, 0, w, h);
      grain(250, 0.05);
      break;
    case 5: { // an old factory label: printed border, a TITLE line, little boxes for SP / LP / EP
      g.fillStyle = "#efeadb";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(40,60,140,0.6)";
      g.lineWidth = 2;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = "rgba(40,60,140,0.75)";
      g.font = "bold 9px Arial";
      g.textBaseline = "top";
      g.fillText("TITLE", 8, 7);
      g.fillRect(40, 52, w - 120, 1);
      ["SP", "LP", "EP"].forEach((t, i) => {
        g.strokeRect(w - 70 + i * 21, 8, 9, 9);
        g.fillText(t, w - 70 + i * 21 - 1, 19);
      });
      grain(250, 0.05);
      break;
    }
    default: // the ruled cream index sticker
      g.fillStyle = ["#f3efe2", "#efe8d2", "#f5f2ea", "#ece3c8"][Math.floor(r() * 4)];
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(200,60,60,0.45)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 13);
      g.lineTo(w, 13);
      g.stroke();
      g.strokeStyle = "rgba(90,120,200,0.22)";
      g.lineWidth = 1;
      for (const y of [34, 52]) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
  }
}

/** a little drawing: a smiley, a heart, a star, a flower, a lightning bolt or a spiral */
function doodle(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, kind: number, r: () => number) {
  g.save();
  g.translate(x, y);
  g.rotate((r() - 0.5) * 0.4);
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = Math.max(1.4, s * 0.12);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  switch (kind) {
    case 0: // smiley
      g.arc(0, 0, s, 0, Math.PI * 2);
      g.moveTo(s * 0.55, s * 0.15);
      g.arc(0, s * 0.1, s * 0.55, 0.15, Math.PI - 0.15);
      g.stroke();
      g.beginPath();
      g.arc(-s * 0.35, -s * 0.3, s * 0.1, 0, Math.PI * 2);
      g.arc(s * 0.35, -s * 0.3, s * 0.1, 0, Math.PI * 2);
      g.fill();
      break;
    case 1: // heart
      g.moveTo(0, s * 0.8);
      g.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.6, -s * 1.1, 0, -s * 0.35);
      g.bezierCurveTo(s * 0.6, -s * 1.1, s * 1.4, -s * 0.2, 0, s * 0.8);
      g.stroke();
      break;
    case 2: // star
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        if (i) g.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        else g.moveTo(Math.cos(a) * s, Math.sin(a) * s);
      }
      g.stroke();
      break;
    case 3: // flower
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5;
        g.moveTo(Math.cos(a) * s * 0.55 + s * 0.35, Math.sin(a) * s * 0.55);
        g.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.35, 0, Math.PI * 2);
      }
      g.stroke();
      break;
    case 4: // lightning
      g.moveTo(s * 0.2, -s);
      g.lineTo(-s * 0.4, s * 0.1);
      g.lineTo(s * 0.15, s * 0.1);
      g.lineTo(-s * 0.2, s);
      g.stroke();
      break;
    default: // spiral
      for (let i = 0; i < 40; i++) {
        const a = i * 0.4, rr = (i / 40) * s;
        if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.moveTo(0, 0);
      }
      g.stroke();
  }
  g.restore();
}

/** the pen for an instrument in a colour (your own labels) */
export function toolPen(tool: Tool, col: string): Pen {
  switch (tool) {
    case "marker": return { tool, col, font: HAND_FONT, weight: "bold ", size: 34, caps: false };
    case "ballpoint": return { tool, col, font: HAND_FONT, weight: "", size: 28, caps: false };
    case "fountain": return { tool, col, font: SCRIPT_FONT, weight: "", size: 32, caps: false };
    case "pencil": return { tool, col, font: HAND_FONT, weight: "", size: 28, caps: false };
    case "felt": return { tool, col, font: HAND_FONT, weight: "bold ", size: 30, caps: false };
    case "typewriter": return { tool, col, font: TYPE_FONT, weight: "bold ", size: 26, caps: false };
    default: return { tool, col: "#f4f4f4", font: DYMO_FONT, weight: "bold ", size: 24, caps: true, tape: col };
  }
}

/** which writing tool (and colour) a game's label was done with */
function choosePen(r: () => number): Pen {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const tool = pick<Tool>(["marker", "marker", "ballpoint", "ballpoint", "fountain", "pencil", "felt", "typewriter", "dymo"]);
  switch (tool) {
    case "marker":
      return { tool, col: pick(["#141414", "#141414", "#b01e1a", "#1e3a9a", "#1c6b34"]), font: HAND_FONT, weight: "bold ", size: 34, caps: r() < 0.5 };
    case "ballpoint":
      return { tool, col: pick(["#1d2a8a", "#1d2a8a", "#1a1a22"]), font: HAND_FONT, weight: "", size: 28, caps: false };
    case "fountain":
      return { tool, col: pick(["#14204f", "#0c0c12", "#5a3416"]), font: SCRIPT_FONT, weight: "", size: 32, caps: false };
    case "pencil":
      return { tool, col: "#5a5a60", font: HAND_FONT, weight: "", size: 28, caps: false };
    case "felt":
      return { tool, col: pick(["#d0367a", "#2a8fd6", "#e07a14", "#7a3cc4"]), font: HAND_FONT, weight: "bold ", size: 30, caps: false };
    case "typewriter":
      return { tool, col: r() < 0.8 ? "#1a1a1a" : "#a3201c", font: TYPE_FONT, weight: "bold ", size: 26, caps: r() < 0.5 };
    default:
      return { tool, col: "#f4f4f4", font: DYMO_FONT, weight: "bold ", size: 24, caps: true };
  }
}

/**
 * A cassette label, done by hand (or by machine): each game gets its own writing tool and colour — a thick marker, a
 * ballpoint, an elegant fountain pen, a pencil, a felt-tip, a typewriter or a label maker — its own slips of the pen
 * (scrawl.ts), a slight tilt, and a correction done the way that tool would do it.
 */
export function paintLabel(name: string, w = 360, h = 64, seed = 1, plain = false, custom?: { t: string; tool: string; c: string; f?: number } | null, layer: "all" | "paper" | "ink" = "all") {
  const [c, g] = canvas(w, h);
  const r = rng(seed * 31 + name.length);
  // the system tapes are all done alike: black marker, capitals, spelt right
  const pen: Pen = custom && TOOLS.includes(custom.tool as Tool) ? toolPen(custom.tool as Tool, custom.c)
    : plain ? { tool: "marker", col: "#141414", font: HAND_FONT, weight: "bold ", size: 34, caps: true } : choosePen(r);
  // the label stock (its own random, so it doesn't change which pen a tape got); the page tapes all use white stickers
  if (layer !== "ink") paper(g, w, h, plain ? 1 : Math.floor(rng(seed * 7 + 3)() * 6), rng(seed * 13 + 5));
  if (layer === "paper") return c;
  // your own label is written exactly as you typed it
  const sc = custom ? ({ text: custom.t } as ReturnType<typeof scrawl>) : plain ? ({ text: name } as ReturnType<typeof scrawl>) : scrawl(name, seed);
  const caps = (s: string) => (pen.caps ? s.toUpperCase() : s);
  const before = sc.before ? caps(sc.before) + " " : "";
  const struck = sc.struck ? caps(sc.struck) : "";
  const text = caps(sc.text);
  const full = struck ? `${before}${struck}  ${text}` : text;
  let px = pen.size;
  // pens write in a hand made of strokes (hand.ts), each tape's writer with their own; machines use their typefaces
  const byHand = HAND_TOOLS.includes(pen.tool);
  const hd = makeHand(rng(seed * 17 + 11), pen.tool, custom?.f);
  if (custom?.f === 1) pen.caps = true; // the CAPITALS hand
  let fk = 1;
  const setFont = (k = 1) => {
    fk = k;
    g.font = `${pen.weight}${Math.round(px * k)}px ${pen.font}`;
  };
  setFont();
  const CAP = 0.74; // a hand's cap height, against the font size it stands in for
  const meas = (s: string) => (byHand ? handWidth(s, px * fk * CAP, hd) : g.measureText(s).width);
  const room = pen.tool === "dymo" ? w - 50 : w - 40;
  while (px > 14 && meas(full) > room) {
    px -= 1;
    setFont();
  }

  // a label maker: a strip of coloured embossing tape stuck on the label, raised white capitals
  if (pen.tool === "dymo") {
    const tapeCol = pen.tape ?? ["#1c1c1c", "#b01e1a", "#1e3a9a", "#1c6b34"][Math.floor(r() * 4)];
    // embossed letters sit a pixel apart; shrink until the strip fits on the label
    const shown = struck ? before + "X".repeat(Math.max(2, Math.min(6, struck.length))) + " " + text : text;
    const stripW = () => g.measureText(shown).width + [...shown].length + 28;
    while (px > 12 && stripW() > w - 20) {
      px -= 1;
      setFont();
    }
    const tw = Math.min(w - 20, stripW());
    g.save();
    g.translate(10, 22);
    g.rotate((r() - 0.5) * 0.03);
    g.fillStyle = tapeCol;
    g.fillRect(0, 0, tw, 30);
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.fillRect(0, 0, tw, 3);
    g.textBaseline = "middle";
    let x = 14;
    const emboss = (s: string) => {
      for (const ch of s) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillText(ch, x + 1, 17);
        g.fillStyle = "rgba(255,255,255,0.92)";
        g.fillText(ch, x, 16);
        x += g.measureText(ch).width + 1;
      }
    };
    emboss(before);
    if (struck) {
      // a mistake on a label maker: a stray strip of X's punched before the right word
      emboss("X".repeat(Math.max(2, Math.min(6, struck.length))) + " ");
    }
    emboss(text);
    g.restore();
    return c;
  }

  g.save();
  g.translate(12 + r() * 6, 38 + (r() - 0.5) * 4);
  // typed text sits square on the label; handwriting tilts a little
  if (pen.tool !== "typewriter") g.rotate((r() - 0.5) * 0.07);
  g.textBaseline = "middle";

  /**
   * Hand-made letters: whatever font draws them, each letter sits a little off the line, turns a little and differs a
   * little in size (seeded per game), so no two labels look stamped from the same font.
   */
  const wobble = pen.tool === "marker" || pen.tool === "felt" ? 0.05 : pen.tool === "fountain" ? 0.025 : 0.035;
  const hand = (s: string, x: number, paint: (ch: string) => void) => {
    let cx = x;
    for (const ch of s) {
      const cw = g.measureText(ch).width;
      g.save();
      g.translate(cx + cw / 2, (r() - 0.5) * px * 0.12);
      g.rotate((r() - 0.5) * wobble * 2);
      const k = 1 + (r() - 0.5) * 0.12;
      g.scale(k, k);
      g.translate(-cw / 2, 0);
      paint(ch);
      g.restore();
      cx += cw * (0.96 + r() * 0.08);
    }
    return cx - x;
  };

  /** write `s` at x in the pen's manner; returns the width written */
  const write = (s: string, x: number) => {
    if (byHand) return writeHand(g, s, x, 0, px * fk * CAP, hd, pen.tool, pen.col, r, pen.font);
    switch (pen.tool) {
      case "typewriter": {
        // each key strikes a little off-line, with uneven ribbon ink
        let cx = x;
        for (const ch of s) {
          g.globalAlpha = 0.7 + r() * 0.3;
          g.fillStyle = pen.col;
          g.fillText(ch, cx + (r() - 0.5) * 0.8, (r() - 0.5) * 1.6);
          cx += g.measureText(ch).width;
        }
        g.globalAlpha = 1;
        return cx - x;
      }
      case "marker": {
        // a thick tip: the letters are stroked as well as filled, and the ink bleeds a touch
        g.lineJoin = "round";
        g.lineWidth = Math.max(2, px * 0.09);
        g.strokeStyle = pen.col;
        g.fillStyle = pen.col;
        g.shadowColor = pen.col;
        g.shadowBlur = 1.2;
        const mw = hand(s, x, (ch) => {
          g.strokeText(ch, 0, 0);
          g.fillText(ch, 0, 0);
        });
        g.shadowBlur = 0;
        return mw;
      }
      case "pencil": {
        // graphite: light, and grainy where the paper's tooth shows through
        g.fillStyle = pen.col;
        g.globalAlpha = 0.75;
        const sw = hand(s, x, (ch) => g.fillText(ch, 0, 0));
        g.globalAlpha = 1;
        g.globalCompositeOperation = "destination-out";
        for (let i = 0; i < sw * 3; i++) {
          g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.35})`;
          g.fillRect(x + r() * sw, (r() - 0.5) * px, 1, 1);
        }
        g.globalCompositeOperation = "source-over";
        return sw;
      }
      case "fountain": {
        // a nib: fine lines, and ink pooled where each word starts
        g.fillStyle = pen.col;
        const fw = hand(s, x, (ch) => g.fillText(ch, 0, 0));
        g.globalAlpha = 0.35;
        g.fillText(s.slice(0, 1), x + 0.6, 0.4);
        g.globalAlpha = 1;
        return fw;
      }
      case "ballpoint": {
        // a ballpoint skips a little: pressure varies along the word
        g.fillStyle = pen.col;
        const bw = hand(s, x, (ch) => {
          g.globalAlpha = 0.8 + r() * 0.2;
          g.fillText(ch, 0, 0);
        });
        g.globalAlpha = 1;
        return bw;
      }
      default: {
        g.fillStyle = pen.col;
        g.shadowColor = pen.col;
        g.shadowBlur = 0.5;
        const dw = hand(s, x, (ch) => g.fillText(ch, 0, 0));
        g.shadowBlur = 0;
        return dw;
      }
    }
  };

  let x0 = 0;
  if (struck) {
    if (before) x0 += write(before, 0);
    const sx = x0;
    const sw = write(struck, sx);
    g.strokeStyle = pen.col;
    g.lineCap = "round";
    if (pen.tool === "typewriter") {
      // typed over with x's
      let cx = sx;
      const xw = g.measureText("x").width;
      while (cx < sx + sw - xw * 0.5) {
        g.fillStyle = pen.col;
        g.fillText("x", cx, 0);
        cx += xw;
      }
    } else if (pen.tool === "fountain") {
      // one neat line through it
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(sx - 1, 0);
      g.lineTo(sx + sw + 1, -1);
      g.stroke();
    } else {
      // scribbled through
      g.lineWidth = pen.tool === "marker" ? Math.max(2.5, px * 0.12) : Math.max(1.4, px * 0.07);
      g.beginPath();
      g.moveTo(sx - 2, -px * 0.05);
      for (let i = 1; i <= 6; i++) g.lineTo(sx + (sw + 4) * (i / 6) - 2, (i % 2 ? -1 : 1) * px * 0.12 - px * 0.05);
      g.stroke();
    }
    setFont();
    x0 = sx + sw + meas("  ");
  }
  const shown = byHand ? fitBy(meas, text, room - x0) : ellipsize(g, text, room - x0);
  const tw = x0 + write(shown, x0);
  g.strokeStyle = pen.col;
  g.lineCap = "round";
  // (your own labels are exactly as you wrote them: no flourishes added)
  if (!plain && !custom && pen.tool !== "typewriter" && r() < 0.35) {
    // a quick underline
    g.lineWidth = pen.tool === "marker" ? 2.6 : pen.tool === "fountain" ? 1 : 1.6;
    g.beginPath();
    g.moveTo(x0, px * 0.5);
    g.quadraticCurveTo((x0 + tw) * 0.5, px * 0.5 + (r() - 0.5) * 5, tw, px * 0.45);
    g.stroke();
  } else if (!plain && !custom && r() < 0.35 && tw < w - 80) {
    // or a little note after the name: the recording speed
    setFont(0.6);
    write("SP", tw + 12);
  }
  // very rarely, a little doodle after the name, in the same pen
  if (!plain && !custom && r() < 0.04 && tw < w - 60) doodle(g, tw + 26, 0, px * 0.42, pen.col, Math.floor(r() * 6), r);
  g.restore();
  return c;
}

/** a tape's three faces in any style */
export function paintTape(style: CoverStyle, game: Game, art: HTMLImageElement | null, shot: HTMLImageElement | null, rgb: [number, number, number] | null, idx: number): Painted {
  if (style === "clamshell") return clamshell(game, art, shot, rgb);
  if (style === "studio") return studio(game, art, shot, rgb);
  return { cover: paintCover(game.name, art, game.appid), back: paintBack(game, shot, rgb), spine: paintSpine(game.name, rgb, idx) };
}

export class Tape {
  group = new THREE.Group();
  /** the sleeve's parts, in the group */
  sleeve: THREE.Mesh;
  coverMat = skin();
  backMat = skin();
  spineMat = skin();
  topMat = skin();
  bottomMat = skin();
  edgeMat = skin();
  cassette = new THREE.Group();
  /** the case's halves: the base carries the back cover, the lid (hinged at the spine) the front cover */
  base = new THREE.Group();
  lid = new THREE.Group();
  labelMat = lam({ color: 0xffffff });
  /** resting place in its stack */
  home = new THREE.Vector3();
  homeQ = new THREE.Quaternion();
  stack = 0;
  level = 0;
  /** 0..1: how far it slides out of the stack when focused */
  out = 0;
  hero: HTMLImageElement | null = null;
  logo: HTMLImageElement | null = null;
  rgb: [number, number, number] | null = null;
  private loading = false;

  /** the parts nobody can see while it lies shut in a pile (its back, face down, and the inside of the case) */
  private hidden: THREE.Mesh[] = [];
  /** the case as two halves with every side face split between them (so the lid can open) */
  private split: THREE.Mesh[] = [];
  /** the same case shut, in one piece: one box and whole side faces (drawn instead of `split` while it lies idle) */
  private whole = new THREE.Group();
  private coverMesh!: THREE.Mesh;
  private idle = false;
  private covered = false;
  /**
   * Lying shut in its pile: the parts nobody can see aren't drawn, the case is drawn in one piece (half the draw
   * calls), and with another tape lying on it its cover isn't drawn either. In your hands it's all there again.
   */
  setIdle(on: boolean, covered = false) {
    covered = on && covered;
    if (on === this.idle && covered === this.covered) return;
    this.idle = on;
    this.covered = covered;
    for (const m of this.hidden) m.visible = !on;
    if (this.system) return;
    for (const m of this.split) m.visible = !on;
    this.whole.visible = on;
    this.coverMesh.visible = !covered;
  }

  constructor(public game: Game, public idx: number, style: CoverStyle = "clamshell") {
    this.style = style;
    // the case, in two halves so a clamshell can open on its spine hinge: the base (back cover) and the lid (front
    // cover), each a softly rounded box with painted skins just proud of it. Slipcovers stay shut; their cassette slides
    // out of the open end instead.
    const plastic = lam({ color: 0x15151b });
    const L = TAPE.l, T = TAPE.t, D = TAPE.d, h2 = T / 2;
    this.base.position.set(0, 0, 0);
    this.group.add(this.base);
    // the lid hinges along the spine edge, where the halves meet
    this.lid.position.set(0, 0, D / 2);
    this.group.add(this.lid);
    const baseBox = new THREE.Mesh(new RoundedBoxGeometry(L, h2, D, 2, 0.0022), plastic);
    this.split.push(baseBox);
    baseBox.position.set(0, -h2 / 2, 0);
    this.base.add(baseBox);
    const lidBox = new THREE.Mesh(new RoundedBoxGeometry(L, h2, D, 2, 0.0022), plastic);
    this.split.push(lidBox);
    lidBox.position.set(0, h2 / 2, -D / 2);
    this.lid.add(lidBox);
    this.sleeve = baseBox;
    // a plane, optionally only the upper or lower half of its texture (for faces split across the two halves)
    const mk = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, basis: THREE.Matrix4 | null, pos: THREE.Vector3, half?: "upper" | "lower") => {
      const geo = new THREE.PlaneGeometry(w, h);
      if (half) {
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setY(i, half === "upper" ? 0.5 + uv.getY(i) * 0.5 : uv.getY(i) * 0.5);
      }
      const m = new THREE.Mesh(geo, mat);
      if (basis) m.quaternion.setFromRotationMatrix(basis);
      m.position.copy(pos);
      parent.add(m);
      return m;
    };
    const e = 0.0006;
    // cover on the lid, back on the base
    this.coverMesh = mk(this.lid, D - 0.004, L - 0.004, this.coverMat, COVER_BASIS, new THREE.Vector3(0, h2 + e, -D / 2));
    this.hidden.push(mk(this.base, D - 0.004, L - 0.004, this.backMat, BACK_BASIS, new THREE.Vector3(0, -h2 - e, 0)));
    // spine, opening edge and both ends: the upper half rides on the lid, the lower half on the base
    const H = h2 - 0.002;
    this.split.push(
      mk(this.lid, L - 0.004, H, this.spineMat, null, new THREE.Vector3(0, H / 2, e), "upper"),
      mk(this.base, L - 0.004, H, this.spineMat, null, new THREE.Vector3(0, -H / 2, D / 2 + e), "lower"),
    );
    const turned = (m: THREE.Mesh, ry: number) => ((m.rotation.y = ry), m);
    this.split.push(
      turned(mk(this.lid, L - 0.004, H, this.edgeMat, null, new THREE.Vector3(0, H / 2, -D - e), "upper"), Math.PI),
      turned(mk(this.base, L - 0.004, H, this.edgeMat, null, new THREE.Vector3(0, -H / 2, -D / 2 - e), "lower"), Math.PI),
      turned(mk(this.lid, D - 0.004, H, this.topMat, null, new THREE.Vector3(-L / 2 - e, H / 2, -D / 2), "upper"), -Math.PI / 2),
      turned(mk(this.base, D - 0.004, H, this.topMat, null, new THREE.Vector3(-L / 2 - e, -H / 2, 0), "lower"), -Math.PI / 2),
      turned(mk(this.lid, D - 0.004, H, this.bottomMat, null, new THREE.Vector3(L / 2 + e, H / 2, -D / 2), "upper"), Math.PI / 2),
      turned(mk(this.base, D - 0.004, H, this.bottomMat, null, new THREE.Vector3(L / 2 + e, -H / 2, 0), "lower"), Math.PI / 2),
    );
    // the shut case in one piece (the lid's frame sits D/2 forward of the base's, so the halves meet at y 0)
    const W = this.whole;
    W.visible = false;
    this.group.add(W);
    const wholeBox = new THREE.Mesh(new RoundedBoxGeometry(L, T, D, 2, 0.0022), plastic);
    W.add(wholeBox);
    const HH = T - 0.004;
    mk(W, L - 0.004, HH, this.spineMat, null, new THREE.Vector3(0, 0, D / 2 + e));
    turned(mk(W, L - 0.004, HH, this.edgeMat, null, new THREE.Vector3(0, 0, -D / 2 - e)), Math.PI);
    turned(mk(W, D - 0.004, HH, this.topMat, null, new THREE.Vector3(-L / 2 - e, 0, 0)), -Math.PI / 2);
    turned(mk(W, D - 0.004, HH, this.bottomMat, null, new THREE.Vector3(L / 2 + e, 0, 0)), Math.PI / 2);
    // the inside of the case (seen when the lid is open): a dark tray
    const tray = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.006, D - 0.006), lam({ color: 0x0b0b0e }));
    tray.rotation.x = -Math.PI / 2;
    tray.position.set(0, -0.0008, 0);
    this.base.add(tray);
    const lidIn = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.006, D - 0.006), lam({ color: 0x0b0b0e }));
    lidIn.rotation.x = Math.PI / 2;
    lidIn.position.set(0, 0.0008, -D / 2);
    this.lid.add(lidIn);
    this.hidden.push(tray, lidIn);
    // the cassette (hidden inside the sleeve until it goes into the VCR)
    this.cassette.add(buildCassette(this.labelMat));
    this.cassette.visible = false;
    this.group.add(this.cassette);
    this.paint();
  }

  /** how the cassette comes out: a clamshell opens its lid; a slipcover lets it slide out of its open long side */
  /** a system tape: the Steam page it opens (it's a bare cassette, no case) */
  system: string | null = null;

  /** make this a bare cassette: no case, just the cassette with its label facing out */
  makeBare(page: string) {
    this.system = page;
    // its label on the spine, facing you from the pile (every one readable without sliding it out)
    this.cassette.clear();
    this.cassette.add(buildCassette(this.labelMat, "spine"));
    this.base.visible = false;
    this.lid.visible = false;
    this.cassette.visible = true;
    if (page === "internet") {
      // the INTERNET tape has a sticker slapped on its top as well (a bigger one than on the label)
      const tex = texFrom(catSticker(256, 128));
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.074, 0.037),
        new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      );
      m.rotation.set(-Math.PI / 2, 0, 0.12);
      // flat on the shell (a hair above it, and only a gentle depth nudge: it used to float higher than the gap to the
      // tape stacked on top, and drew through that tape)
      m.position.set(0.042, 0.025 / 2 + 0.0003, 0.018);
      this.cassette.add(m);
    }
    this.paint();
  }

  get opens(): "lid" | "slide" | "none" {
    if (this.system) return "none";
    return this.style === "clamshell" ? "lid" : "slide";
  }

  /** open the lid, 0 (shut) … 1 (wide open) */
  setLid(k: number) {
    this.lid.rotation.x = 1.95 * Math.max(0, Math.min(1, k));
  }

  /** where the cassette sits (in the case's own space) once it's out of the case */
  cassetteOut() {
    if (this.opens === "none") return new THREE.Vector3();
    return this.opens === "lid" ? new THREE.Vector3(0, 0.075, -0.02) : new THREE.Vector3(0, 0, -(TAPE.d + 0.012));
  }

  portraitImg: HTMLImageElement | null = null;
  style: CoverStyle = "clamshell";

  /** paint the sleeve in a style (with whatever art has arrived so far) */
  paint(style: CoverStyle = this.style) {
    this.style = style;
    const set = (m: THREE.MeshLambertMaterial, c: HTMLCanvasElement) => {
      m.map?.dispose();
      m.map = texFrom(c);
      if (m.emissiveMap) m.emissiveMap = m.map;
      m.needsUpdate = true;
    };
    const p = paintTape(style, this.game, this.portraitImg ?? this.hero, this.hero, this.rgb, this.idx);
    set(this.spineMat, p.spine);
    set(this.coverMat, p.cover);
    set(this.backMat, p.back);
    const e = paintEnds(style, this.game, this.rgb);
    set(this.topMat, e.top);
    set(this.bottomMat, e.bottom);
    set(this.edgeMat, e.edge);
    const own = getSettings().labels?.[String(this.game.appid)] ?? null;
    if (own?.img) {
      // drawn by hand: the tape's own paper, then your ink over it (once the picture has loaded)
      const paperC = paintLabel(this.game.name, 360, 64, this.game.appid, !!this.system, null, "paper");
      set(this.labelMat, paperC);
      const img = new Image();
      img.onload = () => {
        paperC.getContext("2d")!.drawImage(img, 0, 0, 360, 64);
        set(this.labelMat, paperC);
      };
      img.src = own.img;
    } else if (this.system === "internet" && !own) {
      // its name to the left, the cat sticker slapped over the label's right end
      const lab = paintLabel(this.game.name, 360, 64, this.game.appid, true, null, "paper");
      const g = lab.getContext("2d")!;
      g.drawImage(paintLabel(this.game.name, 250, 64, this.game.appid, true, null, "ink"), 4, 0);
      drawCatSticker(g, 246, 4, 108, 56, -0.06);
      set(this.labelMat, lab);
    } else set(this.labelMat, paintLabel(this.game.name, 360, 64, this.game.appid, !!this.system, own));
  }

  /** fetch the game's art and repaint the sleeve (once) */
  async load() {
    if (this.loading) return;
    this.loading = true;
    const g = this.game;
    const [p, h] = await Promise.all([loadImg(g.portrait), loadImg([...g.hero, ...g.landscape])]);
    this.hero = h;
    this.portraitImg = p;
    if (p) this.rgb = avgColor(p);
    else if (h) this.rgb = avgColor(h);
    this.paint();
    loadImg(g.logo).then((l) => (this.logo = l));
  }

  /** 0..1: how much the tape is in your hands (lit like it's held up to the lamp) */
  held = 0;
  private litK = -1;
  setLit(k: number) {
    if (Math.abs(k - this.litK) < 0.01) return;
    this.litK = k;
    for (const m of [this.coverMat, this.backMat, this.spineMat, this.topMat, this.bottomMat, this.edgeMat, this.labelMat]) {
      m.emissiveMap = k > 0.01 ? m.map : null;
      // lit by its own picture while in your hands; back in the pile, ready for the focus glow again
      m.emissiveIntensity = k > 0.01 ? 0.75 * k : 1;
      if (k > 0.01) m.emissive.setRGB(1, 1, 1);
      else m.emissive.setRGB(0, 0, 0);
      m.needsUpdate = true;
    }
    this.glowAt = -1;
  }

  private glowAt = -1;
  private glowAll = false;
  /** lit up while you're on it: the spine and cover (`all`: every face, brighter, as the glow highlight) */
  setGlow(k: number, all = false) {
    if (this.held > 0.01) return;
    if (k === this.glowAt && all === this.glowAll) return;
    this.glowAt = k;
    this.glowAll = all;
    const e = (all ? 0.75 : 0.55) * k;
    const col = (m: THREE.MeshLambertMaterial, on: boolean) => m.emissive.setHex(0x8fa0ff).multiplyScalar(on ? e : 0);
    col(this.spineMat, true);
    col(this.coverMat, true);
    for (const m of [this.topMat, this.bottomMat, this.edgeMat]) col(m, all);
    if (this.system) col(this.labelMat, true);
  }

  dispose() {
    this.group.traverse((o: any) => {
      o.geometry?.dispose?.();
      if (o.material) {
        o.material.map?.dispose?.();
        o.material.dispose?.();
      }
    });
  }
}
