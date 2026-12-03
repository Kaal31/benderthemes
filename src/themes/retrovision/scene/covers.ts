// Two more ways to dress a tape (besides the worn rental sleeve in tapes.ts):
//  · clamshell: the game's own cover art as a paper insert under clear plastic, in a thick black case
//  · studio:    a 90s studio slipcover: tagline, a huge printed title, the art framed below, a billing block
import type { Game } from "../host";
import { canvas, cover, printLook, rng } from "./tex";

export type CoverStyle = "rental" | "clamshell" | "studio";
export const COVER_STYLES: { id: CoverStyle; label: string }[] = [
  { id: "clamshell", label: "Clamshell case" },
  { id: "studio", label: "90s studio slipcover" },
  { id: "rental", label: "Worn rental sleeve" },
];

type RGB = [number, number, number];
export interface Painted { cover: HTMLCanvasElement; back: HTMLCanvasElement; spine: HTMLCanvasElement }

export const W = 420, H = 716, SW = 768, SH = 112;

const tone = (rgb: RGB, k: number, a = 1) => `rgba(${rgb.map((v) => Math.round(Math.min(255, v * k))).join(",")},${a})`;
/** a vivid version of the art's colour, for titles and bands */
function vivid(rgb: RGB): RGB {
  const max = Math.max(...rgb, 1), min = Math.min(...rgb);
  const s = max - min < 20 ? 1 : 255 / max;
  return rgb.map((v) => Math.min(255, (v - min * 0.6) * s * 1.1 + 30)) as RGB;
}

function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, start: number, min: number) {
  let px = start;
  g.font = font(px);
  while (px > min && g.measureText(text).width > maxW) {
    px -= 2;
    g.font = font(px);
  }
  return px;
}

function ellipsize(g: CanvasRenderingContext2D, s: string, max: number) {
  if (g.measureText(s).width <= max) return s;
  while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

/** split a title into at most `n` lines that fit `maxW` at the font size that makes it biggest */
function titleLines(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, start: number, min: number, n = 2) {
  const words = text.split(" ");
  for (let px = start; px >= min; px -= 2) {
    g.font = font(px);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (g.measureText(t).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    lines.push(line);
    if (lines.length <= n && lines.every((l) => g.measureText(l).width <= maxW)) return { px, lines };
  }
  g.font = font(min);
  return { px: min, lines: [ellipsize(g, text, maxW)] };
}

function vhsLogo(g: CanvasRenderingContext2D, x: number, y: number, s: number, fg = "#fff", bg = "#000") {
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

function barcode(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  g.fillStyle = "#fff";
  g.fillRect(x, y, w, h);
  g.fillStyle = "#000";
  for (let bx = x + 8, i = 0; bx < x + w - 10; i++) {
    const bw = 1 + ((i * 7 + seed) % 3);
    g.fillRect(bx, y + 6, bw, h - 22);
    bx += bw + 1 + ((i * 3) % 2);
  }
  g.font = "10px monospace";
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  g.fillText(String(seed).padStart(11, "0"), x + 10, y + h - 4);
}

function infoLines(game: Game) {
  return [
    game.mins ? `${(game.mins / 60).toFixed(game.mins < 600 ? 1 : 0)} HOURS ON THE CLOCK` : "STILL IN THE SHRINK-WRAP",
    game.last ? `LAST WATCHED ${new Date(game.last * 1000).toLocaleDateString()}` : "NEVER PLAYED",
    game.installed ? "READY TO PLAY" : "NOT INSTALLED",
    game.deck === 3 ? "DECK VERIFIED" : game.deck === 2 ? "DECK PLAYABLE" : "",
  ].filter(Boolean);
}

/** clear plastic over the insert: a soft diagonal glare, a sharp streak, the fold of the sleeve at the edges */
function plastic(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k = 1) {
  const sh = g.createLinearGradient(x, y, x + w, y + h);
  sh.addColorStop(0, `rgba(255,255,255,${0.2 * k})`);
  sh.addColorStop(0.2, "rgba(255,255,255,0)");
  sh.addColorStop(0.55, "rgba(255,255,255,0)");
  sh.addColorStop(0.58, `rgba(255,255,255,${0.12 * k})`);
  sh.addColorStop(0.6, "rgba(255,255,255,0)");
  g.fillStyle = sh;
  g.fillRect(x, y, w, h);
  g.strokeStyle = `rgba(255,255,255,${0.22 * k})`;
  g.lineWidth = 1.5;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

/** glossy black plastic */
function caseBlack(g: CanvasRenderingContext2D, w: number, h: number) {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, "#26262c");
  gr.addColorStop(0.5, "#0c0c0f");
  gr.addColorStop(1, "#1a1a1f");
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  const r = rng(w * 31 + h);
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.035})`;
    g.fillRect(r() * w, r() * h, 1, 1);
  }
}

// ───────────── clamshell ─────────────
export function clamshell(game: Game, art: HTMLImageElement | null, shot: HTMLImageElement | null, rgb: RGB | null): Painted {
  const col: RGB = rgb ?? [70, 60, 120];
  // front: the case lip all round, the insert (the game's art, untouched) under clear plastic
  const [c, g] = canvas(W, H);
  caseBlack(g, W, H);
  const m = 18;
  if (art) {
    cover(g, art, m, m, W - m * 2, H - m * 2);
    printLook(g, m, m, W - m * 2, H - m * 2, { rim: 16 });
  } else {
    g.fillStyle = tone(col, 0.6);
    g.fillRect(m, m, W - m * 2, H - m * 2);
    g.fillStyle = "#fff";
    const t = titleLines(g, game.name.toUpperCase(), (px) => `900 ${px}px Arial`, W - 80, 56, 26, 3);
    g.textAlign = "center";
    g.textBaseline = "middle";
    t.lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (t.lines.length - 1) / 2) * t.px * 1.1));
  }
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.fillRect(m, m, W - m * 2, 6);
  plastic(g, m, m, W - m * 2, H - m * 2);
  // the case's moulded "VHS" mark on the bottom lip
  g.fillStyle = "rgba(255,255,255,0.13)";
  g.font = "900 11px Arial Black, Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("V H S", W / 2, H - 9);

  // back: the insert's back under the same plastic
  const [b, bg] = canvas(W, H);
  caseBlack(bg, W, H);
  bg.fillStyle = tone(col, 0.18);
  bg.fillRect(m, m, W - m * 2, H - m * 2);
  if (shot) {
    cover(bg, shot, m, m, W - m * 2, 260);
    printLook(bg, m, m, W - m * 2, 260, { rim: 10 });
  }
  const grad = bg.createLinearGradient(0, m + 180, 0, m + 262);
  grad.addColorStop(0, tone(col, 0.18, 0));
  grad.addColorStop(1, tone(col, 0.18, 1));
  bg.fillStyle = grad;
  bg.fillRect(m, m + 180, W - m * 2, 82);
  bg.fillStyle = "#fff";
  bg.textAlign = "left";
  bg.textBaseline = "top";
  fit(bg, game.name.toUpperCase(), (px) => `900 ${px}px Arial`, W - 80, 30, 16);
  bg.fillText(ellipsize(bg, game.name.toUpperCase(), W - 80), 40, m + 280);
  bg.font = "15px Arial";
  bg.fillStyle = "#dcd8ec";
  infoLines(game).forEach((l, i) => bg.fillText(l, 40, m + 330 + i * 24));
  bg.fillStyle = "rgba(255,255,255,0.2)";
  for (let i = 0; i < 6; i++) bg.fillRect(40, m + 450 + i * 13, (W - 80) * (0.5 + ((i * 41) % 45) / 100), 5);
  barcode(bg, 40, H - m - 96, 140, 70, game.appid);
  vhsLogo(bg, W - 120, H - m - 70, 34);
  plastic(bg, m, m, W - m * 2, H - m * 2, 0.8);

  // spine: black case, a clear window over the insert's spine strip
  const [s, sg] = canvas(SW, SH);
  caseBlack(sg, SW, SH);
  const sm = 12;
  sg.fillStyle = tone(vivid(col), 0.55);
  sg.fillRect(sm, sm, SW - sm * 2, SH - sm * 2);
  sg.fillStyle = "#fff";
  sg.textBaseline = "middle";
  sg.textAlign = "left";
  fit(sg, game.name.toUpperCase(), (px) => `900 ${px}px Arial Narrow, Arial`, SW - 170, 58, 28);
  sg.shadowColor = "#000";
  sg.shadowBlur = 4;
  sg.fillText(ellipsize(sg, game.name.toUpperCase(), SW - 170), 34, SH / 2 + 2);
  sg.shadowBlur = 0;
  vhsLogo(sg, SW - 130, 32, 46, "#fff", "rgba(0,0,0,0.6)");
  plastic(sg, sm, sm, SW - sm * 2, SH - sm * 2, 0.6);
  return { cover: c, back: b, spine: s };
}

// ───────────── 90s studio slipcover ─────────────
const TAGLINES = [
  "One night. One tape. No rewinds.",
  "This time, it's personal.",
  "Some games never end.",
  "Press PLAY if you dare.",
  "The legend comes home.",
  "Now on video for the first time.",
  "You've never seen anything like it.",
  "Be kind. Don't rewind.",
  "Nobody plays alone.",
  "The adventure of a lifetime.",
];
const CREDITS = "DECK PICTURES PRESENTS · A LATE NIGHT PRODUCTION · MUSIC BY THE HUM OF A CRT · EDITED BY THE TRACKING KNOB · DIRECTED BY YOU";

export function studio(game: Game, art: HTMLImageElement | null, shot: HTMLImageElement | null, rgb: RGB | null): Painted {
  const col: RGB = rgb ?? [70, 60, 120];
  const hot = vivid(col);
  const r = rng(game.appid);
  const tag = TAGLINES[Math.floor(r() * TAGLINES.length)];

  // front
  const [c, g] = canvas(W, H);
  const bgr = g.createLinearGradient(0, 0, 0, H);
  bgr.addColorStop(0, "#050507");
  bgr.addColorStop(0.55, tone(col, 0.28));
  bgr.addColorStop(1, "#050507");
  g.fillStyle = bgr;
  g.fillRect(0, 0, W, H);
  // tagline
  g.fillStyle = "#e9e4d4";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "italic 17px Georgia, serif";
  g.fillText(`“${tag}”`, W / 2, 30);
  // title: as large as two lines allow, gold-on-dark with an outline, like foil print
  const t = titleLines(g, game.name.toUpperCase(), (px) => `900 ${px}px Impact, "Arial Black", Arial`, W - 44, 84, 30, 2);
  const ty = 58;
  t.lines.forEach((l, i) => {
    const y = ty + t.px * 0.55 + i * t.px * 0.98;
    const fg = g.createLinearGradient(0, y - t.px / 2, 0, y + t.px / 2);
    fg.addColorStop(0, "#fff6c8");
    fg.addColorStop(0.5, "#f4c24a");
    fg.addColorStop(1, "#b9781e");
    g.lineWidth = 6;
    g.strokeStyle = "#000";
    g.strokeText(l, W / 2, y);
    g.fillStyle = fg;
    g.fillText(l, W / 2, y);
  });
  const titleBottom = ty + t.lines.length * t.px * 0.98 + 10;
  // the art in a frame with a coloured key line
  const fx = 26, fy = titleBottom + 6, fw = W - 52, fh = H - fy - 112;
  g.fillStyle = "#000";
  g.fillRect(fx - 4, fy - 4, fw + 8, fh + 8);
  if (art) {
    cover(g, art, fx, fy, fw, fh);
    printLook(g, fx, fy, fw, fh, { rim: 8 });
  } else {
    g.fillStyle = tone(col, 0.6);
    g.fillRect(fx, fy, fw, fh);
  }
  g.strokeStyle = tone(hot, 1);
  g.lineWidth = 3;
  g.strokeRect(fx - 2, fy - 2, fw + 4, fh + 4);
  // billing block
  g.fillStyle = "#cfc9b8";
  g.font = "bold 9px Arial Narrow, Arial";
  g.textAlign = "center";
  const words = CREDITS.split(" ");
  let line = "", ly = H - 92;
  for (const w of words) {
    const tt = line ? line + " " + w : w;
    if (g.measureText(tt).width > W - 140 && line) {
      g.fillText(line, W / 2, ly);
      ly += 11;
      line = w;
    } else line = tt;
  }
  g.fillText(line, W / 2, ly);
  // logos along the bottom
  vhsLogo(g, 18, H - 46, 30);
  g.fillStyle = tone(hot, 1);
  g.beginPath();
  g.arc(W - 46, H - 31, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#000";
  g.font = "900 11px Arial Black, Arial";
  g.textBaseline = "middle";
  g.fillText("DECK", W - 46, H - 37);
  g.fillText("PICTURES", W - 46, H - 25);
  g.fillStyle = "#e9e4d4";
  g.font = "bold 11px Arial";
  g.fillText("HI-FI STEREO  ·  COLOR", W / 2, H - 30);
  plastic(g, 0, 0, W, H, 0.6);

  // back: cream card, three stills, the pitch, the fine print
  const [b, bg] = canvas(W, H);
  bg.fillStyle = "#ece6d6";
  bg.fillRect(0, 0, W, H);
  bg.fillStyle = tone(col, 0.35);
  bg.fillRect(0, 0, W, 70);
  bg.fillStyle = "#fff";
  bg.textAlign = "left";
  bg.textBaseline = "middle";
  fit(bg, game.name.toUpperCase(), (px) => `900 ${px}px Impact, "Arial Black", Arial`, W - 40, 40, 18);
  bg.fillText(ellipsize(bg, game.name.toUpperCase(), W - 40), 20, 36);
  if (shot) {
    const iw = shot.naturalWidth || shot.width, ih = shot.naturalHeight || shot.height; // (a painted canvas has no natural size)
    const crops: [number, number, number, number][] = [[0, 0, 1, 1], [0.05, 0.15, 0.45, 0.6], [0.5, 0.3, 0.45, 0.6]];
    const boxes: [number, number, number, number][] = [[20, 88, W - 40, 170], [20, 270, (W - 52) / 2, 110], [32 + (W - 52) / 2, 270, (W - 52) / 2, 110]];
    boxes.forEach(([x, y, w, h], i) => {
      const [cx, cy, cw, ch] = crops[i];
      if (i === 0) cover(bg, shot, x, y, w, h);
      else bg.drawImage(shot, iw * cx, ih * cy, iw * cw, ih * ch, x, y, w, h);
      bg.strokeStyle = "#111";
      bg.lineWidth = 3;
      bg.strokeRect(x, y, w, h);
    });
  }
  bg.fillStyle = "#1a1a1a";
  bg.font = "italic bold 17px Georgia, serif";
  bg.textBaseline = "top";
  bg.fillText(tag, 20, 398);
  bg.font = "13px Georgia, serif";
  bg.fillStyle = "#333";
  infoLines(game).forEach((l, i) => bg.fillText(l, 20, 428 + i * 20));
  bg.fillStyle = "rgba(0,0,0,0.16)";
  for (let i = 0; i < 5; i++) bg.fillRect(20, 516 + i * 12, (W - 40) * (0.55 + ((i * 37) % 40) / 100), 5);
  barcode(bg, 20, H - 100, 140, 70, game.appid);
  vhsLogo(bg, W - 100, H - 74, 32);
  bg.fillStyle = "#555";
  bg.font = "9px Arial";
  bg.textBaseline = "alphabetic";
  bg.fillText("FOR PRIVATE HOME USE ONLY  ·  APPROX. RUNNING TIME: FOREVER", 20, H - 12);
  plastic(bg, 0, 0, W, H, 0.5);

  // spine: the title big, white rules top and bottom, the studio dot
  const [s, sg] = canvas(SW, SH);
  sg.fillStyle = "#08080a";
  sg.fillRect(0, 0, SW, SH);
  sg.fillStyle = tone(hot, 0.85);
  sg.fillRect(0, 0, SW, 8);
  sg.fillRect(0, SH - 8, SW, 8);
  sg.textBaseline = "middle";
  sg.textAlign = "left";
  fit(sg, game.name.toUpperCase(), (px) => `900 ${px}px Impact, "Arial Black", Arial`, SW - 190, 66, 30);
  const sgr = sg.createLinearGradient(0, 20, 0, SH - 20);
  sgr.addColorStop(0, "#fff6c8");
  sgr.addColorStop(1, "#d89a2c");
  sg.fillStyle = sgr;
  sg.fillText(ellipsize(sg, game.name.toUpperCase(), SW - 190), 24, SH / 2 + 3);
  vhsLogo(sg, SW - 156, 34, 44);
  sg.fillStyle = tone(hot, 1);
  sg.beginPath();
  sg.arc(SW - 34, SH / 2, 20, 0, Math.PI * 2);
  sg.fill();
  return { cover: c, back: b, spine: s };
}

// ───────────── the case's other faces: the two ends and the opening edge ─────────────
export interface Ends { top: HTMLCanvasElement; bottom: HTMLCanvasElement; edge: HTMLCanvasElement }
export const END_W = 384, END_H = 96, EDGE_W = 768, EDGE_H = 112;

/** black moulded plastic with the two halves' seam, grip ridges near the opening, and the insert's edges */
function clamshellEnd(col: RGB, ridges: boolean) {
  const [c, g] = canvas(END_W, END_H);
  caseBlack(g, END_W, END_H);
  // the insert peeks out as thin coloured lines at the outer faces
  g.fillStyle = tone(vivid(col), 0.7);
  g.fillRect(0, 4, END_W, 3);
  g.fillRect(0, END_H - 7, END_W, 3);
  // the seam where the halves meet (hinge on the spine side, right; opening on the left)
  g.fillStyle = "#050506";
  g.fillRect(0, END_H / 2 - 2, END_W * 0.92, 4);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fillRect(0, END_H / 2 + 2, END_W * 0.92, 1);
  // the hinge: a rounded knuckle at the spine end
  const hg = g.createLinearGradient(END_W - 30, 0, END_W, 0);
  hg.addColorStop(0, "#0b0b0e");
  hg.addColorStop(0.5, "#2c2c33");
  hg.addColorStop(1, "#0b0b0e");
  g.fillStyle = hg;
  g.fillRect(END_W - 30, 8, 30, END_H - 16);
  if (ridges)
    for (let i = 0; i < 9; i++) {
      g.fillStyle = "rgba(255,255,255,0.07)";
      g.fillRect(18 + i * 9, 14, 3, END_H - 28);
      g.fillStyle = "rgba(0,0,0,0.5)";
      g.fillRect(21 + i * 9, 14, 2, END_H - 28);
    }
  // highlight along the top edge
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(0, 0, END_W, 2);
  return c;
}

/** a slipcover's closed end: printed card in the sleeve's colours, a crease, tiny title */
function cardEnd(col: RGB, name: string, dark: boolean) {
  const [c, g] = canvas(END_W, END_H);
  g.fillStyle = dark ? "#0e0e12" : tone(col, 0.35);
  g.fillRect(0, 0, END_W, END_H);
  g.fillStyle = tone(vivid(col), 0.8);
  g.fillRect(0, 0, END_W, 6);
  g.fillRect(0, END_H - 6, END_W, 6);
  vhsLogo(g, 12, 26, 40);
  g.fillStyle = "#e9e4d4";
  g.textBaseline = "middle";
  g.textAlign = "left";
  fit(g, name.toUpperCase(), (px) => `900 ${px}px Arial Narrow, Arial`, END_W - 130, 34, 16);
  g.fillText(ellipsize(g, name.toUpperCase(), END_W - 130), 114, END_H / 2 + 2);
  // the fold crease and scuffed corners of card
  g.fillStyle = "rgba(255,255,255,0.15)";
  g.fillRect(0, 7, END_W, 1);
  g.fillRect(0, END_H - 8, END_W, 1);
  return c;
}

/** a slipcover's open side (opposite the spine): the card's lips and, inside, the cassette's labelled edge */
function openSide(col: RGB, name: string) {
  const [c, g] = canvas(EDGE_W, EDGE_H);
  g.fillStyle = tone(col, 0.35);
  g.fillRect(0, 0, EDGE_W, EDGE_H);
  g.fillStyle = "#050507";
  g.fillRect(4, 9, EDGE_W - 8, EDGE_H - 18);
  // the cassette's long edge, a touch inset: black plastic, and its paper label strip with the title
  g.fillStyle = "#17171c";
  g.fillRect(16, 16, EDGE_W - 32, EDGE_H - 32);
  g.fillStyle = "#efe9d8";
  g.fillRect(70, 26, EDGE_W - 180, EDGE_H - 52);
  g.fillStyle = "#1d2a8a";
  g.font = 'italic bold 34px "Comic Sans MS", "Segoe Print", cursive';
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillText(ellipsize(g, name, EDGE_W - 210), 86, EDGE_H / 2 + 2);
  // the write-protect tab notch at one end
  g.fillStyle = "#050507";
  g.fillRect(EDGE_W - 80, 30, 26, EDGE_H - 60);
  // the card's lips catch a little light
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(0, 8, EDGE_W, 1);
  g.fillRect(0, EDGE_H - 9, EDGE_W, 1);
  return c;
}

export function paintEnds(style: CoverStyle, game: Game, rgb: RGB | null): Ends {
  const col: RGB = rgb ?? [70, 60, 120];
  // the opening edge (opposite the spine)
  const [e, eg] = canvas(EDGE_W, EDGE_H);
  if (style === "clamshell") {
    caseBlack(eg, EDGE_W, EDGE_H);
    eg.fillStyle = tone(vivid(col), 0.6);
    eg.fillRect(0, 6, EDGE_W, 3);
    eg.fillRect(0, EDGE_H - 9, EDGE_W, 3);
    eg.fillStyle = "#040405";
    eg.fillRect(0, EDGE_H / 2 - 3, EDGE_W, 6);
    // the thumb notch in the middle, and two latch nubs
    eg.fillStyle = "#030304";
    eg.beginPath();
    eg.ellipse(EDGE_W / 2, EDGE_H / 2, 46, 26, 0, 0, Math.PI * 2);
    eg.fill();
    eg.fillStyle = "rgba(255,255,255,0.1)";
    eg.beginPath();
    eg.ellipse(EDGE_W / 2, EDGE_H / 2 - 4, 46, 22, 0, Math.PI, 0);
    eg.fill();
    for (const x of [EDGE_W * 0.2, EDGE_W * 0.8]) {
      eg.fillStyle = "#26262d";
      eg.fillRect(x - 14, EDGE_H / 2 - 7, 28, 14);
    }
  }
  if (style === "clamshell") return { top: clamshellEnd(col, true), bottom: clamshellEnd(col, false), edge: e };
  // slipcovers: both short ends are closed card; the long side opposite the spine is open
  return { top: cardEnd(col, game.name, style === "studio"), bottom: cardEnd(col, game.name, style === "studio"), edge: openSide(col, game.name) };
}
