import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
const bundle=await build({stdin:{contents:'export {WiiGpuScene} from "./src/themes/WiiLayoutGpu";',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',globalName:'WiiTest'});
const browser=await launch();
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
 await page.setContent('<canvas/>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 const expected=(operation,s,d)=>[0,s&d,s&~d,s,~s&d,d,s^d,s|d,~(s|d),~(s^d),~d,s|~d,~s,~s|d,~(s&d),255][operation]&255;
 for(let operation=0;operation<16;operation++){
  const result=await page.evaluate(operation=>{
   window.gpu?.dispose();
   const make=(name,color,blend)=>({name,textures:[],complex:false,color,channelControl:[0,0],registers:[[0,0,0,0],[255,255,255,255],[0,0,0,0]],blend});
   const pane=(name,material,width)=>({name,kind:'pic1',parent:-1,visible:true,inheritAlpha:false,origin:4,alpha:1,position:[0,0,0],rotation:[0,0,0],scale:[1,1],size:[width,100],material,colors:Array.from({length:4},()=>[255,255,255,255])});
   const materials=[make('destination',[85,170,51,255],[0,1,0,0]),make('source',[204,60,240,255],[2,1,0,operation])];
   const data={fonts:{fixture:{pages:[],glyphs:{}}},assets:{},layouts:[{id:'fixture',area:'test',size:[608,456],textures:[],materials,panes:[pane('back',0,240),pane('front',1,100)]}],animations:[]};
   window.gpu=new WiiTest.WiiGpuScene(document.querySelector('canvas'),data,false);window.actor=gpu.actor('fixture');gpu.render();
   const gl=gpu.renderer.getContext(),pixel=x=>{const p=new Uint8Array(4);gl.readPixels(x,400,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p]};
   return {inside:pixel(640),outside:pixel(800)};
  },operation);
  assert.deepEqual(result.inside.slice(0,3),[204,60,240].map((s,i)=>expected(operation,s,[85,170,51][i])),`Logic operation ${operation}`);
  assert.deepEqual(result.outside.slice(0,3),[85,170,51],`Logic operation ${operation} must affect only its own pane`);
 }
 const repeated=await page.evaluate(()=>{
  const layout=gpu.data.layouts[0],source=layout.materials[1];source.blend[3]=6;
  // Build a fresh actor so shader specialization picks up XOR for two consecutive panes.
  gpu.actors[0].dispose();gpu.actors=[];layout.panes.push({...layout.panes[1],name:'second-XOR'});gpu.actor('fixture');
  const gl=gpu.renderer.getContext(),read=()=>{const p=new Uint8Array(4);gl.readPixels(640,400,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p]};
  gpu.render();const first=read();gpu.renderer.setSize(640,400,false);gpu.render();const p=new Uint8Array(4);gl.readPixels(320,200,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
  return {first,resized:[...p]};
 });
 assert.deepEqual(repeated.first.slice(0,3),[85,170,51],'Two XOR panes must each capture the previous result');
 assert.deepEqual(repeated.resized.slice(0,3),[85,170,51],'Framebuffer capture must resize with the renderer');
 await page.evaluate(()=>gpu.dispose());assert.deepEqual(errors,[]);
 console.log('PASS all sixteen Wii framebuffer logic operations against the rendered destination, with bounded pane coverage');
}finally{await browser.close();}
