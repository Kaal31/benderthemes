// Every surface in the room is painted here on canvases: no image files ship with the plugin.
import * as THREE from "three";
import { getSettings } from "../settings";

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

export function texFrom(c: HTMLCanvasElement | HTMLImageElement, repeat?: [number, number], nearest = false) {
  const t = new THREE.Texture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  if (nearest) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  }
  t.needsUpdate = true;
  return t;
}

/** a small deterministic random, so the room is the same every time */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export const loadImg = (srcs: string[]) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    let i = 0;
    const next = () => {
      if (i >= srcs.length) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => (img.naturalWidth > 4 ? resolve(img) : (i++, next()));
      img.onerror = () => {
        i++;
        next();
      };
      img.src = srcs[i];
    };
    next();
  });

/** draw an image to cover a box (centre crop) */
export function cover(g: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const iw = (img as any).naturalWidth || img.width;
  const ih = (img as any).naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

/** the average colour of an image (for the tape's spine) */
export function avgColor(img: HTMLImageElement): [number, number, number] {
  try {
    const [c, g] = canvas(8, 12);
    g.drawImage(img, 0, 0, 8, 12);
    const d = g.getImageData(0, 0, 8, 12).data;
    let r = 0, gg = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      gg += d[i + 1];
      b += d[i + 2];
    }
    const n = d.length / 4;
    void c;
    return [r / n, gg / n, b / n];
  } catch {
    return [40, 40, 60];
  }
}

export function wallpaper() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "#5a4a86";
  g.fillRect(0, 0, 256, 256);
  const r = rng(7);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,30,0.05)";
    g.fillRect(r() * 256, r() * 256, 2, 2);
  }
  // faint vertical stripes and small diamonds
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = "rgba(255,255,255,0.04)";
    g.fillRect(x, 0, 6, 256);
    for (let y = 16; y < 256; y += 32) {
      g.fillStyle = "rgba(210,190,255,0.08)";
      g.beginPath();
      g.moveTo(x + 19, y - 4);
      g.lineTo(x + 23, y);
      g.lineTo(x + 19, y + 4);
      g.lineTo(x + 15, y);
      g.fill();
    }
  }
  return texFrom(c, [6, 3]);
}

export function planks(base = "#6b4a33", n = 8, w = 512, h = 512) {
  const [c, g] = canvas(w, h);
  const r = rng(3);
  const ph = h / n;
  for (let i = 0; i < n; i++) {
    const l = 0.85 + r() * 0.3;
    g.fillStyle = base;
    g.fillRect(0, i * ph, w, ph);
    g.fillStyle = `rgba(${l > 1 ? "255,220,180" : "20,10,0"},${Math.abs(l - 1) * 0.6})`;
    g.fillRect(0, i * ph, w, ph);
    for (let k = 0; k < 18; k++) {
      g.strokeStyle = `rgba(30,15,5,${0.08 + r() * 0.12})`;
      g.lineWidth = 1;
      g.beginPath();
      const y = i * ph + r() * ph;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 6, w * 0.6, y + (r() - 0.5) * 6, w, y + (r() - 0.5) * 4);
      g.stroke();
    }
    g.fillStyle = "rgba(15,8,2,0.7)";
    g.fillRect(0, i * ph, w, 2);
    const cut = r() * w;
    g.fillRect(cut, i * ph, 2, ph);
  }
  return c;
}

export function plaid() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "#c9cbe8";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 64) {
    g.fillStyle = "rgba(48,52,120,0.55)";
    g.fillRect(i, 0, 28, 256);
    g.fillRect(0, i, 256, 28);
    g.fillStyle = "rgba(30,30,90,0.25)";
    g.fillRect(i + 40, 0, 6, 256);
    g.fillRect(0, i + 40, 256, 6);
  }
  return texFrom(c, [3, 3]);
}

export function rug() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "#3b2f5c";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#8b6fb8";
  g.lineWidth = 6;
  g.strokeRect(14, 14, 228, 228);
  g.strokeStyle = "#c79a62";
  g.lineWidth = 3;
  g.strokeRect(28, 28, 200, 200);
  g.fillStyle = "#5c4a8a";
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(128, 128);
    g.rotate((i * Math.PI) / 2);
    g.beginPath();
    g.moveTo(0, -80);
    g.lineTo(26, -40);
    g.lineTo(0, -10);
    g.lineTo(-26, -40);
    g.fill();
    g.restore();
  }
  const r = rng(11);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
    g.fillRect(r() * 256, r() * 256, 1, 1);
  }
  return texFrom(c);
}

/** the night city outside the window */
export function city(w = 512, h = 512) {
  const [c, g] = canvas(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0d0c2e");
  sky.addColorStop(0.6, "#2b2466");
  sky.addColorStop(1, "#5a3f7a");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    g.fillRect(r() * w, r() * h * 0.45, 1.5, 1.5);
  }
  // moon
  g.fillStyle = "#e8e6ff";
  g.beginPath();
  g.arc(w * 0.78, h * 0.16, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(232,230,255,0.08)";
  g.beginPath();
  g.arc(w * 0.78, h * 0.16, 60, 0, Math.PI * 2);
  g.fill();
  for (let layer = 0; layer < 2; layer++) {
    let x = -10;
    while (x < w) {
      const bw = 26 + r() * 50;
      const bh = (layer ? 0.25 : 0.4) * h + r() * h * (layer ? 0.3 : 0.25);
      g.fillStyle = layer ? "#0b0a1c" : "#1b1840";
      g.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 8; wy < h - 6; wy += 9)
        for (let wx = x + 4; wx < x + bw - 4; wx += 7)
          if (r() < (layer ? 0.18 : 0.1)) {
            g.fillStyle = r() < 0.7 ? "#ffd27a" : "#9fb4ff";
            g.globalAlpha = layer ? 0.9 : 0.5;
            g.fillRect(wx, wy, 3, 4);
            g.globalAlpha = 1;
          }
      x += bw + (layer ? 2 : 8);
    }
  }
  return texFrom(c);
}

/** posters: original art only */
export function poster(kind: number) {
  const [c, g] = canvas(256, 360);
  const r = rng(20 + kind);
  if (kind === 0) {
    // synth sunset over a grid
    const s = g.createLinearGradient(0, 0, 0, 360);
    s.addColorStop(0, "#1a0638");
    s.addColorStop(0.55, "#b8357a");
    s.addColorStop(0.62, "#ff9a5a");
    s.addColorStop(0.62, "#1b0b33");
    s.addColorStop(1, "#090314");
    g.fillStyle = s;
    g.fillRect(0, 0, 256, 360);
    g.fillStyle = "#ffcf6a";
    g.beginPath();
    g.arc(128, 200, 58, Math.PI, 0);
    g.fill();
    g.fillStyle = "#b8357a";
    for (let i = 0; i < 6; i++) g.fillRect(60, 160 + i * 7, 136, 2 + i * 0.6);
    g.strokeStyle = "#ff4fb3";
    g.lineWidth = 1.5;
    for (let i = -10; i <= 10; i++) {
      g.beginPath();
      g.moveTo(128 + i * 6, 224);
      g.lineTo(128 + i * 40, 360);
      g.stroke();
    }
    for (let y = 228, k = 2; y < 360; y += k, k *= 1.35) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    g.fillStyle = "#fff";
    g.font = "bold italic 34px Arial";
    g.textAlign = "center";
    g.fillText("MIDNIGHT", 128, 62);
    g.font = "bold 18px Arial";
    g.fillStyle = "#7ff3ff";
    g.fillText("D R I V E", 128, 88);
  } else if (kind === 1) {
    // a lone figure under a starry sky
    const s = g.createLinearGradient(0, 0, 0, 360);
    s.addColorStop(0, "#0b1340");
    s.addColorStop(1, "#4a63b8");
    g.fillStyle = s;
    g.fillRect(0, 0, 256, 360);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(255,255,255,${r()})`;
      g.fillRect(r() * 256, r() * 240, 2, 2);
    }
    g.fillStyle = "#0a0d24";
    g.beginPath();
    g.moveTo(0, 300);
    g.quadraticCurveTo(128, 250, 256, 290);
    g.lineTo(256, 360);
    g.lineTo(0, 360);
    g.fill();
    g.fillRect(150, 236, 10, 34);
    g.beginPath();
    g.arc(155, 230, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e6ecff";
    g.font = "bold 22px Georgia";
    g.textAlign = "center";
    g.fillText("STARFALL", 128, 50);
    g.font = "12px Georgia";
    g.fillText("a film about looking up", 128, 70);
  } else {
    // a pixel city
    g.fillStyle = "#21163f";
    g.fillRect(0, 0, 256, 360);
    for (let i = 0; i < 14; i++) {
      const bh = 80 + r() * 200;
      const x = i * 19;
      g.fillStyle = i % 2 ? "#3a2a6e" : "#2c2058";
      g.fillRect(x, 360 - bh, 18, bh);
      for (let y = 360 - bh + 6; y < 352; y += 10)
        for (let wx = x + 3; wx < x + 15; wx += 6) if (r() < 0.4) {
          g.fillStyle = "#ffcc66";
          g.fillRect(wx, y, 3, 4);
        }
    }
    g.fillStyle = "#ffe";
    g.font = "bold 26px monospace";
    g.textAlign = "center";
    g.fillText("NIGHT  SHIFT", 128, 46);
  }
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 354);
  return texFrom(c);
}

/** the alarm clock's face: red seven-segment-ish digits */
export function drawClock(g: CanvasRenderingContext2D, w: number, h: number, now: Date, h24: boolean) {
  g.fillStyle = "#140404";
  g.fillRect(0, 0, w, h);
  let hh = now.getHours();
  if (!h24) hh = hh % 12 || 12;
  const t = `${hh < 10 && h24 ? "0" : ""}${hh}:${String(now.getMinutes()).padStart(2, "0")}`;
  g.font = `bold ${Math.round(h * 0.72)}px "Courier New", monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(255,40,30,0.12)";
  g.fillText("88:88", w / 2, h / 2 + 2);
  g.shadowColor = "#ff2a1a";
  g.shadowBlur = 10;
  g.fillStyle = "#ff3b24";
  g.fillText(t, w / 2, h / 2 + 2);
  g.shadowBlur = 0;
}

let grainTex: HTMLCanvasElement | null = null;
/**
 * Make a rectangle of picture look printed on the card it sits on, so game art stops looking like a pasted-in
 * screenshot: ink never gets fully black on paper (lifted blacks, softer contrast), a little desaturation and the
 * paper's warmth, fine print grain, and a soft shadow where a frame or case rim overlaps the edges.
 */
/**
 * PS2-era texture: the picture rebuilt from `cell`-pixel blocks (the low-resolution textures of the time) and its
 * colours cut to 15 bits (5 per channel) with a light ordered dither. Only while the "PS2 look" setting is on.
 */
export function ps2Texture(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell = 4) {
  const st = getSettings();
  if (!st.ps2 || st.pixelCovers === false) return;
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  const lw = Math.max(1, Math.round(w / cell)), lh = Math.max(1, Math.round(h / cell));
  const [s, sg] = canvas(lw, lh);
  sg.imageSmoothingEnabled = true;
  sg.drawImage(g.canvas, x, y, w, h, 0, 0, lw, lh);
  try {
    // 15-bit colour (reading pixels back fails on art from a server without CORS: then it's blocks only)
    const img = sg.getImageData(0, 0, lw, lh);
    const d = img.data;
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 0; i < d.length; i += 4) {
      const p = i / 4, bx = p % lw, by = Math.floor(p / lw);
      const t = (B[(bx % 4) + (by % 4) * 4] / 16 - 0.5) * 8;
      for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round((d[i + c] + t) / 8.226) * 8.226));
    }
    sg.putImageData(img, 0, 0);
  } catch {
    /* blocks only */
  }
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(s, 0, 0, lw, lh, x, y, w, h);
  g.restore();
}

export function printLook(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opt: { rim?: number; strength?: number } = {}) {
  ps2Texture(g, x, y, w, h);
  const k = opt.strength ?? 1;
  if (!grainTex) {
    const [c, gg] = canvas(64, 64);
    const r = rng(77);
    for (let i = 0; i < 64 * 64; i++) {
      const v = Math.floor(100 + r() * 56);
      gg.fillStyle = `rgb(${v},${v},${v})`;
      gg.fillRect(i % 64, Math.floor(i / 64), 1, 1);
    }
    grainTex = c;
  }
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.globalCompositeOperation = "screen";
  g.fillStyle = `rgba(30,26,24,${0.9 * k})`;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = "saturation";
  g.fillStyle = `rgba(128,128,128,${0.16 * k})`;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = "multiply";
  g.fillStyle = `rgba(244,234,214,${k})`;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = "overlay";
  g.globalAlpha = 0.14 * k;
  g.fillStyle = g.createPattern(grainTex, "repeat")!;
  g.fillRect(x, y, w, h);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  const rim = opt.rim ?? 0;
  if (rim > 0) {
    const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(0,0,0,${0.5 * k})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(rx, ry, rw, rh);
    };
    edge(x, y, x, y + rim, x, y, w, rim);
    edge(x, y + h, x, y + h - rim, x, y + h - rim, w, rim);
    edge(x, y, x + rim, y, x, y, rim, h);
    edge(x + w, y, x + w - rim, y, x + w - rim, y, rim, h);
  }
  g.restore();
}
