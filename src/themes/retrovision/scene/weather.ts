// A rainy night, instead of the clear one with passing cars. Rain beads on the window glass and now and then a fat drop
// gives way and runs down, picking up the beads in its path; grey streaks fall outside in two depths; low cloud hides
// the moon. Every so often lightning: sudden, with no warning, two to four flickers that throw the window's shape across
// the room (the moonlight, briefly very bright) and silhouette the city against the sky; the thunder follows a few
// seconds later, sooner and louder when the strike is close.
import * as THREE from "three";
import { canvas, rng, texFrom } from "./tex";

export interface WindowGeo { cx: number; cy: number; ww: number; wh: number; glassZ: number; back: number; depth: number }

const DROPS = 900;

type Drop = { x: number; y: number; r: number };
type Runner = Drop & { vy: number; ph: number; trail: number };

export class Weather {
  group = new THREE.Group();
  /** 0 clear … 1 raining (eases in and out when the setting changes) */
  amount = 0;
  /** the lightning's brightness right now, 0..~1.4 */
  flash = 0;
  /** called when a strike's thunder should start: `power` 0 (far off) … 1 (right overhead) */
  onThunder: (power: number) => void = () => {};

  private dropsC: HTMLCanvasElement;
  private dropsG: CanvasRenderingContext2D;
  private dropsTex: THREE.Texture;
  private dropsMat: THREE.MeshBasicMaterial;
  private streaks: { mat: THREE.MeshBasicMaterial; tex: THREE.Texture; speed: number }[] = [];
  private drops: { x: number; y: number; z: number; v: number; len: number; b: number }[] = [];
  private box = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
  private rain!: THREE.LineSegments;
  private rainMat!: THREE.LineBasicMaterial;
  private mist!: THREE.MeshBasicMaterial;
  private overcast: THREE.MeshBasicMaterial;
  private sky: THREE.MeshBasicMaterial;
  private fill: THREE.HemisphereLight;
  private beads: Drop[] = [];
  private runners: Runner[] = [];
  private r = rng(4242);
  private drawAcc = 0;
  private next = 6;
  private pulses: { at: number; amp: number; decay: number }[] = [];
  private thunders: { at: number; power: number }[] = [];

  constructor(parent: THREE.Object3D, w: WindowGeo) {
    const { cx, cy, ww, wh, glassZ, back } = w;
    // drops on the glass: a canvas the size of the pane, redrawn a couple of dozen times a second
    const [dc, dg] = canvas(176, 192);
    this.dropsC = dc;
    this.dropsG = dg;
    this.dropsTex = texFrom(dc);
    this.dropsMat = new THREE.MeshBasicMaterial({ map: this.dropsTex, transparent: true, depthWrite: false, opacity: 0, fog: false });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), this.dropsMat);
    pane.position.set(cx, cy, glassZ + 0.002);
    pane.renderOrder = 2;
    this.group.add(pane);

    // falling streaks outside: a near sheet just past the glass, a far one in front of the city
    const streakTex = (seed: number, n: number, alpha: number) => {
      const [c, g] = canvas(128, 256);
      const rr = rng(seed);
      for (let i = 0; i < n; i++) {
        const x = rr() * 128, y = rr() * 256, len = 10 + rr() * 26;
        g.strokeStyle = `rgba(200,210,240,${alpha * (0.4 + rr() * 0.6)})`;
        g.lineWidth = 0.7 + rr() * 0.6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - len * 0.12, y + len);
        g.stroke();
      }
      const t = texFrom(c, [1, 1]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const sheet = (z: number, sw: number, sh: number, rep: [number, number], seed: number, n: number, alpha: number, speed: number) => {
      const tex = streakTex(seed, n, alpha);
      tex.repeat.set(rep[0], rep[1]);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
      m.position.set(cx, cy - 0.2, z);
      this.group.add(m);
      this.streaks.push({ mat, tex, speed });
    };
    // far off, the rain is only a faint grey haze moving down in front of the city
    sheet(back - 6, 14, 8, [10, 4], 8, 260, 0.16, 1.1);
    // nearer, real drops: thin streaks (a drop smeared by its own speed), each at its own depth, speed and size;
    // they fade with distance and are brightest at their leading end
    const pos = new Float32Array(DROPS * 6), colr = new Float32Array(DROPS * 6);
    const rr = rng(77);
    this.box = { x0: cx - 2.2, x1: cx + 2.2, y0: cy - 2.6, y1: cy + 2.4, z0: back - w.depth - 0.25, z1: back - 7 };
    for (let i = 0; i < DROPS; i++) {
      const z = this.box.z0 + (this.box.z1 - this.box.z0) * Math.pow(rr(), 1.6);
      this.drops.push({ x: this.box.x0 + rr() * (this.box.x1 - this.box.x0), y: this.box.y0 + rr() * (this.box.y1 - this.box.y0), z, v: 6.5 + rr() * 2.5, len: 0.09 + rr() * 0.08, b: (0.5 + rr() * 0.5) / (1 + (this.box.z0 - z) * 0.45) });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colr, 3));
    this.rainMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
    this.rain = new THREE.LineSegments(geo, this.rainMat);
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    // a little mist hanging outside, lit from the street below
    const [mc, mg] = canvas(4, 64);
    const mgr = mg.createLinearGradient(0, 0, 0, 64);
    mgr.addColorStop(0, "rgba(70,72,110,0)");
    mgr.addColorStop(1, "rgba(110,100,130,0.55)");
    mg.fillStyle = mgr;
    mg.fillRect(0, 0, 4, 64);
    this.mist = new THREE.MeshBasicMaterial({ map: texFrom(mc), transparent: true, depthWrite: false, opacity: 0, fog: false });
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), this.mist);
    mist.position.set(cx, cy - 1.6, back - 4);
    this.group.add(mist);

    // low cloud over the sky (hiding the moon), and the sky lit from within by a strike
    const [oc, og] = canvas(512, 256);
    const orr = rng(99);
    const grad = og.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(22,19,40,1)");
    grad.addColorStop(0.7, "rgba(26,22,46,0.92)");
    grad.addColorStop(1, "rgba(30,26,52,0.55)");
    og.fillStyle = grad;
    og.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 160; i++) {
      const x = orr() * 512, y = orr() * 230, rad = 18 + orr() * 50;
      const gg = og.createRadialGradient(x, y, 0, x, y, rad);
      const l = orr() < 0.5 ? "48,42,78" : "12,10,24";
      gg.addColorStop(0, `rgba(${l},0.35)`);
      gg.addColorStop(1, `rgba(${l},0)`);
      og.fillStyle = gg;
      og.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    this.overcast = new THREE.MeshBasicMaterial({ map: texFrom(oc), transparent: true, depthWrite: false, opacity: 0, fog: false });
    const oMesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 22), this.overcast);
    oMesh.position.set(cx + 4, cy + 7, -33);
    this.group.add(oMesh);
    this.sky = new THREE.MeshBasicMaterial({ color: 0xb4c0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
    const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 34), this.sky);
    sMesh.position.set(cx + 4, cy + 5, -30);
    this.group.add(sMesh);

    // a faint wash of the flash over everything in the room (the window's own hard shape comes from the moonlight)
    this.fill = new THREE.HemisphereLight(0xc4ccff, 0x302a48, 0);
    this.group.add(this.fill);
    this.group.visible = false;
    parent.add(this.group);
  }

  /** lightning, now (also for trying it out); `power` 0..1, random if not given */
  strike(t: number, power = this.r()) {
    const n = 2 + Math.floor(this.r() * 3);
    let at = t;
    for (let i = 0; i < n; i++) {
      this.pulses.push({ at, amp: (0.55 + this.r() * 0.45) * (0.45 + power * 0.55) * (i === 0 ? 1 : 0.85), decay: 0.05 + this.r() * 0.09 });
      at += 0.05 + this.r() * 0.16;
    }
    // light travels fast and sound slowly: a close strike's thunder comes almost at once
    this.thunders.push({ at: t + 0.25 + (1 - power) * 3.2 + this.r() * 0.4, power });
  }

  /** each frame; `on` is the setting. Returns true while it's raining at all. */
  tick(t: number, dt: number, on: boolean, lightning = true): boolean {
    this.amount += ((on ? 1 : 0) - this.amount) * (1 - Math.exp(-dt / 2.2));
    if (this.amount < 0.002 && !on) {
      this.amount = 0;
      this.group.visible = false;
      this.flash = 0;
      this.pulses.length = 0;
      this.thunders.length = 0;
      return false;
    }
    this.group.visible = true;
    const a = this.amount;
    // lightning: sudden, never on a rhythm
    if (on && lightning && t > this.next && a > 0.8) {
      this.strike(t);
      this.next = t + 10 + this.r() * 32;
    }
    let f = 0;
    this.pulses = this.pulses.filter((p) => t - p.at < p.decay * 8);
    for (const p of this.pulses) if (t >= p.at) f += p.amp * Math.exp(-(t - p.at) / p.decay);
    this.flash = f;
    for (const th of this.thunders) if (t >= th.at) this.onThunder(th.power);
    this.thunders = this.thunders.filter((th) => t < th.at);

    for (const s of this.streaks) {
      s.tex.offset.y += s.speed * dt;
      s.tex.offset.x -= s.speed * 0.08 * dt;
      s.mat.opacity = a * (0.5 + f * 1.2);
    }
    this.tickRain(dt, a, f);
    this.mist.opacity = a * (0.32 + f * 0.5);
    this.overcast.opacity = a * 0.96;
    this.sky.opacity = Math.min(1, f * 0.75) * a;
    this.fill.intensity = f * 1.1 * a;
    this.dropsMat.opacity = a;
    this.dropsMat.color.setScalar(1 + f * 1.6);
    this.simDrops(dt, a);
    return true;
  }

  /** the drops outside fall (a little wind slants them) and wrap round to the top */
  private tickRain(dt: number, a: number, f: number) {
    const pos = this.rain.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = this.rain.geometry.getAttribute("color") as THREE.BufferAttribute;
    const P = pos.array as Float32Array, C = col.array as Float32Array;
    const b0 = this.box, wind = -0.9;
    const lit = 0.5 + f * 2.2;
    this.drops.forEach((d, i) => {
      d.y -= d.v * dt;
      d.x += wind * dt;
      if (d.y < b0.y0) {
        d.y = b0.y1 - Math.random() * 0.4;
        d.x = b0.x0 + Math.random() * (b0.x1 - b0.x0);
      }
      if (d.x < b0.x0) d.x += b0.x1 - b0.x0;
      const k = d.len / d.v;
      const j = i * 6;
      P[j] = d.x;
      P[j + 1] = d.y;
      P[j + 2] = d.z;
      P[j + 3] = d.x - wind * k;
      P[j + 4] = d.y + d.len;
      P[j + 5] = d.z;
      const v = d.b * lit;
      C[j] = 0.62 * v;
      C[j + 1] = 0.66 * v;
      C[j + 2] = 0.8 * v;
      C[j + 3] = C[j + 4] = C[j + 5] = 0;
    });
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.rainMat.opacity = a;
  }

  private simDrops(dt: number, a: number) {
    const W = this.dropsC.width, H = this.dropsC.height, r = this.r;
    // new beads land all the time; a fat one now and then gives way and runs
    let spawn = dt * 70 * a;
    while (spawn > 0) {
      if (r() < spawn) this.beads.push({ x: r() * W, y: r() * H, r: 0.6 + r() * r() * 2.6 });
      spawn -= 1;
    }
    if (this.beads.length > 320) this.beads.splice(0, this.beads.length - 320);
    if (this.runners.length < 7 && r() < dt * 0.9 * a) this.runners.push({ x: 6 + r() * (W - 12), y: r() * H * 0.5, r: 2.2 + r() * 1.6, vy: 0, ph: r() * 6, trail: 0 });
    for (const d of this.runners) {
      // they stutter: hold on, then lurch
      const want = 14 + 40 * Math.max(0, Math.sin(d.ph * 3.1 + d.y * 0.05));
      d.vy += (want - d.vy) * Math.min(1, dt * 4);
      const dy = d.vy * dt;
      d.y += dy;
      d.x += Math.sin(d.ph + d.y * 0.11) * dt * 6;
      d.trail += dy;
      if (d.trail > 3.5) {
        d.trail = 0;
        if (r() < 0.7) this.beads.push({ x: d.x + (r() - 0.5), y: d.y - d.r, r: 0.5 + r() * 0.6 });
      }
      // swallowing the beads it runs into
      for (let i = this.beads.length - 1; i >= 0; i--) {
        const b = this.beads[i];
        if (b.y < d.y + d.r && b.y > d.y && Math.abs(b.x - d.x) < d.r + b.r) {
          this.beads.splice(i, 1);
          d.r = Math.min(4.2, d.r + b.r * 0.08);
        }
      }
    }
    this.runners = this.runners.filter((d) => d.y < H + 8);
    this.drawAcc += dt;
    if (this.drawAcc < 1 / 24) return;
    this.drawAcc = 0;
    const g = this.dropsG;
    g.clearRect(0, 0, W, H);
    const bead = (x: number, y: number, rx: number, ry: number) => {
      // a drop is a little lens: it turns the city upside down, so it's lit along its bottom edge, with a thin dark
      // rim and a pin-point of the room's light up top
      g.fillStyle = "rgba(8,8,20,0.22)";
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(180,190,235,0.45)";
      g.lineWidth = Math.max(0.7, rx * 0.35);
      g.beginPath();
      g.ellipse(x, y, rx * 0.75, ry * 0.75, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
      g.fillStyle = "rgba(240,236,255,0.85)";
      g.fillRect(x - rx * 0.4, y - ry * 0.5, Math.max(0.7, rx * 0.35), Math.max(0.7, ry * 0.3));
    };
    for (const b of this.beads) bead(b.x, b.y, b.r, b.r);
    for (const d of this.runners) bead(d.x, d.y, d.r, d.r * 1.35);
    this.dropsTex.needsUpdate = true;
  }
}
