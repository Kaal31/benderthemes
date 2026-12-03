// The INTERNET tape's sticker: a pixel-art cat with a frosted toaster-pastry body, flying on a rainbow through a night
// sky with a few twinkling stars, printed on a white die-cut vinyl sticker with a bit of shine. Drawn pixel by pixel
// here (no image file), the sprite is this theme's own.
import { canvas } from "./tex";

// the sprite, 34 × 20 pixels: one letter per pixel
//   . sky   K outline   T pastry crust   P frosting   s sprinkle   G fur   g fur shade   W eye glint   C cheek
const CAT = [
  "..................................",
  "............KKKKKKKKKKKKKK........",
  "...........KTTTTTTTTTTTTTTK.......",
  "..........KTTPPPPPPPPPPPPTTK......",
  "..........KTPPPsPPPPPPsPPPTK......",
  "..........KTPPPPPPPsPPPPPPTK..KK..",
  "..........KTPPsPPPPPPPPPPKTK.KggK.",
  "..........KTPPPPPPsPPPPPKgKKKgggK.",
  "..........KTPPPPPPPPPsPPKggggggggK",
  "......KKK.KTPPsPPPPPPPPKgggggggggK",
  ".....KgggKKTPPPPPPsPPPPKggWKgggWKgK",
  "......KKggKTPPPPPPPPPPPKggKKgKgKKgK",
  "........KKKTPPPsPPPPsPPKgCgggggggCK",
  "..........KTTPPPPPPPPPPKggKgKgKggK",
  "..........KTTTTTTTTTTTTTKggggggggK.",
  "...........KKKKKKKKKKKKKKKKKKKKKK..",
  "...........KggKKggK.....KggKKggK...",
  "...........KKK.KKK......KKK.KKK....",
  "..................................",
  "..................................",
];
const PAL: Record<string, string> = { K: "#141414", T: "#f6cf95", P: "#ff9ad5", s: "#ff3d8b", G: "#9b9b9b", g: "#9b9b9b", W: "#ffffff", C: "#ff9ad5" };
const RAINBOW = ["#ff2a2a", "#ff9a1f", "#ffee2a", "#36e83a", "#1fa8ff", "#7a4dff"];
const SKY = "#0b2a66";

/** the sticker's picture (w × h canvas), sky to the edges; `frame` is which way the rainbow's wave is stepping */
function scene(w: number, h: number, frame = 0) {
  const [c, g] = canvas(w, h);
  const px = Math.max(1, Math.floor(Math.min(w / 46, h / 21)));
  g.fillStyle = SKY;
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = false;
  const cw = 35 * px, ch = CAT.length * px;
  const ox = Math.round(w - cw - px * 2), oy = Math.round((h - ch) / 2);
  // the rainbow, in stepped waves, from the cat's back off the left edge
  const band = px * 1.5;
  for (let x = ox + 12 * px; x > -px * 4; x -= px * 4) {
    const up = ((Math.round((ox + 12 * px - x) / (px * 4)) + frame) % 2) * px;
    RAINBOW.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(x - px * 4, oy + 3 * px + i * band + up, px * 4 + 1, band + 0.5);
    });
  }
  // the cat
  CAT.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = PAL[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(ox + x * px, oy + y * px, px, px);
    }),
  );
  // stars: little plus signs
  g.fillStyle = "#ffffff";
  for (const [sx, sy, big] of [[0.08, 0.12, 1], [0.3, 0.84, 0], [0.5, 0.06, 0], [0.18, 0.62, 0], [0.95, 0.9, 1], [0.42, 0.3, 0]] as const) {
    const x = Math.round(sx * w), y = Math.round(sy * h), a = big ? 2 : 1;
    g.fillRect(x - a * px, y, (a * 2 + 1) * px, px);
    g.fillRect(x, y - a * px, px, (a * 2 + 1) * px);
  }
  return c;
}

/** the whole die-cut sticker: a white rounded border, the picture, a gloss sweep; drawn into `g` at (x, y, w, h), turned by `rot` */
export function drawCatSticker(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot = 0) {
  const b = Math.max(2, Math.round(Math.min(w, h) * 0.07));
  const r = Math.min(w, h) * 0.18;
  const pic = scene(Math.round(w - b * 2), Math.round(h - b * 2));
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(rot);
  g.translate(-w / 2, -h / 2);
  const rr = (x0: number, y0: number, ww: number, hh: number, rad: number) => {
    g.beginPath();
    g.moveTo(x0 + rad, y0);
    g.arcTo(x0 + ww, y0, x0 + ww, y0 + hh, rad);
    g.arcTo(x0 + ww, y0 + hh, x0, y0 + hh, rad);
    g.arcTo(x0, y0 + hh, x0, y0, rad);
    g.arcTo(x0, y0, x0 + ww, y0, rad);
    g.closePath();
  };
  // its shadow on whatever it's stuck to, then the white vinyl
  g.fillStyle = "rgba(0,0,0,0.28)";
  rr(1.5, 2, w, h, r);
  g.fill();
  g.fillStyle = "#fbfbf6";
  rr(0, 0, w, h, r);
  g.fill();
  g.save();
  rr(b, b, w - b * 2, h - b * 2, Math.max(1, r - b));
  g.clip();
  g.drawImage(pic, b, b);
  // gloss
  const sh = g.createLinearGradient(0, 0, w, h);
  sh.addColorStop(0, "rgba(255,255,255,0.0)");
  sh.addColorStop(0.42, "rgba(255,255,255,0.0)");
  sh.addColorStop(0.5, "rgba(255,255,255,0.22)");
  sh.addColorStop(0.6, "rgba(255,255,255,0.0)");
  g.fillStyle = sh;
  g.fillRect(0, 0, w, h);
  g.restore();
  // a corner lifting a little, as stickers do
  g.fillStyle = "rgba(230,230,222,1)";
  g.beginPath();
  g.moveTo(w - r * 0.9, 0.5);
  g.lineTo(w - 0.5, r * 0.9);
  g.lineTo(w - r * 0.55, r * 0.55);
  g.closePath();
  g.fill();
  g.restore();
}

/** the sticker alone on a transparent canvas */
export function catSticker(w = 256, h = 128) {
  const [c, g] = canvas(w, h);
  drawCatSticker(g, 2, 2, w - 6, h - 6);
  return c;
}
