import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import assert from 'node:assert/strict';

// Replay an Archive stream that doesn't produce a decodable picture until 12s.
const source=await readFile(new URL('../src/themes/retrovision/scene/world.ts',import.meta.url),'utf8');
const tick=source.slice(source.indexOf('  private tickCast()'),source.indexOf('  private steady:',source.indexOf('  private placeCable()')));
const {code}=await transform(`
let now=0, ready=false, failure;
const stepChannel=async()=>({url:'https://spelunkr.tv/next'});
const performance={now:()=>now};
class Image {naturalWidth=640; async decode() {}}
const signalFrame=async()=>({status:{ok:ready,...failure},seq:1,data:ready?'frame':null});
export class Room {
  doc={hidden:false};
  settings={cable:true};
  events=[];
  hooks={frontmost:()=>true,onSignal:message=>this.events.push(message)};
  angle=0;still=1;inputs=null;state="cable";
  glassQuad(){return [{x:378,y:41},{x:710,y:41},{x:384,y:288},{x:704,y:288}]}
  dirty(){}
  place(){this.placeCable();}
  resets=0; unlocks=0; alternatives=0; tuneTicket=0;
  showChannel(){this.alternatives++}
  fail(time,mode="decoder"){failure={error:4,ready:1,h264:false,mp4:true,failure:mode};this.step(time);failure=null}
  cable={requestH264:()=>{this.unlocks++;return 'remote-play'},place:r=>this.rect=r,available:true,canReconnect:true,tuned:true,url:'https://spelunkr.tv/dusty-trails',reopen:()=>this.resets++};
  cast={url:'',mode:'',img:new Image(),started:0,lastFrame:0};
  lastRecovery=-Infinity;
  cableNote='TUNING IN';
  resetSignal(){this.cast={url:'',mode:'',img:new Image(),started:0,lastFrame:0};this.cableStat=null;this.retrySourceAt=0;}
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
assert.ok(tv.events.some(e=>e.includes('state=live')));
assert.ok(tv.events.some(e=>e.includes('state=tuning')));
// A live player with an unreadable surface should be placed inside the glass.
tv.cableStat.at=15999;
tv.step(16000,true);
tv.place();
assert.deepEqual(tv.rect,{x:384,y:41,w:320,h:247});
assert.ok(tv.events.some(e=>e.includes('surface=glass')));
tv.angle=1;
tv.place();
assert.equal(tv.rect.w,2);
await new Promise(resolve=>setImmediate(resolve));
tv.cablePaused=true;
await advance(tv,60000,false);
assert.equal(tv.resets,0);
const offline=new Room();
await advance(offline,0);
await advance(offline,16000);
assert.match(offline.cableNote,/MENU: WATCH TV/);
assert.equal(offline.resets,0);
await advance(offline,31000);
assert.equal(offline.resets,1);
assert.ok(offline.events.some(e=>e.includes('state=reconnecting')));
// The Deck reported metadata but no decodable source after 5654 ms.
const reject=async(room,t,mode)=>{room.fail(t,mode);await new Promise(resolve=>setImmediate(resolve));};
const deck=new Room();
await advance(deck,0);
await reject(deck,5654);
assert.equal(deck.unlocks,1);
assert.ok(deck.events.some(e=>e.includes('state=media-error')&&e.includes('decoder=remote-play')));
await reject(deck,7120);
assert.equal(deck.resets,0);
await reject(deck,8200);
assert.equal(deck.resets,1);
await advance(deck,8340,true);
assert.equal(deck.cast.ok,true);
assert.equal(deck.cableNote,'');
assert.equal(deck.unlocks,1);
const transient=new Room();
await reject(transient,500);
await advance(transient,1300,true);
await advance(transient,4110,true);
assert.equal(transient.resets,0);
for(const automatic of [true,false]){
 const broken=new Room();
 broken.tryAlternate=automatic;
 for(const t of [0,2700,3200,8400,20000,38000])await reject(broken,t,'network');
 assert.equal(broken.unlocks,0);
 assert.equal(broken.resets,1);
 assert.equal(broken.alternatives,automatic?1:0);
}
console.log('PASS bounded error 4 recovery, network errors, manual station and transient player recovery');
console.log('PASS slow first picture, pause, offline channel action and delayed recovery');
