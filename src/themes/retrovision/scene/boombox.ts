// The boombox on the floor beside the nightstand: a portable CD player of the late 90s, all curves. An oval shell,
// blue at the ends and back, wrapped in a silver front and top; a big round grey speaker on each end; a round blue
// see-through CD lid on top; a row of piano-key toggles on the front slope with their names printed under them; a red
// LED display between round buttons below; two chunky knobs, a carry handle and a telescopic aerial. Its own power,
// its own volume: it plays the music found on the Deck, on discs from the CD binder, whatever the TV is doing.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvas, texFrom } from "./tex";
import { HAND_FONT } from "./tapes";

export type BoomAct = "power" | "play" | "stop" | "prev" | "next" | "voldn" | "volup" | "open" | "rep";
/** the buttons, row by row as they sit on it (the D-pad moves over this grid): the piano keys along the slope, then
 *  the round buttons either side of the display */
export const BOOM_GRID: BoomAct[][] = [
  ["prev", "play", "stop", "next", "rep"],
  ["voldn", "power", "open", "volup"],
];
const LABEL: Record<BoomAct, string> = { power: "POWER", play: "PLAY", stop: "STOP", prev: "BACK", next: "NEXT", voldn: "VOL –", volup: "VOL +", open: "OPEN", rep: "REPEAT" };

// the shell's half-sizes (54 × 21 × 23 cm) and how square each way its curve is (2 a plain oval, higher squarer)
const A = 0.27, B = 0.104, C = 0.115;
const PX = 3.2, PY = 2.6, PZ = 2.8;
const BY = B + 0.012; // its middle, above the floor on its feet
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const field = (x: number, y: number, z: number) => Math.abs(x / A) ** PX + Math.abs(y / B) ** PY + Math.abs(z / C) ** PZ;
/** where a ray from `from` (inside) in direction `dir` leaves the shell */
function hitShell(from: THREE.Vector3, dir: THREE.Vector3) {
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (field(from.x + dir.x * m, from.y + dir.y * m, from.z + dir.z * m) > 1) hi = m;
    else lo = m;
  }
  return from.clone().addScaledVector(dir, lo);
}
/** the shell's outward normal at a point on it */
function shellNormal(p: THREE.Vector3) {
  const g = (v: number, a: number, k: number) => (k * Math.sign(v) * Math.abs(v / a) ** (k - 1)) / a;
  return V3(g(p.x, A, PX), g(p.y, B, PY), g(p.z, C, PZ)).normalize();
}
/** a point on the shell at `x` across, `phi` round from the front (0 front, π/2 the top), relative to its middle */
function at(x: number, phi: number) {
  return hitShell(V3(x, 0, 0), V3(0, Math.sin(phi), Math.cos(phi)));
}
/** the shell: a sphere pushed out onto that rounded surface */
function shellGeometry() {
  const geo = new THREE.SphereGeometry(1, 72, 44);
  const p = geo.attributes.position;
  const v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const s = hitShell(o, v);
    p.setXYZ(i, s.x, s.y, s.z);
  }
  geo.computeVertexNormals();
  return geo;
}
/** the silver wrap: the shell between ±halfW across, from `p0` to `p1` round (front, over the top), standing `lift` proud */
function wrapGeometry(halfW: number, p0: number, p1: number, lift: number) {
  const nx = 36, np = 64;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= np; j++) {
    const phi = p0 + ((p1 - p0) * j) / np;
    for (let i = 0; i <= nx; i++) {
      const x = -halfW + (2 * halfW * i) / nx;
      const s = at(x, phi);
      s.addScaledVector(shellNormal(s), lift);
      pos.push(s.x, s.y, s.z);
      uv.push(i / nx, j / np);
    }
  }
  for (let j = 0; j < np; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
/** set `o` on the shell at (x, phi), `lift` proud of it, facing straight out (its +z the shell's normal, +x across) */
function placeOn(o: THREE.Object3D, x: number, phi: number, lift: number) {
  const s = at(x, phi);
  const n = shellNormal(s);
  const xa = V3(1, 0, 0).addScaledVector(n, -n.x).normalize();
  const ya = new THREE.Vector3().crossVectors(n, xa);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, n));
  o.position.copy(s).addScaledVector(n, lift).add(V3(0, BY, 0));
  return o;
}
const DISC_R = 0.06;
/** where the boombox stands: on the floor to the left of the nightstand, turned toward the room */
export const BOOM_POS = new THREE.Vector3(-1.78, 0, -1.7);
export const BOOM_TURN = 0.55;
/** the lid's seat on top, above the floor */
const TOP = BY + B + 0.006;
/** the height (above the floor) of the middle of its front, for the camera to look at */
export const BOOM_FACE_Y = BY + 0.01;

const lam = (p: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(p);
const phong = (color: number, shininess = 50, spec = 0x555555) => new THREE.MeshPhongMaterial({ color, shininess, specular: spec });

/** a CD-R with a track on it: printable white (or a coloured brand top), its name in marker, "MP3" and its number */
export function paintDisc(title: string, artist: string, n: number, size = 256): HTMLCanvasElement {
  const [c, g] = canvas(size, size);
  const r = size / 2;
  const tops = ["#f4f2ea", "#f4f2ea", "#e9e3cf", "#d9e6f2", "#c9a24a", "#1d3f8f", "#f4f2ea", "#2a2a2a"];
  const top = tops[n % tops.length];
  const dark = top === "#1d3f8f" || top === "#2a2a2a";
  // the disc
  g.beginPath();
  g.arc(r, r, r - 1, 0, Math.PI * 2);
  g.fillStyle = top;
  g.fill();
  // a printed brand ring on the coloured ones, a thin rim on all
  g.lineWidth = size * 0.012;
  g.strokeStyle = dark ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.18)";
  g.beginPath();
  g.arc(r, r, r - size * 0.02, 0, Math.PI * 2);
  g.stroke();
  // the clear hub and its stacking ring
  g.beginPath();
  g.arc(r, r, r * 0.34, 0, Math.PI * 2);
  g.fillStyle = "#c8ccd4";
  g.fill();
  g.beginPath();
  g.arc(r, r, r * 0.27, 0, Math.PI * 2);
  g.strokeStyle = "rgba(120,128,140,.8)";
  g.lineWidth = size * 0.01;
  g.stroke();
  // the hole
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(r, r, r * 0.12, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // written on in marker: the name above the hole (two lines if it's long), the artist below, "MP3" and the number
  const ink = dark ? "#f2f2f2" : ["#141414", "#1b2a8a", "#8a1414"][n % 3];
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const fit = (s: string, max: number, px: number) => {
    let p = px;
    g.font = `${p}px ${HAND_FONT}`;
    while (p > 10 && g.measureText(s).width > max) g.font = `${--p}px ${HAND_FONT}`;
  };
  const words = title.trim().split(/\s+/);
  let l1 = title, l2 = "";
  g.font = `${size * 0.1}px ${HAND_FONT}`;
  if (g.measureText(title).width > size * 0.66 && words.length > 1) {
    const half = Math.ceil(words.length / 2);
    l1 = words.slice(0, half).join(" ");
    l2 = words.slice(half).join(" ");
  }
  const tilt = ((n * 37) % 9 - 4) * 0.012;
  g.save();
  g.translate(r, r);
  g.rotate(tilt);
  fit(l1, size * 0.7, size * 0.1);
  g.fillText(l1, 0, l2 ? -r * 0.66 : -r * 0.56);
  if (l2) {
    fit(l2, size * 0.66, size * 0.1);
    g.fillText(l2, 0, -r * 0.47);
  }
  if (artist) {
    fit(artist, size * 0.6, size * 0.075);
    g.fillText(artist, 0, r * 0.5);
  }
  g.font = `${size * 0.065}px ${HAND_FONT}`;
  g.fillText(`MP3  #${String(n + 1).padStart(2, "0")}`, 0, r * 0.7);
  g.restore();
  return c;
}

/** the shiny underside every disc shares: silver with a rainbow sheen */
let underside: THREE.Texture | null = null;
function discUnder() {
  if (underside) return underside;
  const [c, g] = canvas(256, 256);
  const grad = (g as any).createConicGradient ? (g as any).createConicGradient(0, 128, 128) : null;
  if (grad) {
    ["#d7dbe2", "#f4c7f0", "#c6f1ff", "#e7f7c6", "#d7dbe2", "#f9e1b8", "#c9d6ff", "#d7dbe2"].forEach((col, i, a) => grad.addColorStop(i / (a.length - 1), col));
    g.fillStyle = grad;
  } else g.fillStyle = "#d7dbe2";
  g.beginPath();
  g.arc(128, 128, 127, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#b8bec8";
  g.beginPath();
  g.arc(128, 128, 44, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(128, 128, 15, 0, Math.PI * 2);
  g.fill();
  underside = texFrom(c);
  return underside;
}

/** a disc as a thing: its printed top and its shiny underside (centred, lying in the xz plane, top facing +y) */
export function buildDisc(top: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.CircleGeometry(DISC_R, 48);
  const a = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: top, transparent: true, alphaTest: 0.5 }));
  a.rotation.x = -Math.PI / 2;
  a.position.y = 0.0006;
  const b = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: discUnder(), transparent: true, alphaTest: 0.5, emissive: 0x222228 }));
  b.rotation.x = Math.PI / 2;
  b.position.y = -0.0006;
  g.add(a, b);
  return g;
}

/** a little printed symbol on top of a piano key */
const KEY_MARK: Partial<Record<BoomAct, string>> = { prev: "◀◀", play: "▶❚❚", stop: "■", next: "▶▶", rep: "RPT" };

export class Boombox {
  group = new THREE.Group();
  private lidPivot = new THREE.Group();
  private lidParts: THREE.Object3D[] = [];
  /** 0 shut … 1 open (eased toward `lidWant`) */
  lid = 0;
  lidWant = 0;
  private buttons: { act: BoomAct; mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; down: number }[] = [];
  /** the button the D-pad is on, while focused (null: none lit) */
  sel: BoomAct | null = null;
  private lcd: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: THREE.Texture; mat: THREE.MeshBasicMaterial; key: string };
  private led: THREE.MeshBasicMaterial;
  private cones: THREE.Mesh[] = [];
  /** the disc on the spindle (null: empty) */
  disc: THREE.Group | null = null;
  private discSpin = 0;
  /** where a disc sits on the spindle, in the boombox's own space */
  static SEAT = new THREE.Vector3(0, TOP + 0.006, -0.025);

  constructor(parent: THREE.Object3D) {
    const g = this.group;
    g.position.copy(BOOM_POS);
    g.rotation.y = BOOM_TURN;
    // read up close, its print shouldn't swim (the PS2 look snaps everything else to its coarse grid)
    g.userData.noSnap = true;
    parent.add(g);
    const blue = phong(0x2350c0, 70, 0x6a6a7a);
    const silver = phong(0xc6cad2, 36, 0x5a5a60);
    const silver2 = phong(0xb3b8c1, 30, 0x505056);
    const dark = lam({ color: 0x17171c });

    // ── the shell: one smooth oval, blue
    const shell = new THREE.Mesh(shellGeometry(), blue);
    shell.position.y = BY;
    shell.castShadow = true;
    g.add(shell);
    // ── wrapped in silver over the front and the top, between the speakers, with a dark seam along each edge
    const WRAP = 0.104, P0 = -1.05, P1 = 2.3;
    const wrap = new THREE.Mesh(wrapGeometry(WRAP, P0, P1, 0.0018), silver);
    wrap.position.y = BY;
    g.add(wrap);
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 48; j++) {
        const s = at(sx * WRAP, P0 + ((P1 - P0) * j) / 48);
        pts.push(s.addScaledVector(shellNormal(s), 0.001));
      }
      const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.0024, 6, false), dark);
      t.position.y = BY;
      g.add(t);
    }
    // four little rubber feet
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 10), dark);
      f.position.set(x * 0.18, 0.006, z * 0.06);
      g.add(f);
    }

    // ── the speakers: one each side of the silver middle, facing you (turned just a little outward, as on the real
    // ones), each a round blue pod whose lip holds a big grey domed grille with a cap in the middle
    const grille = this.grilleTex();
    const grilleMat = lam({ map: grille, color: 0xffffff });
    for (const sx of [-1, 1]) {
      const O = V3(sx * 0.178, -0.004, 0);
      const axis = V3(sx * Math.sin(0.26), 0, Math.cos(0.26));
      const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), axis);
      const R = 0.17, CAP = 0.066;
      const th = Math.asin(CAP / R);
      const surf = hitShell(O, axis).distanceTo(O);
      const base = surf - 0.004, crown = base + R * (1 - Math.cos(th));
      const at = (d: number) => axis.clone().multiplyScalar(d).add(O).add(V3(0, BY, 0));
      // the pod: a rounded drum along the axis, deep in the shell, its lip standing just proud of the grille's edge
      const pod = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(CAP + 0.014, base - 0.11),
            new THREE.Vector2(CAP + 0.015, base - 0.012),
            new THREE.Vector2(CAP + 0.013, base + 0.002),
            new THREE.Vector2(CAP + 0.008, base + 0.008),
            new THREE.Vector2(CAP + 0.002, base + 0.008),
            new THREE.Vector2(CAP - 0.001, base + 0.003),
            new THREE.Vector2(CAP - 0.001, base - 0.004),
          ],
          64,
        ),
        blue,
      );
      pod.quaternion.copy(q);
      pod.position.copy(O).add(V3(0, BY, 0));
      g.add(pod);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 8, 0, Math.PI * 2, 0, th), grilleMat);
      dome.quaternion.copy(q);
      dome.position.copy(at(crown - R));
      g.add(dome);
      this.cones.push(dome);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), phong(0x8e939c, 40));
      hub.scale.set(1, 0.35, 1);
      hub.position.y = R - 0.001; // on the dome's crown, riding out with it on the bass
      dome.add(hub);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(CAP + 0.001, 0.0028, 8, 64), silver);
      ring.quaternion.setFromUnitVectors(V3(0, 0, 1), axis);
      ring.position.copy(at(base + 0.004));
      g.add(ring);
    }

    // ── the piano keys along the front slope, their names printed under them
    const bed = placeOn(new THREE.Group(), 0, 0.62, 0.004);
    g.add(bed);
    const BW = 0.19, BH = 0.058;
    const bedPlate = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, 0.03, 3, 0.006), silver2);
    bedPlate.position.z = -0.011;
    bed.add(bedPlate);
    const bedPrint = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.008, BH - 0.008), lam({ map: texFrom(this.printTex(BW - 0.008, BH - 0.008, "keys")) }));
    bedPrint.position.z = 0.0042;
    bed.add(bedPrint);
    const keyGeo = new RoundedBoxGeometry(0.03, 0.03, 0.012, 2, 0.003);
    BOOM_GRID[0].forEach((act, i) => {
      const mat = phong(0xd9dce2, 60, 0x777777);
      const m = new THREE.Mesh(keyGeo, mat);
      m.position.set((i - 2) * 0.036, 0.008, 0.01);
      m.userData.rest = m.position.z;
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.024), lam({ map: texFrom(this.markTex(KEY_MARK[act] ?? "")), transparent: true }));
      mark.position.z = 0.0062;
      m.add(mark);
      bed.add(m);
      this.buttons.push({ act, mesh: m, mat, down: 0 });
    });

    // ── the front, between the speakers: a silver panel with the red LED display, a row of round buttons under it with
    // their names, and the maker's name
    const face = placeOn(new THREE.Group(), 0, -0.14, 0.004);
    g.add(face);
    const FW = 0.168, FH = 0.1;
    const facePlate = new THREE.Mesh(new RoundedBoxGeometry(FW, FH, 0.03, 3, 0.008), silver2);
    facePlate.position.z = -0.011;
    face.add(facePlate);
    const facePrint = new THREE.Mesh(new THREE.PlaneGeometry(FW - 0.01, FH - 0.01), lam({ map: texFrom(this.printTex(FW - 0.01, FH - 0.01, "face")) }));
    facePrint.position.z = 0.0042;
    face.add(facePrint);
    const [lc, lg] = canvas(256, 112);
    const lt = texFrom(lc);
    const lmat = new THREE.MeshBasicMaterial({ map: lt });
    const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.0324), lmat);
    lcdMesh.position.set(0, 0.025, 0.0047);
    face.add(lcdMesh);
    this.lcd = { c: lc, g: lg, tex: lt, mat: lmat, key: "" };
    this.led = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), this.led);
    led.position.set(0.064, 0.033, 0.0045);
    face.add(led);
    const capGeo = new THREE.CylinderGeometry(0.0105, 0.0115, 0.008, 24);
    BOOM_GRID[1].forEach((act) => {
      const mat = phong(act === "power" ? 0xe2552c : 0xd3d6dc, 60, 0x777777);
      const m = new THREE.Mesh(capGeo, mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(FACE_X[act] ?? 0, -0.006, 0.008);
      m.userData.rest = m.position.z;
      face.add(m);
      this.buttons.push({ act, mesh: m, mat, down: 0 });
    });

    // ── the knobs on the top shoulders, above the speakers: chunky, ridged, silver
    for (const sx of [-1, 1]) {
      const kb = placeOn(new THREE.Group(), sx * 0.178, 1.3, 0);
      g.add(kb);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.018, 20), new THREE.MeshPhongMaterial({ color: 0xe2e5ea, shininess: 80, specular: 0x888888, flatShading: true }));
      k.rotation.x = Math.PI / 2;
      k.position.z = 0.007;
      kb.add(k);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 10), dark);
      dot.position.set(0, 0.009, 0.0162);
      kb.add(dot);
    }

    // ── the CD deck on top: a raised silver drum with the well, the spindle and the laser's eye, and the round lid on it
    const LC = -0.025, LR = 0.078;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(LR + 0.006, LR + 0.01, 0.07, 56), silver);
    deck.position.set(0, TOP - 0.035, LC);
    g.add(deck);
    const well = new THREE.Mesh(new THREE.CircleGeometry(0.066, 48), lam({ color: 0x0b0b10 }));
    well.rotation.x = -Math.PI / 2;
    well.position.set(0, TOP + 0.0008, LC);
    g.add(well);
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.008, 14), lam({ color: 0x5a5a62 }));
    spindle.position.set(0, TOP + 0.003, LC);
    g.add(spindle);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.005, 12), new THREE.MeshBasicMaterial({ color: 0x5a6aff }));
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(0.032, TOP + 0.0012, LC + 0.026);
    g.add(lens);
    this.lidPivot.position.set(0, TOP, LC - LR);
    g.add(this.lidPivot);
    // the lid: a silver rim round a shallow dome of blue see-through plastic
    const rim = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.061, 0), new THREE.Vector2(LR, 0), new THREE.Vector2(LR + 0.002, 0.006), new THREE.Vector2(LR - 0.003, 0.012), new THREE.Vector2(0.061, 0.012), new THREE.Vector2(0.061, 0)], 64),
      silver,
    );
    rim.position.z = LR;
    this.lidPivot.add(rim);
    const DR = 0.2, dth = Math.asin(0.0625 / DR);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(DR, 48, 6, 0, Math.PI * 2, 0, dth),
      new THREE.MeshPhongMaterial({ color: 0x4a88ff, emissive: 0x0c2470, transparent: true, opacity: 0.72, shininess: 110, specular: 0xccccee, depthWrite: false, side: THREE.DoubleSide }),
    );
    dome.position.set(0, 0.009 - DR * Math.cos(dth), LR);
    dome.renderOrder = 2;
    this.lidPivot.add(dome);
    const print = new THREE.Mesh(new THREE.CircleGeometry(0.062, 48), lam({ map: texFrom(this.lidTex()), transparent: true, depthWrite: false }));
    print.rotation.x = -Math.PI / 2;
    print.position.set(0, 0.0095, LR);
    print.renderOrder = 1;
    this.lidPivot.add(print);
    // the finger tab at its front
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.008, 0.01, 2, 0.003), silver2);
    tab.position.set(0, 0.006, 2 * LR + 0.003);
    this.lidPivot.add(tab);
    this.lidParts = [rim, dome, print, tab];

    // ── the carry handle: a big rounded loop standing up from the shoulders at the back, leaning back a little
    const HW = 0.17, HH = 0.12, HZ = -0.1;
    const hy = hitShell(V3(HW, 0, HZ), V3(0, 1, 0)).y + BY - 0.012;
    const pts = [
      V3(-HW, 0, 0), V3(-HW, 0.06, 0), V3(-HW + 0.012, 0.1, 0), V3(-HW + 0.045, HH, 0), V3(0, HH + 0.004, 0),
      V3(HW - 0.045, HH, 0), V3(HW - 0.012, 0.1, 0), V3(HW, 0.06, 0), V3(HW, 0, 0),
    ];
    const handle = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.011, 10, false), blue);
    handle.scale.set(1, 1, 1.5); // a flattened grip
    handle.position.set(0, hy, HZ);
    handle.rotation.x = -0.42;
    g.add(handle);
    for (const sx of [-1, 1]) {
      const lug = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), blue);
      lug.scale.set(0.9, 0.7, 1.2);
      lug.position.set(sx * HW, hy + 0.004, HZ);
      g.add(lug);
    }
    // ── the aerial, up from the back right
    const ant = new THREE.Group();
    ant.position.set(0.235, hitShell(V3(0.235, 0, -0.05), V3(0, 1, 0)).y + BY - 0.004, -0.05);
    ant.rotation.set(-0.12, 0, -0.18);
    g.add(ant);
    const chrome = lam({ color: 0xb8bcc6, emissive: 0x111111 });
    ant.add(new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), silver));
    [0.0035, 0.0028, 0.0021, 0.0015].forEach((r, i) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 8), chrome);
      s.position.y = 0.05 + i * 0.095;
      ant.add(s);
    });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), chrome);
    tip.position.y = 0.43;
    ant.add(tip);
    g.traverse((o) => ((o as THREE.Mesh).receiveShadow = true));
  }

  /** the speaker grille: grey metal punched with rows of little holes (tiled round the dome) */
  private grilleTex() {
    const [c, g] = canvas(64, 64);
    g.fillStyle = "#9a9fa8";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#3a3d44";
    for (const [x, y] of [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48]]) {
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    }
    const t = texFrom(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(64, 8);
    return t;
  }

  /** the printing on a panel: the names under the buttons (big, dark, easy to read), and on the front, the maker */
  private printTex(w: number, h: number, which: "keys" | "face") {
    const k = 3200;
    const [c, g] = canvas(Math.round(w * k), Math.round(h * k));
    const X = (x: number) => (x + w / 2) * k, Y = (y: number) => (h / 2 - y) * k;
    const metal = g.createLinearGradient(0, 0, 0, c.height);
    metal.addColorStop(0, "#d2d6dd");
    metal.addColorStop(1, "#aeb3bc");
    g.fillStyle = metal;
    g.fillRect(0, 0, c.width, c.height);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const label = (s: string, x: number, y: number, maxW: number, px = 0.0072) => {
      let p = px * k;
      g.font = `bold ${p}px Arial, sans-serif`;
      while (p > 8 && g.measureText(s).width > maxW * k) g.font = `bold ${--p}px Arial, sans-serif`;
      g.fillStyle = "#15161b";
      g.fillText(s, X(x), Y(y));
    };
    if (which === "keys") {
      // the keys sit in a dark slot; their names along the front edge
      g.fillStyle = "#2a2c33";
      g.fillRect(X(-0.088), Y(0.025), 0.176 * k, 0.034 * k);
      BOOM_GRID[0].forEach((act, i) => label(LABEL[act], (i - 2) * 0.036, -0.0185, 0.035, 0.0086));
    } else {
      // the display's dark window and its bevel
      g.fillStyle = "#14070a";
      g.fillRect(X(-0.041), Y(0.0435), 0.082 * k, 0.037 * k);
      g.strokeStyle = "#8a8f98";
      g.lineWidth = 3;
      g.strokeRect(X(-0.041), Y(0.0435), 0.082 * k, 0.037 * k);
      for (const act of BOOM_GRID[1]) label(LABEL[act], FACE_X[act] ?? 0, -0.0275, 0.041, 0.0082);
      label("STANDBY", 0.064, 0.0415, 0.03, 0.0038);
      g.fillStyle = "#1c2f8c";
      g.font = `italic 900 ${0.0085 * k}px "Arial Black", Arial, sans-serif`;
      g.fillText("SOUNDWAVE", X(0), Y(-0.04));

    }
    return c;
  }

  /** the symbol printed on a key */
  private markTex(s: string) {
    const [c, g] = canvas(64, 64);
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = "#1a1b22";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `bold ${s.length > 2 ? 22 : 28}px Arial, sans-serif`;
    g.fillText(s, 32, 34);
    return c;
  }

  /** printed on the lid, under the clear blue: the maker's disc mark and what it plays */
  private lidTex() {
    const [c, g] = canvas(256, 256);
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = g.fillStyle = "rgba(235,240,255,.85)";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(128, 92, 26, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(128, 92, 7, 0, Math.PI * 2);
    g.stroke();
    g.font = "bold 15px Arial, sans-serif";
    g.fillText("DIGITAL AUDIO · MP3", 128, 146);
    g.font = "bold 12px Arial, sans-serif";
    g.fillText("▲ PUSH OPEN", 128, 226);
    return c;
  }

  /** a click on it: which button, the lid, or just the body (null: missed) */
  hit(ray: THREE.Raycaster): BoomAct | "lid" | "body" | null {
    const h = ray.intersectObject(this.group, true)[0];
    if (!h) return null;
    for (let o: THREE.Object3D | null = h.object; o && o !== this.group; o = o.parent) {
      const b = this.buttons.find((x) => x.mesh === o);
      if (b) return b.act;
      if (this.lidParts.includes(o)) return "lid";
    }
    return "body";
  }

  /** the button the D-pad is on, as a thing (for the glow highlight), or null */
  selMesh(): THREE.Mesh | null {
    return this.buttons.find((b) => b.act === this.sel)?.mesh ?? null;
  }

  /** a button goes down (and springs back) */
  press(act: BoomAct) {
    const b = this.buttons.find((x) => x.act === act);
    if (b) b.down = 1;
  }

  /** the disc on the spindle (or none) */
  setDisc(top: THREE.Texture | null) {
    if (this.disc) {
      this.group.remove(this.disc);
      this.disc.traverse((o: any) => o.material && o.material.map !== underside && o.material.map?.dispose?.());
      this.disc = null;
    }
    if (!top) return;
    this.disc = buildDisc(top);
    this.disc.position.copy(Boombox.SEAT);
    this.group.add(this.disc);
  }

  /**
   * The display: red LED segments behind dark glass. Along the top what's on (CD, MP3, repeat) and the track number;
   * the time played big on the left, a level meter beside it (columns of segments jumping with the music, low notes
   * on the left, high on the right, each with its top segment lingering); the track's name scrolling along the bottom.
   * Only redrawn when something on it changes.
   */
  showLcd(on: boolean, lines: { big: string; small: string; tags: string[]; scroll?: string; cols?: number[] | null; peaks?: number[] }, t: number) {
    const SEG = 7;
    const sc = lines.scroll && lines.scroll.length > 16 ? Math.floor(t * 5) % (lines.scroll.length + 6) : 0;
    const cq = lines.cols ? lines.cols.map((v) => Math.round(v * SEG)).join("") + "/" + (lines.peaks ?? []).map((v) => Math.round(v * SEG)).join("") : "";
    const key = on ? `${lines.big}|${lines.small}|${lines.tags.join(",")}|${lines.scroll ?? ""}|${sc}|${cq}` : "off";
    if (key === this.lcd.key) return;
    this.lcd.key = key;
    const { c, g } = this.lcd;
    g.fillStyle = "#1a0608";
    g.fillRect(0, 0, c.width, c.height);
    const unlit = "rgba(255,60,40,.09)", lit = "#ff4630";
    // the time, big, on the left (the faint unlit segments behind it, as on a real LED display)
    g.textAlign = "left";
    g.font = "bold 42px 'Courier New', monospace";
    g.fillStyle = unlit;
    g.fillText("88:88", 6, 70);
    // the meter's columns on the right
    const N = lines.cols?.length || 7, X0 = 140, W = 108, CW = W / N, Y0 = 30, H = 46, SH = H / SEG;
    const seg = (i: number, j: number) => g.fillRect(X0 + i * CW + 1, Y0 + H - (j + 1) * SH + 1, CW - 3, SH - 2);
    g.fillStyle = unlit;
    for (let i = 0; i < N; i++) for (let j = 0; j < SEG; j++) seg(i, j);
    if (on) {
      g.shadowColor = "rgba(255,40,20,.9)";
      g.shadowBlur = 8;
      g.fillStyle = lit;
      g.fillText(lines.big, 6, 70);
      if (lines.cols) {
        lines.cols.forEach((v, i) => {
          const n = Math.round(v * SEG);
          for (let j = 0; j < n; j++) seg(i, j);
          const pk = Math.round((lines.peaks?.[i] ?? 0) * SEG) - 1;
          if (pk >= n) seg(i, pk);
        });
      }
      g.font = "bold 14px Arial, sans-serif";
      g.fillText(lines.tags.filter(Boolean).join("  "), 8, 20);
      g.textAlign = "right";
      g.fillText(lines.small, c.width - 8, 20);
      if (lines.scroll) {
        g.textAlign = "left";
        g.font = "bold 20px 'Courier New', monospace";
        const s = lines.scroll.length > 18 ? (lines.scroll + "      " + lines.scroll).slice(sc, sc + 22) : lines.scroll;
        g.fillText(s, 8, 100);
      }
      g.shadowBlur = 0;
    }
    this.lcd.tex.needsUpdate = true;
  }

  /** every frame: the lid, the buttons, the light, the speakers moving with the music */
  tick(dt: number, t: number, on: boolean, playing: boolean, focused: boolean, bass: number | null = null) {
    const k = 1 - Math.exp(-dt * 7);
    this.lid += (this.lidWant - this.lid) * k;
    if (Math.abs(this.lid - this.lidWant) < 0.001) this.lid = this.lidWant;
    const e = this.lid * this.lid * (3 - 2 * this.lid);
    this.lidPivot.rotation.x = -1.3 * e;
    for (const b of this.buttons) {
      b.down = Math.max(0, b.down - dt * 7);
      b.mesh.position.z = b.mesh.userData.rest - 0.003 * Math.min(1, b.down * 2);
      const lit = focused && this.sel === b.act;
      const want = lit ? 0.2 : 0;
      if (Math.abs(b.mat.emissive.b - want) > 0.001) b.mat.emissive.setRGB(want * 0.45, want * 0.6, want);
    }
    this.led.color.setHex(on ? 0x39ff6a : 0xff2a1a);
    // the speakers push out with the music's bass (a made-up beat only if the sound can't be read)
    const beat = bass ?? (playing ? Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.1)), 6) * 0.7 : 0);
    for (const c of this.cones) c.scale.set(1, 1 + beat * 0.03, 1); // out along its axis, the rim stays put
    if (this.disc) {
      if (playing) this.discSpin += dt * 22;
      this.disc.rotation.y = this.discSpin;
    }
  }

  /** the seat's place in the room, and its turn (for a disc flying in) */
  seatWorld() {
    this.group.updateMatrixWorld(true);
    return { pos: this.group.localToWorld(Boombox.SEAT.clone()), q: this.group.getWorldQuaternion(new THREE.Quaternion()) };
  }
}

/** where the round buttons sit across the front panel */
const FACE_X: Partial<Record<BoomAct, number>> = { voldn: -0.063, power: -0.021, open: 0.021, volup: 0.063 };
