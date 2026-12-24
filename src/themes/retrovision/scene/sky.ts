// The night outside, when it isn't raining (the rain is weather.ts):
//   snow   — flakes drifting past at every depth, frost creeping in from the corners of the glass, a low pale sky
//            lit from below by the city
//   stars  — a clear sky full of twinkling stars and a faint Milky Way, now and then a shooting star; very
//            occasionally a starfall (a meteor shower) for a couple of minutes
//   aurora — the stars, and slow green-to-violet curtains rippling over the skyline (a faint green in the room)
// and, very rarely and whatever the weather, something else: the far side of the city burns, searchlights sweep up
// out of it, a siren wails, and a giant monster, a flat cardboard cutout of one, sways slowly to and fro behind the
// buildings. It's never on the calendar, and it's gone after a couple of minutes.
import * as THREE from "three";
import { canvas, rng, texFrom } from "./tex";

export type SkyKind = "clear" | "snow" | "stars" | "aurora" | "rain";
interface Geo { cx: number; cy: number; ww: number; wh: number; glassZ: number; back: number; depth: number }

const basic = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...o });

/** a vertical gradient texture (top colour → bottom colour) */
function grad(stops: [number, string][], w = 4, h = 128) {
  const [c, g] = canvas(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  return texFrom(c);
}

/** a soft round dot, for snowflakes */
function dot() {
  const [c, g] = canvas(32, 32);
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.4, "rgba(255,255,255,0.8)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return texFrom(c);
}

/** the monster, as a flat cardboard cutout cut with scissors (every edge a straight, sharp cut): stocky and upright,
 *  leaning a little forward, its head thrust out with the jaw open on notched teeth, short clawed arms raised, thick
 *  legs, and a long tail curling up behind; dense sawtooth spikes all the way down its back and along the tail,
 *  biggest between the shoulders. Black, with the lighter card showing along every cut. */
function cutout() {
  const [c, g] = canvas(512, 512);
  const BODY: [number, number][] = [
    // the tail's inner edge, from its curled-up tip to the hips
    [20, 296], [38, 320], [46, 358], [56, 396], [78, 430], [110, 452], [150, 462], [190, 452],
    // up the back to the neck
    [198, 420], [200, 380], [206, 340], [218, 300], [234, 262], [254, 226], [276, 194], [298, 166], [312, 146],
    // the head: the skull, the heavy brow, the snout thrust forward
    [324, 128], [342, 114], [366, 108], [392, 112], [412, 120], [426, 132], [448, 142], [464, 154],
    // the upper teeth
    [456, 160], [450, 156], [446, 164], [440, 159], [434, 167], [424, 165], [412, 170],
    // the lower jaw and its teeth, the throat
    [442, 180], [436, 186], [430, 181], [422, 190], [414, 186], [402, 194], [390, 204], [380, 222], [374, 252],
    // the arm, raised, three claws
    [380, 264], [406, 274], [420, 292], [432, 290], [424, 298], [434, 304], [420, 306], [426, 314], [410, 308], [394, 294], [378, 288],
    // the belly, the front leg, its clawed foot
    [374, 322], [368, 362], [380, 394], [386, 432], [382, 462], [404, 478], [398, 482], [412, 488], [394, 490], [402, 496], [330, 498], [334, 472], [330, 442],
    // between the legs, the back leg
    [308, 426], [288, 432], [284, 462], [292, 482], [302, 498], [232, 500],
    // the tail's outer edge, back round to the tip
    [180, 500], [116, 490], [66, 468], [32, 436], [12, 390], [8, 340],
  ];
  // the spine the spikes grow from: neck → back → tail tip
  const SPINE: [number, number][] = [
    [312, 146], [298, 166], [276, 194], [254, 226], [234, 262], [218, 300], [206, 340], [200, 380], [198, 420], [190, 452],
    [150, 462], [110, 452], [78, 430], [56, 396], [46, 358], [38, 320], [24, 300],
  ];
  const segs: number[] = [0];
  for (let i = 1; i < SPINE.length; i++) segs.push(segs[i - 1] + Math.hypot(SPINE[i][0] - SPINE[i - 1][0], SPINE[i][1] - SPINE[i - 1][1]));
  const total = segs[segs.length - 1];
  const at = (d: number) => {
    let i = 1;
    while (i < segs.length - 1 && segs[i] < d) i++;
    const k = (d - segs[i - 1]) / (segs[i] - segs[i - 1]);
    const [x0, y0] = SPINE[i - 1], [x1, y1] = SPINE[i];
    const tl = Math.hypot(x1 - x0, y1 - y0) || 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, tx: (x1 - x0) / tl, ty: (y1 - y0) / tl };
  };
  const SPIKES: [number, number][][] = [];
  const r = rng(1954);
  for (let d = 8; d < total - 6; d += 12.5) {
    const u = d / total;
    const p = at(d);
    // outward from the back (and up off the tail)
    const nx = -p.ty, ny = p.tx;
    const h = 7 + 38 * Math.exp(-(((u - 0.27) / 0.21) ** 2)) + (r() - 0.5) * 5;
    const w = Math.max(7, h * 0.42);
    // each one raked back toward the tail, the big ones with a second, smaller point beside the first
    const tip: [number, number] = [p.x + nx * h + p.tx * h * 0.28, p.y + ny * h + p.ty * h * 0.28];
    const b0: [number, number] = [p.x - p.tx * w * 0.6 - nx * 3, p.y - p.ty * w * 0.6 - ny * 3];
    const b1: [number, number] = [p.x + p.tx * w * 0.6 - nx * 3, p.y + p.ty * w * 0.6 - ny * 3];
    if (h > 26) {
      const mid: [number, number] = [p.x + nx * h * 0.42 + p.tx * w * 0.25, p.y + ny * h * 0.42 + p.ty * w * 0.25];
      const side: [number, number] = [p.x + nx * h * 0.68 + p.tx * w * 0.7, p.y + ny * h * 0.68 + p.ty * w * 0.7];
      SPIKES.push([b0, tip, mid, side, b1]);
    } else SPIKES.push([b0, tip, b1]);
  }
  const shape = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  const all = [BODY, ...SPIKES];
  // the card along the cuts, then the black over it
  g.lineJoin = "miter";
  g.miterLimit = 4;
  g.lineWidth = 7;
  g.strokeStyle = "#6a5642";
  for (const q of all) {
    shape(q);
    g.stroke();
  }
  g.fillStyle = "#0a0710";
  for (const q of all) {
    shape(q);
    g.fill();
  }
  // the eye, a glint under the brow
  g.fillStyle = "#ffb070";
  shape([[392, 126], [404, 124], [400, 130]]);
  g.fill();
  // a crease where the card's been bent
  g.strokeStyle = "rgba(106,86,66,0.45)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(252, 250);
  g.lineTo(322, 392);
  g.stroke();
  return texFrom(c);
}

/** flames along a strip: tongues of orange and yellow (redrawn now and then so they flicker) */
function drawFlames(g: CanvasRenderingContext2D, w: number, h: number, r: () => number) {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x = r() * w, fh = h * (0.25 + r() * 0.75), fw = 6 + r() * 16;
    const gr = g.createLinearGradient(0, h, 0, h - fh);
    gr.addColorStop(0, "rgba(255,210,120,0.95)");
    gr.addColorStop(0.4, "rgba(255,120,40,0.8)");
    gr.addColorStop(1, "rgba(160,30,10,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - fw, h);
    g.quadraticCurveTo(x - fw * 0.4, h - fh * 0.6, x + (r() - 0.5) * fw, h - fh);
    g.quadraticCurveTo(x + fw * 0.4, h - fh * 0.5, x + fw, h);
    g.fill();
  }
}

const METEOR_Z = -38.5;

type Meteor = { on: boolean; p: THREE.Vector3; v: THREE.Vector3; len: number; width: number; light: number; life: number; max: number };

export class SkyFx {
  group = new THREE.Group();
  /** how much of each is showing (0..1) */
  snow = 0;
  stars = 0;
  aurora = 0;
  kaiju = 0;
  /** the rare ones: when they started (or -1), how long they last */
  private starfallAt = -1;
  private starfallDur = 0;
  private kaijuAt = -1;
  private kaijuDur = 0;
  private lastKind: SkyKind = "clear";
  private nextRoll = 30;
  private r = rng(9091);

  // stars and the Milky Way
  private starMat: THREE.ShaderMaterial;
  // aurora
  private milky: THREE.MeshBasicMaterial;
  private curtains: THREE.ShaderMaterial[] = [];
  private auroraLight: THREE.HemisphereLight;
  // meteors
  private meteors: Meteor[] = [];
  private meteorGeo: THREE.BufferGeometry;
  private nextMeteor = 12;
  private burstLeft = 0;
  private showerSlope = 0.48;
  private showerDirection = 1;
  // snow
  private flakes: { x: number; y: number; z: number; v: number; ph: number }[] = [];
  private flakeGeo: THREE.BufferGeometry;
  private flakeMat: THREE.PointsMaterial;
  private snowSky: THREE.MeshBasicMaterial;
  private windowSnow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private snowTime = 0;
  private farSnow: { mat: THREE.MeshBasicMaterial; tex: THREE.Texture };
  private box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  // the kaiju night
  private fireGlow: THREE.MeshBasicMaterial;
  private flames: { mat: THREE.MeshBasicMaterial; g: CanvasRenderingContext2D; c: HTMLCanvasElement; tex: THREE.Texture; at: number };
  private smoke: { mat: THREE.MeshBasicMaterial; tex: THREE.Texture }[] = [];
  private beams: { mesh: THREE.Mesh; ph: number; sp: number }[] = [];
  private beamMat: THREE.MeshBasicMaterial;
  private monster: THREE.Mesh;
  private monsterMat: THREE.MeshBasicMaterial;
  private fireLight: THREE.DirectionalLight;

  constructor(parent: THREE.Object3D, private w: Geo) {
    const { cx, cy, back } = w;
    const R = rng(4711);

    // ── stars: points that twinkle each at their own pace, behind the clouds
    const N = 1100;
    const pos = new Float32Array(N * 3), ph = new Float32Array(N), sz = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = cx - 26 + R() * 58;
      pos[i * 3 + 1] = cy + 0.5 + Math.pow(R(), 0.8) * 22;
      pos[i * 3 + 2] = -39;
      ph[i] = R();
      sz[i] = 1 + Math.pow(R(), 3) * 3.2;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    sg.setAttribute("ph", new THREE.BufferAttribute(ph, 1));
    sg.setAttribute("sz", new THREE.BufferAttribute(sz, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, a: { value: 0 } },
      vertexShader: `attribute float ph; attribute float sz; uniform float t; uniform float a; varying float vA;
        void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
          float tw = 0.6 + 0.4 * sin(t * (1.2 + ph * 2.6) + ph * 40.0);
          vA = a * tw * (0.45 + 0.55 * step(2.0, sz)); gl_PointSize = sz; }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
          gl_FragColor = vec4(0.86, 0.9, 1.0, vA * smoothstep(0.5, 0.0, r)); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(sg, this.starMat);
    stars.frustumCulled = false;
    this.group.add(stars);
    // the Milky Way: a soft, grainy band across the sky
    const [mc, mg] = canvas(512, 128);
    for (let i = 0; i < 2600; i++) {
      const x = R() * 512, y = 64 + (R() + R() + R() - 1.5) * 40;
      mg.fillStyle = `rgba(200,205,255,${0.05 + R() * 0.12})`;
      mg.fillRect(x, y, 1.5, 1.5);
    }
    const mgr = mg.createLinearGradient(0, 0, 0, 128);
    mgr.addColorStop(0, "rgba(150,150,220,0)");
    mgr.addColorStop(0.5, "rgba(150,150,220,0.14)");
    mgr.addColorStop(1, "rgba(150,150,220,0)");
    mg.fillStyle = mgr;
    mg.fillRect(0, 0, 512, 128);
    this.milky = basic({ map: texFrom(mc), blending: THREE.AdditiveBlending, opacity: 0 });
    const mw = new THREE.Mesh(new THREE.PlaneGeometry(60, 10), this.milky);
    mw.position.set(cx + 4, cy + 10, -39.2);
    mw.rotation.z = 0.45;
    this.group.add(mw);

    // ── the aurora: three curtains, rippling
    for (let i = 0; i < 3; i++) {
      const m = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, a: { value: 0 }, seed: { value: i * 1.7 + 0.3 } },
        vertexShader: `uniform float t; uniform float seed; varying vec2 vUv;
          void main(){ vUv = uv; vec3 p = position;
            p.y += sin(p.x * 0.18 + t * 0.22 + seed) * 1.4 + sin(p.x * 0.07 - t * 0.12 + seed * 2.0) * 1.8;
            p.z += sin(p.x * 0.11 + t * 0.15 + seed) * 2.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `uniform float t; uniform float a; uniform float seed; varying vec2 vUv;
          void main(){
            float n = 0.5 + 0.5 * sin(vUv.x * 46.0 + t * 0.7 + seed * 5.0);
            n *= 0.55 + 0.45 * sin(vUv.x * 11.0 - t * 0.31 + seed);
            float fold = 0.6 + 0.4 * sin(vUv.x * 3.0 + t * 0.09 + seed);
            vec3 green = vec3(0.25, 1.0, 0.55), violet = vec3(0.6, 0.3, 0.95);
            vec3 col = mix(green, violet, smoothstep(0.25, 1.0, vUv.y));
            float al = a * pow(1.0 - vUv.y, 1.3) * smoothstep(0.0, 0.07, vUv.y) * (0.25 + 0.75 * n) * fold
                     * smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
            gl_FragColor = vec4(col, al * 0.95); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cur = new THREE.Mesh(new THREE.PlaneGeometry(38 - i * 6, 11, 96, 1), m);
      cur.position.set(cx + 1 + i * 4, cy + 4.6 + i * 1.1, -36.5 + i * 0.6);
      cur.rotation.z = -0.06 + i * 0.05;
      cur.frustumCulled = false;
      this.group.add(cur);
      this.curtains.push(m);
    }
    this.auroraLight = new THREE.HemisphereLight(0x5affa0, 0x201040, 0);
    this.group.add(this.auroraLight);

    // One small mesh for every active meteor. UV runs from the fading tail to the bright head.
    const slots = 32;
    const uv = new Float32Array(slots * 8);
    const indices = new Uint16Array(slots * 6);
    for (let i = 0; i < slots; i++) {
      this.meteors.push({on:false,p:new THREE.Vector3(),v:new THREE.Vector3(),len:0,width:0,light:0,life:0,max:1});
      uv.set([0,0, 1,0, 0,1, 1,1], i * 8);
      const j = i * 4;
      indices.set([j,j+1,j+2,j+1,j+3,j+2], i * 6);
    }
    this.meteorGeo = new THREE.BufferGeometry();
    this.meteorGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(slots * 12), 3).setUsage(THREE.DynamicDrawUsage));
    this.meteorGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.meteorGeo.setAttribute("strength", new THREE.BufferAttribute(new Float32Array(slots * 4), 1).setUsage(THREE.DynamicDrawUsage));
    this.meteorGeo.setIndex(new THREE.BufferAttribute(indices, 1));
    this.meteorGeo.setDrawRange(0, 0);
    const trails = new THREE.Mesh(this.meteorGeo, new THREE.ShaderMaterial({
      vertexShader: `attribute float strength; varying vec2 trail; varying float a;
        void main(){ trail=uv; a=strength; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 trail; varying float a;
        void main() {
          float across = abs(trail.y * 2.0 - 1.0);
          float width = mix(0.10,0.66,trail.x);
          float halo = exp(-4.5 * across * across / width) * 0.32;
          float core = 1.0 - smoothstep(0.08,0.37,across / width);
          float head = smoothstep(0.65,0.97,trail.x);
          float fade = pow(trail.x,1.35) * (1.0 - smoothstep(0.96,1.0,trail.x));
          vec3 col = mix(vec3(0.34,0.65,1.0),vec3(1.0,0.91,0.76),head + (1.0-head)*core*.55);
          gl_FragColor=vec4(col, a * fade * (halo + core * 0.72));
        }`,
      blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    }));
    // Place the mesh itself in the sky so transparent clouds and scenery sort in front of it.
    trails.position.z = METEOR_Z;
    trails.frustumCulled = false;
    this.group.add(trails);

    // ── snow: flakes falling outside (each at its own depth and pace), a far haze of it, a pale low sky, frost on the glass
    this.box = { x0: cx - 2.6, x1: cx + 2.6, y0: cy - 2.8, y1: cy + 2.6, z0: back - w.depth - 0.2, z1: back - 9 };
    const FN = 1500;
    const fp = new Float32Array(FN * 3);
    for (let i = 0; i < FN; i++)
      this.flakes.push({ x: this.box.x0 + R() * (this.box.x1 - this.box.x0), y: this.box.y0 + R() * (this.box.y1 - this.box.y0), z: this.box.z0 + (this.box.z1 - this.box.z0) * Math.pow(R(), 1.5), v: 0.45 + R() * 0.6, ph: R() * 6.28 });
    this.flakeGeo = new THREE.BufferGeometry();
    this.flakeGeo.setAttribute("position", new THREE.BufferAttribute(fp, 3));
    this.flakeMat = new THREE.PointsMaterial({ map: dot(), size: 0.03, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0, color: 0xeef0ff, fog: false });
    const fl = new THREE.Points(this.flakeGeo, this.flakeMat);
    fl.frustumCulled = false;
    this.group.add(fl);
    const [fc, fg] = canvas(128, 256);
    const fr = rng(31);
    for (let i = 0; i < 160; i++) {
      fg.fillStyle = `rgba(235,240,255,${0.2 + fr() * 0.5})`;
      fg.beginPath();
      fg.arc(fr() * 128, fr() * 256, 0.6 + fr() * 1.2, 0, Math.PI * 2);
      fg.fill();
    }
    const ft = texFrom(fc, [8, 3]);
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    this.farSnow = { mat: basic({ map: ft, opacity: 0 }), tex: ft };
    const far = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), this.farSnow.mat);
    far.position.set(cx, cy - 0.5, back - 6);
    this.group.add(far);
    this.snowSky = basic({ map: grad([[0, "rgba(58,50,82,1)"], [0.65, "rgba(96,78,104,0.96)"], [1, "rgba(140,104,100,0.85)"]]), opacity: 0 });
    const ss = new THREE.Mesh(new THREE.PlaneGeometry(70, 26), this.snowSky);
    ss.position.set(cx + 4, cy + 6, -33.5);
    this.group.add(ss);
    this.windowSnow = new THREE.Mesh(
      new THREE.PlaneGeometry(w.ww, w.wh),
      new THREE.ShaderMaterial({
        uniforms: { bank: {value:0}, frost: {value:0} },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec2 pane;
          void main() {
            pane = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec2 pane;
          uniform float bank;
          uniform float frost;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
          }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                       mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
          }
          // Branching ice drawn in overlapping, differently angled patches.
          float crystal(vec2 p) {
            vec2 cell = floor(p);
            vec2 q = fract(p) - vec2(.5) + vec2(hash(cell), hash(cell+5.0))*.26 - .13;
            float angle = atan(q.y, q.x) + hash(cell+13.0)*6.28318;
            float radius = length(q);
            float spoke = abs(sin(angle*3.0))*radius;
            float stem = 1.0 - smoothstep(.01,.024,spoke);
            float branch = 1.0 - smoothstep(.009,.022,abs(fract(radius*9.0+spoke*5.0)-.5)/9.0);
            branch *= 1.0-smoothstep(.032,.09,spoke);
            return max(stem,branch*.72)*(1.0-smoothstep(.22,.48,radius));
          }
          float snowRelief(vec2 p) {
            return noise(p * vec2(8.0, 13.0)) * .62 +
                   noise(p * vec2(29.0, 37.0)) * .28 +
                   noise(p * vec2(79.0, 91.0)) * .10;
          }

          void main() {
            vec2 uv = pane;
            float drift = noise(vec2(uv.x*7.0,3.0))*.14 + noise(vec2(uv.x*20.0,6.0))*.027 - .062;
            float depth = bank + drift*smoothstep(0.0,.13,bank) - uv.y;
            float edgeGrain = noise(vec2(uv.x*118.0,uv.y*62.0));
            float snow = smoothstep(-.006,.014,depth + (edgeGrain-.5)*.014) * smoothstep(0.0,.018,bank);
            float grain = noise(uv*vec2(161.0,177.0));
            vec3 snowColor = vec3(.59,.66,.79);
            if (snow > 0.0) {
              // Layer rounded powder clumps over the older, compressed snow below the lip.
              float relief = snowRelief(uv);
              float north = snowRelief(uv + vec2(-.006,.012));
              float shading = clamp((relief-north)*2.4, -.24, .24);
              float rim = 1.0 - smoothstep(.008,.085,depth);
              float tip = 1.0 - smoothstep(.001,.026,abs(depth-.008));
              float bands = sin((uv.y + drift*.56 + relief*.047)*91.0);
              float layer = smoothstep(.57,.96,bands) * smoothstep(.37,.68,relief);
              float packed = smoothstep(.07,.52,depth) * smoothstep(.49,.83,relief);
              float blend = clamp(.39 + rim*.20 + tip*.13 + (relief-.5)*.35
                                  + shading - layer*.10 - packed*.14, 0.0, 1.0);
              snowColor = mix(vec3(.30,.40,.59),vec3(.88,.92,1.0),blend);
              float powder = smoothstep(.64,.92,grain);
              float speckle = smoothstep(.86,.99,edgeGrain) * powder;
              snowColor += vec3(.10,.11,.13)*(powder*.30 + speckle*.38);
            }

            vec2 edge = min(uv,1.0-uv);
            float distanceToRim = min(edge.x, min(uv.y*.75,(1.0-uv.y)*.8));
            float pattern = noise(uv*vec2(12,14))*.10 + noise(uv*94.0)*.026;
            float ice = smoothstep(-.028,.042,frost*.64-distanceToRim-pattern) * smoothstep(0.0,.065,frost);
            float crystals = max(crystal(uv*vec2(12,14)),crystal(uv*vec2(24,28)+3.1)*.61);
            float iceAlpha = ice*(.18+crystals*.65+grain*.07);
            vec3 iceColor = mix(vec3(.52,.65,.87),vec3(.93,.96,1.0),crystals);
            float alpha = snow + iceAlpha*(1.0-snow);
            vec3 color = mix(iceColor,snowColor,snow/max(alpha,.001));
            gl_FragColor = vec4(color,alpha);
            #include <colorspace_fragment>
          }`,
      }),
    );
    // The glass layer stays inside the opening and behind the sash.
    this.windowSnow.position.set(cx, cy, w.glassZ + .004);
    this.windowSnow.renderOrder = 3;
    this.windowSnow.visible = false;
    this.group.add(this.windowSnow);

    // ── the kaiju night
    const kg = new THREE.Group();
    this.fireGlow = basic({ map: grad([[0, "rgba(255,90,30,0)"], [0.55, "rgba(255,90,30,0.35)"], [1, "rgba(255,150,60,0.9)"]]), blending: THREE.AdditiveBlending, opacity: 0 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), this.fireGlow);
    glow.position.set(cx + 2, cy - 0.5, -27.5);
    kg.add(glow);
    const [flc, flg] = canvas(512, 64);
    drawFlames(flg, 512, 64, rng(3));
    const flt = texFrom(flc);
    this.flames = { mat: basic({ map: flt, blending: THREE.AdditiveBlending, opacity: 0 }), g: flg, c: flc, tex: flt, at: 0 };
    const flm = new THREE.Mesh(new THREE.PlaneGeometry(30, 2.4), this.flames.mat);
    flm.position.set(cx + 2, cy - 1.7, -25.6);
    kg.add(flm);
    for (let i = 0; i < 3; i++) {
      const [sc, sg2] = canvas(64, 256);
      const sr = rng(90 + i);
      for (let k = 0; k < 120; k++) {
        const y = sr() * 256, x = 32 + (sr() - 0.5) * (14 + (256 - y) * 0.2);
        const rr = 8 + sr() * 18;
        const rg = sg2.createRadialGradient(x, y, 0, x, y, rr);
        rg.addColorStop(0, "rgba(30,22,30,0.35)");
        rg.addColorStop(1, "rgba(30,22,30,0)");
        sg2.fillStyle = rg;
        sg2.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      const st = texFrom(sc, [1, 1]);
      st.wrapT = THREE.RepeatWrapping;
      const mat = basic({ map: st, opacity: 0 });
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(4, 14), mat);
      sm.position.set(cx - 5 + i * 6.5, cy + 4.5, -26.2);
      kg.add(sm);
      this.smoke.push({ mat, tex: st });
    }
    // searchlights: long cones of pale light from the city, sweeping the sky
    this.beamMat = basic({ map: grad([[0, "rgba(210,225,255,0)"], [0.7, "rgba(210,225,255,0.12)"], [1, "rgba(230,240,255,0.5)"]]), blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.CylinderGeometry(1.1, 0.06, 20, 20, 1, true);
      geo.translate(0, 10, 0);
      const b = new THREE.Mesh(geo, this.beamMat);
      b.position.set(cx - 7 + i * 4.6, cy - 2.4, -23.5 + (i % 2) * 1.5);
      kg.add(b);
      this.beams.push({ mesh: b, ph: R() * 6.28, sp: 0.18 + R() * 0.16 });
    }
    // the monster itself
    this.monsterMat = basic({ map: cutout(), opacity: 0, alphaTest: 0.05 });
    this.monster = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), this.monsterMat);
    this.monster.position.set(cx, cy - 0.2, -19);
    kg.add(this.monster);
    this.fireLight = new THREE.DirectionalLight(0xff7a3a, 0);
    this.fireLight.position.set(cx + 1, cy + 1, back - 5);
    this.fireLight.target.position.set(cx - 1.5, 0.4, back + 2);
    kg.add(this.fireLight, this.fireLight.target);
    this.group.add(kg);

    this.group.userData.noSnap = true;
    parent.add(this.group);
  }

  /** the rare ones, now (for trying them out) */
  starfallNow(t: number) {
    this.starfallAt = t;
    this.starfallDur = 120;
    this.nextMeteor = t;
    this.burstLeft = 0;
    this.showerDirection = this.r() < .5 ? -1 : 1;
    this.showerSlope = .24 + this.r() * .19;
  }
  kaijuNow(t: number) {
    this.kaijuAt = t;
    this.kaijuDur = 160;
  }

  /** each frame: `kind` is the weather (rain covers everything but the kaiju night) */
  tick(t: number, dt: number, kind: SkyKind, viewer: THREE.Vector3, advancedWeather: boolean) {
    const ease = (cur: number, want: number, s: number) => cur + (want - cur) * (1 - Math.exp(-dt / s));
    const r = this.r;
    // the rare ones: rolled once a minute (and starfall, sometimes, the moment the stars are chosen)
    if (kind === "stars" && this.lastKind !== "stars" && r() < 0.16) this.starfallNow(t);
    this.lastKind = kind;
    if (t > this.nextRoll) {
      this.nextRoll = t + 60;
      if (kind === "stars" && this.starfallAt < 0 && r() < 1 / 30) this.starfallNow(t);
      if (this.kaijuAt < 0 && r() < 1 / 240) this.kaijuNow(t);
    }
    if (this.starfallAt >= 0 && (t - this.starfallAt > this.starfallDur || kind !== "stars")) this.starfallAt = -1;
    if (this.kaijuAt >= 0 && t - this.kaijuAt > this.kaijuDur) this.kaijuAt = -1;

    this.snow = ease(this.snow, kind === "snow" ? 1 : 0, 2.5);
    this.stars = ease(this.stars, kind === "stars" || kind === "aurora" ? 1 : 0, 3);
    this.aurora = ease(this.aurora, kind === "aurora" ? 1 : 0, 5);
    this.kaiju = ease(this.kaiju, this.kaijuAt >= 0 && t - this.kaijuAt < this.kaijuDur - 8 ? 1 : 0, 4);
    // Build on room time. A weather change melts the coating gradually; the toggle clears it immediately.
    this.snowTime = !advancedWeather ? 0 : kind === "snow"
      ? Math.min(480, this.snowTime + dt)
      : Math.max(0, this.snowTime - dt * 8);
    const coating = this.windowSnow;
    coating.visible = this.snowTime > 4;
    if (coating.visible) {
      const age = this.snowTime;
      coating.material.uniforms.bank.value = age >= 480 ? 1.09 : Math.pow((age - 4) / 476, 1.12) * 1.09;
      coating.material.uniforms.frost.value = Math.min(1, Math.max(0, (age - 50) / 310));
    }
    this.group.visible = coating.visible || this.snow + this.stars + this.aurora + this.kaiju > 0.002;
    if (!this.group.visible) return;

    // stars, the Milky Way
    this.starMat.uniforms.t.value = t;
    this.starMat.uniforms.a.value = this.stars * (1 - this.kaiju * 0.5);
    // the aurora
    this.milky.opacity = this.stars * 0.8;
    for (const m of this.curtains) {
      m.uniforms.t.value = t;
      m.uniforms.a.value = this.aurora;
    }
    this.auroraLight.intensity = this.aurora * (0.16 + 0.05 * Math.sin(t * 0.3));
    // shooting stars: now and then on a starry night; a shower in a starfall
    const shower = this.starfallAt >= 0;
    if (this.stars > 0.6 && t > this.nextMeteor) {
      if (shower && this.burstLeft === 0) this.burstLeft = 5 + Math.floor(r() * 5);
      this.spawnMeteor(viewer, shower);
      if (shower) {
        this.burstLeft--;
        this.nextMeteor = t + (this.burstLeft ? .065 + r() * .14 : .75 + r() * 1.1);
      } else this.nextMeteor = t + 9 + r() * 22;
    }
    this.tickMeteors(dt);
    // snow
    this.tickSnow(t, dt);
    // the kaiju night
    this.tickKaiju(t, dt);
  }

  private spawnMeteor(viewer: THREE.Vector3, shower: boolean) {
    const m = this.meteors.find(x => !x.on);
    if (!m) return;
    const r = this.r;
    const dir = shower ? this.showerDirection : r() < 0.5 ? 1 : -1;
    // Aim through the upper part of the window so the shower reads from room camera angles.
    const {cx, cy, ww, wh, glassZ} = this.w;
    const scale = Math.max(1, Math.min(30, (viewer.z - METEOR_Z) / Math.max(1, viewer.z - glassZ)));
    const x = viewer.x + (cx + (r() - .5) * ww * .78 - viewer.x) * scale;
    const y = viewer.y + (cy + wh * (.26 + r() * .18) - viewer.y) * scale;
    const speed = 13 + r() * 12;
    const slope = shower ? this.showerSlope + (r() - .5) * .16 : .33 + r() * .38;
    m.v.set(dir * speed, -speed * slope, 0);
    m.max = .47 + r() * .38;
    m.p.set(x, y, 0).addScaledVector(m.v, -m.max * .4);
    m.len = 2.3 + r() * 4.1;
    m.width = shower ? .14 + r() * .17 : .12 + r() * .10;
    m.light = .55 + r() * .45;
    m.life = 0;
    m.on = true;
  }

  private tickMeteors(dt: number) {
    const position = this.meteorGeo.getAttribute("position") as THREE.BufferAttribute;
    const strength = this.meteorGeo.getAttribute("strength") as THREE.BufferAttribute;
    let count = 0;
    for (const m of this.meteors) {
      if (!m.on) continue;
      m.life += dt;
      if (m.life >= m.max) { m.on = false; continue; }
      m.p.addScaledVector(m.v, dt);
      const age = m.life / m.max;
      const fade = Math.min(1, age * 7, (1 - age) * 3) * m.light * this.stars;
      const speed = Math.hypot(m.v.x, m.v.y);
      const dx = m.v.x / speed, dy = m.v.y / speed;
      const sideX = -dy * m.width, sideY = dx * m.width;
      const length = Math.min(m.len, m.life * speed + .15);
      const tailX = m.p.x - dx * length, tailY = m.p.y - dy * length;
      const headX = m.p.x + dx * m.width, headY = m.p.y + dy * m.width;
      const j = count++ * 4;
      position.setXYZ(j, tailX - sideX, tailY - sideY, m.p.z);
      position.setXYZ(j + 1, headX - sideX, headY - sideY, m.p.z);
      position.setXYZ(j + 2, tailX + sideX, tailY + sideY, m.p.z);
      position.setXYZ(j + 3, headX + sideX, headY + sideY, m.p.z);
      for (let i = 0; i < 4; i++) strength.setX(j + i, fade);
    }
    this.meteorGeo.setDrawRange(0, count * 6);
    position.needsUpdate = strength.needsUpdate = count > 0;
  }

  private tickSnow(t: number, dt: number) {
    const a = this.snow;
    this.flakeMat.opacity = a * 0.95;
    this.farSnow.mat.opacity = a * 0.4;
    this.farSnow.tex.offset.y += dt * 0.07;
    this.farSnow.tex.offset.x += Math.sin(t * 0.2) * dt * 0.01;
    this.snowSky.opacity = a * 0.95;
    if (a < 0.01) return;
    const P = this.flakeGeo.getAttribute("position") as THREE.BufferAttribute;
    const pa = P.array as Float32Array, b = this.box;
    this.flakes.forEach((f, i) => {
      f.y -= f.v * dt;
      f.x += (Math.sin(t * 0.6 + f.ph) * 0.18 + 0.06) * dt;
      if (f.y < b.y0) {
        f.y = b.y1;
        f.x = b.x0 + Math.random() * (b.x1 - b.x0);
      }
      if (f.x > b.x1) f.x = b.x0;
      pa[i * 3] = f.x;
      pa[i * 3 + 1] = f.y;
      pa[i * 3 + 2] = f.z;
    });
    P.needsUpdate = true;
  }

  private tickKaiju(t: number, dt: number) {
    const a = this.kaiju;
    const flick = 0.75 + 0.25 * Math.sin(t * 7.1) * Math.sin(t * 3.3 + 1);
    this.fireGlow.opacity = a * flick;
    this.flames.mat.opacity = a;
    this.flames.at += dt;
    if (a > 0.01 && this.flames.at > 0.12) {
      this.flames.at = 0;
      drawFlames(this.flames.g, 512, 64, this.r);
      this.flames.tex.needsUpdate = true;
    }
    for (const s of this.smoke) {
      s.mat.opacity = a * 0.9;
      s.tex.offset.y -= dt * 0.04;
    }
    this.beamMat.opacity = a * 0.55;
    for (const b of this.beams) {
      b.mesh.rotation.z = Math.sin(t * b.sp + b.ph) * 0.55;
      b.mesh.rotation.x = -0.25 + Math.sin(t * b.sp * 0.7 + b.ph * 2) * 0.12;
    }
    // the cutout: carried slowly to and fro behind the buildings, rocking as it goes, turned to face where it's going
    const T = this.kaijuAt >= 0 ? t - this.kaijuAt : 0;
    const x = Math.sin(T * 0.045) * 6.5;
    const vx = Math.cos(T * 0.045);
    this.monster.position.x = 1.62 + x;
    this.monster.position.y = 1.5 - 0.6 + Math.abs(Math.sin(T * 1.1)) * 0.18;
    this.monster.rotation.z = Math.sin(T * 1.1) * 0.04;
    this.monster.scale.x = vx >= 0 ? 1 : -1;
    this.monsterMat.opacity = a;
    this.fireLight.intensity = a * 0.35 * flick;
  }
}
