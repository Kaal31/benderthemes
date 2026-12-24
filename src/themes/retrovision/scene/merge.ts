// Fewer draw calls: the room is hundreds of small still pieces (boards, books, trims, frames), and the Deck pays for each
// one it draws every frame. Pieces that never move, never change and are never clicked are baked together, one mesh
// per look (material), once the room is built. Anything the code keeps a hold of (the drawers, the lamp, the TV, the
// window, every prop that animates) is left exactly as it was.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** everything reachable from `o` (a few levels into plain objects, arrays and class instances) that's a 3D object or a
 *  material: whoever holds these may move or change them */
export function heldBy(o: unknown, objs = new Set<THREE.Object3D>(), mats = new Set<THREE.Material>(), depth = 0, seen = new Set<unknown>()) {
  if (!o || typeof o !== "object" || depth > 4 || seen.has(o)) return { objs, mats };
  seen.add(o);
  if ((o as any).isObject3D) {
    objs.add(o as THREE.Object3D);
    return { objs, mats };
  }
  if ((o as any).isMaterial) {
    mats.add(o as THREE.Material);
    return { objs, mats };
  }
  if ((o as any).isTexture || ArrayBuffer.isView(o) || o instanceof HTMLElement || o instanceof CanvasRenderingContext2D) return { objs, mats };
  for (const v of Object.values(o as object)) heldBy(v, objs, mats, depth + 1, seen);
  return { objs, mats };
}

/** two materials that would draw the same */
function look(m: any) {
  return [
    m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.map?.uuid, m.emissiveMap?.uuid, m.side, m.alphaTest, m.opacity,
    m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.vertexColors, m.depthWrite, m.depthTest, m.flatShading, m.fog, m.wireframe,
  ].join(",");
}

/** bake the still pieces under `root` together; returns how many meshes became how many */
export function mergeStatic(root: THREE.Object3D, keepObjs: Set<THREE.Object3D>, keepMats: Set<THREE.Material>) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map<string, { mat: THREE.Material; meshes: THREE.Mesh[]; noSnap: boolean; cast: boolean; recv: boolean }>();
  const visit = (o: THREE.Object3D, noSnap: boolean) => {
    if (keepObjs.has(o) || !o.visible) return;
    const ns = noSnap || !!o.userData?.noSnap;
    for (const c of o.children) visit(c, ns);
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as any).isInstancedMesh || (m as any).isSkinnedMesh || Array.isArray(m.material) || m.morphTargetInfluences) return;
    if (m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || m.renderOrder !== 0) return;
    const mat = m.material as any;
    if (!mat || keepMats.has(mat) || mat.isShaderMaterial || mat.transparent || mat.isLineBasicMaterial || mat.isPointsMaterial) return;
    const g = m.geometry;
    if (!g?.attributes?.position || g.groups.length > 1 || g.morphAttributes?.position) return;
    const attrs = Object.entries(g.attributes)
      .map(([k, a]: [string, any]) => `${k}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`)
      .sort()
      .join(";");
    const key = `${look(mat)}|${attrs}|${!!g.index}|${ns}|${m.castShadow}|${m.receiveShadow}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { mat, meshes: [], noSnap: ns, cast: m.castShadow, recv: m.receiveShadow }));
    b.meshes.push(m);
  };
  for (const c of [...root.children]) visit(c, !!root.userData?.noSnap);
  let before = 0, after = 0;
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geos = b.meshes.map((m) => {
      const g = m.geometry.clone();
      g.clearGroups();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.recv;
    if (b.noSnap) mesh.userData.noSnap = true;
    mesh.name = "merged";
    root.add(mesh);
    for (const m of b.meshes) m.parent?.remove(m);
    before += b.meshes.length;
    after += 1;
  }
  return { before, after };
}
