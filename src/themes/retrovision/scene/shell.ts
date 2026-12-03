// The room's shell and the big soft pieces: walls (wallpaper over painted wainscot, mouldings, shaded corners), the
// window (a real opening with depth) and the night city behind it in parallax layers, curtains, moonlight, and the bed.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvas, plaid, rng, texFrom } from "./tex";
import { Weather } from "./weather";
import { SkyFx } from "./sky";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

/** the window opening in the back wall */
export const WINDOW = { x0: 1.2, x1: 2.04, y0: 1.04, y1: 1.96, depth: 0.18 };

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ───────────── surfaces ─────────────
/** wallpaper: a muted violet ground, pinstripe pairs and a small printed motif, with age in it */
function wallpaperTex() {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = "#5b4a8c";
  g.fillRect(0, 0, S, S);
  const r = rng(17);
  // ground mottling
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.035})` : `rgba(20,10,50,${r() * 0.05})`;
    g.fillRect(r() * S, r() * S, 2, 2);
  }
  // pinstripe pairs
  for (let x = 0; x < S; x += 128) {
    g.fillStyle = "rgba(225,210,255,0.16)";
    g.fillRect(x + 4, 0, 3, S);
    g.fillRect(x + 12, 0, 1.5, S);
  }
  // a small motif between the stripes, offset every other row (a half-drop repeat)
  const motif = (cx: number, cy: number) => {
    g.save();
    g.translate(cx, cy);
    g.fillStyle = "rgba(215,198,255,0.17)";
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(6, -6, 12, -4, 14, -14);
      g.bezierCurveTo(6, -12, 2, -8, 0, 0);
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  for (let y = 0, row = 0; y < S + 64; y += 64, row++) for (let x = 0; x < S; x += 128) motif(x + 72 + (row % 2) * 0, y + (row % 2) * 32);
  // faint water marks and a sun-faded band
  for (let i = 0; i < 3; i++) {
    const gr = g.createRadialGradient(r() * S, r() * S, 0, r() * S, r() * S, 60 + r() * 80);
    gr.addColorStop(0, "rgba(255,235,200,0.04)");
    gr.addColorStop(1, "rgba(255,235,200,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  }
  const t = texFrom(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** painted wainscot: raised panels in a deeper violet */
function wainscotTex() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "#3a2d5e";
  g.fillRect(0, 0, 256, 256);
  // one raised panel per tile
  g.fillStyle = "#43356b";
  g.fillRect(24, 26, 208, 204);
  g.strokeStyle = "rgba(255,255,255,0.12)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(24, 230);
  g.lineTo(24, 26);
  g.lineTo(232, 26);
  g.stroke();
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.beginPath();
  g.moveTo(232, 26);
  g.lineTo(232, 230);
  g.lineTo(24, 230);
  g.stroke();
  g.strokeStyle = "rgba(0,0,0,0.18)";
  g.lineWidth = 2;
  g.strokeRect(40, 42, 176, 172);
  const r = rng(5);
  for (let i = 0; i < 2000; i++) {
    g.fillStyle = `rgba(0,0,0,${r() * 0.06})`;
    g.fillRect(r() * 256, r() * 256, 1, 1);
  }
  const t = texFrom(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** a rectangle of wall whose texture is laid out in metres, so pieces meet seamlessly */
/**
 * How to lay the wallpaper along a wall `len` long so its pinstripe pairs (four to a tile) sit clear of both corners:
 * the tile is stretched a hair so a whole number of stripe spacings fits the wall, and slid so each corner falls in
 * the middle of a gap (a pair right beside a corner read, in the dark, as a strip hugging the corner).
 */
function paperFit(len: number, tile: number) {
  const n = Math.max(1, Math.round(len / (tile / 4)));
  const tileU = (len / n) * 4;
  return { tileU, uOff: len / 2 + tileU * (72.75 / 512) };
}

function wallRect(mat: THREE.Material, u0: number, u1: number, y0: number, y1: number, tile: number, tileH = tile, fit?: { tileU: number; uOff: number }) {
  const geo = new THREE.PlaneGeometry(u1 - u0, y1 - y0);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i) + (u0 + u1) / 2;
    const y = pos.getY(i) + (y0 + y1) / 2;
    uv.setXY(i, fit ? (x + fit.uOff) / fit.tileU : x / tile, y / tileH);
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set((u0 + u1) / 2, (y0 + y1) / 2, 0);
  return m;
}

/** a soft dark gradient laid into corners and junctions (cheap ambient occlusion) */
function shadeTex() {
  const [c, g] = canvas(4, 64);
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, "rgba(0,0,0,0.55)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  return texFrom(c);
}

// ───────────── the city outside ─────────────
interface Lit { x: number; y: number; w: number; h: number; on: boolean; col: string }
export interface Outside { group: THREE.Group; tick: (t: number, dt: number) => void }

function skyTex() {
  const [c, g] = canvas(1024, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#07061c");
  gr.addColorStop(0.55, "#1c1850");
  gr.addColorStop(0.85, "#4b3678");
  gr.addColorStop(1, "#7a4a7c");
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 512);
  const r = rng(3);
  for (let i = 0; i < 420; i++) {
    const y = r() * 330;
    g.fillStyle = `rgba(255,255,255,${(0.25 + r() * 0.75) * (1 - y / 400)})`;
    const s = r() < 0.06 ? 2.2 : 1.2;
    g.fillRect(r() * 1024, y, s, s);
  }
  // moon with a halo
  const mx = 640, my = 110;
  const halo = g.createRadialGradient(mx, my, 10, mx, my, 120);
  halo.addColorStop(0, "rgba(220,225,255,0.35)");
  halo.addColorStop(1, "rgba(220,225,255,0)");
  g.fillStyle = halo;
  g.fillRect(mx - 130, my - 130, 260, 260);
  g.fillStyle = "#eceaff";
  g.beginPath();
  g.arc(mx, my, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(160,160,200,0.35)";
  for (const [dx, dy, rr] of [[-8, -6, 6], [7, 5, 4], [3, -12, 3], [-4, 10, 3]]) {
    g.beginPath();
    g.arc(mx + dx, my + dy, rr, 0, Math.PI * 2);
    g.fill();
  }
  return texFrom(c);
}

function cloudTex() {
  const [c, g] = canvas(1024, 256);
  const r = rng(8);
  for (let i = 0; i < 60; i++) {
    const x = r() * 1024, y = 60 + r() * 120, rr = 30 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, "rgba(120,110,170,0.22)");
    gr.addColorStop(1, "rgba(120,110,170,0)");
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  const t = texFrom(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** a row of buildings; returns its canvas, texture and the lit windows so they can switch on and off */
function skyline(seed: number, W: number, H: number, base: string, maxH: number, winW: number, winH: number, density: number, warm: number) {
  const [c, g] = canvas(W, H);
  const r = rng(seed);
  const lits: Lit[] = [];
  let x = -10;
  while (x < W) {
    const bw = W * (0.04 + r() * 0.07);
    const bh = H * (0.3 + r() * (maxH - 0.3));
    g.fillStyle = base;
    g.fillRect(x, H - bh, bw, bh);
    // some rooftops get a setback or an antenna
    if (r() < 0.35) g.fillRect(x + bw * 0.2, H - bh - H * 0.05, bw * 0.6, H * 0.05);
    if (r() < 0.2) g.fillRect(x + bw * 0.5, H - bh - H * 0.14, 2, H * 0.14);
    for (let wy = H - bh + winH * 1.5; wy < H - winH; wy += winH * 2.2)
      for (let wx = x + winW; wx < x + bw - winW * 1.5; wx += winW * 2)
        if (r() < density) lits.push({ x: wx, y: wy, w: winW, h: winH, on: r() < 0.75, col: r() < warm ? "#ffcf7a" : r() < 0.5 ? "#9fb6ff" : "#f2f0ff" });
    x += bw + W * 0.004;
  }
  const t = texFrom(c);
  const draw = (l: Lit) => {
    g.fillStyle = l.on ? l.col : base;
    g.fillRect(l.x, l.y, l.w, l.h);
  };
  lits.forEach(draw);
  t.needsUpdate = true;
  return { c, g, t, lits, draw };
}

export function buildOutside(): Outside {
  const group = new THREE.Group();
  const cx = (WINDOW.x0 + WINDOW.x1) / 2, cy = (WINDOW.y0 + WINDOW.y1) / 2;
  const basic = (map: THREE.Texture, transparent = false) => new THREE.MeshBasicMaterial({ map, transparent, depthWrite: !transparent, fog: false });
  const layer = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, transparent = true) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(map, transparent));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  layer(skyTex(), 60, 30, cx + 4, cy + 6, -40, false);
  const clouds = cloudTex();
  layer(clouds, 50, 12, cx, cy + 6, -34);
  const far = skyline(21, 1024, 256, "#1a1640", 0.95, 3, 4, 0.35, 0.6);
  layer(far.t, 34, 8.5, cx + 2, cy - 1.2, -26);
  const mid = skyline(22, 1024, 384, "#100d26", 0.9, 7, 9, 0.28, 0.7);
  layer(mid.t, 16, 6, cx + 0.5, cy - 2.4, -12);
  // near rooftop with a water tower and an antenna (silhouettes)
  const [nc, ng] = canvas(512, 256);
  ng.fillStyle = "#07060f";
  ng.fillRect(0, 200, 512, 56);
  ng.fillRect(0, 186, 180, 20);
  // water tower: tank on legs
  ng.fillRect(300, 70, 90, 80);
  ng.beginPath();
  ng.moveTo(296, 72);
  ng.lineTo(345, 40);
  ng.lineTo(394, 72);
  ng.fill();
  for (const lx of [306, 332, 358, 384]) ng.fillRect(lx, 150, 5, 52);
  ng.fillRect(300, 172, 92, 4);
  ng.fillRect(120, 60, 3, 130); // antenna
  ng.fillRect(108, 90, 28, 2);
  ng.fillRect(112, 110, 20, 2);
  layer(texFrom(nc), 6, 3, cx - 0.4, cy - 1.75, -5);
  // blinking red aircraft lights on the antenna and a far tower
  const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, fog: false });
  const blinkers: THREE.Mesh[] = [];
  for (const [x, y, z, s] of [[cx - 0.4 - 3 + (121.5 / 512) * 6, cy - 1.75 + 1.5 - (60 / 256) * 3, -4.98, 0.05], [cx + 3.2, cy + 0.9, -25.9, 0.12], [cx - 2.4, cy + 0.6, -11.9, 0.07]]) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(s, 10), blinkMat);
    b.position.set(x, y, z);
    group.add(b);
    blinkers.push(b);
  }
  // soft glows of the city: street lamps and lit signs far off, breathing slowly
  const [gc, gg] = canvas(64, 64);
  const ggr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  ggr.addColorStop(0, "rgba(255,255,255,1)");
  ggr.addColorStop(0.25, "rgba(255,255,255,0.35)");
  ggr.addColorStop(1, "rgba(255,255,255,0)");
  gg.fillStyle = ggr;
  gg.fillRect(0, 0, 64, 64);
  const glowTex = texFrom(gc);
  const gr2 = rng(31);
  const glows: { m: THREE.Mesh; base: number; ph: number; sp: number }[] = [];
  // street lamps in a loose row along the far road, below the buildings
  for (let i = 0; i < 14; i++) {
    const col = [0xffc070, 0xffd890, 0xffb060][Math.floor(gr2() * 3)];
    const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const s = 0.1 + gr2() * 0.06;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat);
    m.position.set(cx - 6.5 + i * 0.95 + (gr2() - 0.5) * 0.3, cy - 2.45 + gr2() * 0.05, -13.9);
    group.add(m);
    glows.push({ m, base: 0.25 + gr2() * 0.2, ph: gr2() * 6.28, sp: 0.1 + gr2() * 0.2 });
  }
  // a far road: pairs of headlights one way, tail lights the other, drifting slowly along it
  const cars: { m: THREE.Mesh; v: number; x: number }[] = [];
  const roadY = cy - 2.55, roadZ = -14;
  for (let i = 0; i < 7; i++) {
    const head = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: head ? 0xfff2d8 : 0xff3a2a, transparent: true, opacity: head ? 0.9 : 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), mat);
    const x = (gr2() - 0.5) * 14;
    m.position.set(cx + x, roadY + (head ? 0 : 0.03), roadZ);
    group.add(m);
    cars.push({ m, v: (head ? 1 : -1) * (0.25 + gr2() * 0.2), x });
  }
  let acc = 0;
  const r = rng(77);
  return {
    group,
    tick: (t, dt) => {
      clouds.offset.x = (t * 0.004) % 1;
      for (const g of glows) (g.m.material as THREE.MeshBasicMaterial).opacity = g.base * (0.75 + 0.25 * Math.sin(t * g.sp + g.ph));
      for (const c of cars) {
        c.x += c.v * dt;
        if (c.x > 7) c.x = -7;
        if (c.x < -7) c.x = 7;
        c.m.position.x = cx + c.x;
      }
      blinkMat.opacity = Math.sin(t * 2.2) > 0.6 ? 1 : 0.08;
      // a window somewhere switches on or off now and then
      acc += dt;
      if (acc > 0.7) {
        acc = 0;
        for (const sl of [far, mid]) {
          const l = sl.lits[Math.floor(r() * sl.lits.length)];
          if (!l) continue;
          l.on = !l.on;
          sl.draw(l);
          sl.t.needsUpdate = true;
        }
      }
    },
  };
}

// ───────────── walls, window, curtains ─────────────
export interface Shell { outside: Outside; moon: THREE.DirectionalLight; weather: Weather; sky: SkyFx; sweep: { tick: (t: number, dt: number, enabled?: boolean) => boolean; start: () => void } }

export function buildShell(group: THREE.Group, room: { w: number; d: number; h: number; back: number }): Shell {
  const { w, d, h, back } = room;
  const front = back + d;
  const paper = lam({ map: wallpaperTex() });
  const wains = lam({ map: wainscotTex() });
  const wainsOff = lam({ map: wains.map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const WH = 0.92; // wainscot height
  const TILE = 0.62;

  // back wall: four pieces around the window opening, so the city shows through a real hole
  const W0 = WINDOW;
  const backWall = new THREE.Group();
  backWall.userData.noSnap = true;
  backWall.position.z = back;
  group.add(backWall);
  // (each wall runs 3 cm past the corners, tucked behind its neighbour: edges that only just met left a hairline crack
  // down the corner, the night sky showing through)
  const OVER = 0.03;
  for (const [u0, u1, y0, y1] of [[-w / 2 - OVER, W0.x0, 0, h + OVER], [W0.x1, w / 2 + OVER, 0, h + OVER], [W0.x0, W0.x1, -OVER, W0.y0], [W0.x0, W0.x1, W0.y1, h + OVER]]) {
    const m = wallRect(paper, u0, u1, y0, y1, TILE, TILE, paperFit(w, TILE));
    m.castShadow = true;
    m.receiveShadow = true;
    backWall.add(m);
  }
  // side walls and the wall behind the camera
  const side = (rotY: number, x: number, z: number, len: number) => {
    const g = new THREE.Group();
    g.userData.noSnap = true;
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    group.add(g);
    const m = wallRect(paper, -len / 2 - OVER, len / 2 + OVER, -OVER, h + OVER, TILE, TILE, paperFit(len, TILE));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return g;
  };
  const left = side(Math.PI / 2, -w / 2, back + d / 2, d);
  const right = side(-Math.PI / 2, w / 2, back + d / 2, d);
  const behind = side(Math.PI, 0, front, w);

  // wainscot, chair rail, skirting and crown moulding along each wall (as children of each wall's frame)
  const trim = lam({ color: 0x2a2046 });
  const trimHi = lam({ color: 0x4d3f78 });
  const dress = (wallG: THREE.Object3D, u0: number, u1: number) => {
    const len = u1 - u0, mid = (u0 + u1) / 2;
    const wp = wallRect(wainsOff, u0, u1, 0, WH, TILE, WH);
    wp.position.z = 0.012;
    wp.receiveShadow = true;
    wallG.add(wp);
    // (every trim takes the room's shadows like the wall it's on: otherwise the crown stayed lit under a shadowed wall
    // and read as two stray lines under the ceiling)
    for (const b of [
      box(len, 0.035, 0.03, trimHi, mid, WH + 0.012, 0.022, wallG), // chair rail
      box(len, 0.012, 0.02, trim, mid, WH - 0.01, 0.018, wallG),
      box(len, 0.1, 0.024, trim, mid, 0.05, 0.02, wallG), // skirting
    ])
      b.receiveShadow = true;
    // the crown: one sloped cove filling the joint between wall and ceiling (a square bar turned 45° and sunk into the
    // corner, so only its slope shows; it used to be two thin strips that read as lines floating under the ceiling)
    const cove = box(len, 0.11, 0.11, trimHi, mid, h, 0, wallG);
    cove.rotation.x = Math.PI / 4;
    cove.receiveShadow = true;
  };
  // Match the published room's shadow-only corner seals.
  const sealMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const [sx, z, sz] of [[-1, back, -1], [1, back, -1], [-1, front, 1], [1, front, 1]]) {
    const seal = new THREE.Mesh(new THREE.BoxGeometry(0.3, h + 0.4, 0.3), sealMat);
    seal.position.set(sx * (w / 2 + 0.14), h / 2, z + sz * 0.14);
    seal.castShadow = true;
    seal.userData.noSnap = true;
    group.add(seal);
  }
  dress(backWall, -w / 2, w / 2);
  dress(left, -d / 2, d / 2);
  dress(right, -d / 2, d / 2);
  dress(behind, -w / 2, w / 2);

  // shaded corners: down each vertical corner, under the ceiling, along the floor
  const sh = shadeTex();
  const shadeMat = new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const strip = (len: number, wid: number, pos: THREE.Vector3, rot: THREE.Euler) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), shadeMat);
    m.position.copy(pos);
    m.rotation.copy(rot);
    m.renderOrder = 1;
    group.add(m);
  };
  // along the ceiling on each wall (gradient fades downward)
  strip(w, 0.45, new THREE.Vector3(0, h - 0.33, back + 0.004), new THREE.Euler(0, 0, 0));
  strip(d, 0.45, new THREE.Vector3(-w / 2 + 0.004, h - 0.33, back + d / 2), new THREE.Euler(0, Math.PI / 2, 0));
  strip(d, 0.45, new THREE.Vector3(w / 2 - 0.004, h - 0.33, back + d / 2), new THREE.Euler(0, -Math.PI / 2, 0));
  strip(w, 0.45, new THREE.Vector3(0, h - 0.33, front - 0.004), new THREE.Euler(0, Math.PI, 0)); // and the wall behind you
  // vertical corners (rotated strips: gradient runs away from the corner)
  for (const [x, ry, sx] of [[-w / 2, 0, 1], [w / 2, 0, -1]] as [number, number, number][]) {
    strip(h, 0.35, new THREE.Vector3(x + sx * 0.175, h / 2, back + 0.006), new THREE.Euler(0, ry, sx > 0 ? Math.PI / 2 : -Math.PI / 2));
  }
  // floor edges: a soft shadow where floor meets wall
  strip(w, 0.3, new THREE.Vector3(0, 0.002, back + 0.15), new THREE.Euler(-Math.PI / 2, 0, Math.PI));
  strip(d, 0.3, new THREE.Vector3(-w / 2 + 0.15, 0.002, back + d / 2), new THREE.Euler(-Math.PI / 2, 0, -Math.PI / 2));

  // ── the window: jambs with depth, a sill, the sash, a faint glass sheen
  const cx = (W0.x0 + W0.x1) / 2, cy = (W0.y0 + W0.y1) / 2, ww = W0.x1 - W0.x0, wh = W0.y1 - W0.y0, dep = W0.depth;
  const jamb = lam({ color: 0x4a3c70 });
  const jambs = [
    box(ww, 0.02, dep, jamb, cx, W0.y1 + 0.01, back - dep / 2, group),
    box(ww, 0.02, dep, jamb, cx, W0.y0 - 0.01, back - dep / 2, group),
    box(0.02, wh, dep, jamb, W0.x0 - 0.01, cy, back - dep / 2, group),
    box(0.02, wh, dep, jamb, W0.x1 + 0.01, cy, back - dep / 2, group),
  ];
  jambs.forEach((j) => (j.castShadow = j.receiveShadow = true));
  const sill = box(ww + 0.16, 0.035, 0.13, trimHi, cx, W0.y0 - 0.02, back + 0.05, group);
  sill.receiveShadow = true;
  const sash = lam({ color: 0x241c3a });
  const z = back - dep + 0.03;
  const bars = [
    box(ww, 0.045, 0.04, sash, cx, W0.y1 - 0.022, z, group),
    box(ww, 0.045, 0.04, sash, cx, W0.y0 + 0.022, z, group),
    box(0.045, wh, 0.04, sash, W0.x0 + 0.022, cy, z, group),
    box(0.045, wh, 0.04, sash, W0.x1 - 0.022, cy, z, group),
    box(0.03, wh, 0.035, sash, cx, cy, z, group),
    box(ww, 0.03, 0.035, sash, cx, cy + 0.04, z, group),
  ];
  bars.forEach((b) => (b.castShadow = true));
  const [gc, gg] = canvas(64, 64);
  const ggr = gg.createLinearGradient(0, 0, 64, 64);
  ggr.addColorStop(0, "rgba(180,190,255,0.10)");
  ggr.addColorStop(0.45, "rgba(180,190,255,0)");
  ggr.addColorStop(0.55, "rgba(180,190,255,0.05)");
  ggr.addColorStop(1, "rgba(180,190,255,0)");
  gg.fillStyle = ggr;
  gg.fillRect(0, 0, 64, 64);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: texFrom(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glass.position.set(cx, cy, z + 0.01);
  group.add(glass);

  const outside = buildOutside();
  group.add(outside.group);
  // the rainy night (off unless chosen): drops on this glass, rain outside, lightning
  const weather = new Weather(group, { cx, cy, ww, wh, glassZ: z + 0.01, back, depth: dep });
  // the other nights: snow, stars, the aurora (and the rare ones)
  const sky = new SkyFx(group, { cx, cy, ww, wh, glassZ: z + 0.01, back, depth: dep });

  // ── curtains: pleated (a wavy plane), gathered at each side of the window
  const [cc, cg] = canvas(256, 512);
  cg.fillStyle = "#3a3c84";
  cg.fillRect(0, 0, 256, 512);
  const cr = rng(12);
  for (let i = 0; i < 3000; i++) {
    cg.fillStyle = `rgba(${cr() < 0.5 ? "255,255,255" : "0,0,40"},${cr() * 0.05})`;
    cg.fillRect(cr() * 256, cr() * 512, 1, 3);
  }
  for (let y = 0; y < 512; y += 64) {
    cg.fillStyle = "rgba(200,205,255,0.08)";
    cg.fillRect(0, y, 256, 6);
  }
  const curtainTex = texFrom(cc);
  for (const [x, flip] of [[W0.x0 - 0.12, 1], [W0.x1 + 0.12, -1]] as [number, number][]) {
    const geo = new THREE.PlaneGeometry(0.32, 1.55, 28, 8);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i);
      // pleats deepen toward the bottom, and the hem swings out a little
      p.setZ(i, Math.sin(u * 62) * (0.018 + (0.78 - v) * 0.012) + (0.78 - v) * 0.03);
      p.setX(i, u + flip * (0.78 - v) * 0.03 * Math.max(0, -v));
    }
    geo.computeVertexNormals();
    const cu = new THREE.Mesh(geo, lam({ map: curtainTex, side: THREE.DoubleSide }));
    cu.position.set(x, 1.36, back + 0.1);
    cu.castShadow = true;
    group.add(cu);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, ww + 0.62, 10), lam({ color: 0x9a92b8 }));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(cx, 2.16, back + 0.1);
  group.add(rod);
  for (const sx of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), lam({ color: 0x9a92b8 }));
    knob.position.set(cx + sx * (ww / 2 + 0.31), 2.16, back + 0.1);
    group.add(knob);
  }

  // ── moonlight: a single shadowed light coming in through the window, drawn once (nothing it touches moves)
  const moon = new THREE.DirectionalLight(0x93a6ff, 1.6);
  moon.position.set(cx + 1.6, cy + 2.4, back - 3.4);
  moon.target.position.set(cx - 0.5, 0.2, back + 1.9);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  const sc = moon.shadow.camera;
  sc.left = -2.6;
  sc.right = 2.6;
  sc.top = 2.6;
  sc.bottom = -2.6;
  sc.near = 0.5;
  sc.far = 9;
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.02;
  group.add(moon, moon.target);

  // ── now and then a car passes on the street below. Its two headlights are real lights outside the window: the walls
  // stop them except where the window is, and the frame's bars cast their shadows, so a window-shaped patch of warm
  // light slides across the bed, the floor, the cabinet and the TV, and is gone. Rare, slow and faint.
  const mkBeam = () => {
    const s = new THREE.SpotLight(0xffe2b8, 0, 0, 0.2, 0.7, 1.2);
    s.castShadow = true;
    s.shadow.mapSize.set(512, 512);
    s.shadow.camera.near = 0.5;
    s.shadow.camera.far = 12;
    s.shadow.bias = -0.0012;
    s.shadow.normalBias = 0.02;
    // (dark at 0 brightness, never hidden: a light coming and going rebuilds every shader)
    group.add(s, s.target);
    return s;
  };
  const beams = [mkBeam(), mkBeam()];
  const sr = rng(1234);
  let next = 12 + sr() * 8; // the first one comes after a little while
  let run = -1; // seconds into a pass, or -1
  let dir = 1, dur = 7, lift = 0, peak = 1;
  const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
  const sweep = {
    start: () => {
      run = 0;
      dir = sr() < 0.5 ? 1 : -1;
      dur = 6 + sr() * 3.5; // some drive by slower than others
      lift = (sr() - 0.5) * 0.4; // a van's lights sit higher than a car's
      peak = 0.75 + sr() * 0.35;
    },
    /** advances a pass; true while one is under way (its shadows need redrawing) */
    tick: (t: number, dt: number, enabled = true): boolean => {
      if (run < 0) {
        // no cars in the rain: the lightning has the window
        if (!enabled) next = Math.max(next, t + 20);
        if (t < next) return false;
        sweep.start();
      }
      run += dt;
      const k = Math.min(1, run / dur);
      const env = Math.pow(Math.sin(Math.PI * k), 2); // fades in, lingers, fades out
      const a = dir > 0 ? smoother(k) : 1 - smoother(k);
      // where the light lands sweeps from the bed, across the cabinet and the TV, to the nightstand; each headlight sits
      // 6 m back along the line from there through the window (a car on the raised road outside), 1.4 m apart
      const win = new THREE.Vector3(cx, cy, back - 0.05);
      const land = new THREE.Vector3(1.7 - a * 3.1, 0.55 + Math.sin(a * Math.PI) * 0.35 + lift, -1.25 - Math.sin(a * Math.PI) * 0.3);
      const out = win.clone().sub(land).normalize();
      const side = new THREE.Vector3(out.z, 0, -out.x).normalize();
      beams.forEach((b, i) => {
        b.position.copy(win).addScaledVector(out, 6).addScaledVector(side, (i - 0.5) * 1.4);
        b.target.position.copy(land).addScaledVector(side, (i - 0.5) * 0.25);
        b.intensity = 24 * peak * env;
      });
      if (k >= 1) {
        run = -1;
        for (const b of beams) {
          b.intensity = 0;
        }
        next = t + 45 + sr() * 70; // rare: every minute or two
        return true; // one last shadow redraw so nothing lingers
      }
      return true;
    },
  };

  return { outside, moon, weather, sky, sweep };
}

// ───────────── the bed ─────────────
export function buildBed(group: THREE.Group, back: number) {
  const bed = new THREE.Group();
  bed.position.set(1.68, 0, -0.95);
  group.add(bed);
  const wood = lam({ color: 0x4a3326 });
  const L = 2.0, Wd = 1.0;
  // frame: rails, legs, a slatted headboard with posts
  box(Wd + 0.04, 0.16, L + 0.04, wood, 0, 0.2, 0, bed).receiveShadow = true;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.06, 0.14, 0.06, wood, sx * (Wd / 2 - 0.01), 0.07, sz * (L / 2 - 0.01), bed);
  const hbZ = back + 0.045 - bed.position.z;
  for (const sx of [-1, 1]) box(0.07, 0.95, 0.07, wood, sx * (Wd / 2 + 0.005), 0.475, hbZ, bed);
  box(Wd + 0.08, 0.06, 0.07, wood, 0, 0.93, hbZ, bed);
  box(Wd, 0.05, 0.05, wood, 0, 0.5, hbZ, bed);
  for (let i = 0; i < 7; i++) box(0.06, 0.38, 0.03, wood, -Wd / 2 + 0.1 + i * ((Wd - 0.2) / 6), 0.71, hbZ, bed);
  box(Wd + 0.04, 0.3, 0.05, wood, 0, 0.3, L / 2 + 0.02, bed); // footboard
  // mattress with a fitted sheet
  const sheet = lam({ color: 0xd9d4ec });
  const mattress = new THREE.Mesh(new RoundedBoxGeometry(Wd - 0.04, 0.2, L - 0.06, 3, 0.05), sheet);
  mattress.position.set(0, 0.38, 0);
  mattress.receiveShadow = true;
  bed.add(mattress);
  // duvet: a soft slab over the lower two thirds, draping down the visible side and the foot
  const quilt = lam({ map: plaid() });
  const duvet = new THREE.Mesh(new RoundedBoxGeometry(Wd + 0.06, 0.09, 1.42, 4, 0.04), quilt);
  duvet.position.set(0, 0.5, 0.26);
  duvet.rotation.z = -0.01;
  duvet.receiveShadow = duvet.castShadow = true;
  bed.add(duvet);
  const drape = (w: number, hh: number, x: number, z: number, ry: number) => {
    const geo = new THREE.PlaneGeometry(w, hh, 18, 4);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i);
      p.setZ(i, Math.sin(u * 22) * 0.012 * (0.5 - v / hh) + (hh / 2 - v) * 0.12);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, lam({ map: quilt.map, side: THREE.DoubleSide }));
    m.position.set(x, 0.47 - hh / 2, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    bed.add(m);
  };
  drape(1.38, 0.26, -(Wd / 2 + 0.035), 0.26, -Math.PI / 2); // the side facing the room
  drape(Wd + 0.06, 0.2, 0, 0.26 + 0.71, 0); // the foot
  // the folded-back top sheet across the head end of the duvet
  const fold = new THREE.Mesh(new RoundedBoxGeometry(Wd + 0.07, 0.1, 0.16, 3, 0.04), lam({ color: 0xeeeaf8 }));
  fold.position.set(0, 0.52, -0.42);
  fold.receiveShadow = true;
  bed.add(fold);
  // two pillows, one leaning on the headboard
  const pil = lam({ color: 0xe4e0f2 });
  const p1 = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.13, 0.3, 4, 0.06), pil);
  p1.position.set(-0.22, 0.54, -L / 2 + 0.24);
  p1.rotation.set(-0.15, 0.05, 0.02);
  p1.scale.set(1, 0.85, 1);
  const p2 = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.13, 0.3, 4, 0.06), pil);
  p2.position.set(0.23, 0.6, -L / 2 + 0.16);
  p2.rotation.set(-0.85, -0.08, 0);
  for (const p of [p1, p2]) {
    p.castShadow = p.receiveShadow = true;
    bed.add(p);
  }
  return bed;
}
