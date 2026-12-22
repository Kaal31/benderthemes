import assert from 'node:assert/strict';import {build} from 'esbuild';import{readFileSync}from'node:fs';
const result=await build({stdin:{contents:'export {importedFlow} from "./themes/wiiflow-default/importedFlow.js";export {Vector3} from "three";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {importedFlow,Vector3}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const element=()=>({style:{},append(){},setAttribute(){},remove(){}});globalThis.document={createElement:element,getElementById:element,querySelector:element,body:element(),dispatchEvent(){}};
const cases=['real-layout-modes.json','extended-layout-modes.json','continued-layout-modes.json','additional-layout-modes.json'].flatMap(file=>JSON.parse(readFileSync('tests/fixtures/wiiflow/'+file)));let poses=0;
for(const wide of [true,false])for(const item of cases){globalThis.window={WiiFlowImport:{modes:[item.mode]}};globalThis.innerWidth=wide?1280:1024;globalThis.innerHeight=wide?800:768;
 const flow=importedFlow(null,null,{on(){},save(){}},()=>{}),config=window.WiiFlowImport;
 const read=(data,key,fallback)=>wide?(data[key]??data[key+'_4_3']??fallback):(data[key+'_4_3']??data[key]??fallback);
 const rows=Math.min(9,Math.max(1,Math.round(read(item.mode.browse,'rows',1))|1));assert.equal(config.browseStep(),rows,item.id+' row count');
 for(const length of [0,1,2,5,27,80,250]){const slots=config.coverSlots(length);assert(slots.length<=length);assert.equal(new Set(slots.map(s=>s.index)).size,slots.length);if(length)assert.equal(slots.filter(s=>s.index===0).length,1);if(length>=250){assert.equal(new Set(slots.map(s=>s.row)).size,rows);if(rows>1){assert.equal(slots.find(s=>s.index===-1).row,1,'Previous game must be in the top row');assert.equal(slots.find(s=>s.index===1).row,-1,'Next game must be in the bottom row');}}}
 for(const open of [false,true]){const data=open?{...item.mode.browse,...item.mode.selected}:item.mode.browse;const entry={button:{dataset:{row:'0'}},target:new Vector3(),group:{visible:true}};flow.apply(entry,0,open,false,0,0);
  const position=read(data,'center_pos',[0,0,1]),angle=read(data,'center_angle',[0,0,0]);
  for(let i=0;i<3;i++)assert(Math.abs(entry.target.toArray()[i]-position[i]-(i===1?.915:0))<1e-8,item.id+' source centre');
  assert.equal(entry.angle,angle[1],item.id+' authored full turns');assert(Math.abs(entry.tilt-angle[0]*Math.PI/180)<1e-8);assert(Math.abs(entry.roll-angle[2]*Math.PI/180)<1e-8);poses++;
 }
 flow.dispose();
}
console.log(`PASS ${poses} authored browse/preview centre poses, both aspect ratios, ${cases.length} source modes and short/large slot allocations`);
