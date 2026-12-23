// The 3D layer: the game cards and the glossy hangar floor that mirrors them. Everything is laid out in the reference
// image's own space (1672x941): the camera is set so that the floor meets the painted wall where the reference shows it
// and the cards land on the reference's card slots. Slot 0 is the big card, 1-3 the small ones receding to the right,
// -1 and 4 are just off screen (behind the menu panel / past the right edge) for cards arriving and leaving.
// Deck budget: one shared renderer, pixel ratio 1, 30 fps by default, reflection target at half resolution, rendering
// stops while the page is hidden.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SlabRack, SlabSpec } from "./Slabs";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Game } from "../host";
import { MENU, drawIcon } from "./menu";
import { Flyby } from "./Flyby";

export const DESIGN_W = 1672;
export const DESIGN_H = 941;

interface Props {
  plate: string;
  games: Game[];
  sel: number;
  /** cards have focus (the big card glows) */
  active: boolean;
  launching: boolean;
  preview?: boolean;
  previewSlab?: string;
  playSelected?: boolean;
  onPlay?:()=>void;
  onPlayFocus?:()=>void;
  reflections: boolean;
  fps: number;
  /** canvas height in design pixels (the floor continues below the painted plate on 16:10 screens) */
  height: number;
  /** device pixels per design pixel */
  scale: number;
  onPick: (index: number) => void;
  onFail: () => void;
  /** highlighted menu row */
  menu: number;
  /** the menu has focus */
  menuActive: boolean;
  onMenu: (index: number) => void;
  /** the menu is folded into the left wall; the cards move over into its space */
  folded: boolean;
  /** how a card's face changes between the big slot and a small one */
  morph: CardMorph;
  /** cards rest on the floor, or hover a hand's width above it; either way they hold still */
  stand: CardStand;
  /** ship models for the fly-by (empty: none) */
  ships: string[];
  /** the home has had no input for a while: fly-bys may start */
  idle: boolean;
  /** another page is open: the card row steps back out of view */
  away?: boolean;
  /** the open page and its glass slabs (empty on Home) */
  page?: string;
  slabs?: SlabSpec[];
  onSlab?: (id: string) => void;
}

export type CardStand = "ground" | "hover";
/** gap under a card, metres: touching the floor, or floating */
const STAND_GAP: Record<CardStand, number> = { ground: 0.004, hover: 0.14 };

/** blend: crossfade wide art into the cover while both re-crop (the original look); same: one picture throughout;
 *  swap: each picture keeps its own fixed framing and they trade places quickly mid-move; flip: the card turns over,
 *  wide art on the front, cover on the back */
export type CardMorph = "blend" | "same" | "swap" | "flip";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Slot { x: number; y: number; z: number; yaw: number; w: number; h: number }
const D = Math.PI / 180;
const HERO = { w: 3.48, h: 1.66 };
const SMALL = { w: 1.36, h: 1.38 };
/** space between neighbouring cards, edge to edge, in metres */
const GAP = 0.1;
// Worked out from the reference: camera at (0, 1.2, 0) looking straight down -z, 30 degree vertical field of view.
// The big card is placed on the reference's big card; each small card then starts GAP past the previous card's right
// edge, turning a little more toward the camera each time, so the row stays evenly spaced whatever the card sizes.
const SLOTS: Record<number, Slot> = (() => {
  const hero: Slot = { x: -0.51, y: 0.89, z: -8.35, yaw: 36.9 * D, ...HERO };
  const out: Record<number, Slot> = { [-1]: { x: -4.5, y: 0.89, z: -6.7, yaw: 42 * D, ...HERO }, 0: hero };
  let rx = hero.x + (Math.cos(hero.yaw) * hero.w) / 2;
  let rz = hero.z - (Math.sin(hero.yaw) * hero.w) / 2;
  [30, 22, 14, 10, 8].forEach((deg, i) => {
    const yaw = deg * D;
    const dx = Math.cos(yaw);
    const dz = -Math.sin(yaw);
    const lx = rx + dx * GAP;
    const lz = rz + dz * GAP;
    out[i + 1] = { x: lx + (dx * SMALL.w) / 2, y: 0.05 + SMALL.h / 2, z: lz + (dz * SMALL.w) / 2, yaw, ...SMALL };
    rx = lx + dx * SMALL.w;
    rz = lz + dz * SMALL.w;
  });
  return out;
})();
function slotAt(p: number): Slot {
  const c = Math.max(-1, Math.min(5, p));
  const a = Math.floor(c);
  const b = Math.min(5, a + 1);
  const t = c - a;
  const A = SLOTS[a];
  const B = SLOTS[b];
  const l = (k: keyof Slot) => A[k] + (B[k] - A[k]) * t;
  return { x: l("x"), y: l("y"), z: l("z"), yaw: l("yaw"), w: l("w"), h: l("h") };
}

// ───────────── images → textures ─────────────
const imageCache = new Map<string,Promise<HTMLImageElement|null>>();
function loadImage(srcs: string[]): Promise<HTMLImageElement | null> {
  const key=srcs.join("|");
  const cached=imageCache.get(key);if(cached)return cached;
  const pending=new Promise<HTMLImageElement|null>((resolve) => {
    let i = 0;
    const next = () => {
      if (i >= srcs.length) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => {
        i++;
        next();
      };
      img.src = srcs[i];
    };
    next();
  });
  imageCache.set(key,pending);if(imageCache.size>80)imageCache.delete(imageCache.keys().next().value!);
  return pending;
}

function cover(g: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height);
  const dw = img.width * k;
  const dh = img.height * k;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const words = text.split(/\s+/);
  let line = "";
  let n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, y + n * lh);
      line = w;
      if (++n >= maxLines) return;
    } else line = t;
  }
  if (line && n < maxLines) g.fillText(line, x, y + n * lh);
}

const FONT = "'Montserrat', 'Segoe UI', 'Arial', sans-serif";

/** the big card's face: wide art, the game's logo and the PLAY pill (baked in so the floor reflects it) */
function composeWide(g: Game, art: HTMLImageElement | null, logo: HTMLImageElement | null, launching: boolean, plain = false, noLogo = false): HTMLCanvasElement {
  const W = 1024;
  const H = 488;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#3a3f63");
  bg.addColorStop(1, "#b9c0d8");
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
  if (art) cover(x, art, W, H);
  if (plain) return c;
  // a soft cool wash on the left so the logo and pill read on any art
  const wash = x.createLinearGradient(0, 0, W * 0.6, 0);
  wash.addColorStop(0, "rgba(20,24,48,0.42)");
  wash.addColorStop(1, "rgba(20,24,48,0)");
  x.fillStyle = wash;
  x.fillRect(0, 0, W, H);
  if (noLogo) {
    /* the logo is its own layer on the card (the "same art" mode) */
  } else if (logo) {
    const k = Math.min((W * 0.5) / logo.width, (H * 0.34) / logo.height);
    x.shadowColor = "rgba(0,0,0,0.45)";
    x.shadowBlur = 18;
    x.drawImage(logo, 52, 44, logo.width * k, logo.height * k);
    x.shadowBlur = 0;
  } else {
    x.fillStyle = "#fff";
    x.shadowColor = "rgba(0,0,0,0.5)";
    x.shadowBlur = 14;
    x.font = `800 58px ${FONT}`;
    wrapText(x, g.name.toUpperCase(), 52, 104, W * 0.6, 62, 2);
    x.shadowBlur = 0;
  }
  // PLAY pill
  const label = launching ? "LAUNCHING" : g.installed?"PLAY":"INSTALL";
  x.font = `700 38px ${FONT}`;
  const tw = x.measureText(label).width;
  const pw = tw + 128;
  const ph = 84;
  const px = 46;
  const py = H - ph - 40;
  x.shadowColor = "rgba(30,34,70,0.35)";
  x.shadowBlur = 20;
  x.fillStyle = launching ? "rgba(255,255,255,0.97)" : "rgba(246,247,252,0.92)";
  x.beginPath();
  x.roundRect(px, py, pw, ph, ph / 2);
  x.fill();
  x.shadowBlur = 0;
  x.fillStyle = launching ? "#b8192f" : "#2a2c48";
  x.beginPath();
  x.moveTo(px + 40, py + 24);
  x.lineTo(px + 40, py + ph - 24);
  x.lineTo(px + 72, py + ph / 2);
  x.closePath();
  x.fill();
  x.textBaseline = "middle";
  x.fillText(label, px + 96, py + ph / 2 + 2);
  return c;
}

const LOGO_PAD = 24;
/** the game's logo on its own, with a soft shadow, for the logo layer; the name in bold when there's no logo */
function logoCanvas(g: Game, logo: HTMLImageElement | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const x = c.getContext("2d")!;
  if (logo) {
    const k = Math.min(1, 640 / logo.width, 320 / logo.height);
    c.width = Math.round(logo.width * k) + LOGO_PAD * 2;
    c.height = Math.round(logo.height * k) + LOGO_PAD * 2;
    x.shadowColor = "rgba(0,0,0,0.5)";
    x.shadowBlur = 16;
    x.drawImage(logo, LOGO_PAD, LOGO_PAD, logo.width * k, logo.height * k);
    return c;
  }
  const font = `800 56px ${FONT}`;
  x.font = font;
  const words = g.name.toUpperCase().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (x.measureText(t).width > 560 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 2);
  c.width = Math.ceil(Math.max(...shown.map((l) => x.measureText(l).width))) + LOGO_PAD * 2;
  c.height = shown.length * 62 + LOGO_PAD * 2;
  x.font = font;
  x.fillStyle = "#fff";
  x.shadowColor = "rgba(0,0,0,0.55)";
  x.shadowBlur = 14;
  x.textBaseline = "top";
  shown.forEach((l, i) => x.fillText(l, LOGO_PAD, LOGO_PAD + i * 62));
  return c;
}

/** a small card's face: the portrait capsule, or the name on a plain panel when there's no art */
function composeTall(g: Game, art: HTMLImageElement | null): HTMLCanvasElement | HTMLImageElement {
  if (art) return art;
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 600;
  const x = c.getContext("2d")!;
  const bg = x.createLinearGradient(0, 0, 0, 600);
  bg.addColorStop(0, "#40445f");
  bg.addColorStop(1, "#1f2236");
  x.fillStyle = bg;
  x.fillRect(0, 0, 400, 600);
  x.fillStyle = "#fff";
  x.font = `800 40px ${FONT}`;
  x.textAlign = "center";
  wrapText(x, g.name.toUpperCase(), 200, 250, 330, 46, 4);
  return c;
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const x = c.getContext("2d")!;
  // a soft halo in the card's own cut-corner shape, drawn as shadow only (the shape itself is off-canvas), so there's
  // no hard edge and no square corner reaching past the card's chamfers
  const a = 42, b = 214, ch = 30;
  x.shadowColor = "rgba(255,255,255,0.95)";
  x.shadowBlur = 26;
  x.shadowOffsetX = 1000;
  x.translate(-1000, 0);
  x.beginPath();
  x.moveTo(a + ch, a);
  x.lineTo(b - ch, a);
  x.lineTo(b, a + ch);
  x.lineTo(b, b - ch);
  x.lineTo(b - ch, b);
  x.lineTo(a + ch, b);
  x.lineTo(a, b - ch);
  x.lineTo(a, a + ch);
  x.closePath();
  x.fillStyle = "#fff";
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sheenTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 4;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 512, 4);
  const gr = x.createLinearGradient(200, 0, 312, 0);
  gr.addColorStop(0, "rgba(255,255,255,0)");
  gr.addColorStop(0.5, "rgba(255,255,255,1)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  x.fillRect(200, 0, 112, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.rotation = 0.35;
  return t;
}

// ───────────── card geometry ─────────────
function chamfered(w: number, h: number, c: number): THREE.Shape {
  const s = new THREE.Shape();
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  s.moveTo(x0 + c * 0.55, y0);
  s.lineTo(x1 - c, y0);
  s.lineTo(x1, y0 + c);
  s.lineTo(x1, y1 - c);
  s.lineTo(x1 - c, y1);
  s.lineTo(x0 + c, y1);
  s.lineTo(x0, y1 - c);
  s.lineTo(x0, y0 + c * 0.55);
  s.closePath();
  return s;
}
// a thick glass slab, as in the concept: the side edge shows on the angled cards, and a wide rounded bevel catches
// the room's light. The bevel grows outward, so the core shape is shrunk by it to keep the card's footprint.
const DEPTH = 0.09;
const BEVEL = 0.034;
function frameGeometry(w: number, h: number, depth = DEPTH, bevel = BEVEL) {
  const g = new THREE.ExtrudeGeometry(chamfered(w - bevel * 2, h - bevel * 2, Math.min(w, h) * 0.085 - bevel * 0.6), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 1,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}
function faceGeometry(w: number, h: number, inset = 0.065 /* the glass border left around the picture */) {
  const g = new THREE.ShapeGeometry(chamfered(w - inset * 2, h - inset * 2, Math.min(w, h) * 0.075));
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (w - inset * 2) + 0.5, pos.getY(i) / (h - inset * 2) + 0.5);
  uv.needsUpdate = true;
  return g;
}

/** The frame topology is fixed: interpolate its vertices on the GPU, not new extrusions each frame. */
function cardGeometry(make:(w:number,h:number)=>THREE.BufferGeometry) {
  const small=make(SMALL.w,SMALL.h),large=make(HERO.w,HERO.h);
  small.morphAttributes.position=[large.attributes.position.clone()];
  if(large.attributes.normal)small.morphAttributes.normal=[large.attributes.normal.clone()];
  large.dispose();return small;
}

/** fit an image of aspect `ia` onto a face of aspect `fa` (cover) */
/** fit an image with the framing it has on a face of aspect `finalFa`, without zooming as the face's aspect `fa`
 *  changes: the height of the visible window stays fixed and the face just shows more or less of the sides */
function windowTexture(t: THREE.Texture | null, fa: number, finalFa: number) {
  if (!t?.image) return;
  const ia = (t.image.width || 1) / (t.image.height || 1);
  let ry = Math.min(1, ia / finalFa);
  let rx = (ry * fa) / ia;
  if (rx > 1) {
    rx = 1;
    ry = Math.min(1, ia / fa);
  }
  t.repeat.set(rx, ry);
  t.offset.set((1 - rx) / 2, (1 - ry) / 2);
}

function fitTexture(t: THREE.Texture | null, fa: number) {
  if (!t?.image) return;
  const ia = (t.image.width || 1) / (t.image.height || 1);
  if (ia > fa) {
    t.repeat.set(fa / ia, 1);
    t.offset.set((1 - fa / ia) / 2, 0);
  } else {
    t.repeat.set(1, ia / fa);
    t.offset.set(0, (1 - ia / fa) / 2);
  }
}

interface Card {
  game: Game;
  index: number;
  pos: number;
  group: THREE.Group;
  frame: THREE.Mesh;
  frameMat: THREE.MeshPhysicalMaterial;
  wide: THREE.Mesh;
  wideMat: THREE.MeshBasicMaterial;
  tall: THREE.Mesh;
  tallMat: THREE.MeshBasicMaterial;
  sheen: THREE.Mesh;
  sheenMat: THREE.MeshBasicMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  size: [number, number];
  wideImgs: [HTMLImageElement | null, HTMLImageElement | null] | null;
  /** the tall library cover */
  coverTex: THREE.Texture | null;
  /** the wide art alone, framed exactly like the big card's face (for the "same" mode) */
  plainTex: THREE.Texture | null;
  launchingDrawn: boolean;
  /** the logo as its own layer ("same art" mode): top-left on the big card, centred low on a small one */
  logo: THREE.Mesh;
  logoMat: THREE.MeshBasicMaterial;
  /** the big card's face is painted without its logo, because the logo layer carries it */
  wideNoLogo: boolean;
  dead: boolean;
  parked: boolean;
  playWidth:number;
}

// ───────────── floor ─────────────
const FLOOR_SHADER = {
  name: "HangarFloor",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uRefl: { value: 0.42 },
    uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },

  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vW;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4( position, 1.0 );
      vW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uRefl;
    uniform vec2 uTexel;

    varying vec4 vUv;
    varying vec3 vW;
    #include <logdepthbuf_pars_fragment>
    vec4 tap(vec2 o) { return texture2DProj( tDiffuse, vec4( vUv.xy + o * vUv.w, vUv.zw ) ); }
    void main() {
      #include <logdepthbuf_fragment>
      // The floor itself is painted in the plate (from the clean concept, with its own reflections of the stripe and
      // the FEISAR logo, extended downward for 16:10 screens). This layer only adds the cards' mirror images on top.
      // distance from the line the cards stand along: the mirror image weakens away from them
      float d = dot(vW.xz - vec2(-1.9, -7.75), vec2(-0.584, -0.811));
      // distance behind the painted wall's base (y 685 at the left edge to 620 at the right in the concept): no
      // reflections on the wall
      float dw = dot(vW.xz - vec2(-4.67, -9.80), vec2(-0.367, -0.930));
      // glossy blur: a few taps
      vec2 s = uTexel * 2.2;
      vec4 r = tap(vec2(0.0)) * 0.36 + (tap(vec2(s.x, 0.0)) + tap(vec2(-s.x, 0.0)) + tap(vec2(0.0, s.y)) + tap(vec2(0.0, -s.y))) * 0.12
             + (tap(vec2(s.x, s.y) * 1.8) + tap(vec2(-s.x, s.y) * 1.8)) * 0.04;
      float near = smoothstep(-6.0, -1.0, vW.z);
      float k = uRefl * r.a * (1.0 - smoothstep(-0.6, -4.6, d)) * (1.0 - 0.45 * near) * (1.0 - smoothstep(-0.25, 0.05, dw));
      gl_FragColor = vec4(r.rgb, k);
      #include <colorspace_fragment>
    }`,
};

// ───────────── the menu panel ─────────────
// Drawn in the reference's pixel space at the panel's depth and converted to metres, so its rows land where the
// concept's menu rows are. The panel hovers just above the floor, like the cards, and the floor mirrors it.
const MENU_Z = -5.5;
const MENU_X = -2.4;
const PXM = MENU_Z / -1756; // metres per design pixel at the panel's depth (focal length 1756 px)
const mx = (px: number) => (px - 836) * PXM - MENU_X;
const my = (py: number) => 1.2 + (470 - py) * PXM;
// five rows of equal height between HOME's top and SETTINGS' bottom in the concept, so the red line is the same size on
// every row and can slide between them without changing
const ROW_H = (682 - 283) / 5;
const ROW_EDGES = [0, 1, 2, 3, 4, 5].map((i) => 283 + i * ROW_H);
/** the fold hinge: the panel's outer left edge (off screen, x = -260 design px), so folding swings the whole panel
 *  toward the camera and out past the screen's left edge */
const HINGE_X = (-260 - 836) * PXM;
/** how far the cards move left (metres) while the menu is folded */
const CARD_SHIFT = 1.2;
const PANEL_TOP = 236;
const PANEL_POINT = 370;
const PANEL_BOTTOM = 748;
const PANEL_LEFT = -260;
/** x of the panel's right edge at a given y: out to a point level with the HOME row's bottom, then back in */
// measured on the concept: top-right corner (262, 236), point (346, 370), bottom-right (232, 748)
const edgeAt = (py: number) =>
  py <= PANEL_POINT ? 262 + ((py - PANEL_TOP) * 84) / (PANEL_POINT - PANEL_TOP) : 346 - ((py - PANEL_POINT) * 114) / (PANEL_BOTTOM - PANEL_POINT);
const shapeFrom = (pts: [number, number][]) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(mx(x), my(y)) : s.moveTo(mx(x), my(y))));
  s.closePath();
  return s;
};

const LABEL_INK = "#4a4d66";
const ICON_INK = "#7b7e92";
function labelCanvas(text: string, icon: (typeof MENU)[number]["icon"], color: string, glow: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  if (glow) {
    g.shadowColor = "rgba(90,0,16,0.45)";
    g.shadowBlur = 8;
    g.shadowOffsetY = 2;
  }
  drawIcon(g, icon, 26, 28, 70, color === LABEL_INK ? ICON_INK : color);
  g.fillStyle = color;
  g.font = "600 37px 'Montserrat', 'Segoe UI', Arial, sans-serif";
  try {
    (g as any).letterSpacing = "3.5px";
  } catch {
    /* older canvas */
  }
  g.textBaseline = "middle";
  g.fillText(text, 150, 66); // the concept leaves a wide gap between icon and label
  return c;
}

/** Frosted glass for the menu panel: the painted background, blurred and whitened. The panel's face samples it at the
 *  same screen spot it covers, so the wall and the red stripe glow softly through the glass as in the concept. */
const PLATE_H = 1161; // the plate image's height in design px (the concept plus the extended floor)
function frostedTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 836;
  c.height = Math.round(PLATE_H / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function paintFrosted(t: THREE.CanvasTexture, plate: string, isCurrent: () => boolean) {
  const c = t.image as HTMLCanvasElement;
  const img = new Image();
  img.onload = () => {
    if (!isCurrent()) return;
    const g = c.getContext("2d")!;
    g.filter = "blur(9px)";
    g.drawImage(img, 0, 0, c.width, c.height);
    g.filter = "none";
    // milky glass: lift toward a cool white, a little stronger at the top where light catches the pane
    const wash = g.createLinearGradient(0, 0, 0, c.height * 0.7);
    wash.addColorStop(0, "rgba(252,253,255,0.74)");
    wash.addColorStop(1, "rgba(241,243,251,0.64)");
    g.fillStyle = wash;
    g.fillRect(0, 0, c.width, c.height);
    t.needsUpdate = true;
  };
  img.src = plate;
}

function panelFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, "rgba(255,255,255,0.95)");
  v.addColorStop(0.5, "rgba(244,245,250,0.6)");
  v.addColorStop(1, "rgba(226,229,240,0.85)");
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface MenuRig {
  group: THREE.Group;
  /** the red band: a strip of the panel between `top` and `bot` (design px), right edge following the panel's edge */
  band: THREE.Mesh;
  bandMat: THREE.MeshPhysicalMaterial;
  top: number;
  bot: number;
  built: [number, number];
  labels: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; dark: THREE.CanvasTexture; light: THREE.CanvasTexture }[];
  hits: THREE.Mesh[];
  disposables: { dispose(): void }[];
}

const PANEL_DEPTH = 0.06;
function buildMenu(frosted: THREE.Texture): MenuRig {
  const group = new THREE.Group();
  group.position.set(MENU_X, 0, MENU_Z);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // the glass slab
  // the top edge slopes down to the right, as the concept's glass does
  const outline: [number, number][] = [
    [PANEL_LEFT, PANEL_TOP - 110], [262, PANEL_TOP], [346, PANEL_POINT], [232, PANEL_BOTTOM], [PANEL_LEFT, PANEL_BOTTOM],
  ];
  const slabGeo = keep(
    new THREE.ExtrudeGeometry(shapeFrom(outline), {
      depth: PANEL_DEPTH, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 3, curveSegments: 1,
    }),
  );
  const slabMat = keep(new THREE.MeshPhysicalMaterial({ color: "#e2e4ee", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.15 }));
  group.add(new THREE.Mesh(slabGeo, slabMat));
  // a soft vertical sheen on the face
  const faceGeo = keep(new THREE.ShapeGeometry(shapeFrom(outline)));
  {
    const pos = faceGeo.attributes.position;
    const uv = faceGeo.attributes.uv;
    const yT = my(PANEL_TOP - 110);
    const yB = my(PANEL_BOTTOM);
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5, (pos.getY(i) - yB) / (yT - yB));
  }
  const faceMat = keep(new THREE.MeshBasicMaterial({ map: keep(panelFaceTexture()), transparent: true, opacity: 0.22, depthWrite: false }));
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.z = PANEL_DEPTH + 0.0168;
  face.renderOrder = 1;
  // the frosted glass itself: the blurred background behind the panel, mapped to the exact spot it covers
  const glassGeo = keep(new THREE.ShapeGeometry(shapeFrom(outline)));
  {
    const pos = glassGeo.attributes.position;
    const uv = glassGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = (pos.getX(i) + MENU_X) / PXM + 836;
      const py = 470 - (pos.getY(i) - 1.2) / PXM;
      uv.setXY(i, px / DESIGN_W, 1 - py / PLATE_H);
    }
  }
  const glass = new THREE.Mesh(glassGeo, keep(new THREE.MeshBasicMaterial({ map: frosted, toneMapped: false })));
  glass.position.z = PANEL_DEPTH + 0.0165;
  group.add(glass, face);
  const front = PANEL_DEPTH + 0.017;

  // the bright rim of the pane: a crisp line along its outer edges with a soft glow beside it, as in the concept
  const rimCore = keep(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
  const rimGlow = keep(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false }));
  const segGeo = keep(new THREE.PlaneGeometry(1, 1));
  const rim: [number, number][] = [[0, PANEL_TOP - 110 + 260 * 110 / 522], [262, PANEL_TOP], [346, PANEL_POINT], [232, PANEL_BOTTOM]];
  for (let i = 0; i < rim.length - 1; i++) {
    const [x0, y0] = rim[i];
    const [x1, y1] = rim[i + 1];
    const a = new THREE.Vector2(mx(x0), my(y0));
    const b = new THREE.Vector2(mx(x1), my(y1));
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    for (const [mat, w, dz] of [[rimGlow, 11, 0.0012], [rimCore, 2.6, 0.0016]] as const) {
      const q = new THREE.Mesh(segGeo, mat);
      q.scale.set(len + w * PXM, w * PXM, 1);
      q.rotation.z = ang;
      q.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, front + dz);
      q.renderOrder = 2;
      group.add(q);
    }
  }

  // row lines: a bright line over a faint shadow line, like a seam in the glass
  const lineGeo = keep(new THREE.PlaneGeometry(1, 1));
  const lightMat = keep(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95 }));
  const shadeMat = keep(new THREE.MeshBasicMaterial({ color: "#b9bdd0", transparent: true, opacity: 0.6 }));
  for (const py of ROW_EDGES.slice(1)) {
    const x0 = mx(PANEL_LEFT);
    const x1 = mx(edgeAt(py) - 26);
    for (const [mat, dy] of [[shadeMat, 1.2], [lightMat, 0]] as const) {
      const l = new THREE.Mesh(lineGeo, mat);
      l.scale.set(x1 - x0, 0.005, 1);
      l.position.set((x0 + x1) / 2, my(py + dy), front + 0.001);
      group.add(l);
    }
  }

  // the red highlight, a raised slab that slides between rows
  // The red highlight: a band of colour lying in the panel. Moving the focus, its leading edge runs ahead to the far
  // side of the new row and the trailing edge follows, so the red travels up or down and fills the new row. Its right
  // side always follows the panel's own edge (including the point beside HOME), so it never has to change shape.
  const bandMat = keep(new THREE.MeshPhysicalMaterial({
    // the concept's crimson, given as the bar's own glow so the scene lights can't shift it; only a little gloss on top
    color: "#000000", roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.2, emissive: "#a8172b", emissiveIntensity: 1, envMapIntensity: 0.12,
  }));
  const band = new THREE.Mesh(bandGeometry(ROW_EDGES[0] + 1.5, ROW_EDGES[1] - 1.5), bandMat);
  band.position.z = front + 0.004;
  group.add(band);

  // labels and invisible hit areas
  const labelGeo = keep(new THREE.PlaneGeometry(288 * PXM, 72 * PXM));
  const hitMat = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  const labels: MenuRig["labels"] = [];
  const hits: THREE.Mesh[] = [];
  MENU.forEach((m, i) => {
    const mk = (color: string, glow: boolean) => {
      const t = keep(new THREE.CanvasTexture(labelCanvas(m.label, m.icon, color, glow)));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const dark = mk(LABEL_INK, false);
    const light = mk("#ffffff", true);
    const mat = keep(new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, toneMapped: false }));
    const mesh = new THREE.Mesh(labelGeo, mat);
    const cy = (ROW_EDGES[i] + ROW_EDGES[i + 1]) / 2;
    // the labels float in front of the raised highlight, nearer the camera: pull them in by that depth so they still
    // land on the concept's pixels instead of spreading outward
    const lz = front + 0.075;
    const k = -(MENU_Z + lz) / -MENU_Z;
    mesh.position.set((32 + 144 - 836) * PXM * k - MENU_X, 1.2 + (470 - cy) * PXM * k, lz);
    mesh.scale.setScalar(k);
    group.add(mesh);
    labels.push({ mesh, mat, dark, light });
    const hit = new THREE.Mesh(lineGeo, hitMat);
    const x0 = mx(0);
    const x1 = mx(edgeAt(cy));
    hit.scale.set(x1 - x0, (ROW_EDGES[i + 1] - ROW_EDGES[i]) * PXM, 1);
    hit.position.set((x0 + x1) / 2, my(cy), front + 0.04);
    hit.userData.menu = i;
    group.add(hit);
    hits.push(hit);
  });
  return { group, band, bandMat, top: ROW_EDGES[0] + 1.5, bot: ROW_EDGES[1] - 1.5, built: [ROW_EDGES[0] + 1.5, ROW_EDGES[1] - 1.5], labels, hits, disposables };
}

/** the red band between two heights (design px): the panel's own outline over that stretch, a hair inside its edge */
function bandGeometry(top: number, bot: number) {
  const pts: [number, number][] = [[PANEL_LEFT, top], [edgeAt(top) + 2, top]];
  if (top < PANEL_POINT && bot > PANEL_POINT) pts.push([346 + 2, PANEL_POINT]);
  pts.push([edgeAt(bot) + 2, bot], [PANEL_LEFT, bot]);
  return new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 1 });
}

class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, DESIGN_W / DESIGN_H, 0.1, 80);
  floor: Reflector | null = null;
  cards = new Map<number, Card>();
  cardFrame=cardGeometry(frameGeometry);
  cardFace=cardGeometry(faceGeometry);
  previewProgress=0;
  previewCard: number | null = null;
  cardCreates=0;
  playButton=document.createElement("button");
  private playMatrix=new THREE.Matrix4();
  private playLocal=new THREE.Matrix4();
  private playViewport=new THREE.Matrix4();
  glowTex = glowTexture();
  sheenTex = sheenTexture();
  pmrem: THREE.PMREMGenerator;
  envTex: THREE.Texture;
  raf = 0;
  last = 0;
  props: Props;
  ray = new THREE.Raycaster();
  menu: MenuRig;
  menuPivot = new THREE.Group();
  frosted: THREE.CanvasTexture;
  private disposed = false;
  flyby: Flyby;
  /** 0 = menu open, 1 = folded away (animated) */
  fold = 0;
  away = 0;
  rack: SlabRack;

  constructor(public host: HTMLDivElement, props: Props) {
    this.props = props;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const cv = this.renderer.domElement;
    cv.style.position = "absolute";
    cv.style.left = "0";
    cv.style.top = "0";
    host.appendChild(cv);
    Object.assign(cv,{feisarStats:()=>({frameTime:this.last,cards:this.cards.size,created:this.cardCreates,cardGeometries:new Set([...this.cards.values()].flatMap(c=>[c.frame.geometry,c.wide.geometry,c.tall.geometry,c.sheen.geometry])).size,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,preview:this.previewProgress,slabPreview:this.rack.previewState(),visibleLeft:[...this.cards.values()].filter(c=>c.index<this.props.sel&&c.group.visible).map(c=>c.game.appid),menuVisible:this.menuPivot.visible,menuBounds:new THREE.Box3().setFromObject(this.menuPivot).clone(),coverBounds:(()=>{const card=this.cards.get(this.props.games[this.props.sel]?.appid);return card?new THREE.Box3().setFromObject(card.frame):null;})(),rowPosition:this.cards.get(this.props.games[this.props.sel]?.appid)?.pos,selected:this.props.games[this.props.sel]?.appid,position:this.cards.get(this.props.games[this.props.sel]?.appid)?.group.position.toArray(),yaw:this.cards.get(this.props.games[this.props.sel]?.appid)?.group.rotation.y,ships:this.flyby?.activeCount})});
    this.playButton.type="button";this.playButton.className="fh-cover-play";this.playButton.setAttribute("aria-label","Play");this.playButton.hidden=true;
    this.playButton.onclick=()=>this.props.onPlay?.();this.playButton.onpointerenter=()=>this.props.onPlayFocus?.();this.playButton.onfocus=()=>this.props.onPlayFocus?.();
    host.appendChild(this.playButton);
    Object.assign(cv,{feisarArtwork:()=>[...this.cards.values()].map(c=>{
      const g=c.wide.geometry,p=g.attributes.position,to=g.morphAttributes.position[0],uv=g.attributes.uv,t=c.wide.morphTargetInfluences?.[0]??0;
      return {size:c.size,points:Array.from({length:p.count},(_,i)=>[p.getX(i)+(to.getX(i)-p.getX(i))*t,p.getY(i)+(to.getY(i)-p.getY(i))*t,uv.getX(i),uv.getY(i)])};
    })});
    cv.addEventListener("pointerdown", this.onPointer);

    this.camera.position.set(0, 1.2, 0);
    this.camera.lookAt(0, 1.2, -1);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#c9cfe4", 1.2));
    const key = new THREE.DirectionalLight("#ffffff", 1.2);
    key.position.set(4, 6, 2);
    this.scene.add(key);
    this.flyby = new Flyby(this.scene, this.renderer.capabilities.getMaxAnisotropy(), this.renderer);
    // the pages' pieces are thinner panes of the same glass as the cards
    const PANE = { depth: 0.032, bevel: 0.016 };
    this.rack = new SlabRack(this.scene, this.glowTex, { frame: (w, h) => frameGeometry(w, h, PANE.depth, PANE.bevel), face: faceGeometry, ...PANE });
    this.frosted = frostedTexture();
    paintFrosted(this.frosted, props.plate, () => !this.disposed && this.props.plate === props.plate);
    this.menu = buildMenu(this.frosted);
    // hinge the panel on its outer left edge, so folding swings it out of view past the left side like a door
    this.menuPivot.position.set(HINGE_X, 0, MENU_Z);
    this.menu.group.position.set(MENU_X - HINGE_X, 0, 0);
    this.menuPivot.add(this.menu.group);
    this.scene.add(this.menuPivot);
    // the floor mirrors only the cards: the menu panel lives on layer 1, which the main camera and clicks see but the
    // floor's mirror camera (layer 0 only) does not
    this.menuPivot.traverse((o) => o.layers.set(1));
    this.camera.layers.enable(1);
    this.ray.layers.enable(1);
    this.fold = props.folded ? 1 : 0;
    // labels use Montserrat: draw them again once the web font has arrived
    document.fonts?.ready?.then(() => {if (!this.disposed) this.redrawLabels();});
    this.resize();
    this.setReflections(props.reflections);
    this.raf = requestAnimationFrame(this.frame);
  }

  redrawLabels() {
    MENU.forEach((m, i) => {
      const l = this.menu.labels[i];
      if (!l) return;
      l.dark.image = labelCanvas(m.label, m.icon, LABEL_INK, false);
      l.light.image = labelCanvas(m.label, m.icon, "#ffffff", true);
      l.dark.needsUpdate = true;
      l.light.needsUpdate = true;
    });
  }

  updateMenu(dt: number) {
    const m = this.menu;
    const target = this.props.menu;
    // one rigid line of colour: it slides to the new row as a whole and never changes height on the way
    const tTop = ROW_EDGES[target] + 1.5;
    m.top += (tTop - m.top) * (1 - Math.exp(-dt * 15));
    if (Math.abs(m.top - tTop) < 0.2) m.top = tTop;
    m.bot = m.top + ROW_H - 3;
    if (Math.abs(m.top - m.built[0]) > 0.05 || Math.abs(m.bot - m.built[1]) > 0.05) {
      m.band.geometry.dispose();
      m.band.geometry = bandGeometry(m.top, m.bot);
      m.built = [m.top, m.bot];
    }
    m.bandMat.emissiveIntensity = this.props.menuActive ? 1 : 0.9;
    m.labels.forEach((l, i) => {
      // a label turns white once the red covers most of its row
      const a = ROW_EDGES[i];
      const b = ROW_EDGES[i + 1];
      const cover = Math.max(0, Math.min(b, m.bot) - Math.max(a, m.top)) / (b - a);
      const want = cover > 0.55 ? l.light : l.dark;
      if (l.mat.map !== want) {
        l.mat.map = want;
        l.mat.needsUpdate = true;
      }
    });
  }

  setReflections(on: boolean) {
    if (this.floor) {
      this.scene.remove(this.floor);
      this.floor.dispose();
      this.floor = null;
    }
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const tw = Math.max(256, Math.round(size.x / 2));
    const th = Math.max(256, Math.round(size.y / 2));
    const floor = new Reflector(new THREE.PlaneGeometry(40, 30), {
      textureWidth: tw, textureHeight: th, clipBias: 0.003, shader: FLOOR_SHADER, multisample: 0,
    });
    const m = floor.material as THREE.ShaderMaterial;
    m.transparent = true;
    m.depthWrite = false;
    m.uniforms.uRefl.value = on ? 0.6 : 0;
    m.uniforms.uTexel.value.set(1 / tw, 1 / th);

    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -12);
    floor.renderOrder = -1;
    if (!on) floor.onBeforeRender = () => {}; // skip the mirror pass entirely
    this.floor = floor;
    this.scene.add(floor);
  }

  resize() {
    const { height, scale } = this.props;
    const w = Math.round(DESIGN_W * scale);
    const h = Math.round(height * scale);
    this.renderer.setSize(w, h, false);
    const cv = this.renderer.domElement;
    cv.style.width = DESIGN_W + "px";
    cv.style.height = height + "px";
    // keep the reference framing; extra height just extends the view downward (more floor)
    this.camera.setViewOffset(DESIGN_W, DESIGN_H, 0, 0, DESIGN_W, height);
    this.camera.aspect = DESIGN_W / DESIGN_H;
    this.camera.updateProjectionMatrix();
  }

  update(p: Props) {
    const prev = this.props;
    this.props = p;
    if(p.preview&&!prev.preview)this.previewCard=p.games[p.sel]?.appid??null;
    if (prev.plate !== p.plate) paintFrosted(this.frosted, p.plate, () => !this.disposed && this.props.plate === p.plate);
    if (prev.height !== p.height || prev.scale !== p.scale) {
      this.resize();
      this.setReflections(p.reflections);
    } else if (prev.reflections !== p.reflections) this.setReflections(p.reflections);
    if(prev.games!==p.games||prev.sel!==p.sel)this.sync();
  }

  /** make sure the cards around the selection exist */
  sync() {
    const { games, sel } = this.props;
    const keep = new Set<number>();
    for (let i = Math.max(0, sel - 2); i <= Math.min(games.length - 1, sel + 6); i++) {
      const g = games[i];
      keep.add(g.appid);
      const c = this.cards.get(g.appid);
      if (c) {
        c.index = i;
        const changed = c.game.installed !== g.installed;
        c.game = g;
        if (changed) this.paintWide(c,c.launchingDrawn);
        c.dead = false;
        c.parked = false;
      } else this.addCard(g, i);
    }
    for (const c of this.cards.values()) if (!keep.has(c.game.appid)) c.dead = true;
    // Keep a bounded warm row when reversing, especially at the last few covers.
    for(const c of this.cards.values())if(this.cards.size>20&&c.parked)this.removeCard(c);
  }

  addCard(game: Game, index: number) {
    this.cardCreates++;
    const { sel } = this.props;
    // arriving cards start from where they'd come from, so a jump reads as motion along the row
    const start = index - sel > 0 ? Math.min(4.6, index - sel + 1) : Math.max(-1.6, index - sel - 1);
    const group = new THREE.Group();
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: "#dde3f0", roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, envMapIntensity: 1.5,
      sheen: 0.6, sheenColor: new THREE.Color("#dfe8ff"), sheenRoughness: 0.4,
    });
    // The face is two picture layers a hair apart that crossfade as the card resizes. They must not write depth: a
    // layer faded nearly to nothing would otherwise still block the one behind it wherever it happens to be drawn
    // first, which is what made the floor's mirror image drop out until each card had finished moving.
    const wideMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false });
    const tallMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false });
    const sheenMat = new THREE.MeshBasicMaterial({ map: this.sheenTex.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    const glowMat = new THREE.MeshBasicMaterial({ map: this.glowTex, transparent: true, depthWrite: false, opacity: 0.8 });
    const frame = new THREE.Mesh(this.cardFrame, frameMat);
    const face=this.cardFace.clone();
    const wide = new THREE.Mesh(face, wideMat);
    const tall = new THREE.Mesh(face, tallMat);
    const sheen = new THREE.Mesh(face, sheenMat);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
    const zf = DEPTH / 2 + BEVEL + 0.002;
    wide.position.z = zf;
    // the glass rim is slightly transparent: draw the picture after it so it always sits on top
    tall.renderOrder = 1;
    wide.renderOrder = 1.5; // the big card's version always draws over the plain one, in the main view and the mirror
    sheen.renderOrder = 2;
    tall.position.z = zf + 0.0005;
    sheen.position.z = zf + 0.001;
    glow.position.z = -DEPTH;
    glow.renderOrder = -0.5;
    frame.userData.index = index;
    const logoMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), logoMat);
    logo.position.z = zf + 0.003;
    logo.renderOrder = 3;
    logo.visible = false;
    group.add(glow, frame, wide, tall, sheen, logo);
    this.scene.add(group);
    const card: Card = {
      game, index, pos: start, group, frame, frameMat, wide, wideMat, tall, tallMat, sheen, sheenMat, glow, glowMat,
      size: [0, 0], wideImgs: null, coverTex: null, plainTex: null, launchingDrawn: false, dead: false, parked: false, playWidth:240,
      logo, logoMat, wideNoLogo: this.props.morph === "same",
    };
    this.cards.set(game.appid, card);
    this.shape(card, slotAt(start));
    // art
    Promise.all([loadImage(game.wide), loadImage(game.logo)]).then(([art, logo]) => {
      if (this.disposed || this.cards.get(game.appid)!==card) return;
      card.wideImgs = [art, logo];
      this.paintWide(card, false);
      const p = new THREE.CanvasTexture(composeWide(game, art, null, false, true));
      p.colorSpace = THREE.SRGBColorSpace;
      p.anisotropy = 4;
      card.plainTex = p;
      const lt = new THREE.CanvasTexture(logoCanvas(game, logo));
      lt.colorSpace = THREE.SRGBColorSpace;
      lt.anisotropy = 4;
      card.logoMat.map = lt;
      card.logoMat.needsUpdate = true;
    });
    loadImage(game.portrait).then((img) => {
      if (this.disposed || this.cards.get(game.appid)!==card) return;
      const t = new THREE.Texture(composeTall(game, img));
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      card.coverTex = t;
    });
  }

  paintWide(card: Card, launching: boolean) {
    if (!card.wideImgs) return;
    const canvas=composeWide(card.game, card.wideImgs[0], card.wideImgs[1], launching, false, card.wideNoLogo);
    const t = new THREE.CanvasTexture(canvas);
    card.playWidth=canvas.getContext("2d")!.measureText(launching?"LAUNCHING":card.game.installed?"PLAY":"INSTALL").width+128;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    card.wideMat.map?.dispose();
    card.wideMat.map = t;
    card.wideMat.needsUpdate = true;
    card.launchingDrawn = launching;
  }

  /** the card's face between the big slot (hero = 1) and a small one (hero = 0), in the chosen style */
  morphFace(c: Card, s: Slot, hero: number, fade: number, morph: CardMorph) {
    const fa = s.w / s.h;
    const hasWide = !!c.wideMat.map;
    // which picture sits under the big card's face
    const under = morph === "same" ? c.plainTex ?? c.coverTex : c.coverTex;
    if (c.tallMat.map !== under) {
      c.tallMat.map = under;
      c.tallMat.needsUpdate = true;
    }
    const hasTall = !!c.tallMat.map;
    let wideA = hero;
    let flip = 0;
    if (morph === "swap") wideA = smooth(0.38, 0.62, hero);
    else if (morph === "flip") {
      wideA = 1;
      flip = (1 - smooth(0, 1, hero)) * Math.PI;
    }
    if (!hasWide) wideA = 0;
    c.group.rotation.y = s.yaw + flip;
    const back = morph === "flip";
    // flip: the cover is on the back of the card, and the halo moves round with whichever side faces the camera
    const zf = DEPTH / 2 + BEVEL + 0.002;
    c.tall.rotation.y = back ? Math.PI : 0;
    c.tall.position.z = back ? -zf : zf + 0.0005;
    const flipped = flip > Math.PI / 2;
    c.glow.rotation.y = flipped ? Math.PI : 0;
    c.glow.position.z = flipped ? DEPTH : -DEPTH;
    c.wideMat.opacity = fade * wideA;
    c.tallMat.opacity = fade * (hasTall ? (back ? 1 : 1 - wideA) : 0);
    c.wide.visible = c.wideMat.opacity > 0.01;
    c.tall.visible = c.tallMat.opacity > 0.01;
    // the logo layer: only in "same art" mode, where it glides from the big card's corner to a small card's lower middle
    const same = morph === "same";
    if (same !== c.wideNoLogo) {
      c.wideNoLogo = same;
      this.paintWide(c, c.launchingDrawn);
    }
    const lt = c.logoMat.map;
    c.logo.visible = same && !!lt;
    if (same && lt?.image) {
      const iw = lt.image.width;
      const ih = lt.image.height;
      const la = (iw - LOGO_PAD * 2) / (ih - LOGO_PAD * 2); // the logo's own aspect, without the shadow margin
      const fw = s.w - 0.13;
      const fh = s.h - 0.13;
      // the same place on every card, big or small: centred, its bottom 30% up the face (clear of the big card's PLAY
      // pill), at most 80% of the width / 28% of the height. It simply scales with the card as the card resizes.
      const lw = Math.min(fw * 0.8, fh * 0.28 * la);
      const padK = iw / (iw - LOGO_PAD * 2); // the plane includes the shadow margin
      c.logo.scale.set(lw * padK, (lw / la) * (ih / (ih - LOGO_PAD * 2)), 1);
      c.logo.position.x = 0;
      c.logo.position.y = -fh / 2 + fh * 0.3 + lw / la / 2;
      c.logoMat.opacity = fade;
    }
    if (morph === "swap" || morph === "flip") {
      windowTexture(c.wideMat.map, fa, HERO.w / HERO.h);
      windowTexture(c.tallMat.map, fa, SMALL.w / SMALL.h);
    } else {
      fitTexture(c.wideMat.map, fa);
      fitTexture(c.tallMat.map, fa);
    }
  }

  shape(c: Card, s: Slot) {
    if (Math.abs(c.size[0] - s.w) < 0.004 && Math.abs(c.size[1] - s.h) < 0.004) return;
    c.size = [s.w, s.h];
    const blend=Math.max(0,Math.min(1,(s.w-SMALL.w)/(HERO.w-SMALL.w)));
    for(const mesh of [c.frame,c.wide,c.tall,c.sheen])if(mesh.morphTargetInfluences)mesh.morphTargetInfluences[0]=blend;
    // Vertex positions morph on the GPU, but UVs must follow the current face dimensions.
    // Keeping the square slot's UVs on the wide slot warps the artwork across its triangles.
    const g=c.wide.geometry,uv=g.attributes.uv,pos=g.attributes.position,to=g.morphAttributes.position[0];
    for(let i=0;i<pos.count;i++)uv.setXY(i,
      (pos.getX(i)+(to.getX(i)-pos.getX(i))*blend)/(s.w-.13)+.5,
      (pos.getY(i)+(to.getY(i)-pos.getY(i))*blend)/(s.h-.13)+.5);
    uv.needsUpdate=true;
    // the halo's shape fills ~67% of its texture: size the plane so that shape sits just inside the card's outline
    c.glow.scale.set(s.w * 1.42 + 0.12, s.h * 1.42 + 0.12, 1);
  }

  removeCard(c: Card) {
    this.scene.remove(c.group);
    c.wide.geometry.dispose();
    c.glow.geometry.dispose();
    for (const m of [c.frameMat, c.wideMat, c.sheenMat, c.glowMat]) {
      if (m.map && m.map !== this.glowTex) m.map.dispose();
      m.dispose();
    }
    c.tallMat.dispose();
    c.coverTex?.dispose();
    c.plainTex?.dispose();
    c.logoMat.map?.dispose();
    c.logoMat.dispose();
    c.logo.geometry.dispose();
    this.cards.delete(c.game.appid);
  }

  frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const fps = this.props.fps;
    if (document.hidden || ms - this.last < 1000 / fps - 2) return;
    const dt = Math.min(0.1, (ms - this.last) / 1000);
    this.last = ms;

    const { sel, active, launching } = this.props;
    this.previewProgress+=((this.props.preview?1:0)-this.previewProgress)*(1-Math.exp(-dt*10));
    if(Math.abs(this.previewProgress-(this.props.preview?1:0))<.001)this.previewProgress=this.props.preview?1:0;
    if(this.props.preview&&this.previewCard===null)this.previewCard=this.props.games[sel]?.appid??null;
    if(this.previewProgress===0&&!this.props.preview)this.previewCard=null;
    const previewCard=this.previewCard===null?undefined:this.cards.get(this.previewCard);
    this.away += ((this.props.away ? 1 : 0) - this.away) * (1 - Math.exp(-dt * 8));
    const awayK = this.away < 0.002 ? 0 : this.away;
    const ease = 1 - Math.exp(-dt * 9);
    // preview only: __fhScrub freezes the row part-way through a move to the right (0..1)
    const scrub = (globalThis as any).__fhScrub as number | undefined;
    const morph = this.props.morph;
    for (const c of this.cards.values()) {
      if(c.parked)continue;
      const target = c.dead ? (c.pos < 0 ? -1.7 : 5.7) : c.index - sel - (scrub ?? 0);
      // A return can overlap the next selection. Keep it attached to the cover
      // that opened the preview, and let the new selection move immediately.
      const ownsPreview=c===previewCard;
      if(!(this.props.preview&&ownsPreview)){
        c.pos = scrub !== undefined ? target : c.pos + (target - c.pos) * ease;
        if(Math.abs(c.pos-target)<.001)c.pos=target;
      }
      if (c.dead && Math.abs(c.pos - target) < 0.05) {
        c.parked=true;c.group.visible=false;
        continue;
      }
      const s = slotAt(c.pos);
      const preview=ownsPreview?this.previewProgress:0;
      this.shape(c, s);
      const hero = Math.max(0, 1 - Math.abs(c.pos));
      const isHero = !c.dead && c.index === sel;
      // fade at both ends of the row
      // one more card fits in the row while the menu is folded away; the card waiting just past the edge is fully
      // faded by the time it reaches its slot, so no ghost sliver of it (or its reflection) shows at the right edge
      const last = 3.2 + this.fold;
      const fadeRow = c.pos < -1 ? Math.max(0, 1 + (c.pos + 1) / 0.6) : c.pos > last ? Math.max(0, 1 - (c.pos - last) / 0.55) : 1;
      const fade = fadeRow * (1 - awayK) * (ownsPreview||c.index===sel?1:1-this.previewProgress);
      // Moving the menu's depth can expose the previous cover before its fade finishes.
      // Keep that cover (and its reflection) hidden for the complete out-and-back move.
      const hiddenLeft=!!previewCard&&c.index<previewCard.index&&(!!this.props.preview||this.previewProgress>0);
      c.group.visible = fade > 0.003 && !hiddenLeft;
      const lift = isHero && launching ? 0.5 : 0;
      // Move only in depth: no recentering, lifting, rotation or resizing of the selected slab.
      c.group.position.set(s.x - CARD_SHIFT * this.fold - awayK * awayK * 3.2,
        s.h / 2 + STAND_GAP[this.props.stand],s.z + lift + preview*1.5);
      this.morphFace(c, s, hero, fade, morph);
      c.frameMat.opacity = fade * 0.9; // a touch of see-through, so the rim reads as glass
      c.glowMat.opacity = fade * (0.55 + 0.3 * hero * (active ? 1 : 0.7)); // steady: nothing on the cards moves on its own
      // a still glass highlight across every card's face (it used to sweep on a timer and fade in with the big card,
      // which read as the reflection arriving late after each change)
      c.sheenMat.map!.offset.x = -0.18;
      c.sheenMat.opacity = fade * 0.13;
      c.frameMat.emissive.setScalar(isHero && active ? 0.06 : 0);
      if (isHero && launching !== c.launchingDrawn) this.paintWide(c, launching);
      else if (!isHero && c.launchingDrawn) this.paintWide(c, false);
      c.frame.userData.index = c.index;
    }
    for(const c of this.cards.values())if(this.cards.size>20&&c.parked)this.removeCard(c);
    this.updateMenu(dt);
    this.rack.update(this.props.page ?? "home", this.props.slabs ?? [], dt, CARD_SHIFT * this.fold, STAND_GAP[this.props.stand],this.props.previewSlab);
    this.flyby.update(dt, ms / 1000, this.props.ships, this.props.idle, !!this.props.preview || this.previewProgress>.01);
    this.fold += ((this.props.folded ? 1 : 0) - this.fold) * (1 - Math.exp(-dt * 7));
    const f = this.fold < 0.001 ? 0 : this.fold > 0.999 ? 1 : this.fold;
    // ease the swing so the panel starts and settles gently
    const e = f * f * (3 - 2 * f);
    // Preserve the menu's projection by scaling about the camera, while moving its
    // physical plane behind the cover's entire forward path. No folding or row shift.
    const menuDepth=(this.props.preview||this.previewProgress>0)&&previewCard?.index===sel?2.4:1;
    this.menuPivot.scale.setScalar(menuDepth);
    this.menuPivot.position.set(HINGE_X*menuDepth,1.2*(1-menuDepth),MENU_Z*menuDepth);
    this.menuPivot.rotation.y = -e * 1.62; // a little past edge-on: nothing of it stays on screen
    this.menuPivot.visible = e < 0.995;
    this.updatePlayButton();
    this.renderer.render(this.scene, this.camera);
  };

  private updatePlayButton(){
    const c=this.cards.get(this.props.games[this.props.sel]?.appid),button=this.playButton;
    button.hidden=this.props.page!=="home"||!this.props.preview||!c?.wideMat.map||this.previewProgress<.05;
    if(button.hidden||!c)return;
    const t=c.wideMat.map!,w=c.size[0]-.13,h=c.size[1]-.13;
    c.group.updateWorldMatrix(true,false);this.camera.updateMatrixWorld();
    this.playLocal.set(w/(1024*t.repeat.x),0,0,((46/1024-t.offset.x)/t.repeat.x-.5)*w,
      0,-h/(488*t.repeat.y),0,((1-364/488-t.offset.y)/t.repeat.y-.5)*h,
      0,0,1,DEPTH/2+BEVEL+.006,0,0,0,1);
    this.playViewport.set(DESIGN_W/2,0,0,DESIGN_W/2,0,-this.props.height/2,0,this.props.height/2,0,0,1,0,0,0,0,1);
    this.playMatrix.copy(this.playViewport).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse).multiply(c.group.matrixWorld).multiply(this.playLocal);
    button.setAttribute("aria-label",c.game.installed?"Play":"Install");
    button.style.width=c.playWidth+"px";button.style.height="84px";button.style.transform=`matrix3d(${this.playMatrix.elements.join(",")})`;
    button.dataset.selected=String(!!this.props.playSelected);button.disabled=this.props.launching;
  }

  onPointer = (e: PointerEvent) => {
    if(this.props.preview)return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -((e.clientY - r.top) / r.height) * 2 + 1;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const cards = this.props.away ? this.rack.hits() : [...this.cards.values()].filter((c) => !c.dead).map((c) => c.frame);
    const hits = this.ray.intersectObjects([...(this.fold < 0.5 ? this.menu.hits : []), ...cards], false);
    if (!hits.length) return;
    const o = hits[0].object;
    if (o.userData.menu !== undefined) this.props.onMenu(o.userData.menu);
    else if (o.userData.slab !== undefined) this.props.onSlab?.(o.userData.slab);
    else this.props.onPick(o.userData.index);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointer);
    for (const c of [...this.cards.values()]) this.removeCard(c);
    this.menu.band.geometry.dispose();
    this.menu.disposables.forEach((d) => d.dispose());
    this.cardFrame.dispose();this.cardFace.dispose();
    this.frosted.dispose();
    this.flyby.dispose();
    this.rack.dispose();
    this.floor?.dispose();
    this.glowTex.dispose();
    this.sheenTex.dispose();
    this.envTex.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    this.playButton.remove();
    this.renderer.domElement.remove();
  }
}

export function Scene3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<Engine | null>(null);
  useEffect(() => {
    if (!host.current) return;
    try {
      eng.current = new Engine(host.current, props);
      eng.current.sync();
    } catch (e) {
      console.warn("[FeisarHome] no WebGL", e);
      props.onFail();
    }
    return () => {
      eng.current?.dispose();
      eng.current = null;
    };
  }, []);
  useEffect(() => {
    eng.current?.update(props);
  });
  return <div ref={host} className="fh-3d" style={{ width: DESIGN_W, height: props.height }} />;
}
