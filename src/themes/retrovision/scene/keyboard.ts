// A beige 90s computer keyboard that lies on the floor by the TV stand, its coiled cable running behind the cabinet to
// the back of the TV/VCR. When something needs typing it flies up into your hands; its keys are real keys that go down
// when pressed. The D-pad moves a highlight over the keys, A presses the one highlighted; a mouse or finger clicks keys.
//
// Someone has bolted half a typewriter onto its back edge: a steel rail on two bent brackets (and a strip of tape where
// a bolt didn't reach), with a carriage that rides along it. In typewriter mode the carriage's lamp is on, it steps
// along with every letter, its type arm flicks up at each strike, and Enter throws it back to the start.
//
// The cable is a real rope: it hangs, lies on the floor, drags and lifts as the keyboard moves (verlet, pinned at the
// keyboard's back and where it comes out from behind the cabinet).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSettings } from "../settings";
import { canvas, texFrom } from "./tex";

const U = 0.019; // one key unit (19 mm, as on a real keyboard)
type K = { label: string; w?: number; code: string };
const ROWS: K[][] = [
  [..."`1234567890-=".split("").map((c) => ({ label: c, code: c })), { label: "⌫", w: 2, code: "Backspace" }],
  [{ label: "TAB", w: 1.5, code: "Tab" }, ..."QWERTYUIOP[]".split("").map((c) => ({ label: c, code: c })), { label: "\\", w: 1.5, code: "\\" }],
  [{ label: "CAPS", w: 1.75, code: "Caps" }, ..."ASDFGHJKL;'".split("").map((c) => ({ label: c, code: c })), { label: "ENTER", w: 2.25, code: "Enter" }],
  [{ label: "SHIFT", w: 2.25, code: "Shift" }, ..."ZXCVBNM,./".split("").map((c) => ({ label: c, code: c })), { label: "SHIFT", w: 2.75, code: "Shift" }],
  [{ label: "", w: 6.25, code: " " }],
];

export interface Key { code: string; label: string; row: number; x: number; z: number; w: number; down: number; at: number }

const W = 15.5 * U + 0.03, D = 5 * U + 0.05;
/** its footprint (width along x, depth along z) */
export const KB_SIZE = { w: W, d: D };
/** the rail's run, in keyboard space */
const RAIL_X0 = -W / 2 + 0.045, RAIL_X1 = W / 2 - 0.045, RAIL_Y = 0.05, RAIL_Z = -D / 2 - 0.016;

/** where the cable comes out from behind the cabinet, and its run up to the back of the TV (fixed) */
const EXIT = new THREE.Vector3(0.71, 0.004, -1.84);
const TV_RUN = [new THREE.Vector3(0.22, 0.5, -1.93), new THREE.Vector3(0.42, 0.34, -1.92), new THREE.Vector3(0.64, 0.06, -1.9), new THREE.Vector3(0.7, 0.012, -1.86), EXIT];
const N = 64; // rope points (short segments, so the rope can't slip through the thin case between two of them)
const ROPE = 2.5; // metres of cable between the cabinet and the keyboard
const R = 0.0028; // its thickness

export class Keyboard {
  group = new THREE.Group();
  keys: Key[] = [];
  home = new THREE.Vector3(0.86, 0.0, -1.12);
  homeQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.35);
  /** 0 on the floor … 1 in your hands */
  up = 0;
  sel = 0;
  shift = false;
  /** typewriter mode: the carriage is live */
  typewriter = false;
  /** where the carriage should be along the rail, 0..1 */
  carriageAt = 0;
  private keyMesh!: THREE.Mesh;
  private glow!: THREE.Mesh;
  private carriage = new THREE.Group();
  private arm = new THREE.Group();
  private armKick = 0;
  private lamp: THREE.MeshBasicMaterial;
  ribbon: THREE.MeshLambertMaterial;
  private plug = new THREE.Vector3(W / 2 - 0.05, 0.011, -D / 2 - 0.006);

  // the rope
  private p: THREE.Vector3[] = [];
  private q: THREE.Vector3[] = [];
  private cable: THREE.Mesh;
  private cableMat: THREE.MeshLambertMaterial;
  private settle = 3;

  constructor(parent: THREE.Object3D) {
    const beige = new THREE.MeshLambertMaterial({ color: 0xd9d2bd });
    const dark = new THREE.MeshLambertMaterial({ color: 0x9a9384 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, 0.022, D), beige);
    body.position.y = 0.011;
    this.group.add(body);
    // a sloped back edge and the recessed key well
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, 0.012, 0.03), beige);
    back.position.set(0, 0.026, -D / 2 + 0.015);
    this.group.add(back);
    const well = new THREE.Mesh(new THREE.BoxGeometry(15.2 * U, 0.004, 5.1 * U), dark);
    well.position.set(0, 0.0215, 0.006);
    this.group.add(well);
    // brand plate and three LEDs on the back edge
    const [bc, bg] = canvas(256, 24);
    bg.fillStyle = "#d9d2bd";
    bg.fillRect(0, 0, 256, 24);
    bg.fillStyle = "#6a6458";
    bg.font = "bold 15px Arial";
    bg.textBaseline = "middle";
    bg.fillText("RETROVISION  ·  ENHANCED KEYBOARD", 8, 13);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.015), new THREE.MeshLambertMaterial({ map: texFrom(bc) }));
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(-W / 2 + 0.1, 0.0326, -D / 2 + 0.015);
    this.group.add(plate);
    for (let i = 0; i < 3; i++) {
      const led = new THREE.Mesh(new THREE.CircleGeometry(0.0025, 10), new THREE.MeshBasicMaterial({ color: i === 0 ? 0x3aff6a : 0x1a3a22 }));
      led.rotation.x = -Math.PI / 2;
      led.position.set(W / 2 - 0.06 + i * 0.016, 0.0326, -D / 2 + 0.015);
      this.group.add(led);
    }
    // the power LED is bright enough to light the keyboard: a small green light just above it, raking across the keys
    // (strongest on the right, fading toward the far left), and a soft halo round the LED itself
    const ledLight = new THREE.PointLight(0x3aff6a, 0.022, 0.46, 2);
    ledLight.position.set(W / 2 - 0.06, 0.06, -D / 2 + 0.03);
    this.group.add(ledLight);
    const [hc, hg] = canvas(32, 32);
    const hgr = hg.createRadialGradient(16, 16, 0, 16, 16, 16);
    hgr.addColorStop(0, "rgba(120,255,150,0.9)");
    hgr.addColorStop(0.35, "rgba(60,255,110,0.35)");
    hgr.addColorStop(1, "rgba(60,255,110,0)");
    hg.fillStyle = hgr;
    hg.fillRect(0, 0, 32, 32);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.022), new THREE.MeshBasicMaterial({ map: texFrom(hc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(W / 2 - 0.06, 0.0332, -D / 2 + 0.015);
    this.group.add(halo);
    // the keys: all of them one mesh (one draw), their legends packed into one atlas; each key's 24 corners are its own
    // run of the vertex buffer, so a key still goes down on its own
    const layout: { k: K; ri: number; cx: number; kw: number }[] = [];
    ROWS.forEach((row, ri) => {
      const rowW = row.reduce((a, k) => a + (k.w ?? 1), 0);
      let x = -rowW / 2;
      row.forEach((k) => {
        const kw = k.w ?? 1;
        layout.push({ k, ri, cx: (x + kw / 2) * U, kw });
        x += kw;
      });
    });
    const AW = 1024, CELL = 48;
    const [ac, ag] = canvas(AW, 512);
    ag.fillStyle = "#e3dccb"; // the keys' sides
    ag.fillRect(0, 0, AW, 512);
    let ax = 0, ay = 16;
    const rects: [number, number, number, number][] = [];
    for (const { k, kw } of layout) {
      const cw = Math.round(CELL * kw);
      if (ax + cw > AW) {
        ax = 0;
        ay += CELL + 2;
      }
      ag.fillStyle = "#ece6d4";
      ag.fillRect(ax, ay, cw, CELL);
      ag.fillStyle = "rgba(0,0,0,0.12)";
      ag.fillRect(ax, ay + CELL - 6, cw, 6);
      ag.fillRect(ax + cw - 5, ay, 5, CELL);
      ag.fillStyle = "#3a362e";
      ag.font = `bold ${k.label.length > 1 ? 12 : 20}px Arial`;
      ag.textAlign = "left";
      ag.textBaseline = "top";
      ag.fillText(k.label, ax + 7, ay + 6);
      rects.push([ax / AW, 1 - (ay + CELL) / 512, cw / AW, CELL / 512]);
      ax += cw + 2;
    }
    const geos: THREE.BufferGeometry[] = [];
    layout.forEach(({ k, ri, cx, kw }, i) => {
      const g = new THREE.BoxGeometry(kw * U - 0.0025, 0.009, U - 0.0025);
      const uv = g.getAttribute("uv") as THREE.BufferAttribute;
      const [u0, v0, uw, vh] = rects[i];
      for (let vi = 0; vi < 24; vi++) {
        // vertices 8..11 are the top face (+y): its legend; the rest sample the plain side colour
        if (vi >= 8 && vi < 12) uv.setXY(vi, u0 + uv.getX(vi) * uw, v0 + uv.getY(vi) * vh);
        else uv.setXY(vi, 0.5, 0.01);
      }
      const z = (ri - 2) * U + 0.006;
      g.translate(cx, 0.028, z);
      geos.push(g);
      this.keys.push({ code: k.code, label: k.label, row: ri, x: cx, z, w: kw * U, down: 0, at: 0 });
    });
    const merged = mergeGeometries(geos, false)!;
    geos.forEach((g) => g.dispose());
    const atlas = texFrom(ac);
    this.keyMesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ map: atlas }));
    this.group.add(this.keyMesh);
    // the highlighted key (D-pad typing): a glow laid over its top
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.rotation.x = -Math.PI / 2;
    this.group.add(this.glow);
    this.sel = this.keys.findIndex((k) => k.code === "Q");

    // ── the typewriter rail, bolted on
    const steel = new THREE.MeshLambertMaterial({ color: 0xa8acb8 });
    const blackened = new THREE.MeshLambertMaterial({ color: 0x2c2a30 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, RAIL_X1 - RAIL_X0 + 0.03, 14), steel);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, RAIL_Y, RAIL_Z);
    this.group.add(rod);
    const rod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, RAIL_X1 - RAIL_X0 + 0.02, 10), steel);
    rod2.rotation.z = Math.PI / 2;
    rod2.position.set(0, RAIL_Y - 0.014, RAIL_Z - 0.004);
    this.group.add(rod2);
    // two bent brackets: down the back of the case, then up to the rail (not quite matching, one is a different metal)
    for (const [sx, mat, tilt] of [[-1, blackened, 0.04], [1, steel, -0.07]] as const) {
      const x = sx * (W / 2 - 0.022);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.026), mat);
      foot.position.set(x, 0.0335, -D / 2 + 0.012);
      this.group.add(foot);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.03, 0.003), mat);
      post.position.set(x, RAIL_Y - 0.008, RAIL_Z + 0.002);
      post.rotation.z = tilt;
      this.group.add(post);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.003, 0.02), mat);
      strut.position.set(x, 0.034, -D / 2 - 0.006);
      strut.rotation.x = -0.5;
      this.group.add(strut);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 12), mat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(sx * ((RAIL_X1 - RAIL_X0) / 2 + 0.018), RAIL_Y, RAIL_Z);
      this.group.add(cap);
      // bolts through the foot (the left foot only got one; the other hole is taped)
      for (const dz of sx < 0 ? [-0.006] : [-0.006, 0.006]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.003, 6), steel);
        bolt.position.set(x, 0.0365, -D / 2 + 0.012 + dz);
        this.group.add(bolt);
      }
    }
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0012, 0.018), new THREE.MeshLambertMaterial({ color: 0x8e8f8a }));
    tape.position.set(-(W / 2 - 0.028), 0.0356, -D / 2 + 0.018);
    tape.rotation.y = 0.35;
    this.group.add(tape);
    // a cable tie holding the two rods together in the middle
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0011, 5, 14), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
    tie.position.set(0.02, RAIL_Y - 0.007, RAIL_Z - 0.002);
    this.group.add(tie);

    // the carriage: a rounded block on the rail, a type-guide fan on top, a lamp, the ribbon spool, the type arm
    const shell = new THREE.MeshLambertMaterial({ color: 0x3a3448 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.026), shell);
    this.carriage.add(block);
    for (const sx of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 16), shell);
      end.rotation.z = Math.PI / 2;
      end.position.x = sx * 0.034;
      this.carriage.add(end);
    }
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 20, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: 0x8a5a3c }));
    fan.rotation.x = Math.PI / 2;
    fan.position.set(0, 0.011, 0.002);
    this.carriage.add(fan);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.1 + (i / 8) * 0.8);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.016, 0.001), steel);
      bar.position.set(Math.cos(a) * 0.012, 0.011 + Math.sin(a) * 0.012, 0.0055);
      bar.rotation.z = a - Math.PI / 2;
      this.carriage.add(bar);
    }
    this.lamp = new THREE.MeshBasicMaterial({ color: 0x40200a });
    const lampM = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 10, 8), this.lamp);
    lampM.position.set(-0.024, 0.002, 0.0135);
    this.carriage.add(lampM);
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.0008), new THREE.MeshLambertMaterial({ color: 0xc9c4b0 }));
    label.position.set(0.004, -0.004, 0.0134);
    this.carriage.add(label);
    this.ribbon = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 14), this.ribbon);
    spool.position.set(0.02, 0.014, -0.004);
    this.carriage.add(spool);
    // the type arm: pivots at the carriage's front and flicks up toward the paper above
    const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.03, 0.0022), steel);
    armBar.position.y = 0.015;
    const slug = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.004), blackened);
    slug.position.y = 0.031;
    this.arm.add(armBar, slug);
    this.arm.position.set(0, 0.006, 0.014);
    this.arm.rotation.x = 1.25;
    this.carriage.add(this.arm);
    this.carriage.position.set(RAIL_X0, RAIL_Y, RAIL_Z);
    this.group.add(this.carriage);

    this.group.userData.noSnap = true;
    this.group.position.copy(this.home);
    this.group.quaternion.copy(this.homeQ);
    parent.add(this.group);

    // ── the cable: a fixed run from the TV down behind the cabinet, then the loose rope to the keyboard
    const [cc, cg] = canvas(8, 32);
    cg.fillStyle = "#d4cdb6";
    cg.fillRect(0, 0, 8, 32);
    cg.fillStyle = "#9c9580";
    cg.fillRect(0, 22, 8, 10); // the shadow between two coils
    const coil = texFrom(cc);
    coil.wrapS = coil.wrapT = THREE.RepeatWrapping;
    this.cableMat = new THREE.MeshLambertMaterial({ map: coil });
    const fixed = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(TV_RUN), 30, R, 6), new THREE.MeshLambertMaterial({ color: 0xcfc8b2 }));
    parent.add(fixed);
    // the rope starts lying on the floor in loose loops between the cabinet and the keyboard
    this.group.updateMatrixWorld(true);
    const end = this.plugWorld();
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const v = new THREE.Vector3().lerpVectors(EXIT, end, t);
      const slack = Math.sin(t * Math.PI);
      v.x += Math.sin(t * Math.PI * 3) * 0.14 * slack;
      v.z += Math.cos(t * Math.PI * 3) * 0.1 * slack;
      v.y = Math.max(R, v.y);
      this.p.push(v);
      this.q.push(v.clone());
    }
    this.cable = new THREE.Mesh(new THREE.BufferGeometry(), this.cableMat);
    this.cable.name = "keyboard-cable";
    this.cable.userData.noSnap = true;
    parent.add(this.cable);
    for (let i = 0; i < 200; i++) this.simulate(1 / 60);
    this.rebuild();
  }

  private plugWorld() {
    return this.group.localToWorld(this.plug.clone());
  }

  /** the rope: verlet steps, the ends pinned, held to its length, kept off (and dragging on) the floor */
  private simulate(dt: number) {
    const seg = ROPE / (N - 1);
    const g = -9.8 * dt * dt;
    const p = this.p, q = this.q;
    p[0].copy(EXIT);
    p[N - 1].copy(this.plugWorld());
    for (let i = 1; i < N - 1; i++) {
      const v = p[i].clone().sub(q[i]);
      const onFloor = p[i].y <= R + 0.0005;
      // air damps it a little; lying on the floor, friction stops it sliding about
      v.multiplyScalar(onFloor ? 0.6 : 0.985);
      if (onFloor) v.y = Math.max(0, v.y);
      q[i].copy(p[i]);
      p[i].add(v);
      p[i].y += g;
    }
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < N - 1; i++) {
        const a = p[i], b = p[i + 1];
        const d = b.clone().sub(a);
        const len = d.length() || 1e-6;
        // a coiled cable stretches when pulled hard, but grudgingly
        const want = len > seg ? seg + (len - seg) * 0.15 : seg;
        const k = (len - want) / len / 2;
        if (i > 0) a.addScaledVector(d, k);
        if (i + 1 < N - 1) b.addScaledVector(d, -k);
      }
      for (let i = 1; i < N - 1; i++) if (p[i].y < R) p[i].y = R;
      // the keyboard is solid: the rope slides round it, never through it (however it's being turned)
      if (it % 2 === 1) this.collide();
    }
  }

  private inv = new THREE.Matrix4();
  private tmp = new THREE.Vector3();
  /** push rope points out of the keyboard's body and the rail on its back, the shortest way out */
  private collide() {
    this.inv.copy(this.group.matrixWorld).invert();
    const m = R + 0.0015;
    const boxes = [
      [-W / 2 - m, W / 2 + m, -m, 0.036 + m, -D / 2 - m, D / 2 + m],
      [-W / 2 - 0.01 - m, W / 2 + 0.01 + m, 0.028 - m, 0.058 + m, -D / 2 - 0.026 - m, -D / 2 + 0.002],
    ];
    // the last couple of points are the plug's own lead: they're allowed to sit against the back
    for (let i = 1; i < N - 2; i++) {
      const l = this.tmp.copy(this.p[i]).applyMatrix4(this.inv);
      let hit = false;
      for (const [x0, x1, y0, y1, z0, z1] of boxes) {
        if (l.x <= x0 || l.x >= x1 || l.y <= y0 || l.y >= y1 || l.z <= z0 || l.z >= z1) continue;
        const outs = [l.x - x0, x1 - l.x, l.y - y0, y1 - l.y, l.z - z0, z1 - l.z];
        let k = 0;
        for (let j = 1; j < 6; j++) if (outs[j] < outs[k]) k = j;
        if (k === 0) l.x = x0;
        else if (k === 1) l.x = x1;
        else if (k === 2) l.y = y0;
        else if (k === 3) l.y = y1;
        else if (k === 4) l.z = z0;
        else l.z = z1;
        hit = true;
      }
      if (hit) {
        this.p[i].copy(l.applyMatrix4(this.group.matrixWorld));
        if (this.p[i].y < R) this.p[i].y = R;
      }
    }
  }

  private rebuild() {
    this.cable.geometry.dispose();
    const curve = new THREE.CatmullRomCurve3(this.p);
    this.cable.geometry = new THREE.TubeGeometry(curve, 140, R, 5);
    (this.cableMat.map as THREE.Texture).repeat.set(curve.getLength() / 0.007, 1);
  }

  /** move the highlight: by one key along the row, or to the nearest key in the next row */
  move(dir: "up" | "down" | "left" | "right") {
    const k = this.keys[this.sel];
    if (dir === "left" || dir === "right") {
      const row = this.keys.filter((o) => o.row === k.row);
      const i = row.indexOf(k) + (dir === "right" ? 1 : -1);
      if (i >= 0 && i < row.length) this.sel = this.keys.indexOf(row[i]);
      return;
    }
    const r = k.row + (dir === "down" ? 1 : -1);
    const row = this.keys.filter((o) => o.row === r);
    if (!row.length) return;
    let best = row[0];
    for (const o of row) if (Math.abs(o.x - k.x) < Math.abs(best.x - k.x)) best = o;
    this.sel = this.keys.indexOf(best);
  }

  /** press a key (it goes down); returns its code */
  press(i = this.sel): string {
    const k = this.keys[i];
    if (!k) return "";
    k.down = 1;
    return k.code;
  }

  /** the typewriter strikes: the type arm flicks up and back */
  strike() {
    this.armKick = 1;
  }

  /** the key a ray hits, or -1 */
  keyHit(ray: THREE.Raycaster): number {
    const hit = ray.intersectObject(this.keyMesh, false)[0];
    return hit?.faceIndex != null ? Math.floor(hit.faceIndex / 12) : -1;
  }

  /** each frame: fly toward `hold` (in your hands, or hovering near) or back to the floor; keys spring back up */
  tick(dt: number, hold: { pos: THREE.Vector3; q: THREE.Quaternion } | null, time: number, typing = false) {
    const want = hold ? 1 : 0;
    this.up += (want - this.up) * (1 - Math.exp(-6 * dt));
    const before = this.group.position.clone();
    const beforeQ = this.group.quaternion.clone();
    if (hold) {
      this.group.position.lerp(hold.pos, 1 - Math.exp(-8 * dt));
      this.group.quaternion.slerp(hold.q, 1 - Math.exp(-8 * dt));
    } else {
      this.group.position.lerp(this.home, 1 - Math.exp(-6 * dt));
      this.group.quaternion.slerp(this.homeQ, 1 - Math.exp(-6 * dt));
    }
    this.group.updateMatrixWorld(true);
    // keys spring back up: move just the corners of the keys that are moving
    const pos = this.keyMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    let moved = false;
    this.keys.forEach((k, i) => {
      k.down = Math.max(0, k.down - dt * 7);
      const want = -k.down * 0.004;
      if (Math.abs(want - k.at) < 1e-6) return;
      for (let vi = i * 24; vi < i * 24 + 24; vi++) pos.setY(vi, pos.getY(vi) + want - k.at);
      k.at = want;
      moved = true;
    });
    if (moved) pos.needsUpdate = true;
    const sk = this.keys[this.sel];
    const gm = this.glow.material as THREE.MeshBasicMaterial;
    // the key you're on pulses, or (the glow highlight) glows steady
    gm.opacity = typing && sk ? (getSettings().focusGlow ? 0.4 : 0.28 + 0.14 * Math.sin(time * 6)) : 0;
    this.glow.visible = gm.opacity > 0;
    if (sk) {
      this.glow.position.set(sk.x, 0.0327 + sk.at, sk.z);
      this.glow.scale.set(sk.w - 0.003, U - 0.003, 1);
    }
    // the carriage rides to its place on the rail; the arm falls back after a strike
    const cx = RAIL_X0 + (RAIL_X1 - RAIL_X0) * Math.max(0, Math.min(1, this.carriageAt));
    this.carriage.position.x += (cx - this.carriage.position.x) * (1 - Math.exp(-(this.carriageAt === 0 ? 9 : 22) * dt));
    this.armKick = Math.max(0, this.armKick - dt * 9);
    this.arm.rotation.x = 1.25 - Math.sin(Math.min(1, this.armKick) * Math.PI) * 1.15;
    this.lamp.color.setHex(this.typewriter ? 0xff8a2a : 0x40200a);
    // the cable follows (it sleeps once it has settled and the keyboard is still)
    // (a real move, not rounding: angleTo's acos is noisy near zero, so compare the quaternions directly)
    if (before.distanceToSquared(this.group.position) > 1e-9 || 1 - Math.abs(beforeQ.dot(this.group.quaternion)) > 1e-9) this.settle = 1.5;
    if (this.settle > 0) {
      this.settle -= dt;
      const steps = Math.min(3, Math.ceil(dt / (1 / 60)));
      for (let s = 0; s < steps; s++) this.simulate(Math.min(dt, 1 / 30) / steps);
      this.rebuild();
    }
  }
}
