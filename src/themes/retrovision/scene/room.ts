// The bedroom: floor, rug, posters, nightstand with a lamp and an alarm clock, the media cabinet and the TV/VCR combo.
// Walls, window, curtains, moonlight and the bed are in shell.ts; the lived-in clutter is in clutter.ts.
// Units are metres; the back wall is at z = -2, the floor at y = 0, the TV faces +z.
import * as THREE from "three";
import { addDetail, Detail } from "./clutter";
import { buildN64 } from "./n64";
import { buildBed, buildShell, Shell } from "./shell";
import { canvas, drawClock, planks, poster, rug, texFrom } from "./tex";

export const ROOM = { w: 4.4, d: 4.6, h: 2.6, back: -2.0 };
/** the TV glass: centre, size (the picture area) */
export const SCREEN = { center: new THREE.Vector3(0, 0.995, -1.5), w: 0.56, h: 0.42, bulge: 0.018 };
/** the TV/VCR combo's cassette slot, in the bezel under the picture (world); the cassette slides in along -z */
export const SLOT = { pos: new THREE.Vector3(-0.13, 0.665, -1.466), w: 0.2, h: 0.032 };

/** where tapes are stacked: x, floor y, z of the tape's centre, how many fit, rough yaw jitter */
export interface StackSpot { name: string; x: number; y: number; z: number; max: number; jitter: number }
export const STACKS: StackSpot[] = [
  { name: "floor-left", x: -0.79, y: 0, z: -1.52, max: 12, jitter: 0.06 },
  /** bare cassettes, one for each part of Steam (Store, Settings…), all labelled in black marker */
  { name: "system", x: -0.56, y: 0.565, z: -1.5, max: 9, jitter: 0.02 },
  { name: "shelf-left", x: -0.33, y: 0.29, z: -1.53, max: 7, jitter: 0.025 },
  { name: "base-left", x: -0.33, y: 0.045, z: -1.53, max: 7, jitter: 0.025 },
  { name: "shelf-right", x: 0.33, y: 0.29, z: -1.53, max: 7, jitter: 0.025 },
  { name: "base-right", x: 0.33, y: 0.045, z: -1.53, max: 7, jitter: 0.025 },
  { name: "top-right", x: 0.51, y: 0.565, z: -1.62, max: 5, jitter: 0.04 },
  { name: "floor-right", x: 0.79, y: 0, z: -1.52, max: 12, jitter: 0.06 },
  /** the Half-Life 3 tape, lying on its own in front of the cabinet */
  { name: "floor-hl3", x: -0.42, y: 0.008, z: -1.24, max: 1, jitter: 0.9 },
];
/** which spots fill first (nearest the VCR first) */
export const FILL_ORDER = ["shelf-left", "shelf-right", "base-left", "base-right", "top-right", "floor-right", "floor-left"];

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

function box(w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function roundRect(s: THREE.Shape | THREE.Path, w: number, h: number, r: number, cx = 0, cy = 0) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
}

// ───────────── the CRT's glass: curved, with scanlines, flicker and static in a shader ─────────────
const SCREEN_VS = `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SCREEN_FS = `
uniform sampler2D map; uniform float time; uniform float crt; uniform float power; uniform float noise; uniform float dim; uniform float vhs;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*7.0) * 43758.5453); }
void main(){
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  if (crt > 0.5) { c *= 1.0 + dot(c,c) * 0.16; uv = c + 0.5; }
  // turning on/off: the picture squeezes to a line, then a dot
  float sy = mix(0.004, 1.0, smoothstep(0.0, 0.55, power));
  float sx = mix(0.02, 1.0, smoothstep(0.0, 0.25, power));
  vec2 q = (uv - 0.5) / vec2(sx, sy) + 0.5;
  // Match the rounded tube opening and feather its edge over a screen pixel.
  vec2 rounded = abs(q - .5) - vec2(.45);
  float edge = length(max(rounded, 0.0)) + min(max(rounded.x, rounded.y), 0.0) - .05;
  float aa = max(fwidth(edge), .003);
  float aperture = 1.0 - smoothstep(-aa, 0.0, edge);
  float scanDetail = 1.0 - smoothstep(.001, .004, fwidth(q.y));
  float maskDetail = 1.0 - smoothstep(.0009, .0025, fwidth(q.x));
  vec3 col = vec3(0.0);
  if (aperture > 0.0) {
    // Overscan drops the outermost captured pixels before the CRT taps sample them.
    vec2 tq = crt > .5 ? mix(vec2(.009), vec2(.991), q) : q;
    if (crt > 0.5) tq.x += sin(q.y * 180.0 + time * 3.0) * 0.0006 + (h(vec2(floor(q.y*120.0), 1.0)) - 0.5) * 0.0012 * noise;
    col = texture2D(map, tq).rgb;
    if (crt > 0.5) {
      col.r = texture2D(map, tq + vec2(0.0012, 0.0)).r;
      col.b = texture2D(map, tq - vec2(0.0012, 0.0)).b;
      // phosphor bloom: bright parts of the picture bleed softly into their neighbours
      vec3 bl = texture2D(map, tq + vec2(0.004, 0.0)).rgb + texture2D(map, tq - vec2(0.004, 0.0)).rgb
              + texture2D(map, tq + vec2(0.0, 0.005)).rgb + texture2D(map, tq - vec2(0.0, 0.005)).rgb;
      col += smoothstep(0.45, 1.0, bl * 0.25) * 0.22;
      // a touch of desaturation: broadcast and tape colour never quite reached full saturation
      col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 0.9);
      float sl = 0.82 + 0.18 * sin(q.y * 480.0 * 3.14159);
      col *= mix(.82, sl, scanDetail);
      // the shadow mask: a fine triad of red, green and blue stripes (only noticeable up close)
      float tri = mod(floor(q.x * 640.0 * 1.5), 3.0);
      col *= mix(vec3(1.0), vec3(tri < 0.5 ? 1.0 : 0.82, tri > 0.5 && tri < 1.5 ? 1.0 : 0.82, tri > 1.5 ? 1.0 : 0.82), 0.6 * maskDetail);
      col *= 1.1;
      // tape playback: a soft band of signal loss rolls slowly up the picture
      float band = fract(q.y * 0.9 - time * 0.07);
      col *= 1.0 - vhs * 0.16 * smoothstep(0.0, 0.05, band) * smoothstep(0.12, 0.05, band);
      col += vhs * 0.04 * smoothstep(0.02, 0.0, abs(band - 0.06)) * h(vec2(floor(q.y * 240.0), 3.0));
      col *= 0.96 + 0.04 * sin(time * 50.0);
    }
    float n = h(floor(q * vec2(320.0, 240.0)));
    col = mix(col, vec3(n * n), noise);
    if (power < 0.999) col += vec3(1.0 - smoothstep(0.0, 1.0, power)) * 0.8;
    col *= aperture;
  }
  if (crt > 0.5) {
    float v = smoothstep(0.75, 0.25, length(c * vec2(1.0, 1.15)));
    col *= mix(0.55, 1.0, v);
  }
  // the glass itself: a faint grey even when dark, and a soft reflection
  col += vec3(0.002, 0.0022, 0.003) + vec3(0.025) * smoothstep(0.3, 0.0, length(vUv - vec2(0.26, 0.8)));
  gl_FragColor = vec4(col * dim, 1.0);
  #include <colorspace_fragment>
}`;

export interface Drawer { group: THREE.Group; z: number; open: number; want: number; depth: number }

export interface Room {
  n64: ReturnType<typeof buildN64>;
  group: THREE.Group;
  /** the bed (click it to lie down), and the ceiling fan over it (its blades turn) */
  bed: THREE.Group;
  fan: THREE.Group;
  /** the wall switch for the ceiling light (its rocker tips when flicked), and that light */
  wallSwitch: { group: THREE.Group; rocker: THREE.Mesh };
  ceilingLight: THREE.PointLight;
  screenMesh: THREE.Mesh;
  screenMat: THREE.ShaderMaterial;
  tvLight: THREE.SpotLight;
  tvSpill: THREE.SpotLight;
  lampLight: THREE.PointLight;
  vcrDoor: THREE.Object3D;
  vcrLed: THREE.MeshBasicMaterial;
  recLed: THREE.MeshBasicMaterial;
  vcrDisplay: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; t: THREE.Texture };
  clock: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; t: THREE.Texture; last: string };
  tvLed: THREE.MeshBasicMaterial;
  detail: Detail;
  shell: Shell;
  lamp: { group: THREE.Group; bulb: THREE.MeshBasicMaterial; light: THREE.PointLight; level: number };
  /** the room's fill light: dims to theater mode when the lamp is off */
  fill: { ambient: THREE.AmbientLight; hemi: THREE.HemisphereLight };
  /** the nightstand's drawers (click one to open or shut it) */
  drawers: Drawer[];
  /** the three wall posters (their art comes from your library, see posters.ts) */
  posters: THREE.Mesh[];
  /** the screen's glow in a dark room: a halo round the glass and a pool of light in front of the TV */
  dark: { halo: THREE.Mesh; pool: THREE.Mesh; standPool: THREE.Mesh };
}

export function buildRoom(screenTex: THREE.Texture): Room {
  const group = new THREE.Group();
  const { w, d, h, back } = ROOM;
  const front = back + d;

  // ── shell
  const floorT = texFrom(planks("#5e3f2b", 8), [3, 3]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam({ map: floorT }));
  floor.userData.noSnap = true; // big flat surfaces don't snap: their corners can be behind the camera
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, back + d / 2);
  floor.receiveShadow = true;
  group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam({ color: 0x241d3c }));
  ceil.userData.noSnap = true;
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, h, back + d / 2);
  group.add(ceil);
  const shellParts = buildShell(group, ROOM);
  void front;

  const r = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.6), lam({ map: rug(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  r.userData.noSnap = true;
  r.rotation.x = -Math.PI / 2;
  r.position.set(0, 0.006, -0.55);
  r.receiveShadow = true;
  group.add(r);
  const n64 = buildN64();
  n64.group.visible = false;
  n64.group.position.set(0.29, r.position.y, -1.00);
  n64.group.rotation.y = -0.16;
  group.add(n64.group);

  // ── posters
  const pmat = (k: number) => lam({ map: poster(k), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const p0 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), pmat(0));
  p0.position.set(-1.05, 1.55, back + 0.006);
  p0.rotation.z = 0.015;
  group.add(p0);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.56), pmat(1));
  p1.position.set(-0.45, 1.68, back + 0.006);
  p1.rotation.z = -0.02;
  group.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.84), pmat(2));
  p2.position.set(-w / 2 + 0.006, 1.5, -1.0);
  p2.rotation.y = Math.PI / 2;
  group.add(p2);

  // ── bed (right), and over it the ceiling fan
  const bed = buildBed(group, back);
  const fan = buildFan(group, ROOM.h);

  // ── the light switch on the left wall, by the nightstand corner, and the ceiling light it works (somewhere overhead,
  // out of sight: it just fills the room); dark until switched on
  const wallSwitch = { group: new THREE.Group(), rocker: null as unknown as THREE.Mesh };
  const sw = wallSwitch.group;
  sw.position.set(-ROOM.w / 2 + 0.004, 1.12, -1.52);
  sw.rotation.y = Math.PI / 2;
  group.add(sw);
  const plateMat = lam({ color: 0xe6e0d0 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.115, 0.008), plateMat);
  plate.position.z = 0.004;
  sw.add(plate);
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.012), lam({ color: 0xf2eee2 }));
  rocker.position.z = 0.01;
  rocker.rotation.x = 0.22; // off: the top pressed in
  sw.add(rocker);
  wallSwitch.rocker = rocker;
  for (const sy of [-1, 1]) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 8), lam({ color: 0x9a968a }));
    screw.rotation.x = Math.PI / 2;
    screw.position.set(0, sy * 0.045, 0.009);
    sw.add(screw);
  }
  const ceilingLight = new THREE.PointLight(0xfff0d8, 0, 7.5, 1.1);
  ceilingLight.position.set(0.2, ROOM.h - 0.15, -0.5);
  group.add(ceilingLight);

  // ── nightstand (left) with lamp and clock
  // a real cabinet (top, sides, back, plinth and the runners between the drawers) with three drawers that open
  const wood = lam({ map: texFrom(planks("#5a3a26", 1, 256, 256)) });
  const inner = lam({ color: 0x3a2616 });
  const NSX = -1.24, NSZ = -1.74, NW = 0.46, ND = 0.44, T = 0.018;
  const nsFront = NSZ + ND / 2;
  // Keep all cabinet joints on the same continuous projection. A snapped
  // drawer edge can expose the brightly lit shelf behind it as the camera pans.
  const cabinet = new THREE.Group();
  cabinet.userData.noSnap = true;
  group.add(cabinet);
  const opening = NW - 2 * T;
  const recess = new THREE.MeshBasicMaterial({ color: 0x110b10 });
  box(NW + 0.008, 0.02, ND + 0.008, wood, NSX, 0.57, NSZ, cabinet); // top (the lamp, the clock and the pens stand on it)
  box(T, 0.56, ND, wood, NSX - NW / 2 + T / 2, 0.28, NSZ, cabinet);
  // The TV stand shields the right face from the window. Bake the falloff into
  // that face only, so the front stile and the drawer reveals still line up.
  const shadedWood = wood.clone();
  shadedWood.vertexColors = true;
  const side = box(T, 0.56, ND, shadedWood, NSX + NW / 2 - T / 2, 0.28, NSZ, cabinet);
  const { position, normal } = side.geometry.attributes;
  const shadeColors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / 0.56 + 0.5;
    const depth = position.getZ(i) / ND + 0.5;
    const light = normal.getX(i) > 0 ? 0.18 + 0.32 * height + 0.16 * depth : 1;
    shadeColors.setXYZ(i, light, light, light);
  }
  side.geometry.setAttribute("color", shadeColors);
  box(opening, 0.56, T, wood, NSX, 0.28, NSZ - ND / 2 + T / 2, cabinet);
  box(opening, 0.04, ND - T, wood, NSX, 0.02, NSZ + T / 2, cabinet); // plinth
  for (const y of [0.205, 0.39]) box(opening, 0.014, ND - T, wood, NSX, y, NSZ + T / 2, cabinet);
  // the dark inside of the carcass (seen past an open drawer)
  box(NW - 2 * T - 0.002, 0.52, 0.004, inner, NSX, 0.3, NSZ - ND / 2 + T + 0.003, cabinet);
  const knob = lam({ color: 0xc9a46a });
  const drawers: Drawer[] = [];
  for (const [y0, y1] of [[0.04, 0.198], [0.212, 0.383], [0.397, 0.56]]) {
    const h = y1 - y0, wIn = NW - 2 * T - 0.006, dIn = ND - T - 0.03;
    const g = new THREE.Group();
    g.position.set(NSX, y0, nsFront);
    // the front (flush with the cabinet), a knob, and the box behind it: sides, back and bottom, empty for now
    // Recessed reveals stay dark even though the desk lamp has no shadow map.
    box(opening, h, T, recess, 0, h / 2, -T / 2, g);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(wIn + 0.002, h - 0.006), wood);
    front.position.set(0, h / 2, 0.0005);
    g.add(front);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.022, 14), knob);
    k.rotation.x = Math.PI / 2;
    k.position.set(0, h / 2, 0.011);
    g.add(k);
    const sideH = h - 0.035;
    for (const sx of [-1, 1]) box(0.01, sideH, dIn, inner, sx * (wIn / 2 - 0.005), 0.008 + sideH / 2, -0.018 - dIn / 2, g);
    box(wIn, sideH, 0.01, inner, 0, 0.008 + sideH / 2, -0.018 - dIn + 0.005, g);
    box(wIn, 0.008, dIn, inner, 0, 0.004, -0.018 - dIn / 2, g);
    g.traverse((o) => ((o as THREE.Mesh).receiveShadow = true));
    cabinet.add(g);
    drawers.push({ group: g, z: nsFront, open: 0, want: 0, depth: dIn * 0.62 });
  }
  // lamp
  const lampGrp = new THREE.Group();
  lampGrp.position.set(-1.36, 0.58, -1.82);
  group.add(lampGrp);
  const metal = lam({ color: 0x2c2c34 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.025, 20), metal);
  base.position.y = 0.012;
  lampGrp.add(base);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8), metal);
  arm1.position.set(0.04, 0.17, 0);
  arm1.rotation.z = -0.25;
  lampGrp.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8), metal);
  arm2.position.set(0.16, 0.36, 0.03);
  arm2.rotation.z = -1.1;
  lampGrp.add(arm2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.13, 24, 1, true), lam({ color: 0x2f2f3a, side: THREE.DoubleSide }));
  shade.position.set(0.27, 0.38, 0.04);
  shade.rotation.z = 0.7;
  lampGrp.add(shade);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), bulbMat);
  bulb.position.set(0.29, 0.34, 0.04);
  lampGrp.add(bulb);
  const lampLight = new THREE.PointLight(0xffb45a, 2.6, 4.5, 1.4);
  lampLight.position.set(-1.07, 0.88, -1.76);
  group.add(lampLight);
  // clock
  const [cc, cg] = canvas(160, 64);
  const ct = texFrom(cc);
  const clockBody = box(0.2, 0.09, 0.08, lam({ color: 0x1d1d24 }), -1.12, 0.625, -1.8, group);
  clockBody.rotation.y = 0.25;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.065), new THREE.MeshBasicMaterial({ map: ct }));
  face.position.set(0, 0, 0.041);
  clockBody.add(face);

  // ── TV stand: a media cabinet, a divider down the middle, open shelves and an open base full of tapes
  const standWood = lam({ map: texFrom(planks("#4f3424", 3, 256, 256)) });
  const standDark = lam({ color: 0x2a1a10 });
  // the cabinet stands 8 cm further out than the TV's footprint, so there's a ledge in front of the screen
  const SX = 0, SZ = -1.64, SW = 1.3, SD = 0.48;
  box(SW + 0.04, 0.035, SD + 0.03, standWood, SX, 0.5475, SZ + 0.005, group); // top, a little proud of the sides
  box(SW - 0.07, 0.02, SD, standWood, SX, 0.28, SZ, group); // shelf
  box(SW - 0.07, 0.03, SD, standWood, SX, 0.03, SZ, group); // base
  box(0.035, 0.56, SD, standWood, SX - SW / 2 + 0.0175, 0.28, SZ, group);
  box(0.035, 0.56, SD, standWood, SX + SW / 2 - 0.0175, 0.28, SZ, group);
  box(0.03, 0.5, SD - 0.01, standWood, 0, 0.29, SZ, group); // centre divider
  box(SW - 0.07, 0.56, 0.01, standDark, SX, 0.28, SZ - SD / 2 + 0.005, group); // back panel
  box(SW - 0.07, 0.035, 0.02, standDark, SX, 0.0175, SZ + SD / 2 - 0.02, group); // kick board
  for (const x of [-0.6, 0.6]) box(0.05, 0.02, 0.05, metal, x, 0.006, SZ + 0.18, group);
  // a strip of shadow under each shelf's front edge
  for (const y of [0.268, 0.528]) box(SW - 0.07, 0.006, 0.006, lam({ color: 0x140c06 }), SX, y, SZ + SD / 2 - 0.004, group);

  // ── TV/VCR combo on top: the picture tube above, the tape deck built into the bottom of the bezel
  const tv = new THREE.Group();
  tv.userData.noSnap = true;
  group.add(tv);
  const shell = lam({ color: 0x2a2a30 });
  const shellDark = lam({ color: 0x1b1b20 });
  const TVY = 0.92, TVH = 0.72;
  // Keep the cabinet face behind the rim of the curved glass.
  box(0.74, TVH, 0.28, shell, 0, TVY, -1.655, tv);
  box(0.54, 0.5, 0.18, shellDark, 0, TVY + 0.03, -1.86, tv);
  for (let i = 0; i < 9; i++) box(0.4, 0.008, 0.01, lam({ color: 0x111115 }), 0, TVY - 0.13 + i * 0.03, -1.952, tv);
  // bezel: the picture window and, below it, the cassette slot, both cut out of one moulding
  const outer = new THREE.Shape();
  roundRect(outer, 0.76, TVH + 0.02, 0.04);
  const hole = new THREE.Path();
  roundRect(hole, 0.6, 0.45, 0.035, 0, SCREEN.center.y - TVY);
  outer.holes.push(hole);
  const slotHole = new THREE.Path();
  roundRect(slotHole, SLOT.w + 0.012, SLOT.h + 0.01, 0.004, SLOT.pos.x, SLOT.pos.y - TVY);
  outer.holes.push(slotHole);
  const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 }), shell);
  bezel.position.set(0, TVY, -1.51);
  tv.add(bezel);
  const surround = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.47), lam({ color: 0x08080a }));
  surround.position.set(0, SCREEN.center.y, -1.505);
  tv.add(surround);
  // the glass: a gently bulging plane
  const sg = new THREE.PlaneGeometry(SCREEN.w, SCREEN.h, 24, 18);
  const pos = sg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (SCREEN.w / 2);
    const y = pos.getY(i) / (SCREEN.h / 2);
    pos.setZ(i, SCREEN.bulge * (1 - 0.5 * (x * x + y * y)));
  }
  sg.computeVertexNormals();
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: screenTex }, time: { value: 0 }, crt: { value: 1 }, power: { value: 1 }, noise: { value: 0 }, dim: { value: 1 }, vhs: { value: 0 } },
    vertexShader: SCREEN_VS,
    fragmentShader: SCREEN_FS,
    extensions: { derivatives: true },
  });
  const screenMesh = new THREE.Mesh(sg, screenMat);
  screenMesh.position.copy(SCREEN.center);
  screenMesh.position.z -= 0.004;
  tv.add(screenMesh);

  // the deck panel: printing around the slot, the counter, transport buttons, LEDs
  const FZ = -1.4655; // the bezel's front face
  const [pc, pg] = canvas(760, 200);
  pg.clearRect(0, 0, 760, 200);
  pg.fillStyle = "#8e8ea0";
  pg.font = "bold 26px Georgia";
  pg.textAlign = "center";
  pg.textBaseline = "middle";
  pg.fillText("R E T R O V I S I O N", 380, 30);
  pg.font = "bold 15px Arial";
  pg.fillStyle = "#6e6e80";
  pg.fillText("COLOR TV / VIDEO CASSETTE RECORDER", 380, 60);
  // a fine line framing the deck section
  pg.strokeStyle = "rgba(160,160,180,0.35)";
  pg.lineWidth = 2;
  pg.strokeRect(20, 78, 720, 110);
  // the VHS mark left of the slot and the button legends under the buttons
  pg.fillStyle = "#b8b8c8";
  pg.fillRect(34, 112, 70, 30);
  pg.fillStyle = "#1b1b20";
  pg.font = "900 22px Arial Black, Arial";
  pg.fillText("VHS", 69, 128);
  pg.fillStyle = "#77778a";
  pg.font = "bold 13px Arial";
  ["REW", "PLAY", "FF", "STOP", "EJECT"].forEach((t, i) => pg.fillText(t, 470 + i * 52, 176));
  pg.fillText("HQ · HI-FI", 69, 160);
  // the REC light's legend (the light sits just above it)
  pg.fillStyle = "#a05a5a";
  pg.font = "bold 11px Arial";
  pg.fillText("● REC", 625, 116);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), new THREE.MeshBasicMaterial({ map: texFrom(pc), transparent: true, color: 0x9a9aaa }));
  panel.position.set(0, TVY - TVH / 2 + 0.11, FZ + 0.0008);
  tv.add(panel);
  // transport buttons (a little raised)
  for (let i = 0; i < 5; i++) {
    const b = box(0.036, 0.016, 0.008, shellDark, -0.38 + (470 + i * 52) / 760 * 0.76, TVY - TVH / 2 + 0.11 - 0.2 / 2 + (200 - 150) / 200 * 0.2, FZ + 0.003, tv);
    b.castShadow = false;
  }
  // the counter display (blue fluorescent digits), redrawn by the world
  const [dc, dgx] = canvas(200, 48);
  const dt = texFrom(dc);
  // the digits sit clearly in front of their dark frame (they used to fight it for the same depth)
  const decal = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.026), new THREE.MeshBasicMaterial({ map: dt, ...decal }));
  disp.position.set(0.12, SLOT.pos.y + 0.002, FZ + 0.0045);
  tv.add(disp);
  const dispFrame = box(0.12, 0.034, 0.004, lam({ color: 0x0c0c10 }), 0.12, SLOT.pos.y + 0.002, FZ, tv);
  void dispFrame;
  // PLAY LED and the power LED
  const vcrLed = new THREE.MeshBasicMaterial({ color: 0x331010, ...decal });
  const vled = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 10), vcrLed);
  vled.position.set(0.2, SLOT.pos.y + 0.004, FZ + 0.0045);
  tv.add(vled);
  // REC: blinks red while Steam downloads a game (the world drives it)
  const recLed = new THREE.MeshBasicMaterial({ color: 0x2a0c0c, ...decal });
  const rled = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 10), recLed);
  rled.position.set(0.245, SLOT.pos.y + 0.004, FZ + 0.0045);
  tv.add(rled);
  const tvLed = new THREE.MeshBasicMaterial({ color: 0xff3020, ...decal });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.005, 10), tvLed);
  led.position.set(0.32, SLOT.pos.y + 0.004, FZ + 0.0045);
  tv.add(led);
  // the slot: a dark mouth behind the opening, and a spring-loaded door hinged at its top edge
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(SLOT.w + 0.012, SLOT.h + 0.01), new THREE.MeshBasicMaterial({ color: 0x040405 }));
  mouth.position.set(SLOT.pos.x, SLOT.pos.y, -1.5);
  tv.add(mouth);
  const hinge = new THREE.Group();
  hinge.position.set(SLOT.pos.x, SLOT.pos.y + SLOT.h / 2 + 0.002, FZ - 0.006);
  tv.add(hinge);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(SLOT.w + 0.004, SLOT.h + 0.004), lam({ color: 0x202026, side: THREE.DoubleSide }));
  door.position.y = -(SLOT.h + 0.004) / 2;
  hinge.add(door);
  // speaker grilles on the sides
  for (const sx of [-1, 1]) for (let i = 0; i < 11; i++) box(0.004, 0.005, 0.2, lam({ color: 0x151518 }), sx * 0.371, TVY - 0.2 + i * 0.03, -1.64, tv);
  // aerial cable and power lead down the back
  const cable = (x: number, col: number) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.8, -1.95), new THREE.Vector3(x + 0.02, 0.56, -1.97), new THREE.Vector3(x - 0.05, 0.2, -1.98), new THREE.Vector3(x - 0.2, 0.01, -1.97)]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.005, 6), lam({ color: col })));
  };
  cable(0.12, 0x1a1a1e);
  cable(0.16, 0xd8d8e0);

  const detail = addDetail(group, w);

  // ── lights (the moon comes in through the window, from shell.ts)
  const ambient = new THREE.AmbientLight(0x4a3f82, 0.75);
  const hemi = new THREE.HemisphereLight(0x6a5aa8, 0x20140c, 0.55);
  group.add(ambient, hemi);
  // the screen's glow, for when the lamp is off: a soft halo just in front of the glass, and pools of its light on the
  // floor and the cabinet top (additive; their colour follows the picture)
  const softTex = (() => {
    const [c, g] = canvas(256, 256);
    const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(0.35, "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return texFrom(c);
  })();
  const darkMat = () => new THREE.MeshBasicMaterial({ map: softTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), darkMat());
  halo.position.set(0, SCREEN.center.y, -1.43);
  halo.visible = false;
  group.add(halo);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), darkMat());
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.012, -0.7);
  pool.visible = false;
  group.add(pool);
  const standPool = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), darkMat());
  standPool.rotation.x = -Math.PI / 2;
  standPool.position.set(0, 0.567, -1.45);
  standPool.visible = false;
  group.add(standPool);
  for (const m of [halo, pool, standPool]) m.userData.noSnap = true;
  // a screen only throws its light forward: a wide, soft cone from the glass into the room (the wall behind stays dark)
  const tvLight = new THREE.SpotLight(0x6b7bff, 1.2, 4.2, 1.2, 1, 1.5);
  tvLight.position.set(0, SCREEN.center.y, -1.4);
  tvLight.target.position.set(0, 0.45, 0.6);
  group.add(tvLight, tvLight.target);
  // and its spill straight down: the glass lights the ledge in front of it, the cabinet's lip and the tapes below
  const tvSpill = new THREE.SpotLight(0x6b7bff, 0, 1.4, 0.95, 1, 2);
  tvSpill.position.set(0, SCREEN.center.y - SCREEN.h / 2 + 0.02, -1.36);
  tvSpill.target.position.set(0, 0.0, -1.0);
  group.add(tvSpill, tvSpill.target);

  return {
    group, n64, screenMesh, screenMat, tvLight, tvSpill, lampLight, vcrDoor: hinge, vcrLed,
    recLed,
    bed,
    fan,
    wallSwitch,
    ceilingLight,
    vcrDisplay: { c: dc, g: dgx, t: dt }, clock: { c: cc, g: cg, t: ct, last: "" }, tvLed, detail, shell: shellParts,
    lamp: { group: lampGrp, bulb: bulbMat, light: lampLight, level: 1 },
    fill: { ambient, hemi },
    posters: [p0, p1, p2],
    drawers,
    dark: { halo, pool, standPool },
  };
}

export function tickClock(room: Room, now: Date, h24: boolean) {
  const key = `${now.getHours()}:${now.getMinutes()}`;
  if (room.clock.last === key) return;
  room.clock.last = key;
  drawClock(room.clock.g, room.clock.c.width, room.clock.c.height, now, h24);
  room.clock.t.needsUpdate = true;
}

/** the VCR's fluorescent display */
export function drawVcr(room: Room, text: string, playing: boolean, rec = false) {
  const { g, c, t } = room.vcrDisplay;
  g.fillStyle = "#06090c";
  g.fillRect(0, 0, c.width, c.height);
  g.font = 'bold 30px "Courier New", monospace';
  g.textBaseline = "middle";
  g.fillStyle = "rgba(90,220,255,0.12)";
  g.fillText("88:88:88", 8, 26);
  g.shadowColor = "#5adcff";
  g.shadowBlur = 8;
  g.fillStyle = "#7fe6ff";
  g.fillText(text, 8, 26);
  g.shadowBlur = 0;
  if (playing) {
    g.beginPath();
    g.moveTo(180, 14);
    g.lineTo(194, 24);
    g.lineTo(180, 34);
    g.fill();
  } else if (rec) {
    // recording: a red dot where the play arrow goes
    g.fillStyle = "#ff3a2a";
    g.shadowColor = "#ff3a2a";
    g.shadowBlur = 6;
    g.beginPath();
    g.arc(187, 24, 6, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  }
  t.needsUpdate = true;
  room.vcrLed.color.setHex(playing ? 0x40ff70 : 0x331010);
}

/**
 * A ceiling fan over the bed: a canopy flush to the ceiling, a short downrod, the motor housing, five wooden blades on
 * brass irons and a frosted bowl light under it. Hung high, so the usual views don't see it: you see it lying on the
 * bed, looking up. Returns the part that turns (the world spins it).
 */
function buildFan(group: THREE.Group, ceiling: number) {
  const fan = new THREE.Group();
  fan.position.set(1.5, ceiling, 0.25); // over the foot of the bed (its blade tips clear the right-hand wall)
  group.add(fan);
  const brass = lam({ color: 0x9a7a44, emissive: 0x140e06 });
  const white = lam({ color: 0xd8d4cc });
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.05, 20), white);
  canopy.position.y = -0.025;
  fan.add(canopy);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10), brass);
  rod.position.y = -0.1;
  fan.add(rod);
  const spin = new THREE.Group();
  spin.position.y = -0.2;
  fan.add(spin);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.08, 28), white);
  spin.add(motor);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.006, 6, 32), brass);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = -0.03;
  spin.add(trim);
  const wood = lam({ map: texFrom(planks("#6a4630", 2, 128, 128)) });
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 5) * Math.PI * 2;
    spin.add(arm);
    const iron = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.03), brass);
    iron.position.set(0.14, -0.035, 0);
    arm.add(iron);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.008, 0.11), wood);
    blade.position.set(0.38, -0.04, 0);
    blade.rotation.x = 0.16; // pitched, to push the air
    arm.add(blade);
  }
  // the light under it: a frosted bowl, faintly lit
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: 0xf2ead8, emissive: 0x3a3226 }));
  bowl.position.y = -0.05;
  spin.add(bowl);
  fan.userData.spin = spin;
  return fan;
}
