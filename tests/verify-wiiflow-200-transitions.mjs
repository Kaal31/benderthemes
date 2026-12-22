// Exercise actual importedFlow.frame, including oscillation and pile clearance.
// This checks transforms, not original GX shaders or Deck frame rate.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
const bundle=await build({stdin:{contents:'export {importedFlow} from "./themes/wiiflow-default/importedFlow.js";export * as T from "three";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {importedFlow,T}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const element=()=>({style:{},append(){},setAttribute(){},remove(){}});globalThis.document={createElement:element,getElementById:element,querySelector:element,body:element(),dispatchEvent(){}};
const read=file=>JSON.parse(readFileSync('tests/fixtures/wiiflow/'+file));
const all=['real-layout-modes.json','extended-layout-modes.json','continued-layout-modes.json','additional-layout-modes.json'].flatMap(read);
const modes=read('unique-coverflows.json').map(ref=>all.find(m=>m.id===ref.id));let snapshots=0;
for(const wide of [true,false])for(const item of modes){
 globalThis.innerWidth=wide?1280:1024;globalThis.innerHeight=wide?800:768;globalThis.window={WiiFlowImport:{modes:[item.mode],transitionClearance:false}};
 const camera=new T.PerspectiveCamera(57.82,4/3,.1,200),flow=importedFlow(new T.Scene(),camera,{on(){},save(){}},()=>{}),config=window.WiiFlowImport;
 let entries=new Map(),now=1000;const step=config.browseStep();
 for(const [selected,open] of [[0,false],[step,false],[step+1,false],[1,false],[1,true],[1,false]]){
  const next=new Map();for(const slot of config.coverSlots(27,open)){
   const id=(selected+slot.index+27)%27;assert(!next.has(id),item.id+' repeated game');
   const e=entries.get(id)??{group:new T.Group(),button:{dataset:{}},target:new T.Vector3()};e.button.dataset.row=String(slot.row);e.offset=slot.offset;
   flow.apply(e,slot.offset,open,false,0,0);next.set(id,e);
  }
  entries=next;assert.equal([...entries.values()].filter(e=>e.offset===0&&Number(e.button.dataset.row)===0).length,1);
  for(let frame=0;frame<120;frame++){
   now+=1000/60;flow.beforeFrame(entries);flow.frame(now,1,false,entries,1);
   if(frame%15!==0&&frame!==119)continue;
   for(const e of entries.values())assert([...e.group.position.toArray(),...e.group.scale.toArray(),...e.group.rotation.toArray().slice(0,3),...e.nativeState.angle].every(Number.isFinite),item.id+' nonfinite animated transform');
   assert(camera.position.toArray().every(Number.isFinite));snapshots++;
  }
  const centre=[...entries.values()].find(e=>e.offset===0&&Number(e.button.dataset.row)===0);assert(centre.group.visible,item.id+' focused case disappeared');
 }
 flow.dispose();
}
console.log('PASS 200 source arrangements in both aspects, six browsing/preview transitions each,',snapshots,'sampled animated states; no duplicate allocation, disappearing centre or nonfinite transforms');
