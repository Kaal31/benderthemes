// Distinct complete source poses, not distinct names or source-file hashes.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const bundle=await build({stdin:{contents:'export {importedFlow} from "./themes/wiiflow-default/importedFlow.js";export {Vector3} from "three";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {importedFlow,Vector3}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const element=()=>({style:{},append(){},setAttribute(){},remove(){}});
globalThis.document={createElement:element,getElementById:element,querySelector:element,body:element(),dispatchEvent(){}};
const read=file=>JSON.parse(readFileSync('tests/fixtures/wiiflow/'+file));
const modes=['real-layout-modes.json','extended-layout-modes.json','continued-layout-modes.json','additional-layout-modes.json'].flatMap(read);
const index=read('unique-coverflows.json'),seen=new Set();
for(const reference of index){
 const item=modes.find(m=>m.id===reference.id);assert(item,'Missing fixture '+reference.id);const poses=[];
 for(const wide of [true,false]){
  globalThis.innerWidth=wide?1280:1024;globalThis.innerHeight=wide?800:768;globalThis.window={WiiFlowImport:{modes:[item.mode]}};
  const flow=importedFlow(null,null,{on(){},save(){}},()=>{}),config=window.WiiFlowImport;
  for(const open of [false,true]){
   const d=open?{...item.mode.browse,...item.mode.selected}:item.mode.browse;
   const read=(key,fallback)=>wide?(d[key]??d[key+'_4_3']??fallback):(d[key+'_4_3']??d[key]??fallback);
   poses.push(read('camera_pos',[0,0,5]),read('camera_aim',[0,0,0]));
   for(const slot of config.coverSlots(81,open)){
    const e={button:{dataset:{row:String(slot.row)}},target:new Vector3(),group:{visible:true}};
    flow.apply(e,slot.offset,open,false,0,0);
    if(!e.flowBoundary)poses.push([slot.index,...e.target.toArray(),e.angle,e.tilt,e.roll,...e.flowScale.toArray()]);
   }
  }
  flow.dispose();
 }
 const signature=createHash('sha256').update(JSON.stringify(poses,(_,v)=>typeof v==='number'?Math.round(v*100)/100:v)).digest('hex');
 assert.equal(signature,reference.poseSignature,item.id+' layout changed: review its visual captures');
 assert(!seen.has(signature),item.id+' duplicates another layout');seen.add(signature);
}
assert(index.length>=200,'At least 200 distinct complete poses required');
console.log('PASS',seen.size,'distinct complete browse/selected arrangements across widescreen and 4:3; name, color and text changes do not inflate the count');
