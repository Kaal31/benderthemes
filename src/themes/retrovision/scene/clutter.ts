// The lived-in bits: a bookshelf on the left wall, a small wall shelf over the TV, a mug, a gamepad on the TV stand's shelf,
// a pile of magazines, and the desk lamp's warm pool of light.
import * as THREE from "three";
import { canvas, rng, texFrom } from "./tex";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const BOOK_COLS = [0x7a2f3a, 0x2f4a7a, 0x3d6b4a, 0xc9a24a, 0x5a3d7a, 0x9a4f2a, 0x2a5f6b, 0xd8d0c0, 0x3a3a46, 0x8a2a5a];

/** a run of books standing on a shelf from x0 to x1 (local x), some leaning at the end */
function books(parent: THREE.Object3D, x0: number, x1: number, y: number, z: number, depth: number, seed: number, maxH = 0.24) {
  const r = rng(seed);
  let x = x0;
  while (x < x1 - 0.03) {
    const w = 0.018 + r() * 0.028;
    const h = maxH * (0.62 + r() * 0.38);
    if (x + w > x1) break;
    const b = box(w, h, depth * (0.75 + r() * 0.2), lam({ color: BOOK_COLS[Math.floor(r() * BOOK_COLS.length)] }), x + w / 2, y + h / 2, z, parent);
    // a thin pale band on some spines
    if (r() < 0.45) box(w + 0.001, 0.008, 0.001, lam({ color: 0xe8dcc0 }), 0, h * (0.2 + r() * 0.5) - h / 2, depth * 0.38, b);
    x += w + 0.002;
    if (r() < 0.08) x += 0.05 + r() * 0.08; // a gap
  }
  // the last one leans on its neighbour
  const lw = 0.024, lh = maxH * 0.8;
  const lean = box(lw, lh, depth * 0.85, lam({ color: BOOK_COLS[seed % BOOK_COLS.length] }), x + lh * 0.18, y + lh / 2 - 0.005, z, parent);
  lean.rotation.z = -0.32;
}

function plant(parent: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.035 * s, 0.07 * s, 16), lam({ color: 0xb8643c }));
  pot.position.set(x, y + 0.035 * s, z);
  parent.add(pot);
  const leaf = lam({ color: 0x3f7a4a, side: THREE.DoubleSide });
  const r = rng(Math.round(x * 1000) + 7);
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.03 * s, 0.11 * s), leaf);
    const a = (i / 9) * Math.PI * 2;
    l.position.set(x + Math.cos(a) * 0.018 * s, y + 0.07 * s + 0.045 * s, z + Math.sin(a) * 0.018 * s);
    l.rotation.set((r() - 0.5) * 0.6, a, 0.35 + r() * 0.5);
    parent.add(l);
  }
}

/** a soft additive glow on a surface (the lamp's pool of light) */
function glow(color: string, r: number, x: number, y: number, z: number, rx: number, ry: number, parent: THREE.Object3D, strength = 0.55) {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: texFrom(c), transparent: true, opacity: strength, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  );
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  // light lying on a surface must move exactly with it: no PS2 vertex snap (the floor, rug and walls don't snap)
  m.userData.noSnap = true;
  parent.add(m);
  return m;
}

function gamepad(parent: THREE.Object3D) {
  const pad = new THREE.Group();
  // put away on the TV stand's right-hand shelf, in the gap between the centre divider and the tapes
  pad.position.set(0.125, 0.284, -1.49);
  pad.rotation.y = -0.15;
  parent.add(pad);
  const plastic = lam({ color: 0x2a2a32 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.028, 0.065), plastic);
  body.position.y = 0.02;
  pad.add(body);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.028, 16), plastic);
    grip.position.set(sx * 0.07, 0.019, 0.022);
    pad.add(grip);
  }
  // d-pad and four face buttons
  box(0.03, 0.006, 0.01, lam({ color: 0x15151a }), -0.045, 0.036, -0.002, pad);
  box(0.01, 0.006, 0.03, lam({ color: 0x15151a }), -0.045, 0.036, -0.002, pad);
  const cols = [0x3fbf6a, 0xe8442f, 0x2f9be8, 0xf0c040];
  [[0, -0.011], [0.011, 0], [-0.011, 0], [0, 0.011]].forEach(([dx, dz], i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10), lam({ color: cols[i] }));
    b.position.set(0.045 + dx, 0.036, -0.002 + dz);
    pad.add(b);
  });
  // its cable runs back along the shelf and out through the back panel to the console behind
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.122, 0.298, -1.52), new THREE.Vector3(0.11, 0.2935, -1.6), new THREE.Vector3(0.075, 0.2932, -1.72),
    new THREE.Vector3(0.06, 0.2932, -1.83), new THREE.Vector3(0.055, 0.32, -1.866),
  ]);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.003, 5), lam({ color: 0x1a1a20 })));
}

function mug(parent: THREE.Object3D) {
  const m = new THREE.Group();
  m.position.set(-1.43, 0.58, -1.64);
  parent.add(m);
  const mat = lam({ color: 0xd8d2e8 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.09, 20, 1, true), lam({ color: 0xd8d2e8, side: THREE.DoubleSide }));
  cup.position.y = 0.045;
  m.add(cup);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), mat);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.002;
  m.add(bottom);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), lam({ color: 0x3a2214 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.075;
  m.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16, Math.PI), mat);
  handle.position.set(0.036, 0.045, 0);
  handle.rotation.z = -Math.PI / 2;
  m.add(handle);
}

function magazines(parent: THREE.Object3D) {
  const r = rng(42);
  const cols = ["#d83a5a", "#2f9be8", "#f2c46a", "#3fbf6a", "#9a5ad8", "#e8e2d4"];
  for (let i = 0; i < 6; i++) {
    const [c, g] = canvas(64, 84);
    g.fillStyle = cols[i % cols.length];
    g.fillRect(0, 0, 64, 84);
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.fillRect(6, 6, 52, 12);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(10, 26, 44, 40);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.006, 0.28), [
      lam({ color: 0xe8e2d4 }), lam({ color: 0xe8e2d4 }), lam({ map: texFrom(c) }), lam({ color: 0xe8e2d4 }), lam({ color: 0xe8e2d4 }), lam({ color: 0xe8e2d4 }),
    ]);
    m.position.set(1.02 + (r() - 0.5) * 0.03, 0.003 + i * 0.0062, -0.25 + (r() - 0.5) * 0.03);
    m.rotation.y = (r() - 0.5) * 0.5;
    parent.add(m);
  }
}

export interface Detail { lampGlow: THREE.Mesh[] }

export function addDetail(group: THREE.Group, roomW: number): Detail {
  const wood = lam({ color: 0x4a3122 });
  const wall = -roomW / 2;

  // ── bookshelf against the left wall
  const shelf = new THREE.Group();
  shelf.position.set(wall + 0.17, 0, -0.35);
  shelf.rotation.y = Math.PI / 2;
  group.add(shelf);
  const SW = 0.9, SH = 1.55, SD = 0.3;
  box(0.025, SH, SD, wood, -SW / 2, SH / 2, 0, shelf);
  box(0.025, SH, SD, wood, SW / 2, SH / 2, 0, shelf);
  box(SW, SH, 0.012, lam({ color: 0x2a1a10 }), 0, SH / 2, -SD / 2 + 0.006, shelf);
  const levels = [0.03, 0.4, 0.77, 1.14, 1.53];
  levels.forEach((y) => box(SW, 0.025, SD, wood, 0, y, 0, shelf));
  books(shelf, -SW / 2 + 0.02, SW / 2 - 0.12, 0.0425, 0.01, SD * 0.9, 1, 0.3);
  books(shelf, -SW / 2 + 0.02, 0.05, 0.4125, 0.01, SD * 0.9, 2, 0.3);
  plant(shelf, 0.28, 0.4125, 0.0);
  books(shelf, -0.1, SW / 2 - 0.03, 0.7825, 0.01, SD * 0.9, 3, 0.3);
  // a row of old tapes on one shelf, spines out
  for (let i = 0; i < 9; i++) box(0.03, 0.19, 0.11, lam({ color: [0x1a1a20, 0x2a2440, 0x3a1a24][i % 3] }), -SW / 2 + 0.04 + i * 0.033, 0.7825 + 0.095, 0.08, shelf);
  books(shelf, -SW / 2 + 0.02, SW / 2 - 0.25, 1.1525, 0.01, SD * 0.9, 4, 0.3);
  box(0.16, 0.12, 0.12, lam({ color: 0x6a5a8a }), SW / 2 - 0.14, 1.1525 + 0.06, 0, shelf); // a box of odds and ends

  // ── a small wall shelf over the TV, right of the posters
  const ws = new THREE.Group();
  ws.position.set(0.56, 1.36, -1.86);
  group.add(ws);
  box(0.6, 0.022, 0.18, wood, 0, 0, 0, ws);
  for (const sx of [-0.22, 0.22]) box(0.015, 0.08, 0.015, lam({ color: 0x2a2a30 }), sx, -0.05, -0.07, ws);
  books(ws, -0.28, 0.05, 0.011, 0, 0.15, 5, 0.2);
  plant(ws, 0.19, 0.011, 0, 0.9);

  mug(group);
  gamepad(group);
  magazines(group);

  // ── the desk lamp's warm pool: on the nightstand top and up the wall behind it
  const lampGlow = [
    glow("rgba(255,190,110,1)", 0.3, -1.12, 0.5815, -1.72, -Math.PI / 2, 0, group, 0.5),
    glow("rgba(255,170,90,1)", 0.62, -1.15, 0.95, -1.965, 0, 0, group, 0.32),
    // on the floor it spills over the rug's corner: it lies above the rug (not under it), so the two never fight
    glow("rgba(255,170,90,1)", 0.45, -1.1, 0.011, -1.35, -Math.PI / 2, 0, group, 0.18),
  ];

  return { lampGlow };
}
