// The glow highlight: a soft halo of light around the outline of what you're on (a tape, the boombox, a drawer…),
// like a selection glow in a menu, without changing how the thing itself looks. Made on screen: what's glowing is
// drawn once more, flat white, into a small mask; the mask is blurred; and the blur is added to the frame only
// outside the thing's own outline. A handful of extra draws and two cheap passes at half the screen's size.
import * as THREE from "three";

/** the layer whatever should glow is put on (as well as its usual one) */
export const GLOW_LAYER = 30;

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** a 9-tap gaussian along one direction */
const BLUR_FS = `
uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
void main(){
  float w[5]; w[0]=0.227; w[1]=0.195; w[2]=0.122; w[3]=0.054; w[4]=0.016;
  float a = texture2D(src, vUv).r * w[0];
  for (int i = 1; i < 5; i++) {
    a += texture2D(src, vUv + dir * float(i)).r * w[i];
    a += texture2D(src, vUv - dir * float(i)).r * w[i];
  }
  gl_FragColor = vec4(a, a, a, 1.0);
}`;
/** the halo alone (for drawing straight over the screen, added on) */
const COMP_FS = `
uniform sampler2D blur; uniform sampler2D mask; uniform vec3 col; uniform float k; varying vec2 vUv;
void main(){
  float inside = texture2D(mask, vUv).r;
  float h = texture2D(blur, vUv).r * (1.0 - inside);
  // the halo round it, and a little of its light on the thing itself
  gl_FragColor = vec4(col * (min(1.0, h * k) + 0.14 * inside), 1.0);
}`;

export class Glow {
  mask = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
  private tmp = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  blur = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  /** the halo's colour (linear) and strength */
  color = new THREE.Color(0xa8bcff);
  strength = 2.6;
  /** something is glowing this frame */
  active = false;
  private flat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private blurMat: THREE.ShaderMaterial;
  private compMat: THREE.ShaderMaterial;
  private tagged = new Set<THREE.Object3D>();
  private keep = new THREE.Color();

  constructor() {
    this.blurMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false });
    this.compMat = new THREE.ShaderMaterial({
      uniforms: { blur: { value: this.blur.texture }, mask: { value: this.mask.texture }, col: { value: this.color }, k: { value: this.strength } },
      vertexShader: VS,
      fragmentShader: COMP_FS,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blurMat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** half the screen's size */
  resize(w: number, h: number) {
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    this.mask.setSize(hw, hh);
    this.tmp.setSize(hw, hh);
    this.blur.setSize(hw, hh);
  }

  /** what glows now (none: an empty list); only the meshes inside them are marked, and only when this changes */
  setTargets(roots: THREE.Object3D[]) {
    const want = new Set<THREE.Object3D>();
    for (const r of roots) r.traverse((o) => (o as THREE.Mesh).isMesh && want.add(o));
    for (const o of this.tagged) if (!want.has(o)) o.layers.disable(GLOW_LAYER);
    for (const o of want) if (!this.tagged.has(o)) o.layers.enable(GLOW_LAYER);
    this.tagged = want;
  }

  /** draw the mask of what glows and blur it (after the frame itself is drawn); false if nothing glows */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.active = this.tagged.size > 0;
    if (!this.active) return false;
    const prevRt = renderer.getRenderTarget();
    const prevLayers = camera.layers.mask;
    const prevOverride = scene.overrideMaterial, prevBg = scene.background;
    renderer.getClearColor(this.keep);
    const prevAlpha = renderer.getClearAlpha();
    const shadowsDue = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    camera.layers.set(GLOW_LAYER);
    scene.overrideMaterial = this.flat;
    scene.background = null;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(this.mask);
    renderer.clear();
    renderer.render(scene, camera);
    camera.layers.mask = prevLayers;
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    // blur: across, then down (spread a little wider than the sampling step, for a soft, wide halo)
    const w = this.mask.width, h = this.mask.height;
    this.quad.material = this.blurMat;
    this.blurMat.uniforms.src.value = this.mask.texture;
    (this.blurMat.uniforms.dir.value as THREE.Vector2).set(2.2 / w, 0);
    renderer.setRenderTarget(this.tmp);
    renderer.render(this.scene, this.cam);
    this.blurMat.uniforms.src.value = this.tmp.texture;
    (this.blurMat.uniforms.dir.value as THREE.Vector2).set(0, 2.2 / h);
    renderer.setRenderTarget(this.blur);
    renderer.render(this.scene, this.cam);
    renderer.setClearColor(this.keep, prevAlpha);
    renderer.shadowMap.needsUpdate = shadowsDue;
    renderer.setRenderTarget(prevRt);
    return true;
  }

  /** add the halo over whatever's on screen (when nothing else draws it in) */
  composite(renderer: THREE.WebGLRenderer) {
    if (!this.active) return;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    this.compMat.uniforms.k.value = this.strength;
    this.quad.material = this.compMat;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    renderer.autoClear = auto;
  }

  dispose() {
    this.mask.dispose();
    this.tmp.dispose();
    this.blur.dispose();
    this.flat.dispose();
    this.blurMat.dispose();
    this.compMat.dispose();
  }
}
