import { localizeLabel } from "../../../i18n";
// What the TV shows, painted on a 640×480 canvas that the CRT shader puts on the glass.
// Screens: the cable channel's own idle card (behind spelunkr's browser view, or instead of it), the tape's preview with
// its menu (Play / Game Info / Eject), the PLAY card while a game starts, and the TV's input menu on top of any of them.
import { MIX_ROWS, CASSETTE_TOGGLES, type CassetteSettings } from "../settings";
import type { Game } from "../host";
import { canvas, cover } from "./tex";

export const TV_W = 640, TV_H = 480;
export const MIX_X = 318, MIX_WIDTH = 190, MIX_TOP = 134, MIX_ROW_HEIGHT = 41;
export const SETUP_TOGGLE_TOP = MIX_TOP + MIX_ROW_HEIGHT * MIX_ROWS.length + 12, SETUP_TOGGLE_HEIGHT = 38;
export type Screen = "cable" | "blue" | "preview" | "launch" | "system";

export interface OsdState {
  screen: Screen;
  crt: boolean;
  /** a page tape's TV page: which page, and the lines it shows */
  sys?: { page: string; title: string; lines: string[] } | null;
  /** that page is up over the glass */
  pageOn?: boolean;
  cassetteSettings?: CassetteSettings;
  outputVolume?: number;
  game: Game | null;
  hero: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  /** selected item in the tape menu */
  item: number;
  /** the TV's input menu: null when closed, else the highlighted row */
  inputs: number | null;
  /** seconds since the tape started playing (the VCR counter) */
  counter: number;
  /** cable channel: what the placeholder says under the logo */
  cableNote: string;
  /** the channel on the dial, e.g. "CH 12" */
  channel: string;
  /** the browser view has the glass: draw nothing busy behind it */
  cableLive: boolean;
  /** the channel's live picture (streamed from its page), to paint on the glass */
  castImg?: HTMLImageElement | null;
  /** the channel can't be reached (offline, or no page): the screensaver */
  noSignal?: boolean;
  /** a short channel/input banner in the corner */
  banner: string;
  bannerT: number;
  time: number;
}

export const MENU = ["Play", "Game Info", "Eject"];
export const INPUTS = ["AV1  ·  Cable", "AV2  ·  VCR", "S-Video  ·  Store", "Component  ·  Library", "Settings"];

const FONT = '"VCR OSD Mono", "Courier New", monospace';

function osdText(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, align: CanvasTextAlign = "left", col = "#fff") {
  g.font = `bold ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.fillText(s, x + 3, y + 3);
  g.fillStyle = col;
  g.fillText(s, x, y);
}

function tri(g: CanvasRenderingContext2D, x: number, y: number, s: number, col = "#fff") {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y - s);
  g.lineTo(x + s * 1.4, y);
  g.lineTo(x, y + s);
  g.fill();
}

function fmtCounter(t: number) {
  const s = Math.floor(t);
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export class Osd {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** average brightness/colour of the last frame, for the TV's light on the room */
  glow = { r: 0.3, g: 0.35, b: 1, k: 0.6 };

  constructor() {
    [this.c, this.g] = canvas(TV_W, TV_H);
  }

  draw(s: OsdState) {
    const g = this.g;
    g.save();
    // a page tape's page is playing over the glass: underneath, just the page's own dark ground
    if (s.screen === "system" && s.pageOn) {
      g.fillStyle = "#0b0630";
      g.fillRect(0, 0, this.c.width, this.c.height);
      g.restore();
      return;
    }
    if (s.screen === "cable") this.cable(s);
    else if (s.screen === "blue") this.blue(s);
    else if (s.screen === "system") this.system(s);
    else if (s.screen === "preview") this.preview(s);
    else this.launch(s);
    if (s.inputs !== null) this.inputs(s.inputs);
    if (s.banner && s.time - s.bannerT < 2.6) {
      osdText(g, s.banner, 34, 40, 30, "left", "#7dff8c");
    }
    if (s.outputVolume !== undefined) drawVolume(g, s.outputVolume);
    // Draw the tape transport over the complete signal, including menus and OSD.
    // Live video already gets its scanlines from the screen shader.
    if (s.crt && s.screen === "launch") {
      const y = (s.time * 260) % (TV_H + 80) - 40;
      g.fillStyle = "rgba(255,255,255,0.2)";
      g.fillRect(0, y, TV_W, 10);
      g.fillStyle = "rgba(255,255,255,0.1)";
      g.fillRect(0, y + 16, TV_W, 26);
    } else if (s.crt && (s.inputs !== null || s.screen === "system" ||
        (s.screen === "cable" && !s.noSignal && !s.castImg && !s.cableLive))) {
      g.fillStyle = "rgba(255,255,255,0.05)";
      for (let y = (s.time * 30) % 40 - 40; y < TV_H; y += 40) g.fillRect(0, y, TV_W, 18);
    }
    g.restore();
  }

  private bg(top: string, bottom: string) {
    const gr = this.g.createLinearGradient(0, 0, 0, TV_H);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    this.g.fillStyle = gr;
    this.g.fillRect(0, 0, TV_W, TV_H);
  }

  /** the cable channel's own card: what the glass shows when the browser view isn't over it */
  private cable(s: OsdState) {
    const g = this.g;
    if (s.noSignal && !s.castImg && !s.cableLive) return this.saver(s);
    // the channel itself, live, filling the tube (it's streamed at the TV's own 4:3 shape)
    const im = s.castImg;
    if (im && im.complete && im.naturalWidth) {
      g.drawImage(im, 0, 0, TV_W, TV_H);
      this.glow = { r: 0.55, g: 0.55, b: 0.65, k: 0.7 };
      return;
    }
    this.bg("#1c0a57", "#3a1a8a");
    if (s.cableLive) {
      this.glow = { r: 0.45, g: 0.4, b: 1, k: 0.7 };
      return;
    }
    // a weather-channel-ish idle card
    g.fillStyle = "#2b6cff";
    g.fillRect(40, 70, TV_W - 80, 64);
    g.fillStyle = "#f6c544";
    g.fillRect(40, 134, TV_W - 80, 6);
    osdText(g, "SPELUNKR", TV_W / 2, 104, 46, "center", "#fff");
    osdText(g, "CABLE TV, BUT WEIRDER", TV_W / 2, 176, 22, "center", "#f6c544");
    g.fillStyle = "rgba(10,10,60,0.75)";
    g.fillRect(70, 210, TV_W - 140, 150);
    g.strokeStyle = "#8fb0ff";
    g.lineWidth = 3;
    g.strokeRect(70, 210, TV_W - 140, 150);
    const lines = s.cableNote.split("\n");
    lines.forEach((l, i) => osdText(g, l, TV_W / 2, 246 + i * 34, 22, "center", "#dfe6ff"));
    const now = new Date();
    osdText(g, now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), TV_W - 40, 420, 26, "right", "#fff");
    osdText(g, s.channel || "CH 03", 40, 420, 26, "left", "#7dff8c");
    this.glow = { r: 0.35, g: 0.3, b: 1, k: 0.75 };
  }

  /** the screensaver while there's no signal: a cassette drifting round the black, a new colour at every edge it
   *  meets, and a flash when it lands square in a corner */
  private ss = { x: 120, y: 90, vx: 1, vy: 1, col: 0, t: -1, flash: 0 };
  private saver(s: OsdState) {
    const g = this.g, z = this.ss;
    const W = 150, H = 94;
    const COLS = ["#f6c544", "#7dff8c", "#8fb0ff", "#ff6a9a", "#ffffff", "#ff9a3c", "#c48bff"];
    const dt = z.t < 0 ? 0 : Math.min(0.2, s.time - z.t);
    z.t = s.time;
    const sp = 70; // pixels a second
    z.x += z.vx * sp * dt;
    z.y += z.vy * sp * dt;
    let hits = 0;
    if (z.x < 0 || z.x > TV_W - W) {
      z.vx = -z.vx;
      z.x = Math.max(0, Math.min(TV_W - W, z.x));
      hits++;
    }
    if (z.y < 0 || z.y > TV_H - H) {
      z.vy = -z.vy;
      z.y = Math.max(0, Math.min(TV_H - H, z.y));
      hits++;
    }
    if (hits) z.col = (z.col + 1) % COLS.length;
    if (hits === 2) z.flash = 1; // the corner!
    z.flash = Math.max(0, z.flash - dt * 1.5);
    g.fillStyle = z.flash > 0 ? `rgba(255,255,255,${z.flash * 0.35})` : "#000";
    g.fillRect(0, 0, TV_W, TV_H);
    if (z.flash > 0) {
      g.fillStyle = `rgba(0,0,0,${1 - z.flash * 0.35})`;
      g.fillRect(0, 0, TV_W, TV_H);
    }
    const c = COLS[z.col];
    // a cassette, in outline: the shell, the label strip, the window and its two reels
    g.save();
    g.translate(Math.round(z.x), Math.round(z.y));
    g.strokeStyle = g.fillStyle = c;
    g.lineWidth = 4;
    const rr = (x: number, y: number, w: number, h: number, k: number) => {
      g.beginPath();
      (g as any).roundRect ? (g as any).roundRect(x, y, w, h, k) : g.rect(x, y, w, h);
      g.stroke();
    };
    rr(2, 2, W - 4, H - 4, 10);
    g.fillRect(16, 14, W - 32, 4);
    rr(30, 36, W - 60, 34, 6);
    for (const cx of [52, W - 52]) {
      g.beginPath();
      g.arc(cx, 53, 10, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, 53, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    osdText(g, "NO SIGNAL", 30, 32, 22, "left", "#7dff8c");
    this.glow = { r: 0.35, g: 0.35, b: 0.4, k: 0.35 };
  }

  /** no tape, no cable: the VCR's blue screen */
  private blue(s: OsdState) {
    this.bg("#1530c8", "#0b1f9a");
    osdText(this.g, "VIDEO", 40, 40, 28);
    if (!s.game) osdText(this.g, "NO TAPE", TV_W / 2, TV_H / 2, 34, "center");
    this.glow = { r: 0.15, g: 0.25, b: 1, k: 0.9 };
  }

  /** the tape's preview: hero art, logo, the VCR's OSD and a DVD-style menu */
  private preview(s: OsdState) {
    const g = this.g;
    g.fillStyle = "#000";
    g.fillRect(0, 0, TV_W, TV_H);
    if (s.hero) {
      g.globalAlpha = 0.95;
      cover(g, s.hero, 0, 0, TV_W, TV_H);
      g.globalAlpha = 1;
    } else this.bg("#251a5c", "#0c0a26");
    // a slow tint so it reads as a tape, and darker on the left for the menu
    const sh = g.createLinearGradient(0, 0, TV_W, 0);
    sh.addColorStop(0, "rgba(8,6,32,0.78)");
    sh.addColorStop(0.5, "rgba(8,6,32,0.25)");
    sh.addColorStop(1, "rgba(8,6,32,0)");
    g.fillStyle = sh;
    g.fillRect(0, 0, TV_W, TV_H);
    // VCR OSD
    tri(g, 40, 42, 12);
    osdText(g, s.game?.installed===false?"INSTALL":"PLAY", 66, 42, 28);
    osdText(g, "SP", 40, 78, 24);
    osdText(g, fmtCounter(s.counter), TV_W - 34, 438, 28, "right");
    // the title: the game's logo when there is one, else its name
    const game = s.game;
    if (s.logo) {
      const lw = s.logo.naturalWidth, lh = s.logo.naturalHeight;
      const k = Math.min(300 / lw, 110 / lh);
      g.drawImage(s.logo, 40, 120, lw * k, lh * k);
    } else if (game) {
      g.font = `bold 38px Arial`;
      const words = game.name.split(/\s+/);
      let line = "", y = 140;
      const out: string[] = [];
      for (const w of words) {
        if (g.measureText(line + " " + w).width > 330 && line) {
          out.push(line);
          line = w;
        } else line = line ? line + " " + w : w;
      }
      out.push(line);
      out.slice(0, 3).forEach((l, i) => {
        g.fillStyle = "rgba(0,0,0,0.6)";
        g.fillText(l, 43, y + i * 42 + 3);
        g.fillStyle = "#fff";
        g.textAlign = "left";
        g.fillText(l, 40, y + i * 42);
      });
      void y;
    }
    // menu
    MENU.forEach((m, i) => {
      const y = 290 + i * 42;
      if (i === s.item) {
        g.strokeStyle = "#fff";
        g.lineWidth = 3;
        g.strokeRect(36, y - 19, 250, 38);
        g.fillStyle = "rgba(255,255,255,0.12)";
        g.fillRect(36, y - 19, 250, 38);
        tri(g, 48, y, 9);
      }
      osdText(g, localizeLabel(i===0 && game && !game.installed ? "Install" : m), 76, y, 28, "left", i === s.item ? "#fff" : "#c9cdf5");
    });
    if (game) {
      const info = [game.mins ? `${(game.mins / 60).toFixed(game.mins < 600 ? 1 : 0)} h played` : "Never played", game.installed ? "" : "Not installed"].filter(Boolean).join("  ·  ");
      osdText(g, info, 40, 438, 18, "left", "#c9cdf5");
    }
    this.glow = { r: 0.5, g: 0.45, b: 0.8, k: 0.55 };
  }

  /** a page tape loading (or the TV between pages): nothing but the static the screen draws over it */
  private system(s: OsdState) {
    if (s.cassetteSettings) { this.drawSetup(s.cassetteSettings, s.item); return; }
    const g = this.g;
    g.fillStyle = "#000";
    g.fillRect(0, 0, TV_W, TV_H);
    this.glow = { r: 0.5, g: 0.5, b: 0.55, k: 0.5 };
  }

  private drawSetup(settings: CassetteSettings, selected: number) {
    const g = this.g;
    g.fillStyle = "#21134a";
    g.fillRect(0, 0, TV_W, TV_H);
    osdText(g, localizeLabel("VCR SETUP"), 52, 55, 38, "left", "#fff");
    osdText(g, localizeLabel("AUDIO LEVELS"), 54, 92, 22, "left", "#ffd48c");
    MIX_ROWS.forEach(({ key, label, max }, index) => {
      const y = MIX_TOP + index * MIX_ROW_HEIGHT;
      const level = settings[key] / max;
      if (index === selected) {
        g.fillStyle = "#4c3883";
        g.fillRect(42, y - MIX_ROW_HEIGHT / 2 + 1, 554, MIX_ROW_HEIGHT - 2);
      }
      osdText(g, localizeLabel(label), 62, y, 24, "left", "#fff");
      g.fillStyle = "#120b2e";
      g.fillRect(MIX_X, y - 6, MIX_WIDTH, 12);
      g.fillStyle = "#ffbd71";
      g.fillRect(MIX_X, y - 6, MIX_WIDTH * level, 12);
      osdText(g, `${Math.round(level * 100)}%`, 580, y, 20, "right", "#fff");
    });
    CASSETTE_TOGGLES.forEach(({ key, label }, index) => {
      const y = SETUP_TOGGLE_TOP + SETUP_TOGGLE_HEIGHT * index;
      if (selected === MIX_ROWS.length + index) {
        g.fillStyle = "#4c3883";
        g.fillRect(42, y - SETUP_TOGGLE_HEIGHT / 2 + 1, 554, SETUP_TOGGLE_HEIGHT - 2);
      }
      osdText(g, localizeLabel(label), 62, y, 21, "left", "#fff");
      osdText(g, localizeLabel(settings[key] ? "ON" : "OFF"), 580, y, 22, "right", settings[key] ? "#ffbd71" : "#dbc9ff");
    });
    osdText(g, localizeLabel("↑↓ SELECT   ←→ ADJUST   A TOGGLE   B EJECT"), 320, 440, 17, "center", "#dbc9ff");
    this.glow = { r: 0.5, g: 0.38, b: 0.84, k: 0.62 };
  }

  private launch(s: OsdState) {
    const g = this.g;
    g.fillStyle = "#000";
    g.fillRect(0, 0, TV_W, TV_H);
    if (s.hero) {
      g.globalAlpha = 0.5;
      cover(g, s.hero, 0, 0, TV_W, TV_H);
      g.globalAlpha = 1;
    }
    tri(g, TV_W / 2 - 80, TV_H / 2, 26);
    osdText(g, "PLAY", TV_W / 2 + 40, TV_H / 2, 64, "center");
    if (s.game) osdText(g, s.game.name.toUpperCase().slice(0, 28), TV_W / 2, TV_H / 2 + 70, 22, "center", "#c9cdf5");
    this.glow = { r: 0.6, g: 0.6, b: 0.8, k: 0.5 };
  }

  private inputs(sel: number) {
    const g = this.g;
    g.fillStyle = "rgba(10,14,80,0.88)";
    g.fillRect(120, 60, 400, 360);
    g.strokeStyle = "#9fb4ff";
    g.lineWidth = 3;
    g.strokeRect(120, 60, 400, 360);
    osdText(g, "TV  INPUT", 150, 98, 30);
    INPUTS.forEach((n, i) => {
      const y = 158 + i * 50;
      if (i === sel) {
        g.strokeStyle = "#fff";
        g.lineWidth = 3;
        g.strokeRect(144, y - 21, 352, 42);
        tri(g, 156, y, 10);
      }
      osdText(g, n, 184, y, 24, "left", i === sel ? "#fff" : "#c9cdf5");
    });
  }
}

export function drawVolume(g: CanvasRenderingContext2D, level: number) {
  g.fillStyle = "#120d2ad9";
  g.fillRect(80, 357, 480, 72);
  g.fillStyle = "#ffe7ad";
  g.beginPath();
  g.moveTo(107, 386);
  g.lineTo(118, 386);
  g.lineTo(131, 375);
  g.lineTo(131, 411);
  g.lineTo(118, 400);
  g.lineTo(107, 400);
  g.closePath();
  g.fill();
  if (level > 0) {
    g.strokeStyle = "#ffe7ad";
    g.lineWidth = 3;
    for (const r of [13, 21]) {
      g.beginPath();
      g.arc(130, 393, r, -.75, .75);
      g.stroke();
    }
  }
  for (let index = 0; index < 20; index++) {
    g.fillStyle = index < Math.ceil(level / 5) ? "#ffdb88" : "#625575";
    g.fillRect(161 + index * 15, 385, 11, 16);
  }
  osdText(g, `${level}%`, 538, 394, 20, "right", "#ffe7ad");
}
