import * as THREE from 'three';

/** Keep small, moving hull details filtered and avoid subpixel mirror-like highlights. */
export function shipMaterial(m: THREE.Material,maxAniso:number):THREE.Material {
  if(!(m instanceof THREE.MeshStandardMaterial))return m;
  const glass=/glass/i.test(m.name),glow=!!m.emissiveMap;
  const livery=!glass&&!glow&&Math.abs(m.metalness-.3)<.02;
  const pm=m instanceof THREE.MeshPhysicalMaterial?m:new THREE.MeshPhysicalMaterial({
    name:m.name,map:m.map,normalMap:m.normalMap,normalScale:m.normalScale,color:m.color,side:m.side,
    roughnessMap:m.roughnessMap,metalnessMap:m.metalnessMap,aoMap:m.aoMap,aoMapIntensity:m.aoMapIntensity,
    emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:glow?1.35:1,
    transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,
    metalness:livery?.22:m.metalness,roughness:livery?.3:glow?m.roughness:.42,
    clearcoat:glass||livery?1:glow?0:.4,clearcoatRoughness:.18,
    specularIntensity:1,envMapIntensity:livery?1.35:1.15,
  });
  pm.roughness=Math.max(glass?.16:.28,pm.roughness);
  pm.clearcoatRoughness=Math.max(.18,pm.clearcoatRoughness);
  for(const tex of new Set([pm.map,pm.normalMap,pm.emissiveMap,pm.roughnessMap,pm.metalnessMap])){
    if(!tex)continue;
    tex.anisotropy=Math.max(1,Math.min(8,maxAniso));
    tex.magFilter=THREE.LinearFilter;
    if(!(tex instanceof THREE.CompressedTexture)){
      tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    }
    tex.needsUpdate=true;
  }
  if(pm!==m)m.dispose();
  return pm;
}
