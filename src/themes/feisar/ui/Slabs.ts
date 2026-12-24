// The menu's pages as physical things in the hangar: thick glass slabs, the same glass as the game cards, standing on
// the floor (and stacked two high) along a gently curving line that continues the card row. A page describes its slabs
// (SlabSpec: where along the line, how big, how to paint the face); the rack builds them, slides them in from the
// right when the page opens, eases them along the line as the page scrolls, and slides them out again when it closes.
import * as THREE from "three";

export interface SlabSpec {
  /** stable within its page */
  id: string;
  /** centre, metres along the line from its start (just right of the menu) */
  s: number;
  /** bottom edge above the floor, metres */
  y: number;
  w: number;
  h: number;
  focus?: boolean;
  /** the face is painted again whenever this changes */
  key: string;
  /** images the face needs, each a list of fallback URLs; they're loaded once and handed to `draw` */
  imgs?: string[][];
  draw: (g: CanvasRenderingContext2D, W: number, H: number, imgs: (HTMLImageElement | null)[]) => void;
}

const D = Math.PI / 180;
/** face pixels per metre */
export const PPM = 330;
/** the glass border around the face: the cards' 6.5 cm, slimmer on small pieces so they don't look all rim */
export const insetFor = (w: number, h: number) => Math.min(0.05, Math.min(w, h) * 0.045);
/** how far a page's slabs start (and leave) to the right of their place, metres along the line */
const ENTER = 6.5;

// The line is the home card row itself: the big card's face (3.48 m at 36.9 degrees), then each small card's slot in
// turn (a 0.1 m gap and 1.36 m of card, at 30, 22, 14, 10 and 8 degrees), carrying on straight after the last one. The
// pieces stand exactly where the cards stand, so everything in front of the row (the fly-by lanes) is unchanged.
const START = { x: -0.51 - Math.cos(36.9 * D) * 1.74, z: -8.35 + Math.sin(36.9 * D) * 1.74 };
const SEGS: [number, number][] = [[36.9, 3.48], [30, 1.46], [22, 1.46], [14, 1.46], [10, 1.46], [8, 12]];
const STEP = 0.05;
const PATH: { x: number; z: number; yaw: number }[] = (() => {
  const out: { x: number; z: number; yaw: number }[] = [];
  let x = START.x;
  let z = START.z;
  for (const [deg, len] of SEGS) {
    const yaw = deg * D;
    for (let d = 0; d < len - 1e-6; d += STEP) {
      out.push({ x, z, yaw });
      x += Math.cos(yaw) * STEP;
      z -= Math.sin(yaw) * STEP;
    }
  }
  out.push({ x, z, yaw: 8 * D });
  return out;
})();
export function pathAt(s: number) {
  if (s <= 0) {
    const p = PATH[0];
    return { x: p.x + Math.cos(p.yaw) * s, z: p.z - Math.sin(p.yaw) * s, yaw: p.yaw };
  }
  const f = s / STEP;
  const i = Math.min(PATH.length - 2, Math.floor(f));
  const t = Math.min(1, f - i);
  const a = PATH[i];
  const b = PATH[i + 1];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + (b.yaw - a.yaw) * t };
}

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImg(srcs: string[]): Promise<HTMLImageElement | null> {
  const k = srcs.join("|");
  let p = imgCache.get(k);
  if (!p) {
    p = new Promise((resolve) => {
      let i = 0;
      const next = () => {
        if (i >= srcs.length) return resolve(null);
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => resolve(im);
        im.onerror = () => {
          i++;
          next();
        };
        im.src = srcs[i];
      };
      next();
    });
    imgCache.set(k, p);
  }
  return p;
}

interface Slab {
  spec: SlabSpec;
  page: string;
  s: number;
  y: number;
  /** 0..1 how far in */
  life: number;
  dying: boolean;
  lift: number;
  group: THREE.Group;
  frame: THREE.Mesh;
  frameMat: THREE.MeshPhysicalMaterial;
  face: THREE.Mesh;
  faceMat: THREE.MeshBasicMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  drawn: string;
  imgs: (HTMLImageElement | null)[] | null;
  size: [number, number];
}

export interface SlabGeo {
  frame: (w: number, h: number) => THREE.BufferGeometry;
  face: (w: number, h: number, inset: number) => THREE.BufferGeometry;
  depth: number;
  bevel: number;
}

const RED = new THREE.Color("#ff3a55");
const WHITE = new THREE.Color("#ffffff");

export class SlabRack {
  private slabs = new Map<string, Slab>();
  private page = "";
  private previewId: string | undefined;
  private previewProgress = 0;

  previewState() {
    const sl=this.previewId?this.slabs.get(this.page+":"+this.previewId):[...this.slabs.values()].find(s=>s.page===this.page&&s.spec.focus&&!s.dying);
    const atRest=!!sl&&sl.life>.9999&&Math.abs(sl.s-sl.spec.s)<.0001
      &&Math.abs(sl.y-sl.spec.y)<.0001&&Math.abs(sl.lift-(sl.spec.focus?1:0))<.001;
    return {id:this.previewId,focus:sl?.spec.id,progress:this.previewProgress,settled:atRest,position:sl?.group.position.toArray(),scale:sl?.group.scale.x,yaw:sl?.group.rotation.y};
  }

  constructor(private scene: THREE.Scene, private glowTex: THREE.Texture, private geo: SlabGeo) {}

  /** the frames, for clicks */
  hits(): THREE.Object3D[] {
    return [...this.slabs.values()].filter((s) => !s.dying && s.life > 0.5).map((s) => s.frame);
  }

  update(page: string, specs: SlabSpec[], dt: number, shiftX: number, standGap: number, previewId?:string) {
    if(page!==this.page){this.previewId=undefined;this.previewProgress=0;}
    if(previewId)this.previewId=previewId;
    this.previewProgress+=((previewId?1:0)-this.previewProgress)*(1-Math.exp(-dt*10));
    if(Math.abs(this.previewProgress-(previewId?1:0))<.001)this.previewProgress=previewId?1:0;
    if(!previewId&&this.previewProgress===0)this.previewId=undefined;
    // a different page: everything on show leaves, the new page's slabs arrive
    if (page !== this.page) {
      for (const s of this.slabs.values()) s.dying = true;
      this.page = page;
    }
    const want = new Set<string>();
    for (const spec of specs) {
      const k = page + ":" + spec.id;
      want.add(k);
      let sl = this.slabs.get(k);
      if (!sl || sl.dying) {
        if (sl) this.remove(k, sl);
        sl = this.add(k, page, spec);
      }
      sl.spec = spec;
    }
    for (const [k, sl] of this.slabs) if (!want.has(k)) sl.dying = true;

    const ease = 1 - Math.exp(-dt * 9);
    for (const [k, sl] of [...this.slabs]) {
      const sp = sl.spec;
      // arrive / leave: a smooth glide in from the right, fading in as it comes
      sl.life += ((sl.dying ? 0 : 1) - sl.life) * (1 - Math.exp(-dt * (sl.dying ? 7 : 5.5)));
      if (sl.dying && sl.life < 0.01) {
        this.remove(k, sl);
        continue;
      }
      sl.s += (sp.s - sl.s) * ease;
      sl.y += (sp.y - sl.y) * ease;
      const inK = sl.life * sl.life * (3 - 2 * sl.life);
      const s = sl.s + (1 - inK) * ENTER;
      // fade at the left end (sliding under the menu) and far right
      // (the right end matches where the home row fades its last card, one card further while the menu is folded)
      const end = 8.4 + (shiftX / 1.2) * 1.4;
      const edge = Math.min(1, Math.max(0, (s - sp.w * 0.25) / 0.6)) * Math.min(1, Math.max(0, (end - (s + sp.w / 2)) / 0.7 + 1));
      const chosen=sp.id===this.previewId;
      const preview=chosen?this.previewProgress:0;
      const fade = inK * edge * (chosen?1:1-this.previewProgress);
      this.shape(sl, sp.w, sp.h);
      if (sl.drawn !== sp.key && (!sp.imgs?.length || sl.imgs)) this.paint(sl);
      const pa = pathAt(s - sp.w / 2);
      const pb = pathAt(s + sp.w / 2);
      const p = { x: (pa.x + pb.x) / 2, z: (pa.z + pb.z) / 2, yaw: Math.atan2(-(pb.z - pa.z), pb.x - pa.x) };
      // the focused slab steps a little toward you, along its own facing
      sl.lift += ((sp.focus ? 1 : 0) - sl.lift) * ease;
      const out = sl.lift * 0.14;
      const nx = Math.sin(p.yaw);
      const nz = Math.cos(p.yaw);
      sl.group.position.set(p.x - shiftX + nx * out, sp.h / 2 + sl.y + standGap + sl.lift * 0.02, p.z + nz * out);
      sl.group.rotation.y = p.yaw;
      // Move the existing glass cover into the presentation area. Its texture and
      // orientation stay intact; reversing this interpolation returns it to its slot.
      sl.group.position.x+=((sp.w>1.2?-.1:-.55)-sl.group.position.x)*preview;
      sl.group.position.y+=(1.12-sl.group.position.y)*preview;
      sl.group.position.z+=(-6.7-sl.group.position.z)*preview;
      sl.group.scale.setScalar(1+(Math.min(2.4,1.66/sp.h,2.8/sp.w)-1)*preview);
      sl.group.visible = fade > 0.004;
      sl.frameMat.opacity = fade * 0.9;
      sl.faceMat.opacity = fade;
      sl.glowMat.color.copy(WHITE).lerp(RED, sl.lift);
      sl.glowMat.opacity = fade * (0.55 + sl.lift * 0.4) * (1-preview*.65);
      sl.frameMat.emissive.setScalar(sl.lift * 0.05);
      sl.frame.userData.slab = sp.id;
    }
  }

  private add(k: string, page: string, spec: SlabSpec): Slab {
    const group = new THREE.Group();
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: "#dde3f0", roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, envMapIntensity: 1.5,
      sheen: 0.6, sheenColor: new THREE.Color("#dfe8ff"), sheenRoughness: 0.4, opacity: 0,
    });
    const frame = new THREE.Mesh(undefined, frameMat);
    const canvas = document.createElement("canvas");
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, opacity: 0 });
    const face = new THREE.Mesh(undefined, faceMat);
    face.position.z = this.geo.depth / 2 + this.geo.bevel + 0.002;
    face.renderOrder = 1;
    const glowMat = new THREE.MeshBasicMaterial({ map: this.glowTex, transparent: true, depthWrite: false, opacity: 0 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
    glow.position.z = -this.geo.depth;
    glow.renderOrder = -0.5;
    group.add(glow, frame, face);
    group.visible = false;
    this.scene.add(group);
    const sl: Slab = {
      spec, page, s: spec.s, y: spec.y, life: 0, dying: false, lift: 0, group, frame, frameMat, face, faceMat, glow, glowMat,
      canvas, tex, drawn: "", imgs: spec.imgs?.length ? null : [], size: [0, 0],
    };
    this.slabs.set(k, sl);
    if (spec.imgs?.length) {
      Promise.all(spec.imgs.map(loadImg)).then((imgs) => {
        sl.imgs = imgs;
        sl.drawn = ""; // paint again with the pictures
      });
    }
    return sl;
  }

  private shape(sl: Slab, w: number, h: number) {
    if (Math.abs(sl.size[0] - w) < 0.004 && Math.abs(sl.size[1] - h) < 0.004) return;
    sl.size = [w, h];
    sl.frame.geometry.dispose();
    sl.face.geometry.dispose();
    sl.frame.geometry = this.geo.frame(w, h);
    sl.face.geometry = this.geo.face(w, h, insetFor(w, h));
    sl.glow.scale.set(w * 1.42 + 0.12, h * 1.42 + 0.12, 1);
    sl.drawn = "";
  }

  private paint(sl: Slab) {
    const sp = sl.spec;
    const ins = insetFor(sp.w, sp.h);
    const W = Math.round((sp.w - ins * 2) * PPM);
    const H = Math.round((sp.h - ins * 2) * PPM);
    if (sl.canvas.width !== W || sl.canvas.height !== H) {
      sl.canvas.width = W;
      sl.canvas.height = H;
      // a new size needs a new GPU texture
      sl.tex.dispose();
      sl.tex = new THREE.CanvasTexture(sl.canvas);
      sl.tex.colorSpace = THREE.SRGBColorSpace;
      sl.tex.anisotropy = 4;
      sl.faceMat.map = sl.tex;
      sl.faceMat.needsUpdate = true;
    }
    const g = sl.canvas.getContext("2d")!;
    g.clearRect(0, 0, W, H);
    g.save();
    try {
      sp.draw(g, W, H, sl.imgs ?? []);
    } catch (e) {
      console.warn("[FeisarHome] slab", sp.id, e);
    }
    g.restore();
    sl.tex.needsUpdate = true;
    sl.drawn = sp.key;
  }

  private remove(k: string, sl: Slab) {
    this.scene.remove(sl.group);
    sl.frame.geometry.dispose();
    sl.face.geometry.dispose();
    sl.glow.geometry.dispose();
    sl.frameMat.dispose();
    sl.faceMat.dispose();
    sl.glowMat.dispose();
    sl.tex.dispose();
    this.slabs.delete(k);
  }

  dispose() {
    for (const [k, sl] of [...this.slabs]) this.remove(k, sl);
  }
}
