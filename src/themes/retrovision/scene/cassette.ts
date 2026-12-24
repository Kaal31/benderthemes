// A VHS cassette, modelled after the real thing (187 × 25 × 103 mm): two shell halves with a seam, a solid moulded
// top with two round hub openings (bright white hubs, a little brown tape pack showing round them) and an embossed VHS
// mark, the label on the spine (the only one), the hinged tape door along the front edge, grip ridges at the ends,
// screws underneath and the write-protect tab. The textures are painted once and shared by every cassette.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvas, rng, texFrom } from "./tex";

export const CASSETTE = { l: 0.187, t: 0.025, d: 0.103 };
const { l: L, t: T, d: D } = CASSETTE;

// the two hub openings on top (z toward +: the spine with its label; z −: the tape door)
const HUBS = { x: 0.046, z: -0.006, r: 0.0135 };

let shared: { top: THREE.Texture; bottom: THREE.Texture; door: THREE.Texture; spine: THREE.Texture; end: THREE.Texture } | null = null;

function plastic(g: CanvasRenderingContext2D, w: number, h: number, seed: number, base = "#1c1c22") {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  // the fine stipple of moulded plastic
  for (let i = 0; i < (w * h) / 6; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.035})` : `rgba(0,0,0,${r() * 0.2})`;
    g.fillRect(r() * w, r() * h, 1, 1);
  }
}

function textures() {
  if (shared) return shared;
  const PX = 2800; // pixels per metre
  const tw = Math.round(L * PX), td = Math.round(D * PX), tt = Math.round(T * PX);
  const toPx = (x: number, z: number) => [tw / 2 + x * PX, td / 2 + z * PX] as const;

  // top: plastic, grip ridges at both ends, a raised rim round the window (cut out: alpha 0), the label recess
  const [tc, tg] = canvas(tw, td);
  plastic(tg, tw, td, 3);
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const x = side < 0 ? 14 + i * 7 : tw - 14 - i * 7;
      tg.fillStyle = "rgba(255,255,255,0.14)";
      tg.fillRect(x, td * 0.18, 2, td * 0.64);
      tg.fillStyle = "rgba(0,0,0,0.5)";
      tg.fillRect(x + 2, td * 0.18, 2, td * 0.64);
    }
  // the two hub openings: a dark bevelled hole, a ring of brown tape, the white hub with its teeth
  for (const sx of [-1, 1]) {
    const [x, y] = toPx(sx * HUBS.x, HUBS.z);
    const R = HUBS.r * PX;
    tg.fillStyle = "rgba(255,255,255,0.16)";
    tg.beginPath();
    tg.arc(x, y, R + 5, 0, Math.PI * 2);
    tg.fill();
    tg.fillStyle = "#08080a";
    tg.beginPath();
    tg.arc(x, y, R + 2, 0, Math.PI * 2);
    tg.fill();
    const pack = tg.createRadialGradient(x, y, R * 0.55, x, y, R);
    pack.addColorStop(0, "#6a4a30");
    pack.addColorStop(1, "#2e2016");
    tg.fillStyle = pack;
    tg.beginPath();
    tg.arc(x, y, R * (sx < 0 ? 0.98 : 0.8), 0, Math.PI * 2);
    tg.fill();
    // the hub sits down in its hole, so the shell shades it: an off-white that darkens toward its rim, and the hole's
    // edge throws a crescent of shadow across one side (painted bright white, it lit up like a lamp in the room)
    const hr = R * 0.55;
    const hub = tg.createRadialGradient(x - hr * 0.2, y - hr * 0.2, hr * 0.1, x, y, hr);
    hub.addColorStop(0, "#bdb8ac");
    hub.addColorStop(0.7, "#9a968b");
    hub.addColorStop(1, "#6c695f");
    tg.fillStyle = hub;
    tg.beginPath();
    tg.arc(x, y, hr, 0, Math.PI * 2);
    tg.fill();
    tg.save();
    tg.beginPath();
    tg.arc(x, y, hr, 0, Math.PI * 2);
    tg.clip();
    tg.fillStyle = "rgba(0,0,0,0.38)";
    tg.beginPath();
    tg.arc(x, y, hr, 0, Math.PI * 2);
    tg.arc(x + hr * 0.28, y + hr * 0.28, hr * 0.95, 0, Math.PI * 2, true);
    tg.fill();
    tg.restore();
    tg.fillStyle = "#26262a";
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      tg.fillRect(x + Math.cos(a) * R * 0.36 - 3, y + Math.sin(a) * R * 0.36 - 3, 6, 6);
    }
    tg.beginPath();
    tg.arc(x, y, R * 0.16, 0, Math.PI * 2);
    tg.fill();
  }
  // the moulded VHS mark between them
  tg.font = `900 ${Math.round(td * 0.17)}px "Arial Black", Arial`;
  tg.textAlign = "center";
  tg.textBaseline = "middle";
  const [vx, vy] = toPx(0, HUBS.z);
  tg.fillStyle = "rgba(0,0,0,0.6)";
  tg.fillText("VHS", vx + 1.5, vy + 1.5);
  tg.fillStyle = "rgba(255,255,255,0.14)";
  tg.fillText("VHS", vx, vy);
  tg.fillStyle = "rgba(255,255,255,0.18)";
  tg.font = `bold ${Math.round(td * 0.09)}px Arial`;
  tg.textAlign = "center";
  tg.fillText("◀ THIS SIDE OUT", tw / 2, td * 0.94);

  // underneath: plastic, five screws, moulded lettering
  const [bc, bgc] = canvas(tw, td);
  plastic(bgc, tw, td, 5);
  for (const [sx, sz] of [[-0.08, -0.04], [0.08, -0.04], [-0.08, 0.04], [0.08, 0.04], [0, 0.04]]) {
    const [x, y] = toPx(sx, sz);
    bgc.fillStyle = "#050506";
    bgc.beginPath();
    bgc.arc(x, y, 7, 0, Math.PI * 2);
    bgc.fill();
    bgc.strokeStyle = "rgba(255,255,255,0.15)";
    bgc.lineWidth = 1.5;
    bgc.beginPath();
    bgc.moveTo(x - 4, y);
    bgc.lineTo(x + 4, y);
    bgc.moveTo(x, y - 4);
    bgc.lineTo(x, y + 4);
    bgc.stroke();
  }
  bgc.fillStyle = "rgba(255,255,255,0.12)";
  bgc.font = `bold ${Math.round(td * 0.1)}px Arial`;
  bgc.textAlign = "center";
  bgc.fillText("VHS  ·  T-120  ·  E-180", tw / 2, td * 0.55);

  // the tape door along the front edge: a slightly glossier flap with ribs and the VHS mark
  const [dc, dg] = canvas(tw, tt);
  plastic(dg, tw, tt, 7, "#1b1b20");
  dg.fillStyle = "rgba(0,0,0,0.6)";
  dg.fillRect(0, tt * 0.12, tw, 2);
  for (let x = 30; x < tw - 30; x += 10) {
    dg.fillStyle = "rgba(255,255,255,0.05)";
    dg.fillRect(x, tt * 0.3, 3, tt * 0.5);
  }
  dg.fillStyle = "rgba(255,255,255,0.3)";
  dg.font = `900 ${Math.round(tt * 0.42)}px Arial Black, Arial`;
  dg.textAlign = "center";
  dg.textBaseline = "middle";
  dg.fillText("VHS", tw / 2, tt * 0.58);

  // the spine: plastic with the label recess (the label sits in it) and the write-protect tab at one end
  const [sc, sg] = canvas(tw, tt);
  plastic(sg, tw, tt, 9);
  sg.fillStyle = "rgba(0,0,0,0.6)";
  sg.fillRect(tw * 0.08, tt * 0.12, tw * 0.84, tt * 0.76);
  sg.fillStyle = "#050506";
  sg.fillRect(tw - 22, tt * 0.3, 12, tt * 0.4);

  // the ends: plastic with a seam
  const [ec, eg] = canvas(td, tt);
  plastic(eg, td, tt, 11);
  eg.fillStyle = "rgba(0,0,0,0.7)";
  eg.fillRect(0, tt / 2 - 1, td, 2);

  shared = { top: texFrom(tc), bottom: texFrom(bc), door: texFrom(dc), spine: texFrom(sc), end: texFrom(ec) };
  return shared;
}

const skin = (map: THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, ...extra });

/** a cassette, centred on the origin: long side along x, the spine (with its label) facing +z, the top facing +y */
export function buildCassette(labelMat: THREE.Material, labelOn: "spine" | "top" = "spine"): THREE.Group {
  const tx = textures();
  const g = new THREE.Group();
  // the labels sit on top of everything else on the shell
  Object.assign(labelMat, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 });
  const shell = new THREE.MeshLambertMaterial({ color: 0x1c1c22 });
  const gap = 0.0005;
  // two shell halves, a hairline apart: the seam
  for (const sy of [-1, 1]) {
    const half = new THREE.Mesh(new RoundedBoxGeometry(L, T / 2 - gap, D, 2, 0.0018), shell);
    half.position.y = sy * (T / 4 + gap / 2);
    g.add(half);
  }
  const face = (w: number, h: number, mat: THREE.Material, pos: THREE.Vector3, rot: THREE.Euler) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.copy(pos);
    m.rotation.copy(rot);
    g.add(m);
    return m;
  };
  const e = 0.0004;
  // top and bottom
  face(L - 0.003, D - 0.003, skin(tx.top), new THREE.Vector3(0, T / 2 + e, 0), new THREE.Euler(-Math.PI / 2, 0, 0));
  face(L - 0.003, D - 0.003, skin(tx.bottom), new THREE.Vector3(0, -T / 2 - e, 0), new THREE.Euler(Math.PI / 2, 0, 0));
  // the spine with its label, the door on the front edge, the two ends
  face(L - 0.003, T - 0.002, skin(tx.spine), new THREE.Vector3(0, 0, D / 2 + e), new THREE.Euler(0, 0, 0));
  // its one label: on the spine, or on top along the spine edge (where it shows when the tapes are stacked like stairs)
  if (labelOn === "spine") face(L * 0.8, T * 0.7, labelMat, new THREE.Vector3(0, 0, D / 2 + e * 2.5), new THREE.Euler(0, 0, 0));
  else face(L * 0.8, 0.026, labelMat, new THREE.Vector3(0, T / 2 + e * 2.5, D / 2 - 0.017), new THREE.Euler(-Math.PI / 2, 0, 0));
  face(L - 0.003, T - 0.002, skin(tx.door), new THREE.Vector3(0, 0, -D / 2 - e), new THREE.Euler(0, Math.PI, 0));
  face(D - 0.003, T - 0.002, skin(tx.end), new THREE.Vector3(L / 2 + e, 0, 0), new THREE.Euler(0, Math.PI / 2, 0));
  face(D - 0.003, T - 0.002, skin(tx.end), new THREE.Vector3(-L / 2 - e, 0, 0), new THREE.Euler(0, -Math.PI / 2, 0));
  return g;
}
