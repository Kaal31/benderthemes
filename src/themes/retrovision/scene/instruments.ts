// The writing instruments near the lamp, one for each kind of label writing: a thick marker, a ballpoint, a fountain
// pen, a pencil and a felt-tip lying on the nightstand, a handheld label maker beside them, and a small portable
// typewriter on the floor next to the nightstand. Each has a colour (its ink, lead or tape) shown on its own model;
// in relabel mode one is chosen with ◀ ▶ and its colour stepped with Y.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { PALETTES, Tool, TOOLS } from "./tapes";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

export interface Instrument {
  tool: Tool | "eraser";
  group: THREE.Group;
  /** the parts that show its colour */
  tinted: THREE.MeshLambertMaterial[];
  home: THREE.Vector3;
  col: string;
}

/** a pen-like body lying along x, its tip at +x */
function pen(len: number, r: number, parts: (g: THREE.Group, tint: THREE.MeshLambertMaterial) => void) {
  const g = new THREE.Group();
  const tint = lam({ color: 0xffffff });
  parts(g, tint);
  void len;
  void r;
  return { g, tint };
}

const cyl = (r0: number, r1: number, len: number, mat: THREE.Material, x: number, seg = 14) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mat);
  m.rotation.z = -Math.PI / 2;
  m.position.x = x;
  return m;
};

export function buildInstruments(parent: THREE.Object3D): Instrument[] {
  const out: Instrument[] = [];
  const white = lam({ color: 0xe8e6e0 });
  const gold = lam({ color: 0xc9a046 });
  const wood = lam({ color: 0xd8b07a });
  const graphite = lam({ color: 0x2a2a2e });
  const pink = lam({ color: 0xe89aa4 });
  const chrome = lam({ color: 0xb8b8c4 });

  const add = (tool: Tool | "eraser", g: THREE.Group, tinted: THREE.MeshLambertMaterial[], pos: THREE.Vector3, rotY: number) => {
    // a hair above the tabletop, and drawn unsnapped: small things jitter under the PS2 vertex snap
    g.position.copy(pos).add(new THREE.Vector3(0, 0.0008, 0));
    g.rotation.y = rotY;
    g.userData.noSnap = true;
    g.userData.instrument = tool;
    parent.add(g);
    out.push({ tool, group: g, tinted, home: g.position.clone(), col: tool === "eraser" ? "#e98a9a" : PALETTES[tool][0] });
  };

  // the five pens lie side by side on the nightstand, in front of the lamp
  const NX = -1.2, NY = 0.58, NZ = -1.555;
  // marker: a thick white barrel, a coloured cap and band
  {
    const { g, tint } = pen(0.13, 0.009, (g, tint) => {
      g.add(cyl(0.0095, 0.0095, 0.09, white, -0.015));
      g.add(cyl(0.0105, 0.0105, 0.045, tint, 0.05));
      g.add(cyl(0.0098, 0.0098, 0.012, tint, -0.055));
    });
    g.position.y = 0.0095;
    const h = new THREE.Group();
    h.add(g);
    add("marker", h, [tint], new THREE.Vector3(NX, NY, NZ), 0.03);
  }
  // ballpoint: a thin translucent-looking barrel in its ink colour, a clip
  {
    const { g, tint } = pen(0.14, 0.004, (g, tint) => {
      g.add(cyl(0.0042, 0.0042, 0.12, tint, 0));
      g.add(cyl(0.0042, 0.0012, 0.018, chrome, 0.069));
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.0015, 0.002), chrome);
      clip.position.set(-0.035, 0.0045, 0);
      g.add(clip);
    });
    g.position.y = 0.0045;
    const h = new THREE.Group();
    h.add(g);
    add("ballpoint", h, [tint], new THREE.Vector3(NX + 0.01, NY, NZ - 0.026), -0.02);
  }
  // fountain pen: a lacquered barrel in its ink colour, gold bands, a gold nib
  {
    const { g, tint } = pen(0.13, 0.006, (g, tint) => {
      g.add(cyl(0.0062, 0.0058, 0.1, tint, -0.01));
      g.add(cyl(0.0064, 0.0064, 0.004, gold, 0.02));
      g.add(cyl(0.0062, 0.0062, 0.004, gold, -0.058));
      g.add(cyl(0.0046, 0.0008, 0.024, gold, 0.052));
    });
    g.position.y = 0.0063;
    const h = new THREE.Group();
    h.add(g);
    add("fountain", h, [tint], new THREE.Vector3(NX - 0.005, NY, NZ - 0.052), 0.02);
  }
  // pencil: a hexagonal body painted in its lead's colour, a sharpened wooden tip, a pink eraser
  {
    const { g, tint } = pen(0.16, 0.0045, (g, tint) => {
      g.add(cyl(0.0048, 0.0048, 0.13, tint, -0.01, 6));
      g.add(cyl(0.0048, 0.0014, 0.02, wood, 0.065, 6));
      g.add(cyl(0.0014, 0.0002, 0.006, graphite, 0.078, 6));
      g.add(cyl(0.0048, 0.0048, 0.008, chrome, -0.079));
      g.add(cyl(0.0046, 0.0046, 0.01, pink, -0.088));
    });
    g.position.y = 0.0048;
    const h = new THREE.Group();
    h.add(g);
    add("pencil", h, [tint], new THREE.Vector3(NX + 0.005, NY, NZ - 0.078), -0.03);
  }
  // felt-tip: a colourful body and cap, a little stubby
  {
    const { g, tint } = pen(0.12, 0.007, (g, tint) => {
      g.add(cyl(0.007, 0.007, 0.075, white, -0.02));
      g.add(cyl(0.0078, 0.0078, 0.045, tint, 0.04));
      g.add(cyl(0.0072, 0.0072, 0.01, tint, -0.06));
    });
    g.position.y = 0.0075;
    const h = new THREE.Group();
    h.add(g);
    add("felt", h, [tint], new THREE.Vector3(NX - 0.01, NY, NZ - 0.104), 0.03);
  }
  // label maker: a 90s handheld embossing label maker. A cream pistol-grip body with a dark squeeze lever along it, the
  // round letter wheel on top (the alphabet round its rim, a chrome hub and a pointer), a tinted window over the tape
  // cartridge, and a strip of tape (in its colour) poking out of the nose. It lies on its side, nose toward +x.
  {
    const g = new THREE.Group();
    const tint = lam({ color: 0xffffff });
    const cream = lam({ color: 0xd8cfb8 });
    const dark = lam({ color: 0x34343c });
    const rb = (w: number, h: number, d: number, r: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    rb(0.07, 0.03, 0.056, 0.009, cream, 0.018, 0.015, 0); // the head
    const grip = rb(0.07, 0.024, 0.034, 0.009, cream, -0.045, 0.012, -0.004); // the grip, narrowing back
    grip.rotation.y = 0.05;
    const lever = rb(0.062, 0.007, 0.03, 0.003, dark, -0.04, 0.0265, -0.004); // the squeeze lever on top of the grip
    lever.rotation.z = 0.06;
    rb(0.024, 0.018, 0.05, 0.006, dark, 0.06, 0.012, 0); // the nose, where the tape comes out
    // the letter wheel: the alphabet printed round its rim
    const [wc, wg] = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      return [c, c.getContext("2d")!] as const;
    })();
    wg.fillStyle = "#2c2c34";
    wg.beginPath();
    wg.arc(64, 64, 64, 0, Math.PI * 2);
    wg.fill();
    wg.fillStyle = "#e8e4d8";
    wg.font = "bold 11px Arial";
    wg.textAlign = "center";
    wg.textBaseline = "middle";
    const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let i = 0; i < ABC.length; i++) {
      const a = (i / ABC.length) * Math.PI * 2 - Math.PI / 2;
      wg.save();
      wg.translate(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
      wg.rotate(a + Math.PI / 2);
      wg.fillText(ABC[i], 0, 0);
      wg.restore();
    }
    wg.strokeStyle = "#5a5a66";
    wg.lineWidth = 2;
    wg.beginPath();
    wg.arc(64, 64, 40, 0, Math.PI * 2);
    wg.stroke();
    const wt = new THREE.CanvasTexture(wc);
    wt.colorSpace = THREE.SRGBColorSpace;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 32), [dark, lam({ map: wt }), dark]);
    wheel.position.set(0.016, 0.033, 0);
    g.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.008, 18), chrome);
    hub.position.set(0.016, 0.038, 0);
    g.add(hub);
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.01, 3), lam({ color: 0xc8302a }));
    pointer.rotation.x = Math.PI / 2;
    pointer.position.set(0.016, 0.031, 0.031);
    g.add(pointer);
    // the cartridge window on its side, and the tape strip out of the nose
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.002), tint);
    win.position.set(0.012, 0.015, 0.0285);
    g.add(win);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.0014, 0.012), tint);
    strip.position.set(0.09, 0.01, 0.006);
    strip.rotation.y = -0.08;
    g.add(strip);
    add("dymo", g, [tint], new THREE.Vector3(-1.04, NY, -1.61), 0.5);
  }
  // an eraser: a pink rubber block with a paper sleeve
  {
    const g = new THREE.Group();
    const tint = lam({ color: 0xffffff });
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.022), tint);
    rubber.position.y = 0.006;
    g.add(rubber);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0125, 0.0225), lam({ color: 0x2a5aa0 }));
    sleeve.position.set(0.008, 0.006, 0);
    g.add(sleeve);
    add("eraser", g, [tint], new THREE.Vector3(-1.3, 0.58, -1.7), 0.4);
  }
  // in TOOLS order, the eraser last (◀ ▶ walks them in that order)
  const order = (t: Tool | "eraser") => (t === "eraser" ? 99 : TOOLS.indexOf(t));
  out.sort((a, b) => order(a.tool) - order(b.tool));
  return out;
}

/** show an instrument in a colour */
export function tint(ins: Instrument, col: string) {
  ins.col = col;
  for (const m of ins.tinted) m.color.set(col);
}
