// The CD binder in the nightstand's bottom drawer: a padded zip-up wallet of plastic sleeves, four to a page, a disc in
// each for every track the Deck has in Music and Downloads. Take it out and it opens in front of you like a book; the
// D-pad moves over the discs, the shoulder buttons turn the pages (and a page really turns), A takes the disc out.
import * as THREE from "three";
import { canvas, texFrom } from "./tex";
import { paintDisc } from "./boombox";
import { HAND_FONT } from "./tapes";
import { getSettings } from "../settings";

export interface Track { id: number; title: string; artist: string; album: string; folder: string; url: string }

const PS = 0.28; // a page, square
const GAP = 0.006; // from the spine to a page
const CELL = PS / 2;
const TEX = 512;
/** how many discs a spread (two facing pages) holds */
export const PER_SPREAD = 8;

const lam = (p: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(p);

export class Binder {
  group = new THREE.Group();
  private pivot = new THREE.Group(); // the left half, hinged on the spine
  private left: { c: HTMLCanvasElement; tex: THREE.Texture; mesh: THREE.Mesh };
  private right: { c: HTMLCanvasElement; tex: THREE.Texture; mesh: THREE.Mesh };
  private flipPivot = new THREE.Group();
  private flipFront: { c: HTMLCanvasElement; tex: THREE.Texture };
  private flipBack: { c: HTMLCanvasElement; tex: THREE.Texture };
  /** a turning page: -1 back, 1 forward, 0 none; and how far it's turned */
  private flip = { dir: 0, k: 0 };
  /** 0 shut … 1 lying open (eased toward `openWant`) */
  open = 0;
  openWant = 0;
  tracks: Track[] = [];
  /** the disc the D-pad is on */
  sel = 0;
  private discs = new Map<number, HTMLCanvasElement>();
  private painted = "";

  constructor() {
    const fabric = lam({ color: 0x1d2140 });
    const board = (x: number, z: number, parent: THREE.Object3D) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(PS + 0.014, PS + 0.014, 0.006), fabric);
      b.position.set(x, 0, z);
      parent.add(b);
      return b;
    };
    const page = (x: number, z: number, parent: THREE.Object3D) => {
      const [c] = canvas(TEX, TEX);
      const tex = texFrom(c);
      // (printed planes sit well clear of their boards and win the depth test: they flickered against them)
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS), lam({ map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
      mesh.position.set(x, 0, z);
      parent.add(mesh);
      return { c, tex, mesh };
    };
    // the right half stays put; the left swings over it on the spine
    board(PS / 2 + GAP, -0.003, this.group);
    this.right = page(PS / 2 + GAP, 0.002, this.group);
    this.pivot.position.set(0, 0, 0.016);
    this.group.add(this.pivot);
    board(-PS / 2 - GAP, -0.019, this.pivot);
    this.left = page(-PS / 2 - GAP, -0.014, this.pivot);
    // the outside of the cover (the back of the left board): a stitched label with the binder's name in marker
    const out = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS), lam({ map: texFrom(this.coverTex()), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    out.rotation.y = Math.PI;
    out.position.set(-PS / 2 - GAP, 0, -0.024); // 2 mm off the board's face (it sat 0.2 mm off and the two fought)
    this.pivot.add(out);
    // the spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.012, PS + 0.014, 0.034), fabric);
    spine.position.set(0, 0, -0.002 + 0.008);
    this.group.add(spine);
    // a page that turns: the page you're leaving on its front, the one you're going to on its back
    this.flipPivot.position.set(0, 0, 0.004);
    this.flipPivot.visible = false;
    this.group.add(this.flipPivot);
    const [fc] = canvas(TEX, TEX);
    const [bc] = canvas(TEX, TEX);
    this.flipFront = { c: fc, tex: texFrom(fc) };
    this.flipBack = { c: bc, tex: texFrom(bc) };
    const f = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS), lam({ map: this.flipFront.tex }));
    f.position.set(PS / 2 + GAP, 0, 0.0006);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS), lam({ map: this.flipBack.tex }));
    b.rotation.y = Math.PI;
    b.position.set(PS / 2 + GAP, 0, -0.0006);
    this.flipPivot.add(f, b);
    this.group.traverse((o) => ((o as THREE.Mesh).receiveShadow = true));
  }

  private coverTex() {
    const [c, g] = canvas(256, 256);
    g.fillStyle = "#1d2140";
    g.fillRect(0, 0, 256, 256);
    // the padded quilting
    g.strokeStyle = "rgba(255,255,255,.06)";
    for (let i = -256; i < 512; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 256, 256);
      g.moveTo(i + 256, 0);
      g.lineTo(i, 256);
      g.stroke();
    }
    // the zip round the edge
    g.strokeStyle = "#8a8a96";
    g.lineWidth = 5;
    g.setLineDash([3, 3]);
    g.strokeRect(6, 6, 244, 244);
    g.setLineDash([]);
    // a white label, written on
    g.save();
    g.translate(128, 128);
    g.rotate(-0.05);
    g.fillStyle = "#f2efe4";
    g.fillRect(-82, -38, 164, 76);
    g.strokeStyle = "rgba(0,0,0,.25)";
    g.lineWidth = 1;
    g.strokeRect(-82, -38, 164, 76);
    g.fillStyle = "#141414";
    g.textAlign = "center";
    g.font = `34px ${HAND_FONT}`;
    g.fillText("MP3 CDs", 0, 4);
    g.font = `18px ${HAND_FONT}`;
    g.fillText("mixes · DON'T TOUCH", 0, 28);
    g.restore();
    return c;
  }

  setTracks(list: Track[]) {
    this.tracks = list;
    this.sel = Math.min(this.sel, Math.max(0, list.length - 1));
    this.discs.clear();
    this.painted = "";
    this.paint();
  }

  get spread() {
    return Math.floor(this.sel / PER_SPREAD);
  }
  get spreads() {
    return Math.max(1, Math.ceil(this.tracks.length / PER_SPREAD));
  }

  private disc(i: number) {
    let c = this.discs.get(i);
    if (!c) {
      const t = this.tracks[i];
      c = paintDisc(t.title, t.artist, i, 220);
      this.discs.set(i, c);
    }
    return c;
  }

  /** one page: its four sleeves, the discs in them, the one you're on lit */
  private paintPage(c: HTMLCanvasElement, first: number, sel: number) {
    const g = c.getContext("2d")!;
    g.fillStyle = "#121218";
    g.fillRect(0, 0, TEX, TEX);
    const cell = TEX / 2;
    for (let k = 0; k < 4; k++) {
      const x = (k % 2) * cell, y = Math.floor(k / 2) * cell;
      const i = first + k;
      // the sleeve: clear plastic, stitched round
      g.fillStyle = "rgba(255,255,255,0.05)";
      g.fillRect(x + 10, y + 10, cell - 20, cell - 20);
      g.strokeStyle = "rgba(200,200,215,.35)";
      g.setLineDash([4, 4]);
      g.lineWidth = 2;
      g.strokeRect(x + 10, y + 10, cell - 20, cell - 20);
      g.setLineDash([]);
      if (i < this.tracks.length) {
        const on = i === sel;
        // the chosen disc sits up a little bigger, or (the glow highlight) stays its size and just glows
        const glowOnly = !!getSettings().focusGlow;
        const s = on && !glowOnly ? 226 : 212;
        g.drawImage(this.disc(i), x + (cell - s) / 2, y + (cell - s) / 2, s, s);
        if (on) {
          g.strokeStyle = "#f6c544";
          g.lineWidth = glowOnly ? 8 : 6;
          g.shadowColor = "#f6c544";
          g.shadowBlur = glowOnly ? 26 : 14;
          g.beginPath();
          g.arc(x + cell / 2, y + cell / 2, s / 2 + 3, 0, Math.PI * 2);
          g.stroke();
          g.shadowBlur = 0;
        }
      }
      // the plastic's shine over the disc
      const sh = g.createLinearGradient(x, y, x + cell, y + cell);
      sh.addColorStop(0, "rgba(255,255,255,0)");
      sh.addColorStop(0.3, "rgba(255,255,255,0.1)");
      sh.addColorStop(0.36, "rgba(255,255,255,0)");
      g.fillStyle = sh;
      g.fillRect(x + 10, y + 10, cell - 20, cell - 20);
    }
    // the page number, small at the foot
    g.fillStyle = "rgba(200,200,220,.5)";
    g.font = "bold 14px Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(this.tracks.length ? `${Math.floor(first / 4) + 1}` : "", TEX / 2, TEX - 1);
    if (!this.tracks.length && first === 4) {
      g.fillStyle = "#d8d8e4";
      g.font = `30px ${HAND_FONT}`;
      g.fillText("no music found", TEX / 2, TEX / 2 - 10);
      g.font = "16px Arial, sans-serif";
      g.fillText("put songs in Music or Downloads", TEX / 2, TEX / 2 + 24);
    }
  }

  /** the open spread (only redrawn when it or the lit disc changes) */
  paint() {
    const s = this.spread, sel = this.sel;
    const key = `${s}|${sel}|${this.tracks.length}|${!!getSettings().focusGlow}`;
    if (key === this.painted) return;
    this.painted = key;
    this.paintPage(this.left.c, s * PER_SPREAD, sel);
    this.paintPage(this.right.c, s * PER_SPREAD + 4, sel);
    this.left.tex.needsUpdate = true;
    this.right.tex.needsUpdate = true;
  }

  /** move the lit disc: across the four columns of the spread and its two rows; off the edge turns the page */
  step(b: "up" | "down" | "left" | "right"): boolean {
    const n = this.tracks.length;
    if (!n) return false;
    const s = this.spread, i = this.sel - s * PER_SPREAD;
    const page = i >= 4 ? 1 : 0, row = Math.floor((i % 4) / 2), col = page * 2 + (i % 2);
    let to = this.sel;
    const at = (sp: number, c: number, r: number) => sp * PER_SPREAD + (c >= 2 ? 4 : 0) + r * 2 + (c % 2);
    if (b === "up" && row === 1) to = at(s, col, 0);
    if (b === "down" && row === 0) to = at(s, col, 1);
    if (b === "right") to = col < 3 ? at(s, col + 1, row) : at(s + 1, 0, row);
    if (b === "left") to = col > 0 ? at(s, col - 1, row) : at(s - 1, 3, row);
    if (to < 0 || to >= n) {
      // the last spread may be part-filled: go to its last disc
      if (b === "right" && to >= n && s < this.spreads - 1) to = n - 1;
      else return false;
    }
    return this.go(to);
  }

  /** turn a whole page (the shoulder buttons) */
  turn(d: number): boolean {
    const s = this.spread + d;
    if (s < 0 || s >= this.spreads) return false;
    return this.go(Math.min(this.tracks.length - 1, s * PER_SPREAD + (this.sel % PER_SPREAD)));
  }

  /** light a disc (a click or the cursor on it) */
  select(i: number) {
    return i >= 0 && i < this.tracks.length && this.go(i);
  }

  private go(to: number): boolean {
    if (to === this.sel) return false;
    const before = this.spread;
    if (Math.floor(to / PER_SPREAD) !== before) {
      // the turning page: forward, it lifts the right page (front) and lands showing the new left page (back); going
      // back, it lifts the left page (its back faces you) and lands showing the new right page (front)
      const ns = Math.floor(to / PER_SPREAD);
      const d = ns > before ? 1 : -1;
      if (d > 0) {
        this.flipFront.c.getContext("2d")!.drawImage(this.right.c, 0, 0);
        this.paintPage(this.flipBack.c, ns * PER_SPREAD, to);
      } else {
        this.flipBack.c.getContext("2d")!.drawImage(this.left.c, 0, 0);
        this.paintPage(this.flipFront.c, ns * PER_SPREAD + 4, to);
      }
      this.sel = to;
      this.flipFront.tex.needsUpdate = true;
      this.flipBack.tex.needsUpdate = true;
      this.flip = { dir: d, k: 0 };
      this.flipPivot.visible = true;
      // under the turning page: the new page shows where it leaves, the old one stays where it lands until it's covered
      const keep = d > 0 ? this.left.c : this.right.c;
      const keepCopy = document.createElement("canvas");
      keepCopy.width = keepCopy.height = TEX;
      keepCopy.getContext("2d")!.drawImage(keep, 0, 0);
      this.painted = "";
      this.paint();
      keep.getContext("2d")!.drawImage(keepCopy, 0, 0);
      (d > 0 ? this.left.tex : this.right.tex).needsUpdate = true;
      this.pendingPage = d > 0 ? "left" : "right";
      return true;
    }
    this.sel = to;
    this.paint();
    return true;
  }
  private pendingPage: "left" | "right" | null = null;

  /** which disc a click is on (a track index), or "binder" for the binder itself, or null */
  hit(ray: THREE.Raycaster): number | "binder" | null {
    const h = ray.intersectObject(this.group, true)[0];
    if (!h) return null;
    if ((h.object === this.left.mesh || h.object === this.right.mesh) && h.uv && this.open > 0.9) {
      const col = h.uv.x < 0.5 ? 0 : 1, row = h.uv.y > 0.5 ? 0 : 1;
      const i = this.spread * PER_SPREAD + (h.object === this.right.mesh ? 4 : 0) + row * 2 + col;
      return i < this.tracks.length ? i : "binder";
    }
    return "binder";
  }

  /** where a disc's sleeve is, in the room (and the binder's turn), for the disc coming out of it */
  sleeveWorld(i: number) {
    const k = i % PER_SPREAD;
    const page = k >= 4 ? 1 : -1, col = k % 2, row = Math.floor((k % 4) / 2);
    const x = page * (PS / 2 + GAP) + (col - 0.5) * CELL;
    const y = (0.5 - row) * CELL;
    this.group.updateMatrixWorld(true);
    return { pos: this.group.localToWorld(new THREE.Vector3(x, y, 0.004)), q: this.group.getWorldQuaternion(new THREE.Quaternion()) };
  }

  /** how far across a closed binder is from its spine (it lies off to one side of it) */
  static HALF = PS / 2 + GAP;

  tick(dt: number) {
    const k = 1 - Math.exp(-dt * 6);
    this.open += (this.openWant - this.open) * k;
    if (Math.abs(this.open - this.openWant) < 0.001) this.open = this.openWant;
    const e = this.open * this.open * (3 - 2 * this.open);
    this.pivot.rotation.y = Math.PI * (1 - e);
    if (this.flip.dir) {
      this.flip.k = Math.min(1, this.flip.k + dt / 0.42);
      const f = this.flip.k * this.flip.k * (3 - 2 * this.flip.k);
      // forward: the right page swings over to the left; back: the left page swings over to the right
      this.flipPivot.rotation.y = this.flip.dir > 0 ? -Math.PI * f : -Math.PI * (1 - f);
      if (this.flip.k >= 1) {
        this.flip.dir = 0;
        this.flipPivot.visible = false;
        if (this.pendingPage) {
          this.painted = "";
          this.paint();
          this.pendingPage = null;
        }
      }
    }
  }
}
