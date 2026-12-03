// The TV/VCR's remote: a long charcoal 90s remote with rubber buttons, kept in the nightstand's top drawer. Taken out,
// it sits in your hand at the corner of the view and mirrors the Deck: press a button and the remote's own button goes
// down and the IR window at its tip blinks, so it doubles as a reminder of what does what. Click its buttons and they
// press for real; it has every button the room uses. A slide switch on it (BOTH / REMOTE) decides whether the pages on
// the TV can also be clicked or touched directly, or only worked with buttons (the Deck's buttons always work, so it
// can never lock you out). The red ⏻ sends it back to the drawer.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvas, texFrom } from "./tex";

export type RemoteAct = "up" | "down" | "left" | "right" | "a" | "b" | "x" | "y" | "l1" | "r1" | "l2" | "r2" | "chup" | "chdn" | "volup" | "voldn" | "eject" | "menu" | "away" | "mode";

const RW = 0.052, RL = 0.2, RH = 0.02;
/** face canvas: x across (0..FW), y down the length from the IR end (0..FL) */
const FW = 260, FL = 1000;
const px = (x: number) => (x / FW - 0.5) * RW;
const pz = (y: number) => (y / FL - 0.5) * RL;

interface Btn { act: RemoteAct; x: number; y: number; w: number; h: number; col: number; label: string; round?: boolean; under?: string }

const BTNS: Btn[] = [
  { act: "away", x: 50, y: 92, w: 44, h: 44, col: 0xc8302a, label: "", round: true, under: "⏻" },
  { act: "l2", x: 210, y: 92, w: 44, h: 44, col: 0xe0b040, label: "", round: true, under: "LAMP" },
  { act: "r2", x: 130, y: 98, w: 70, h: 30, col: 0x5a5a66, label: "", under: "TV/VIDEO" },
  { act: "l1", x: 56, y: 190, w: 76, h: 34, col: 0x4a4a56, label: "", under: "◀ ANGLE" },
  { act: "r1", x: 204, y: 190, w: 76, h: 34, col: 0x4a4a56, label: "", under: "ANGLE ▶" },
  // the D-pad round OK
  { act: "up", x: 130, y: 268, w: 50, h: 36, col: 0x6a6a78, label: "" },
  { act: "down", x: 130, y: 400, w: 50, h: 36, col: 0x6a6a78, label: "" },
  { act: "left", x: 64, y: 334, w: 36, h: 50, col: 0x6a6a78, label: "" },
  { act: "right", x: 196, y: 334, w: 36, h: 50, col: 0x6a6a78, label: "" },
  { act: "a", x: 130, y: 334, w: 62, h: 62, col: 0x2b6cff, label: "", round: true, under: "" },
  { act: "b", x: 56, y: 470, w: 76, h: 34, col: 0x4a4a56, label: "", under: "BACK" },
  { act: "y", x: 204, y: 470, w: 76, h: 34, col: 0xd8b02a, label: "", under: "INPUT" },
  // the rockers: volume on the left, channel on the right
  { act: "volup", x: 56, y: 560, w: 50, h: 46, col: 0x4a4a56, label: "" },
  { act: "voldn", x: 56, y: 626, w: 50, h: 46, col: 0x4a4a56, label: "" },
  { act: "chup", x: 204, y: 560, w: 50, h: 46, col: 0x4a4a56, label: "" },
  { act: "chdn", x: 204, y: 626, w: 50, h: 46, col: 0x4a4a56, label: "" },
  { act: "x", x: 130, y: 594, w: 52, h: 52, col: 0x3a8a4a, label: "", round: true },
  // the VCR's transport
  { act: "menu", x: 56, y: 726, w: 70, h: 32, col: 0x5a5a66, label: "", under: "MENU ≡" },
  { act: "eject", x: 204, y: 726, w: 70, h: 32, col: 0x5a5a66, label: "", under: "EJECT ⏏" },
];

export class Remote {
  group = new THREE.Group();
  /** where it is: 0 in the drawer … 1 in your hand */
  out = 0;
  inHand = false;
  private btns: { b: Btn; mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; down: number }[] = [];
  private led: THREE.MeshBasicMaterial;
  private ledT = 0;
  /** the indicator on its face: glows red and flickers with every press */
  private ind: THREE.MeshBasicMaterial;
  private knob: THREE.Mesh;
  private face: THREE.Mesh;
  remoteOnly = false;

  constructor(parent: THREE.Object3D) {
    const body = new THREE.Mesh(new RoundedBoxGeometry(RW, RH, RL, 3, 0.008), new THREE.MeshLambertMaterial({ color: 0x24242a }));
    this.group.add(body);
    // the printed face: labels, arrows, the brand
    const [c, g] = canvas(FW, FL);
    g.fillStyle = "#2a2a31";
    g.fillRect(0, 0, FW, FL);
    g.fillStyle = "#33333b";
    g.fillRect(14, 240, FW - 28, 196);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const txt = (s: string, x: number, y: number, size = 17, col = "#d8d8e4") => {
      g.fillStyle = col;
      g.font = `bold ${size}px Arial, sans-serif`;
      g.fillText(s, x, y);
    };
    for (const b of BTNS) if (b.under) txt(b.under, b.x, b.y + b.h / 2 + 15, b.under.length > 6 ? 14 : 16);
    // the D-pad's ring and arrows
    g.strokeStyle = "#5a5a66";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(130, 334, 78, 0, Math.PI * 2);
    g.stroke();
    txt("OK", 130, 384, 13, "#9fb4ff");
    txt("VOL", 56, 593, 15);
    txt("CH", 204, 593, 15);
    txt("+", 26, 560, 18);
    txt("–", 26, 626, 18);
    txt("▲", 234, 560, 14);
    txt("▼", 234, 626, 14);
    txt("▶ ❚❚", 130, 638, 14);
    // the mode switch's slot and its two words
    g.fillStyle = "#151518";
    g.fillRect(60, 830, 140, 34);
    txt("BOTH", 72, 890, 15);
    txt("REMOTE", 188, 890, 15);
    txt("TV CONTROL", 130, 806, 13, "#9a9aa8");
    // the brand
    txt("RETROVISION", 130, 960, 22, "#c9cdf5");
    g.fillStyle = "#c9cdf5";
    g.fillRect(70, 978, 120, 2);
    // (its printing catches a little light of its own, so it reads even in a dark room)
    const ft = texFrom(c);
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(RW - 0.004, RL - 0.006), new THREE.MeshLambertMaterial({ map: ft, emissiveMap: ft, emissive: 0x6a6a78 }));
    this.face.rotation.x = -Math.PI / 2;
    this.face.position.y = RH / 2 + 0.0004;
    this.group.add(this.face);
    // the IR window at the tip, and its LED behind it
    const win = new THREE.Mesh(new THREE.BoxGeometry(RW * 0.6, RH * 0.6, 0.004), new THREE.MeshLambertMaterial({ color: 0x3a0a10, transparent: true, opacity: 0.85 }));
    win.position.set(0, 0, -RL / 2 - 0.0005);
    this.group.add(win);
    this.led = new THREE.MeshBasicMaterial({ color: 0x1a0406 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 10, 8), this.led);
    led.position.set(0, 0, -RL / 2 + 0.002);
    this.group.add(led);
    // the indicator: a small red dome near the tip (no lamp of its own: a point light this close lit up the
    // buttons around it as if they were glowing)
    this.ind = new THREE.MeshBasicMaterial({ color: 0x2a0806 });
    const ind = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.ind);
    ind.position.set(px(130), RH / 2, pz(36));
    this.group.add(ind);
    // the rubber buttons
    for (const b of BTNS) {
      const w = (b.w / FW) * RW, d = (b.h / FL) * RL;
      const geo = b.round ? new THREE.CylinderGeometry(w / 2, w / 2, 0.005, 18) : new RoundedBoxGeometry(w, 0.005, d, 2, 0.0012);
      const mat = new THREE.MeshLambertMaterial({ color: b.col });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(px(b.x), RH / 2 + 0.0025, pz(b.y));
      mesh.userData.act = b.act;
      this.group.add(mesh);
      this.btns.push({ b, mesh, mat, down: 0 });
    }
    // the slide switch
    this.knob = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.005, 0.008, 2, 0.0015), new THREE.MeshLambertMaterial({ color: 0xe8e6e0 }));
    this.knob.userData.act = "mode";
    this.knob.position.set(px(90), RH / 2 + 0.0025, pz(847));
    this.group.add(this.knob);
    this.group.userData.noSnap = true;
    parent.add(this.group);
  }

  /** which of its buttons (or the switch) a ray hits */
  hit(ray: THREE.Raycaster): RemoteAct | "body" | null {
    const h = ray.intersectObject(this.group, true)[0];
    if (!h) return null;
    return (h.object.userData.act as RemoteAct) ?? "body";
  }

  /** a button goes down (and the IR window blinks) */
  press(act: RemoteAct) {
    for (const b of this.btns) if (b.b.act === act) b.down = 1;
    if (act !== "mode") this.ledT = 0.18;
  }

  /** each frame: fly toward `to` (the hand, or its place in the drawer); buttons spring back; the switch slides */
  tick(dt: number, to: { pos: THREE.Vector3; q: THREE.Quaternion }) {
    const k = 1 - Math.exp(-(this.inHand ? 10 : 8) * dt);
    this.group.position.lerp(to.pos, k);
    this.group.quaternion.slerp(to.q, k);
    this.out += ((this.inHand ? 1 : 0) - this.out) * (1 - Math.exp(-6 * dt));
    for (const b of this.btns) {
      b.down = Math.max(0, b.down - dt * 8);
      b.mesh.position.y = RH / 2 + 0.0025 - b.down * 0.0022;
      b.mat.emissive.setScalar(b.down * 0.35);
    }
    this.ledT = Math.max(0, this.ledT - dt);
    // a press: a quick flicker, not a steady glow (on, off, on…) as the code goes out
    // (it starts lit the instant the button goes down)
    const on = this.ledT > 0 && Math.floor((0.18 - this.ledT) * 55) % 2 === 0;
    this.led.color.setHex(on ? 0xff3a2a : 0x1a0406);
    this.ind.color.setHex(on ? 0xff5a3a : 0x1e0504);
    const kx = px(this.remoteOnly ? 170 : 90);
    this.knob.position.x += (kx - this.knob.position.x) * (1 - Math.exp(-14 * dt));
  }
}

/** which remote button mirrors a Deck button */
export const MIRROR: Record<string, RemoteAct> = { up: "up", down: "down", left: "left", right: "right", a: "a", b: "b", x: "x", y: "y", l1: "l1", r1: "r1", l2: "l2", r2: "r2", menu: "menu" };
