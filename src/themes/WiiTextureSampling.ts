import * as T from 'three';
import type {WiiScene} from './WiiNativeScene';
export type WiiTextureAsset=WiiScene['assets'][string];
export function applyWiiTextureSampling(texture:T.Texture,asset:WiiTextureAsset,alive:()=>boolean){
 const source=asset.sampling;if(!source)return;
 const filters=[T.NearestFilter,T.LinearFilter,T.NearestMipmapNearestFilter,T.LinearMipmapNearestFilter,T.NearestMipmapLinearFilter,T.LinearMipmapLinearFilter];
 texture.magFilter=source.magFilter===0?T.NearestFilter:T.LinearFilter;
 texture.minFilter=filters[source.minFilter] as T.MinificationTextureFilter;
 texture.generateMipmaps=false;texture.userData.wiiSampling=source;
 if(!source.mipmaps.length){if(source.minFilter>=2)texture.minFilter=source.minFilter%2?T.LinearFilter:T.NearestFilter;return;}
 const images=source.mipmaps.map(level=>{const image=new Image();image.crossOrigin='anonymous';image.src=level.url;return image;});
 const base=new Image();base.crossOrigin='anonymous';base.src=asset.url;
 texture.userData.wiiSamplingCleanup=()=>{base.src='';images.forEach(image=>{image.src='';});};
 void Promise.all([base.decode(),...images.map(image=>image.decode())]).then(()=>{
  if(!alive())return;
  const levels:(HTMLImageElement|HTMLCanvasElement)[]=[base,...images];
  // Complete the allocation for WebGL 1; shader LOD clamping preserves the last authored level.
  let last=levels[levels.length-1];
  while(last.width>1||last.height>1){const canvas=document.createElement('canvas');canvas.width=Math.max(1,last.width>>1);canvas.height=Math.max(1,last.height>>1);canvas.getContext('2d')!.drawImage(last,0,0,canvas.width,canvas.height);levels.push(canvas);last=canvas;}
  texture.mipmaps=levels as any;texture.needsUpdate=true;
 }).catch(error=>{if(alive()){texture.userData.mipError=String(error);texture.minFilter=source.magFilter===0?T.NearestFilter:T.LinearFilter;texture.needsUpdate=true;}});
}
