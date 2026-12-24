import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
const result=await build({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
import * as THREE from 'three';import {skipDarkLights} from './src/themes/retrovision/scene/lights';
window.check=()=>{
 const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(128,128);renderer.shadowMap.enabled=true;
 document.body.appendChild(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(45,1,.1,30);camera.position.set(0,2,5);camera.lookAt(0,0,0);
 function make(){
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x181025);
  const object=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshPhongMaterial({color:0x9f587e,shininess:50}));object.castShadow=true;scene.add(object);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(15,15),new THREE.MeshLambertMaterial({color:0x405271}));floor.rotation.x=-Math.PI/2;floor.position.y=-1;floor.receiveShadow=true;scene.add(floor);
  scene.add(new THREE.AmbientLight(0xffffff,.2));
  const lights=[new THREE.PointLight(0xffac70,0,12),new THREE.SpotLight(0x73acff,0,15),new THREE.DirectionalLight(0xcbefff,0)];
  lights.forEach((l,i)=>{l.position.set(i-2,3,2);l.castShadow=true;l.shadow.mapSize.set(128,128);scene.add(l);});
  return {scene,lights};
 }
 const baseline=make(),optimized=make();skipDarkLights(optimized.scene);const comparisons=[];
 for(const state of [[0,0,0],[1,0,0],[0,2,0],[0,0,1],[1,2,1],[0,0,0]]){
  const pixels=[];
  for(const item of [baseline,optimized]){
   item.lights.forEach((l,i)=>l.intensity=state[i]);renderer.render(item.scene,camera);
   const data=new Uint8Array(128*128*4);renderer.getContext().readPixels(0,0,128,128,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,data);pixels.push(data);
  }
  let max=0;for(let i=0;i<pixels[0].length;i++)max=Math.max(max,Math.abs(pixels[0][i]-pixels[1][i]));comparisons.push(max);
 }
 renderer.dispose();return comparisons;
};`},bundle:true,write:false,format:'iife'});
const browser=await launch();
try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.setContent('<meta charset="utf-8">');await p.addScriptTag({content:result.outputFiles[0].text});
 const differences=await p.evaluate(()=>window.check());
 assert.deepEqual(errors,[]);assert.ok(differences.every(n=>n<=1),JSON.stringify(differences));
 console.log('PASS Retrovision optimized lighting matches original pixels across off/on point, spot and directional lights with shadows: '+differences.join(','));
}finally{await browser.close();}
