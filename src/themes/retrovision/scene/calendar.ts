// A wall calendar on the back wall's left end, over the nightstand corner: this month, a 90s picture up top, and
// the days below with the week's weather pencilled in by hand — a rain cloud, a storm (cloud, bolt and rain), a
// snowflake, a crescent and stars, the northern lights (Steamed Hams style: a scribbled burger-joint doodle), or nothing. One day is ringed in red marker, and that day's weather is the room's weather:
// pick another day and the ring is drawn round it instead (and the weather changes with it).
import * as THREE from "three";
import { canvas, rng, texFrom } from "./tex";

import type { Weather } from "../settings";
export type DayWeather = Weather;

const CW = 512, CH = 768;
/** the grid on the sheet (canvas pixels) */
const GX = 26, GY = 420, GW = CW - 52, GH = CH - 420 - 34;
const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

export class Calendar {
  group = new THREE.Group();
  mesh: THREE.Mesh;
  private c: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private tex: THREE.Texture;
  private year = 0;
  private month = 0;
  /** weather for each day of the month (index 1..days) */
  days: DayWeather[] = [];
  private first = 0; // weekday of the 1st
  private rows = 5;
  /** the ringed day, the day under the cursor, how far the ring has been drawn (0..1) */
  sel = 0;
  hover = 0;
  ring = 1;
  private ringSeed = 1;
  /** where to stand to read it */
  view: { pos: THREE.Vector3; at: THREE.Vector3 };
  private spot: { x: number; y: number; z: number };

  /** step back far enough that all of it is on screen at this aspect (width / height) and vertical field of view */
  fit(aspect: number, fovDeg: number) {
    const t = Math.tan((fovDeg * Math.PI) / 360);
    const H = 0.34 * (CH / CW) + 0.06, W = 0.34 + 0.04; // with the nail, and a little margin
    const d = Math.max(H / 2 / (t * 0.8), W / 2 / (t * aspect * 0.9));
    this.view.pos.set(this.spot.x + 0.02, this.spot.y, this.spot.z + d);
    this.view.at.set(this.spot.x, this.spot.y, this.spot.z);
    return this.view;
  }

  constructor(parent: THREE.Object3D, wallZ: number, x: number, y: number) {
    [this.c, this.g] = canvas(CW, CH);
    this.tex = texFrom(this.c);
    const W = 0.34, H = W * (CH / CW);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: this.tex }));
    this.mesh = page;
    this.group.add(page);
    // a couple of curled-over pages behind it, a binding strip and the nail it hangs on
    const under = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.004, H - 0.006), new THREE.MeshLambertMaterial({ color: 0xd8d0bc }));
    under.position.set(0.002, -0.003, -0.002);
    under.rotation.z = -0.01;
    this.group.add(under);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(W + 0.004, 0.012, 0.006), new THREE.MeshLambertMaterial({ color: 0x2a2a30 }));
    strip.position.set(0, H / 2 - 0.004, 0.002);
    this.group.add(strip);
    const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.02, 8), new THREE.MeshLambertMaterial({ color: 0x9a9aa4 }));
    nail.rotation.x = Math.PI / 2;
    nail.position.set(0, H / 2 + 0.018, 0.004);
    this.group.add(nail);
    const string = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.03, 0.002), new THREE.MeshLambertMaterial({ color: 0x8a7a60 }));
    for (const sx of [-1, 1]) {
      const s = string.clone();
      s.position.set(sx * 0.009, H / 2 + 0.006, 0.004);
      s.rotation.z = sx * 0.6;
      this.group.add(s);
    }
    this.group.position.set(x, y, wallZ + 0.008);
    this.group.rotation.z = 0.012; // hung a touch crooked
    parent.add(this.group);
    // the whole sheet, nail to bottom edge, with room above and below for the screen's own bars
    this.spot = { x, y: y + 0.01, z: wallZ };
    this.view = { pos: new THREE.Vector3(), at: new THREE.Vector3() };
    this.fit(1.6, 50);
    // up close a flat printed sheet shouldn't wobble or swim like the rest of the room (the PS2 look snaps its
    // corners to a coarse grid, and the sheet's edge and the page under it shimmered against each other)
    this.group.userData.noSnap = true;
    this.setMonth(new Date());
  }

  /** this month's sheet (the weather pencilled in is the same every time for a given month) */
  setMonth(now: Date) {
    if (now.getFullYear() === this.year && now.getMonth() === this.month && this.days.length) return false;
    this.year = now.getFullYear();
    this.month = now.getMonth();
    const n = new Date(this.year, this.month + 1, 0).getDate();
    this.first = new Date(this.year, this.month, 1).getDay();
    this.rows = Math.ceil((this.first + n) / 7);
    const r = rng(this.year * 13 + this.month * 7 + 3);
    this.days = [];
    for (let d = 1; d <= n; d++) {
      const x = r();
      this.days[d] = x < 0.26 ? "clear" : x < 0.5 ? "rain" : x < 0.62 ? "storm" : x < 0.76 ? "snow" : x < 0.9 ? "stars" : "aurora";
    }
    // Each sheet offers both choices, even if the seeded month rolls no storms.
    for (const weather of ["rain", "storm"] as const) {
      let count = this.days.filter(day => day === weather).length;
      while (count < 2) {
        const other = weather === "storm" ? "rain" : "storm";
        const spare = this.days.filter(day => day === other).length > 2;
        const preferred = this.days.findIndex(mark => mark === (weather === "storm" && spare ? other : "clear"));
        const target = preferred > 0 ? preferred : this.days.findIndex((mark, index) =>
          index > 0 && mark !== weather && (mark !== other || spare));
        this.days[target] = weather;
        count++;
      }
    }
    return true;
  }

  count() {
    return this.days.length - 1;
  }

  /** the day nearest to `from` that has this weather (the ring moves there when the weather is set some other way) */
  nearest(w: DayWeather, from: number) {
    let best = 0;
    for (let d = 1; d <= this.count(); d++) if (this.days[d] === w && (!best || Math.abs(d - from) < Math.abs(best - from))) best = d;
    return best;
  }

  /** which day a point on the sheet (its uv) falls on, or 0 */
  dayAt(uv: THREE.Vector2) {
    const x = uv.x * CW, y = (1 - uv.y) * CH;
    const cw = GW / 7, ch = (GH - 26) / this.rows;
    if (x < GX || x > GX + GW || y < GY + 26 || y > GY + GH) return 0;
    const col = Math.floor((x - GX) / cw), row = Math.floor((y - GY - 26) / ch);
    const d = row * 7 + col - this.first + 1;
    return d >= 1 && d <= this.count() ? d : 0;
  }

  /** move a day cursor by the D-pad: a day sideways, a week up or down */
  step(from: number, dir: "up" | "down" | "left" | "right") {
    const d = from + (dir === "left" ? -1 : dir === "right" ? 1 : dir === "up" ? -7 : 7);
    return Math.min(this.count(), Math.max(1, d));
  }

  /** ring a new day (the red marker goes round it, quickly) */
  circle(d: number) {
    this.sel = d;
    this.ring = 0;
    this.ringSeed = Math.floor(Math.random() * 1e6);
  }

  draw(today: number) {
    const g = this.g;
    // the paper
    g.fillStyle = "#efe8d6";
    g.fillRect(0, 0, CW, CH);
    // the picture: a 90s sunset over the hills (printed, a little faded)
    const px = 18, py = 22, pw = CW - 36, ph = 330;
    const sky = g.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, "#2a1650");
    sky.addColorStop(0.45, "#a2307a");
    sky.addColorStop(0.75, "#f07a4a");
    sky.addColorStop(1, "#f7c05a");
    g.fillStyle = sky;
    g.fillRect(px, py, pw, ph);
    // the striped sun
    const sx = px + pw * 0.5, sy = py + ph * 0.66, sr = 82;
    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    const sun = g.createLinearGradient(0, sy - sr, 0, sy + sr);
    sun.addColorStop(0, "#ffe27a");
    sun.addColorStop(1, "#ff5a7a");
    g.fillStyle = sun;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#c2407a";
    for (let i = 0; i < 6; i++) g.fillRect(sx - sr, sy + 8 + i * 13, sr * 2, 3 + i * 1.2);
    // two ranges of hills, a lake catching the light
    const hills = (base: number, amp: number, col: string, seed: number) => {
      const r = rng(seed);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(px, py + ph);
      for (let x = 0; x <= pw; x += 12) g.lineTo(px + x, py + base - Math.abs(Math.sin(x * 0.013 + seed)) * amp - r() * 8);
      g.lineTo(px + pw, py + ph);
      g.fill();
    };
    hills(ph * 0.78, 70, "#5a2060", 2);
    hills(ph * 0.86, 46, "#2c1240", 5);
    g.fillStyle = "#1c0c2c";
    g.fillRect(px, py + ph * 0.88, pw, ph * 0.12);
    g.fillStyle = "rgba(255,200,120,0.5)";
    for (let i = 0; i < 7; i++) g.fillRect(sx - 40 + (i % 2) * 14, py + ph * 0.9 + i * 4.5, 80 - i * 10, 2);
    // the print's grain
    const gr = rng(9);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(255,255,255,${gr() * 0.06})`;
      g.fillRect(px + gr() * pw, py + gr() * ph, 1.5, 1.5);
    }
    g.restore();
    // the month, the year
    g.fillStyle = "#2a1a40";
    g.font = 'bold 40px "Arial Black", Arial, sans-serif';
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.fillText(MONTHS[this.month], 26, 398);
    g.textAlign = "right";
    g.font = "bold 26px Arial, sans-serif";
    g.fillStyle = "#a2307a";
    g.fillText(String(this.year), CW - 26, 396);
    // the week across the top, then the days
    const cw = GW / 7, ch = (GH - 26) / this.rows;
    g.textAlign = "center";
    g.font = "bold 15px Arial, sans-serif";
    "SMTWTFS".split("").forEach((d, i) => {
      g.fillStyle = i === 0 ? "#b02a2a" : "#4a3a5a";
      g.fillText(d, GX + cw * (i + 0.5), GY + 18);
    });
    g.strokeStyle = "rgba(60,40,70,0.35)";
    g.lineWidth = 1;
    for (let i = 0; i <= 7; i++) {
      g.beginPath();
      g.moveTo(GX + i * cw, GY + 26);
      g.lineTo(GX + i * cw, GY + GH);
      g.stroke();
    }
    for (let j = 0; j <= this.rows; j++) {
      g.beginPath();
      g.moveTo(GX, GY + 26 + j * ch);
      g.lineTo(GX + GW, GY + 26 + j * ch);
      g.stroke();
    }
    for (let d = 1; d <= this.count(); d++) {
      const k = this.first + d - 1;
      const x = GX + (k % 7) * cw, y = GY + 26 + Math.floor(k / 7) * ch;
      if (d === this.hover) {
        g.fillStyle = "rgba(255,220,120,0.35)";
        g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      }
      if (d === today) {
        g.fillStyle = "rgba(90,60,120,0.12)";
        g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      }
      g.fillStyle = k % 7 === 0 ? "#b02a2a" : "#2a1a40";
      g.font = "bold 16px Arial, sans-serif";
      g.textAlign = "left";
      g.fillText(String(d), x + 5, y + 17);
      const w = this.days[d];
      const sx = x + cw * 0.56, sy = y + ch * 0.58, ss = Math.min(cw, ch) * 0.42;
      if (w === "rain" || w === "storm") this.symbol(sx, sy, ss, w === "storm", d);
      else if (w === "snow") this.flake(sx, sy - ss * 0.1, ss * 0.62, d);
      else if (w === "stars") this.starryNight(sx, sy - ss * 0.1, ss * 0.62);
      else if (w === "aurora") this.aurora(sx, sy - ss * 0.1, ss, d);
    }
    // the red ring, drawn round the chosen day
    if (this.sel) {
      const k = this.first + this.sel - 1;
      const x = GX + (k % 7) * cw + cw / 2, y = GY + 26 + Math.floor(k / 7) * ch + ch / 2;
      this.redRing(x, y, cw * 0.52, ch * 0.5, Math.min(1, this.ring));
    }
    this.tex.needsUpdate = true;
  }

  /** a cloud with rain under it (and a bolt, for a storm), pencilled in quickly */
  private symbol(x: number, y: number, s: number, storm: boolean, seed: number) {
    const g = this.g, r = rng(seed * 31 + this.month);
    const j = () => (r() - 0.5) * s * 0.06;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 0.085;
    // The same cloud sits above both rain and storm days.
    g.beginPath();
    g.moveTo(-0.47, -0.08);
    g.bezierCurveTo(-0.83, -0.09, -0.76, -0.53, -0.45, -0.52);
    g.bezierCurveTo(-0.35, -0.91, 0.18, -0.92, 0.32, -0.55);
    g.bezierCurveTo(0.67, -0.62, 0.83, -0.12, 0.49, -0.08);
    g.closePath();
    g.fillStyle = "#d5deed";
    g.fill();
    g.strokeStyle = "#354466";
    g.stroke();

    g.strokeStyle = "#28579a";
    const drops = storm ? [-0.54, -0.33, 0.43, 0.63] : [-0.46, -0.13, 0.2, 0.53];
    g.beginPath();
    for (const drop of drops) {
      const dx = drop + j() / s;
      g.moveTo(dx, 0.12);
      g.lineTo(dx - 0.12, 0.43 + j() / s);
    }
    g.stroke();

    if (storm) {
      // Leave the rain visible on either side of the bolt.
      g.beginPath();
      g.moveTo(0.06, 0.04);
      g.lineTo(-0.19, 0.4);
      g.lineTo(-0.02, 0.4);
      g.lineTo(-0.09, 0.73);
      g.lineTo(0.26, 0.29);
      g.lineTo(0.08, 0.29);
      g.lineTo(0.2, 0.04);
      g.closePath();
      g.fillStyle = "#f4bd42";
      g.fill();
      g.strokeStyle = "#784f17";
      g.lineWidth = 0.058;
      g.stroke();
    }
    g.restore();
  }

  /** a snowflake: three crossed strokes with little forks, in blue pencil */
  private flake(x: number, y: number, s: number, seed: number) {
    const g = this.g, r = rng(seed * 17 + this.month);
    g.save();
    g.strokeStyle = "#3a6ab0";
    g.lineWidth = 1.7;
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3 + (r() - 0.5) * 0.1;
      const dx = Math.cos(a) * s, dy = Math.sin(a) * s;
      g.beginPath();
      g.moveTo(x - dx, y - dy);
      g.lineTo(x + dx, y + dy);
      g.stroke();
      for (const k of [-1, 1]) {
        const ex = x + k * dx * 0.62, ey = y + k * dy * 0.62;
        for (const t of [-0.6, 0.6]) {
          g.beginPath();
          g.moveTo(ex, ey);
          g.lineTo(ex + k * Math.cos(a + t) * s * 0.3, ey + k * Math.sin(a + t) * s * 0.3);
          g.stroke();
        }
      }
    }
    g.restore();
  }

  /** A crescent and stationary stars mark a clear, starry sky. */
  private starryNight(x: number, y: number, s: number) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.beginPath();
    g.moveTo(0.02, -0.87);
    g.bezierCurveTo(-1.05, -0.84, -1.16, 0.49, -0.27, 0.76);
    g.bezierCurveTo(0.17, 0.9, 0.6, 0.66, 0.76, 0.32);
    g.bezierCurveTo(0.02, 0.58, -0.41, -0.28, 0.02, -0.87);
    g.closePath();
    g.fillStyle = "#f2c22c";
    g.fill();
    g.strokeStyle = "#8a6a10";
    g.lineWidth = 0.08;
    g.stroke();

    g.strokeStyle = "#4a5791";
    g.lineCap = "round";
    g.lineWidth = 0.105;
    g.beginPath();
    for (const [sx, sy, radius] of [[0.58, -0.54, 0.23], [0.96, 0.02, 0.14]]) {
      g.moveTo(sx - radius, sy);
      g.lineTo(sx + radius, sy);
      g.moveTo(sx, sy - radius);
      g.lineTo(sx, sy + radius);
    }
    g.stroke();
    g.restore();
  }

  /** the northern lights, the Steamed Hams way: a quick felt-tip doodle of a burger joint's sign, coloured in the way a
   *  marker colours in (the fill lands a touch off the lines): a hatched orange sun behind, a grinning clown with wild
   *  green tufts and a red nose popping up over a sesame bun, lettuce and patty, "STEAMED HAMS" on the band. */
  private aurora(x: number, y: number, s: number, seed: number) {
    const g = this.g, r = rng(seed * 29 + this.month);
    const k = s / 22;
    const P = (px: number, py: number): [number, number] => [x + 1 * k + px * k, y + 4 * k + py * k];
    const j = (a = 1.2) => (r() - 0.5) * a * k;
    const path = (pts: [number, number][], close: boolean, dx = 0, dy = 0, jit = 1.2) => {
      g.beginPath();
      pts.forEach(([px, py], i) => {
        const [qx, qy] = P(px, py);
        if (i) g.lineTo(qx + dx + j(jit), qy + dy + j(jit));
        else g.moveTo(qx + dx + j(jit), qy + dy + j(jit));
      });
      if (close) g.closePath();
    };
    /** coloured in (a little off the line), then outlined twice in pencil */
    const blob = (pts: [number, number][], fill: string | null, line = "#3a2a20", w = 1.1) => {
      if (fill) {
        g.fillStyle = fill;
        path(pts, true, 0.9 * k, 0.6 * k, 0.6);
        g.fill();
      }
      g.strokeStyle = line;
      g.lineWidth = w * k;
      g.lineCap = "round";
      g.lineJoin = "round";
      for (let p = 0; p < 2; p++) {
        path(pts, true);
        g.stroke();
      }
    };
    const line = (pts: [number, number][], col: string, w: number) => {
      g.strokeStyle = col;
      g.lineWidth = w * k;
      g.lineCap = "round";
      g.lineJoin = "round";
      for (let p = 0; p < 2; p++) {
        path(pts, false);
        g.stroke();
      }
    };
    const ell = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = Math.PI * 2, n = 18): [number, number][] =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / n;
        return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
      });
    g.save();
    // the sun behind: an orange disc scribbled in with quick hatching, a looser ring round it
    g.save();
    g.beginPath();
    const [sx, sy] = P(0, -3);
    g.arc(sx, sy, 19 * k, 0, Math.PI * 2);
    g.clip();
    g.strokeStyle = "rgba(240,140,30,0.85)";
    g.lineWidth = 1.6 * k;
    g.beginPath();
    for (let i = -24; i < 24; i += 2.2) {
      const [ax, ay] = P(i - 8, -24);
      const [bx, by] = P(i + 8, 20);
      g.moveTo(ax + j(), ay);
      g.lineTo(bx + j(), by);
    }
    g.stroke();
    g.restore();
    line(ell(0, -3, 19.5, 19.5, 0, Math.PI * 2, 22), "#d0680e", 1.1);
    // the clown: wild green tufts either side and one on top, a pale bald dome, a curl
    for (const d of [-1, 1]) {
      blob([[d * 6, -16], [d * 13, -22], [d * 11, -17], [d * 18, -18], [d * 13, -13], [d * 19, -11], [d * 12, -9], [d * 16, -5], [d * 8, -7]], "#36b08a", "#1e6a52", 0.9);
    }
    blob([[-3, -22], [-1, -27], [1, -23], [3, -27], [4, -22]], "#36b08a", "#1e6a52", 0.8);
    blob(ell(0, -12, 8.5, 9.5, 0, Math.PI * 2, 16), "#f6efe0", "#3a2a20", 1.0);
    line([[-1, -21], [1, -22.5], [2.4, -21], [1, -19.8]], "#3a2a20", 0.7);
    // big eyes, the red nose, the open grin with its tongue and a row of teeth
    for (const d of [-1, 1]) {
      blob(ell(d * 3.4, -14, 2.4, 2.8, 0, Math.PI * 2, 10), "#ffffff", "#2a2a2a", 0.7);
      g.fillStyle = "#1a1a1a";
      const [ex, ey] = P(d * 3.0 + 0.4, -13.6);
      g.beginPath();
      g.arc(ex, ey, 1.1 * k, 0, Math.PI * 2);
      g.fill();
    }
    blob(ell(0, -10.2, 2.4, 2.1, 0, Math.PI * 2, 10), "#e0302a", "#8a1a14", 0.7);
    blob([[-6, -7.5], [6, -7.5], [4.5, -3.2], [0, -1.8], [-4.5, -3.2]], "#7a1a18", "#3a1210", 0.8);
    blob([[-2.8, -3.6], [2.8, -3.6], [1.6, -2.4], [-1.6, -2.4]], "#e86a6a", "#c85050", 0.4);
    line([[-5.2, -7], [5.2, -7]], "#ffffff", 1.1);
    // the burger: the sesame top bun, wavy lettuce, the patty, the band, the bottom bun
    blob([...ell(0, 0, 21, 8.5, Math.PI, Math.PI * 2, 18), [21, 1.5], [-21, 1.5]], "#d9a35a", "#7a4a1a", 1.1);
    for (const [px, py] of [[-12, -4], [-6, -6.5], [0, -5], [6, -6.5], [12, -4], [-3, -2.5], [9, -2]] as [number, number][]) {
      g.fillStyle = "#fbf2d6";
      const [qx, qy] = P(px, py);
      g.beginPath();
      g.ellipse(qx, qy, 1.3 * k, 0.7 * k, -0.3 + r() * 0.6, 0, Math.PI * 2);
      g.fill();
    }
    line(Array.from({ length: 13 }, (_, i): [number, number] => [-21 + i * 3.5, 2.4 + (i % 2 ? 1.4 : -0.2)]), "#3a9a3a", 1.3);
    blob([[-22, 3.8], [22, 3.8], [22, 9.8], [-22, 9.8]], "#fdfbf4", "#2a2a2a", 0.8);
    g.fillStyle = "#c8202a";
    g.font = `900 ${Math.max(5, 5 * k)}px "Arial Black", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const [tx, ty] = P(0, 7);
    g.save();
    g.translate(tx, ty);
    g.rotate((r() - 0.5) * 0.05);
    g.fillText("STEAMED HAMS", 0, 0);
    g.restore();
    blob([[-20, 10.5], [20, 10.5], [17, 14.5], [-17, 14.5]], "#6a3a1a", "#3a2010", 0.9);
    g.restore();
  }

  /** a ring in red marker: not quite round, overshooting where it closes, drawn up to `k` of the way */
  private redRing(x: number, y: number, rx: number, ry: number, k: number) {
    const g = this.g, r = rng(this.ringSeed);
    const a0 = -Math.PI * 0.6 + r() * 0.5, sweep = Math.PI * 2.25 * k;
    const wob = [r() * 0.08, r() * 0.08, r() * 6];
    g.save();
    g.strokeStyle = "rgba(205,30,30,0.88)";
    g.lineWidth = 4.2;
    g.lineCap = "round";
    g.shadowColor = "rgba(205,30,30,0.6)";
    g.shadowBlur = 1.5;
    g.beginPath();
    const n = Math.max(2, Math.floor(60 * k));
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n;
      // the loop opens slightly as it goes round, the way a hand does
      const grow = 1 + (i / n) * k * 0.12;
      const px = x + Math.cos(a) * rx * grow * (1 + Math.sin(a * 2 + wob[2]) * wob[0]);
      const py = y + Math.sin(a) * ry * grow * (1 + Math.cos(a * 3 + wob[2]) * wob[1]);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    g.restore();
  }
}
