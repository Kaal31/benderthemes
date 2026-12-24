import * as THREE from 'three';
import {configure, runtimeFetch} from './transport.js';
import {createAvatar,disposeAvatar,applyBodyScale,setLightingMode,setFaceHalves,setExpression} from './avatar-render.js';
import {loadIrradiance,connectPipeline,culling} from './avatar-lighting.js';
import {AvatarPipeline,applySiteBlending,siteSides} from './avatar-pipeline.js';
import {loadAnimationIndex,Motion,applyPose} from './avatar-anim.js';
import {perspectivePadding} from './avatar-framing.js';
export {equip} from './avatar-state.js';

export async function load(base,{dashboard=false}={}) {
  configure(base);
  const get = async path => {const r=await runtimeFetch(path);if(!r.ok)throw Error(`Avatar resource ${r.status}`);return r.json();};
  const [reference,presets,catalogue]=await Promise.all([get('reference.json'),get('data/seed-presets.json'),dashboard?null:get('data/catalogue.json')]);
  return {reference,presets,catalogue};
}

export async function mount(host,base,{framing='editor',animate=true}={}) {
  const dashboard=framing==='social'||framing==='nxe';
  configure(base);setLightingMode('console');await loadIrradiance();
  // Decky loads the module in SharedJSContext while Steam renders the dashboard in another window.
  const doc=host.ownerDocument,view=doc.defaultView;
  const canvas=doc.createElement('canvas');
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true});
  // Supersample small embedded portraits even on DPR=1 displays. The browser
  // downsamples the premultiplied image instead of exposing single-pixel stairs.
  renderer.setPixelRatio(2);renderer.setClearColor(0,0);
  renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  const floorShadow=doc.createElement('div');floorShadow.dataset.avatarFloorShadow='';
  floorShadow.style.cssText='position:absolute;pointer-events:none;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.27) 0%,rgba(0,0,0,.13) 36%,transparent 72%);mix-blend-mode:multiply;transform:translate(-50%,-50%);visibility:hidden';
  host.appendChild(floorShadow);
  host.appendChild(renderer.domElement);renderer.domElement.style.cssText='width:100%;height:100%;display:block;position:relative';
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(28,1,.01,100);
  const pipeline=new AvatarPipeline(renderer,{ssao:true,bloom:true});connectPipeline(pipeline,{aoGain:1});culling.side=THREE.FrontSide;
  // The avatar silhouette is drawn offscreen; canvas antialiasing cannot smooth it.
  pipeline.mainTarget.samples=Math.min(4,renderer.capabilities.maxSamples||0);
  pipeline.presentMaterial.uniforms.premultipliedOutput.value=true;
  let avatar,disposed=false,sequence=0,motion,last=view.performance.now(),drag=null,yaw=0,raf=0;
  if(!dashboard){
    renderer.domElement.onpointerdown=event=>{drag={id:event.pointerId,x:event.clientX};renderer.domElement.setPointerCapture(event.pointerId);};
    renderer.domElement.onpointermove=event=>{if(!drag||drag.id!==event.pointerId)return;yaw+=(event.clientX-drag.x)*.012;drag.x=event.clientX;if(avatar)avatar.rotation.y=yaw;};
    renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>{drag=null;};
    renderer.domElement.style.touchAction='none';
  }
  let bounds,feet=[],lastShadow=0,fitMeshes=[],fitKey=null;
  const fitPoint=new THREE.Vector3();
  // Expand only when needed, and retain that distance through a prop animation.
  // Repeatedly tightening the camera as a prop moves would make the avatar pulse.
  const fitSilhouette=(force=false)=>{
    if(!avatar||!bounds)return;
    const r=host.getBoundingClientRect();if(!r.width||!r.height)return;
    let left=Math.max(0,r.left),right=Math.min(view.innerWidth,r.right);
    for(let el=host.parentElement;el;el=el.parentElement){
      if(/hidden|clip|auto|scroll/.test(view.getComputedStyle(el).overflowX)){
        const clip=el.getBoundingClientRect();left=Math.max(left,clip.left);right=Math.min(right,clip.right);
      }
    }
    if(right-left<16)return;
    const key=[avatar.userData.props?.propT??0,yaw,left,right,r.left,r.width].join('|');
    if(!force&&key===fitKey)return;fitKey=key;
    camera.updateMatrixWorld(true);avatar.updateMatrixWorld(true);avatar.userData.skeleton?.update();
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const limits={left:Math.max(.01,1-2*(left-r.left+6)/r.width),right:Math.max(.01,2*(right-r.left-6)/r.width-1)};
    let extra=0;
    for(const {mesh,used} of fitMeshes)for(const i of used){
      mesh.getVertexPosition(i,fitPoint);fitPoint.applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      extra=Math.max(extra,perspectivePadding(fitPoint,tan,camera.aspect,limits));
    }
    if(extra>0){camera.translateZ(extra);camera.updateMatrixWorld(true);}
  };
  const footBox=new THREE.Box3(),point=new THREE.Vector3(),projected=new THREE.Vector3();
  const updateFloorShadow=()=>{
    if(!bounds||!avatar)return;
    footBox.makeEmpty();avatar.updateMatrixWorld(true);avatar.userData.skeleton?.update();
    for(const mesh of feet){for(const i of mesh.userData.shadowVertices){mesh.getVertexPosition(i,point);point.applyMatrix4(mesh.matrixWorld);footBox.expandByPoint(point);}}
    const center=footBox.isEmpty()?bounds.center:footBox.getCenter(point);
    // Stay on the floor while feet lift during idle animations.
    projected.set(center.x,bounds.ground,center.z).project(camera);
    const w=host.clientWidth,h=host.clientHeight;
    const span=Math.max(bounds.size.y*.26,footBox.isEmpty()?0:footBox.max.x-footBox.min.x);
    const distance=camera.position.distanceTo(new THREE.Vector3(center.x,bounds.ground,center.z));
    const width=span*h/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*distance)*1.6;
    Object.assign(floorShadow.style,{left:((projected.x+1)*w/2)+'px',top:((1-projected.y)*h/2)+'px',width:width+'px',height:Math.max(9,width*.18)+'px',visibility:'visible'});
  };
  const frame=()=>{if(!bounds)return;const {size,center}=bounds,tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    // Dashboard hosts add vertical overscan; compensate to preserve body size.
    const fill=framing==='editor'?.84:framing==='nxe-editor'?.9:.86;
    const vertical=size.y/(2*tan*fill);
    // Keep the usual full-body height, then retreat only if the posed silhouette needs it.
    const distance=(framing!=='editor'?vertical:Math.max(vertical,size.x/(2*tan*camera.aspect*.9)))+size.z*.5;
    const target=center.clone();
    if(framing!=='editor'&&framing!=='nxe-editor')target.y-=size.y*.035;
    camera.position.set(target.x,target.y,target.z-distance);camera.lookAt(target);fitKey=null;fitSilhouette(true);
  };
  const resize=()=>{const {width,height}=host.getBoundingClientRect();if(!width||!height)return;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);pipeline.setSize(width*renderer.getPixelRatio(),height*renderer.getPixelRatio());frame();};
  const observer=new view.ResizeObserver(resize);observer.observe(host);resize();
  const dispose=()=>{if(disposed)return;disposed=true;sequence++;view.cancelAnimationFrame(raf);observer.disconnect();if(avatar)disposeAvatar(avatar);pipeline.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();floorShadow.remove();};
  try {
    const animations=await loadAnimationIndex();setFaceHalves(animations.faceHalves);
    const still=animations.idle.still??[0,1,2,3];
    const idle=dashboard?{presets:still.map(i=>animations.idle.presets[i]),still:still.map((_,i)=>i),restless:[],defaultLiveliness:0}:animations.idle;
    motion=await new Motion({...animations,idle}).ready();
    motion.update(0);
  } catch(error) {
    if(!dashboard){dispose();throw error;}
    console.warn('[DeckHomeThemes] Xbox avatar idle animation is unavailable',error);
  }
  try {
    const response=await runtimeFetch('data/ssao-poisson-512x32-rg8snorm.bin');if(response.ok)pipeline.setPoisson(await response.arrayBuffer());
  } catch(error) {console.warn('[DeckHomeThemes] Xbox avatar lighting samples are unavailable',error);}
  const draw=now=>{
    if(disposed)return;
    raf=view.requestAnimationFrame(draw);
    const dt=Math.min((now-last)/1000,.05);last=now;
    if(doc.hidden||!avatar)return;
    if(animate&&motion){motion.update(dt);applyPose(avatar,motion.pose);setExpression(avatar,motion.expression);}
    fitSilhouette();pipeline.setAvatar(avatar);pipeline.render(scene,camera);
    if(now-lastShadow>80){lastShadow=now;updateFloorShadow();}
  };
  raf=view.requestAnimationFrame(draw);
  return {
    async show(result,desc,rig) {
      const ticket=++sequence;const next=await createAvatar(result,desc,rig);
      if(disposed||ticket!==sequence){disposeAvatar(next);return;}
      applyBodyScale(next,rig,desc.height,desc.weight,desc.gender);next.scale.x=-1;next.rotation.y=yaw;
      if(avatar){scene.remove(avatar);disposeAvatar(avatar);}avatar=next;scene.add(next);
      // Fit the actual idle silhouette, not the much wider unposed arm span.
      applyPose(next,motion?.pose);next.updateMatrixWorld(true);next.userData.skeleton?.update();
      const sides=siteSides(next);
      next.traverse(object=>{if(object.isMesh)for(const material of [object.material].flat()){
        material.side=sides.main;applySiteBlending(material);
      }});
      pipeline.setAvatar(next);
      // Only rendered triangles count: source buffers also contain unused vertices.
      const box=new THREE.Box3(),vertex=new THREE.Vector3();fitMeshes=[];
      next.traverseVisible(object=>{if(!object.isMesh)return;
        const geometry=object.geometry,index=geometry.index;
        const used=index?new Set(index.array):Array.from({length:geometry.attributes.position.count},(_,i)=>i);
        fitMeshes.push({mesh:object,used});
        for(const i of used){object.getVertexPosition(i,vertex);vertex.applyMatrix4(object.matrixWorld);box.expandByPoint(vertex);}
      });
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      feet=[];next.traverseVisible(mesh=>{if(mesh.isMesh&&(mesh.userData.mask&32)){
        mesh.userData.shadowVertices=mesh.geometry.index?[...new Set(mesh.geometry.index.array)]:Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>i);feet.push(mesh);
      }});
      bounds={size,center,ground:box.min.y};resize();updateFloorShadow();
    },setMotion(enabled){animate=enabled;},dispose,
  };
}
