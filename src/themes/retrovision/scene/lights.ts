// Steady lights. How many lights of each kind are on is built into every shader, so a light that appears or vanishes
// (the car's headlights sweeping past, the sunset, the aurora: they live in groups that are shown and hidden) made
// three.js rebuild every shader in the room, a stall of a frame or several. Instead, each light in the room gets a
// stand-in that's always there at the scene's root, copying the real one's place, aim, colour and brightness every
// frame, and simply going dark (brightness 0) while the real one is hidden. The real ones are never drawn with.
import * as THREE from "three";

// Keep the stable light count (no shader recompiles as weather/headlights turn
// on), but skip lighting and shadow work for lights contributing exactly zero.
// This is a uniform branch, identical for every fragment in the draw.
const guardedLighting = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(\t\t(pointLight|spotLight|directionalLight) = [^;]+;)([\s\S]*?\t\tRE_Direct\( directLight, geometry, material, reflectedLight \);)/g,
  (_match, assignment: string, light: string, body: string) => `${assignment}\n\t\tif ( any( notEqual( ${light}.color, vec3( 0.0 ) ) ) ) {${body}\n\t\t}`,
);
const optimized = new WeakSet<THREE.Material>();
export function skipDarkLights(scene: THREE.Scene) {
  scene.traverse(object => {
    const material = (object as THREE.Mesh).material;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) {
      if (optimized.has(m) || (m as THREE.ShaderMaterial).isShaderMaterial) continue;
      optimized.add(m);
      const compile = m.onBeforeCompile, cacheKey = m.customProgramCacheKey.bind(m);
      const previousKey = cacheKey();
      m.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', guardedLighting);
      };
      m.customProgramCacheKey = () => previousKey + '|retrovision-dark-lights-v1';
      m.needsUpdate = true;
    }
  });
}

type AnyLight = THREE.Light & {
  target?: THREE.Object3D;
  distance?: number;
  decay?: number;
  angle?: number;
  penumbra?: number;
  groundColor?: THREE.Color;
  shadow?: THREE.LightShadow;
};

export class SteadyLights {
  private pairs: { src: AnyLight; dst: AnyLight }[] = [];

  constructor(scene: THREE.Scene) {
    const found: AnyLight[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight && o.parent !== scene) found.push(o as AnyLight);
    });
    for (const src of found) {
      const dst = (src as any).clone(false) as AnyLight;
      dst.name = "steady:" + src.name;
      // the shadow (its camera, its map) is shared: the stand-in casts it now
      if (src.shadow && dst.shadow) {
        dst.shadow.dispose();
        dst.shadow = src.shadow;
      }
      if (src.target && dst.target !== undefined) {
        dst.target = new THREE.Object3D();
        scene.add(dst.target);
      }
      scene.add(dst);
      // the real one is never drawn with again (it stays where it is, for its owner to move and dim)
      src.visible = false;
      this.pairs.push({ src, dst });
    }
    this.sync();
  }

  /** every frame, before drawing: each stand-in follows its light, dark while that light (or what holds it) is hidden */
  sync() {
    for (const { src, dst } of this.pairs) {
      let shown = true;
      for (let p = src.parent; p; p = p.parent) if (!p.visible) shown = false;
      src.updateWorldMatrix(true, false);
      dst.position.setFromMatrixPosition(src.matrixWorld);
      dst.intensity = shown ? src.intensity : 0;
      dst.color.copy(src.color);
      if (src.distance !== undefined) dst.distance = src.distance;
      if (src.decay !== undefined) dst.decay = src.decay;
      if (src.angle !== undefined) dst.angle = src.angle;
      if (src.penumbra !== undefined) dst.penumbra = src.penumbra;
      if (src.groundColor && dst.groundColor) dst.groundColor.copy(src.groundColor);
      dst.castShadow = src.castShadow;
      if (src.target && dst.target) {
        src.target.updateWorldMatrix(true, false);
        dst.target.position.setFromMatrixPosition(src.target.matrixWorld);
        dst.target.updateMatrixWorld();
      }
    }
  }
}
