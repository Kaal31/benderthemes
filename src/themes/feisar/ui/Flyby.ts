// The occasional fly-by (private build). Ships from the game fly along the same angled line the cards stand on, just in
// front of them: they come in on the right, far back behind the small cards, grow as they come closer, and leave past
// the bottom-left corner, in front of everything (the menu panel included). Each appearance picks one of three
// patterns at random:
//   cruise   one ship brakes to a crawl in front of the big card, then accelerates away
//   through  one ship blasts straight past at full speed
//   race     two or three different ships at racing speed, one after another, in slightly different lanes
// Fly-bys only start once the home screen has been idle for a while (the engine passes `allowed`); a pass already under
// way always finishes. Ships are GLB files converted by tools/private/convert_ships.py.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { sfx } from "./sfx";

// The lanes run parallel to the card row (the cards line up along direction ROW), some metres toward the viewer. At
// least 2.6 m keeps even the far side of a (4 m) ship in front of the menu panel when it passes it near the end.
const ROW = new THREE.Vector2(0.811, -0.584); // along the card row, to the right and away from the viewer
const TOWARD_VIEWER = new THREE.Vector2(0.584, 0.811);
const BIG_CARD = new THREE.Vector2(-0.51, -8.35);
const MIN_LANE = 2.6;
/** heading: the nose points back along the row, toward the viewer's left */
const HEADING = Math.atan2(-ROW.x, -ROW.y);
/** clearance under the ship's belly; the ship's own height is added on top */
const HOVER_GAP = 0.14;
// positions along a lane, in metres from the point abreast of the big card (positive: further right and back)
const START_U = 10; // the whole ship is past the right edge
const END_U = -6; // the whole ship is past the left edge (close to the viewer by then)
const BRAKE_TO_U = -1.2; // a cruising ship has slowed to a crawl here, in front of the big card
const LENGTH = 4.0; // metres, nose to tail
const ENTRY_SPEED = 11;
const CRAWL_SPEED = 0.45;
const CRAWL_TIME = 2.2;
const LAUNCH_ACCEL = 9;
/** seconds over which the launch thrust builds up, so the getaway starts smoothly */
const LAUNCH_RAMP = 0.9;
/** the models' nose points along +z (set to -1 if a model flies backwards) */
const NOSE = 1;
/** seconds between appearances while the home stays idle */
const GAP_MIN = 8;
const GAP_MAX = 18;

type Pattern = "cruise" | "through" | "race";
type Phase = "in" | "crawl" | "out" | "fast";

/** canopy glass: dark smoked tint with a hint of each team's colour (dark enough that the empty cockpit stays hidden) */
const CANOPY_TINT: [RegExp, string][] = [
  [/qirex/i, "#160a20"], // purple
  [/auricom/i, "#1e0a0e"], // red
  [/ag-systems|ag systems/i, "#0a1124"], // blue
  [/feisar/i, "#201006"], // orange
  [/piranha/i, "#0f1318"], // steel
];
const canopyTint = (url: string) => CANOPY_TINT.find(([re]) => re.test(url))?.[1] ?? "#0a0c12";

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** the engine glow at the tail */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(150,220,255,0.85)");
  r.addColorStop(0.6, "rgba(60,140,255,0.25)");
  r.addColorStop(1, "rgba(0,60,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Repaint a ship material as lacquered race paint: the converter gives liveries metalness 0.3, tech parts 0.55
 *  and glow decals an emissive map; all become physical materials with a clearcoat suited to the part. */
function lacquer(m: any): THREE.Material {
  if (!m?.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m;
  const glass = /glass/i.test(m.name || "");
  const glow = !!m.emissiveMap;
  const livery = !glass && !glow && Math.abs(m.metalness - 0.3) < 0.02;
  const pm = new THREE.MeshPhysicalMaterial({
    name: m.name, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, color: m.color, side: m.side,
    emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: glow ? 1.7 : 1,
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
    metalness: livery ? 0.22 : m.metalness, roughness: livery ? 0.3 : glow ? m.roughness : 0.38,
    clearcoat: glass ? 1 : livery ? 1 : glow ? 0 : 0.4, clearcoatRoughness: livery ? 0.07 : 0.2,
    specularIntensity: 1, envMapIntensity: livery ? 1.35 : 1.15,
  });
  m.dispose();
  return pm;
}

/** the soft shadow a hovering ship casts on the hangar floor */
function shadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.translate(32, 64);
  g.scale(1, 2);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.45, "rgba(255,255,255,.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(-32, -32, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ───────────── air shimmer ─────────────
// Heat haze in a short wake behind the tail: a pane that bends whatever the 3D layer has
// already drawn behind it (cards, their reflections, the ship's own tail), copied from the frame once per frame, plus
// faint light/dark ripples so it still reads over the painted floor, which lives in the page behind the canvas.
const HAZE_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const HAZE_FRAG = `
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform float uStrength;
uniform float uOpacity;
uniform float uWake;
uniform vec2 uFreq;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  // soft everywhere at the edges; the wake fades out with distance from the tail (u = 0 at the tail)
  float m = sin(3.14159 * vUv.y);
  m *= uWake > 0.5 ? smoothstep(0.0, 0.12, vUv.x) * pow(1.0 - vUv.x, 1.6) : sin(3.14159 * vUv.x);
  m *= uOpacity;
  if (m < 0.003) discard;
  // fine rising turbulence streaming back along the ship (about a dozen ripples per metre), two octaves
  vec2 q = vec2(vUv.x * uFreq.x + uTime * 7.0, vUv.y * uFreq.y - uTime * 9.0);
  float a = noise(q) + 0.5 * noise(q * 2.3 + 7.1);
  float b = noise(q + vec2(5.2, 1.3)) + 0.5 * noise(q * 2.1 - 3.7);
  vec2 off = (vec2(a, b) / 1.5 - 0.5) * uStrength * m;
  vec4 c = texture2D(tScene, gl_FragCoord.xy / uRes + off / uRes);
  // ripples of light and shade, for the parts of the floor that are painted behind the canvas
  float r = (a / 1.5 - 0.5) * 0.16 * m;
  float ra = abs(r);
  vec3 rc = r > 0.0 ? vec3(1.0) : vec3(0.16, 0.18, 0.29);
  // the copied frame is premultiplied: keep it that way and add the ripple over it
  gl_FragColor = vec4(c.rgb * m + rc * ra, c.a * m + ra);
}`;

/** one ship on its way across */
interface Pass {
  holder: THREE.Group;
  glow: THREE.Sprite;
  glowMat: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  haze: THREE.ShaderMaterial[];
  lane0: THREE.Vector2;
  lift: number;
  u: number;
  v: number;
  phase: Phase;
  /** seconds before it sets off (the racers after the first) */
  wait: number;
  crawlLeft: number;
  launchT: number;
  /** cruising speed for the fast patterns */
  topSpeed: number;
  whooshed: boolean;
}

export class Flyby {
  private loader = new GLTFLoader();
  private cache = new Map<string, Promise<THREE.Object3D | null>>();
  private passes: Pass[] = [];
  private loading = false;
  private nextAt = -1;
  private wasAllowed = false;
  private lastPicks: string[] = [];
  /** ships still to fly in this round: each one flies once before any comes back */
  private bag: string[] = [];
  private shadowTex = shadowTexture();
  private glowTex = glowTexture();

  /** the frame so far, for the shimmer to bend (copied once per frame, by the first shimmer drawn) */
  private sceneTex: THREE.FramebufferTexture | null = null;
  private copied = false;
  private disposed = false;
  private res = new THREE.Vector2();
  private framebufferOrigin = new THREE.Vector2();
  private time = 0;

  constructor(private scene: THREE.Scene, private maxAniso = 8, private renderer?: THREE.WebGLRenderer) {}

  private hazePane(w: number, h: number, wake: boolean): THREE.Mesh {
    const mat = new THREE.ShaderMaterial({
      vertexShader: HAZE_VERT, fragmentShader: HAZE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        tScene: { value: null }, uRes: { value: this.res }, uTime: { value: 0 }, uStrength: { value: 7 }, uOpacity: { value: 0 },
        uWake: { value: wake ? 1 : 0 }, uFreq: { value: new THREE.Vector2(w * 12, h * 12) },
      },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.rotation.y = Math.PI / 2; // along the ship: local +x runs toward the tail
    m.renderOrder = 20; // after the cards and the ship, so there's something to bend
    m.layers.set(1); // seen by the main camera only, never by the floor's mirror
    m.onBeforeRender = (r) => {
      if (this.copied || !this.renderer) return;
      r.getDrawingBufferSize(this.res);
      const w2 = Math.floor(this.res.x), h2 = Math.floor(this.res.y);
      if (!this.sceneTex || this.sceneTex.image.width !== w2 || this.sceneTex.image.height !== h2) {
        this.sceneTex?.dispose();
        this.sceneTex = new THREE.FramebufferTexture(w2, h2);
      }
      r.copyFramebufferToTexture(this.framebufferOrigin, this.sceneTex);
      mat.uniforms.tScene.value = this.sceneTex;
      this.copied = true;
    };
    m.onAfterRender = () => {
      mat.uniforms.tScene.value = this.sceneTex;
    };
    mat.uniforms.tScene.value = this.sceneTex;
    return m;
  }

  private load(url: string): Promise<THREE.Object3D | null> {
    let p = this.cache.get(url);
    if (!p) {
      p = new Promise((resolve) => {
        this.loader.load(
          url,
          (g) => {
            g.scene.traverse((o: any) => {
              if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(lacquer) : lacquer(o.material);
              const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
              for (const m of mats) {
                // sharper liveries at the steep angle we see them from
                for (const key of ["map", "normalMap", "emissiveMap"]) {
                  const tex = m[key];
                  if (tex) {
                    tex.anisotropy = Math.min(8, this.maxAniso);
                    tex.needsUpdate = true;
                  }
                }
                if ("envMapIntensity" in m) m.envMapIntensity = 1.2;
                // canopies: dark tinted glass you can't see into (the models have no pilot or cockpit inside), glossy
                // enough to catch the hangar's light, with a hint of the team's colour
                if (/glass/i.test(m.name || "")) {
                  m.map = null;
                  m.color?.set?.(canopyTint(url));
                  m.transparent = false;
                  m.opacity = 1;
                  m.depthWrite = true;
                  m.metalness = 0.6;
                  m.roughness = 0.07;
                  m.envMapIntensity = 1.6;
                  m.needsUpdate = true;
                }
              }
            });
            resolve(g.scene);
          },
          undefined,
          (e) => {
            console.warn("[FeisarHome] ship", url, e);
            resolve(null);
          },
        );
      });
      this.cache.set(url, p);
    }
    return p;
  }

  /** called every frame by the engine. `ships` empty (or fly-bys off) means nothing ever flies; `allowed` is whether
   *  the home has been idle long enough for a new appearance to start */
  update(dt: number, now: number, ships: string[], allowed: boolean) {
    this.copied = false;
    this.time += dt;
    const forced = (globalThis as any).__fhFlybyNow; // preview hook: start one right away
    if (!this.passes.length && !this.loading) {
      if (!ships.length) {
        this.nextAt = -1;
      } else if (forced) {
        (globalThis as any).__fhFlybyNow = false;
        this.start(ships);
      } else if (!allowed) {
        this.nextAt = -1; // input resets the wait: the next one comes a little after the home goes idle again
      } else {
        if (this.nextAt < 0 || !this.wasAllowed) this.nextAt = now + rand(2, 6);
        if (now >= this.nextAt) this.start(ships);
      }
    }
    this.wasAllowed = allowed;

    for (const p of [...this.passes]) {
      this.advance(p, dt);
      if (p.u < END_U) this.remove(p, now);
    }
  }

  private advance(p: Pass, dt: number) {
    if (p.wait > 0) {
      p.wait -= dt;
      p.holder.visible = false;
      return;
    }
    p.holder.visible = true;
    if (!p.whooshed) {
      p.whooshed = true;
      sfx(p.phase === "fast" ? "flyOut" : "flyIn");
    }
    // speed. Cruise: brake on entry down to a crawl, hold, then accelerate away; every change is eased (the target
    // speed is followed smoothly, the launch thrust builds up over LAUNCH_RAMP). Fast patterns: flat out all the way.
    let target = p.v;
    if (p.phase === "in") {
      const k = Math.max(0, Math.min(1, (p.u - BRAKE_TO_U) / (START_U - BRAKE_TO_U)));
      target = CRAWL_SPEED + (ENTRY_SPEED - CRAWL_SPEED) * k * k * (3 - 2 * k);
      if (p.u <= BRAKE_TO_U + 0.02) {
        p.phase = "crawl";
        p.crawlLeft = CRAWL_TIME;
      }
    } else if (p.phase === "crawl") {
      target = CRAWL_SPEED;
      p.crawlLeft -= dt;
      if (p.crawlLeft <= 0) {
        p.phase = "out";
        p.launchT = 0;
        sfx("flyOut");
      }
    } else if (p.phase === "fast") {
      target = p.topSpeed;
    }
    if (p.phase === "out") {
      p.launchT += dt;
      const r = Math.min(1, p.launchT / LAUNCH_RAMP);
      p.v += LAUNCH_ACCEL * r * r * (3 - 2 * r) * dt;
    } else {
      p.v += (target - p.v) * (1 - Math.exp(-dt * 5));
    }
    p.u -= p.v * dt;
    const hold = (globalThis as any).__fhFlybyHold; // preview hook: park the (first) ship at this lane position
    if (typeof hold === "number" && p === this.passes[0]) p.u = hold;

    // it hangs perfectly level and steady in the air: no bob, no roll, no tilt
    const at = p.lane0.clone().addScaledVector(ROW, p.u);
    p.holder.position.set(at.x, HOVER_GAP + p.lift, at.y);

    // engine glow: bright at speed, a soft idle while crawling
    const thrust = p.phase === "crawl" ? 0.35 : p.phase === "in" ? 0.5 : 1;
    p.glowMat.opacity = thrust;
    p.glow.scale.setScalar(0.45 + thrust * 0.55);
    // shimmer: the wake behind the tail grows with thrust
    const [wake] = p.haze;
    for (const h of p.haze) {
      h.uniforms.uTime.value = this.time;
      h.uniforms.tScene.value = this.sceneTex;
    }
    wake.uniforms.uOpacity.value = p.holder.visible ? 0.5 + thrust * 0.5 : 0;
    wake.uniforms.uStrength.value = 4 + thrust * 6;
  }

  private pickShips(ships: string[], n: number): string[] {
    const shuffle = (a: string[]) => {
      for (let k = a.length - 1; k > 0; k--) {
        const r = Math.floor(Math.random() * (k + 1));
        [a[k], a[r]] = [a[r], a[k]];
      }
      return a;
    };
    this.bag = this.bag.filter((s) => ships.includes(s));
    const chosen: string[] = [];
    const pick = (globalThis as any).__fhFlybyShip; // preview hook: fly this ship first (part of its file name)
    const forced = pick ? ships.find((s) => s.includes(pick)) : undefined;
    if (forced) {
      chosen.push(forced);
      this.bag = this.bag.filter((s) => s !== forced);
    }
    while (chosen.length < Math.min(n, ships.length)) {
      if (!this.bag.length) {
        // a new round: everything again, shuffled, but never starting with a ship that has just flown
        const fresh = ships.filter((s) => !chosen.includes(s));
        const recent = fresh.filter((s) => this.lastPicks.includes(s));
        this.bag = [...shuffle(fresh.filter((s) => !this.lastPicks.includes(s))), ...shuffle(recent)];
        if (!this.bag.length) break;
      }
      chosen.push(this.bag.shift()!);
    }
    this.lastPicks = chosen;
    return chosen;
  }

  private async start(ships: string[]) {
    this.loading = true;
    const forcedPattern = (globalThis as any).__fhFlybyPattern as Pattern | undefined; // preview hook
    const roll = Math.random();
    const pattern: Pattern = forcedPattern ?? (roll < 0.45 ? "cruise" : roll < 0.75 ? "through" : "race");
    const count = pattern === "race" ? (ships.length > 2 && Math.random() < 0.55 ? 3 : Math.min(2, ships.length)) : 1;
    const urls = this.pickShips(ships, count);
    const models = await Promise.all(urls.map((u) => this.load(u)));
    if (this.disposed) return;
    this.loading = false;
    const ok = models.map((m, i) => (m ? { src: m, url: urls[i] } : null)).filter(Boolean) as { src: THREE.Object3D; url: string }[];
    if (!ok.length) {
      this.nextAt = performance.now() / 1000 + 20;
      return;
    }
    // race: slightly different lanes, a fraction of a second apart, a little different in pace
    const lanes = pattern === "race" ? [MIN_LANE, MIN_LANE + 0.6, MIN_LANE + 0.3].slice(0, ok.length) : [MIN_LANE];
    const race = pattern === "race";
    ok.forEach(({ src }, i) => {
      const fast = pattern !== "cruise";
      this.addPass(src, lanes[i % lanes.length], {
        phase: fast ? "fast" : "in",
        topSpeed: pattern === "through" ? rand(14, 17) : rand(15, 18),
        wait: race ? i * rand(0.45, 0.9) : 0,
      });
    });
  }

  private addPass(src: THREE.Object3D, lane: number, o: { phase: Phase; topSpeed: number; wait: number }) {
    const model = src.clone(true);
    // fit to LENGTH along its long (z) axis, centred
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const k = LENGTH / Math.max(0.001, size.z);
    model.position.sub(centre);
    const scaled = new THREE.Group();
    scaled.add(model);
    scaled.scale.setScalar(k);
    scaled.rotation.y = NOSE > 0 ? 0 : Math.PI; // nose along +z inside the heading
    const glowMat = new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0.02, -(LENGTH / 2 + 0.05)); // at the tail
    // contact shadow on the floor right under it (the holder sits at HOVER_GAP + half the ship's height)
    const lift = (size.y * k) / 2;
    const shadowMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, color: "#1b1f3c", transparent: true, opacity: 0.5, depthWrite: false });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * k * 1.5, LENGTH * 1.12), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -(HOVER_GAP + lift) + 0.004;
    shadow.renderOrder = 0.9;
    const holder = new THREE.Group(); // position / heading
    // shimmer: a wake of hot air trailing behind the tail
    const WAKE = 2.6;
    const wake = this.hazePane(WAKE, lift * 2 + 0.35, true);
    wake.position.set(0, 0, -(LENGTH / 2 + WAKE / 2) + 0.15);
    holder.add(scaled, glow, shadow, wake);
    holder.rotation.set(0, HEADING, 0);
    holder.visible = o.wait <= 0;
    this.scene.add(holder);
    this.passes.push({
      holder, glow, glowMat, shadow, haze: [wake.material as THREE.ShaderMaterial],
      lane0: BIG_CARD.clone().addScaledVector(TOWARD_VIEWER, lane), lift,
      u: START_U, v: o.phase === "fast" ? o.topSpeed : ENTRY_SPEED, phase: o.phase, wait: o.wait, crawlLeft: 0,
      launchT: 0, topSpeed: o.topSpeed, whooshed: false,
    });
  }

  private remove(p: Pass, now: number) {
    this.scene.remove(p.holder);
    p.glowMat.dispose();
    p.shadow.geometry.dispose();
    p.holder.traverse((o: any) => {
      if (o.material?.isShaderMaterial) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    (p.shadow.material as THREE.Material).dispose();
    this.passes = this.passes.filter((x) => x !== p);
    if (!this.passes.length) this.nextAt = now + rand(GAP_MIN, GAP_MAX);
  }

  dispose() {
    this.disposed = true;
    for (const p of [...this.passes]) this.remove(p, 0);
    this.glowTex.dispose();
    this.shadowTex.dispose();
    this.sceneTex?.dispose();
    for (const pending of this.cache.values()) void pending.then(model => {
      const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
      model?.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        resources.add(node.geometry);
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          resources.add(material);
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) resources.add(value);
        }
      });
      resources.forEach(resource => resource.dispose());
    });
    this.cache.clear();
  }
}
