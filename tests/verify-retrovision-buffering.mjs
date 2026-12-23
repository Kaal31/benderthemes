import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import assert from 'node:assert/strict';

// Replay an Archive stream that doesn't produce a decodable picture until 12s.
const source=await readFile(new URL('../src/themes/retrovision/scene/world.ts',import.meta.url),'utf8');
const tick=source.slice(source.indexOf('  private tickCast()'),source.indexOf('  private placeCable()'));
const {code}=await transform(`
let now=0, ready=false;
const performance={now:()=>now};
class Image {naturalWidth=640; async decode() {}}
const signalFrame=async()=>({status:{ok:ready},seq:1,data:ready?'frame':null});
export class Room {
  doc={hidden:false};
  settings={cable:true};
  hooks={frontmost:()=>true};
  resets=0;
  cable={available:true,canReconnect:true,tuned:true,url:'https://spelunkr.tv/dusty-trails',reopen:()=>this.resets++};
  cast={url:'',mode:'',img:new Image(),started:0,lastFrame:0};
  lastRecovery=-Infinity;
  cableNote='TUNING IN';
  resetSignal(){this.cast.url='';this.cast.lastFrame=0;}
  step(time,playing=false){now=time;ready=playing;this.tickCast()}
  ${tick}
}`,{loader:'ts'});
const {Room}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const advance=async(room,t,ready)=>{room.step(t,ready);await new Promise(resolve=>setImmediate(resolve));};
const tv=new Room();
for(const t of [0,4700,10000,12000])await advance(tv,t,t===12000);
assert.equal(tv.resets,0);
assert.equal(tv.cast.ok,true);
assert.equal(tv.cableNote,'');
tv.cablePaused=true;
await advance(tv,60000,false);
assert.equal(tv.resets,0);
const offline=new Room();
await advance(offline,0);
await advance(offline,16000);
assert.match(offline.cableNote,/R2 OPEN CHANNEL/);
assert.equal(offline.resets,0);
await advance(offline,31000);
assert.equal(offline.resets,1);
console.log('PASS slow first picture, pause, offline channel action and delayed recovery');
