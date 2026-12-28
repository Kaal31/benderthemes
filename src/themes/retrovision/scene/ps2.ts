// The PS2-era look, after the idea of SasoriZero's ps2_legacyshader (MIT, a Unity shader; no code taken):
//  · vertices snap to a coarse screen grid, so geometry "settles" in small steps as the camera moves
//  · the frame is drawn at a PS2-ish resolution (448 lines) and blown up with hard pixels
//  · 15-bit colour (5 bits a channel) with an ordered dither, and a touch of the soft composite output
//  · the era's glow round bright things, frame blending (motion leaves a faint trail), punchy video-out colour, and a
//    CRT's darker corners
import * as THREE from "three";
import type { Glow } from "./glow";

/** snap grid in NDC half-units: 640 × 448, the PS2's own frame (coarser opened cracks between touching surfaces) */
const SNAP = "vec2(320.0, 224.0)";
const LINES = 448;

const SNAP_CODE = `
#ifdef PS2_SNAP
  if (gl_Position.w > 0.05) { vec4 sp = gl_Position; vec2 g = ${SNAP}; sp.xy = floor(sp.xy / sp.w * g + 0.5) / g * sp.w; gl_Position = sp; }
#endif`;

let patched = false;
/** teach three's built-in materials to snap (once): an #ifdef'd block after projection */
function patchChunks() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk as any;
  C.project_vertex = C.project_vertex + SNAP_CODE;
}

/** switch snapping on or off for everything in a scene (built-in materials only; the TV glass is left alone) */
export function applySnap(root: THREE.Object3D, on: boolean) {
  patchChunks();
  const walk = (o: any) => {
    // the TV (and anything else marked so) keeps still: wobble on the thing you look at reads as a glitch
    if (o.userData?.noSnap) return;
    for (const c of o.children) walk(c);
    if (!o.isMesh || !o.material) return;
    const ms: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if ((m as any).isShaderMaterial) continue;
      const d = ((m as any).defines ??= {});
      const has = "PS2_SNAP" in d;
      if (on === has) continue;
      if (on) d.PS2_SNAP = "";
      else delete d.PS2_SNAP;
      m.needsUpdate = true;
    }
  };
  walk(root);
}

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FS = `
uniform sampler2D src; uniform sampler2D prev; uniform vec2 res; uniform float soft; uniform float ghost;
uniform sampler2D gBlur; uniform sampler2D gMask; uniform vec3 gCol; uniform float gK;
varying vec2 vUv;
float bayer(vec2 p){
  int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0 - 0.5;
  return 0.0;
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
vec3 bright(vec2 uv){ vec3 s = texture2D(src, uv).rgb; return max(s - 0.8, 0.0); }
void main(){
  vec2 px = floor(vUv * res) + 0.5;
  vec2 uv = px / res;
  vec3 c = texture2D(src, uv).rgb;
  // the composite/S-video output smeared neighbours a little sideways
  vec3 l = texture2D(src, (px - vec2(1.0, 0.0)) / res).rgb;
  c = mix(c, l, soft);
  // the glow so many PS2 games put on bright things (lamps, screens, the moon): a soft halo of their light
  vec2 o1 = 2.5 / res, o2 = 6.0 / res;
  vec3 gl = bright(uv + vec2(o1.x, 0.0)) + bright(uv - vec2(o1.x, 0.0)) + bright(uv + vec2(0.0, o1.y)) + bright(uv - vec2(0.0, o1.y));
  gl += 0.6 * (bright(uv + o2) + bright(uv - o2) + bright(uv + vec2(o2.x, -o2.y)) + bright(uv + vec2(-o2.x, o2.y)));
  c += gl * 0.07;
  // the glow highlight: a soft halo round what you're on, outside its outline only
  // and the thing itself lit up by it: brighter inside its outline, so it's easier to see
  if (gK > 0.0) {
    float inside = texture2D(gMask, vUv).r;
    c = c * (1.0 + 0.6 * inside) + gCol * 0.05 * inside;
    c += gCol * min(1.0, texture2D(gBlur, vUv).r * (1.0 - inside) * gK);
  }
  c = toSRGB(max(c, 0.0));
  // the console's video out: a little punchier, deeper blacks, richer colour
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(lum), c, 1.12);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  // the CRT's corners fall off a touch
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.32 * dot(q, q);
  // frame blending: the last frame lingers faintly, so motion leaves a soft trail
  c = mix(c, texture2D(prev, uv).rgb, ghost);
  // Ease out the 5-bit steps in deep shadow. A whole step here can
  // otherwise turn a smooth, dimly lit surface into a grid of black dots.
  vec3 quantized = floor(clamp(c * 31.0 + bayer(px), 0.0, 31.0) + 0.5) / 31.0;
  c = mix(c, quantized, smoothstep(0.04, 0.16, dot(c, vec3(0.299, 0.587, 0.114))));
  gl_FragColor = vec4(c, 1.0);
}`;
const COPY_FS = `uniform sampler2D src; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(src, vUv).rgb, 1.0); }`;

export class Ps2Post {
  rt: THREE.WebGLRenderTarget;
  /** the finished low-res frames, this one and the last (for the frame blend) */
  private hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private quad: THREE.Mesh;

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    const h = () => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    this.hist = [h(), h()];
    // a 24-bit depth texture: the default renderbuffer can be 16-bit, and the rug, posters and decals flickered
    this.mat = new THREE.ShaderMaterial({
      uniforms: { src: { value: this.rt.texture }, prev: { value: this.hist[1].texture }, res: { value: new THREE.Vector2(4, 4) }, soft: { value: 0.22 }, ghost: { value: 0.2 }, gBlur: { value: null }, gMask: { value: null }, gCol: { value: new THREE.Color() }, gK: { value: 0 } },
      vertexShader: POST_VS,
      fragmentShader: POST_FS,
      depthTest: false,
      depthWrite: false,
    });
    this.copy = new THREE.ShaderMaterial({ uniforms: { src: { value: null } }, vertexShader: POST_VS, fragmentShader: COPY_FS, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.scene.add(this.quad);
  }

  /** the low-res frame for a screen of w × h */
  resize(w: number, h: number) {
    if (!this.rt.depthTexture) {
      this.rt.depthTexture = new THREE.DepthTexture(4, 4);
      this.rt.depthTexture.type = THREE.UnsignedIntType;
    }
    const lh = Math.min(LINES, Math.round(h));
    const lw = Math.max(1, Math.round((lh * w) / Math.max(1, h)));
    this.rt.setSize(lw, lh);
    for (const t of this.hist) t.setSize(lw, lh);
    (this.mat.uniforms.res.value as THREE.Vector2).set(lw, lh);
  }

  /** how much the view moved since the last frame (radians, roughly): the trail fades out as it swings */
  setMotion(m: number) {
    this.mat.uniforms.ghost.value = 0.2 * Math.max(0, 1 - m / 0.03);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, glow?: Glow | null) {
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, camera);
    const u = this.mat.uniforms;
    if (glow && glow.render(renderer, scene, camera)) {
      u.gBlur.value = glow.blur.texture;
      u.gMask.value = glow.mask.texture;
      (u.gCol.value as THREE.Color).copy(glow.color);
      u.gK.value = glow.strength;
    } else u.gK.value = 0;
    // the look, into this frame's history slot (blending the last one in), then that blown up to the screen
    const [cur, last] = this.hist;
    this.mat.uniforms.prev.value = last.texture;
    this.quad.material = this.mat;
    renderer.setRenderTarget(cur);
    renderer.render(this.scene, this.cam);
    this.copy.uniforms.src.value = cur.texture;
    this.quad.material = this.copy;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    this.hist = [last, cur];
  }

  dispose() {
    this.rt.dispose();
    for (const t of this.hist) t.dispose();
    this.mat.dispose();
    this.copy.dispose();
  }
}
