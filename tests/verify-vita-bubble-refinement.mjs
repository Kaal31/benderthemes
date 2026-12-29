import assert from 'node:assert/strict';import {launch} from './browser.mjs';import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(0),browser=await launch();
try{const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url+'?theme=vita&still=1');await p.waitForFunction(()=>!!window.__updateTheme);await p.evaluate(()=>window.__updateTheme(s=>({theme:'vita',activeTheme:'vita',animations:true,vita:{...s.vita,systemBubbles:false,collectionFolders:false,folders:[],order:[],lock:'off',bubbleStyle:'rounded',motion:true,sway:'off',art:'portrait'}})));await p.locator('.dht-bubble--game').first().waitFor();
const crop=()=>p.locator('.dht-bubble--game .dht-bubble-art > div > .dht-bubble-spin > div').first().evaluate(n=>getComputedStyle(n).transform);
const volume=p.locator('.dht-bubble-volume');assert.match(await volume.first().evaluate(n=>n.style.backgroundImage),/data:image/);assert.equal(await volume.nth(0).evaluate(n=>n.style.backgroundImage),await volume.nth(1).evaluate(n=>n.style.backgroundImage),'Same-size bubbles reuse shading texture');
const initial=await crop();await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,motion:false}})));assert.equal(await crop(),initial,'Disabling motion does not change cover crop');
const first=await p.locator('.dht-bubble--game[data-selected=true]').getAttribute('data-name');await p.keyboard.press('ArrowRight');assert.notEqual(await p.locator('.dht-bubble--game[data-selected=true]').getAttribute('data-name'),first,'First D-pad press changes focused bubble');
for(const bubbleStyle of ['rounded','lens','glass','gloss','classic','flat','orb']){await p.evaluate(bubbleStyle=>window.__updateTheme(s=>({vita:{...s.vita,bubbleStyle}})),bubbleStyle);await p.locator('.dht-bubble-style--'+bubbleStyle).first().waitFor({state:'attached'});if(bubbleStyle==='flat')assert.equal(await p.locator('.dht-bubble-volume').count(),0);}
const orbCrop=await crop();
await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,motion:true}})));
await p.locator('.dht-bubble-style--orb .dht-bubble-tilt').first().waitFor({state:'attached'});
assert.equal(await crop(),orbCrop,'Sphere keeps the same crop when motion is enabled');
const artFilter=sel=>p.locator(sel+' .dht-bubble-art').first().evaluate(n=>getComputedStyle(n).filter);
assert.match(await artFilter('.dht-bubble--game'),/dht-lens-/);
assert.equal(await p.locator('.dht-vita-orbit').count(),0,'Sway off keeps spheres stationary');
await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,sway:'gentle',gyro:false}})));
const orbit=p.locator('.dht-vita-orbit').first();
await orbit.waitFor();
await p.locator('.vita-land').first().waitFor({state:'detached'});
// Sample a half-turn on the middle row. Outer slots should travel more
// than the centre ones, with no vertical swing caused by a bottom pivot.
await p.waitForFunction(()=>[...document.querySelectorAll('.dht-vita-orbit')].slice(3,5).every(el=>el.querySelector('.dht-vita-mesh[data-drawn]')));
const travel=await p.evaluate(()=>{
  const slots=[...document.querySelectorAll('.dht-vita-orbit')].slice(3,5);
  return slots.map(el=>{
    const a=el.getAnimations().find(anim=>anim.animationName==='dhtVitaOrbit');
    const {duration,delay}=a.effect.getTiming();
    const original=a.currentTime;
    const point=f=>{
      a.currentTime=delay+duration*(1+f);
      const r=el.getBoundingClientRect();
      return [r.x+r.width/2,r.y+r.height/2];
    };
    const [x,y]=point(0), [x2,y2]=point(.5);
    a.currentTime=original;
    const scale=el.closest('.dht-vita-surface').getBoundingClientRect().width/1280;
    return [Math.abs(x2-x)/scale,Math.abs(y2-y)/scale];
  });
});
assert.ok(Math.abs(travel[0][0]-2*338*338*.15/1700*1280/960)<.2 && travel[0][1]<1.5,'Outer disc pivots around its centre');
// With rotation inside the mesh, the canvas bounds follow the projected
// slot centre alone. The inner slot is 114 Vita pixels from the centre.
const innerTravel=2*114*114*.15/1700*1280/960;
assert.ok(Math.abs(travel[1][0]-innerTravel)<.2,'Inner disc follows its projected slot');
const mesh=orbit.locator('.dht-vita-mesh[data-drawn]');
await mesh.waitFor();
const sample=()=>orbit.evaluate(el=>[el,el.querySelector('.dht-bubble-spin'),el.querySelector('.dht-bubble-spec i')].map(n=>getComputedStyle(n).transform));
const initialFrame=await mesh.evaluate(canvas=>{
  const ctx=canvas.getContext('2d');
  return {corner:ctx.getImageData(0,0,1,1).data[3],center:ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3],
    colors:[...ctx.getImageData(24,48,8,8).data]};
});
assert.equal(initialFrame.corner,0,'Transparent around the curved shell');
assert.equal(initialFrame.center,255,'The game texture is visible');
await p.waitForFunction(colors=>{
  const canvas=document.querySelector('.dht-vita-orbit .dht-vita-mesh[data-drawn]');
  return canvas?.getContext('2d').getImageData(24,48,8,8).data.some((v,i)=>Math.abs(v-colors[i])>2);
},initialFrame.colors,{timeout:10000});
await p.emulateMedia({reducedMotion:'reduce'});
assert.deepEqual(await sample(),['none','none','none']);
await p.emulateMedia({reducedMotion:'no-preference'});
await p.keyboard.press('e');
await p.waitForFunction(()=>Math.abs(Number(document.querySelector('.dht-vita-surface').style.getPropertyValue('--dht-tilt-y')))>0.01,null,{timeout:3000});
await p.keyboard.press('q');
await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,sway:'off'}})));
await orbit.waitFor({state:'detached'});
await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,systemBubbles:true}})));
await p.locator('.dht-bubble--sys .dht-bubble-style--orb').first().waitFor({state:'attached'});
assert.equal(await artFilter('.dht-bubble--sys'),'none','Keep system glyph edges crisp');
const lights=await p.locator('.dht-bubble--sys .dht-bubble-icon').evaluateAll(els=>els.map(el=>getComputedStyle(el).getPropertyValue('--vita-light-x')));
assert.ok(new Set(lights).size>=3,'Reflections follow the bubble position');
await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,systemBubbles:false}})));
await p.evaluate(()=>{window.__vitaIconGame=window.__getThemeLibrary().games[0];window.__vitaOldIcon=window.__vitaIconGame.overview.icon_data;window.__vitaIconGame.overview.icon_data='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#30a68c"/><circle cx="64" cy="64" r="30" fill="white"/></svg>');window.__updateTheme(s=>({vita:{...s.vita,art:'icon',bubbleStyle:'rounded'}}));});
const icon=p.locator('.dht-bubble--game').first().locator('.dht-vita-game-icon').last();await p.waitForFunction(()=>document.querySelector('.dht-vita-game-icon')?.getAttribute('src')?.startsWith('data:image/svg+xml,'));await icon.evaluate(n=>n.decode());
await p.route('**/missing-vita-icon.png',async route=>{await new Promise(r=>setTimeout(r,100));await route.abort();});await p.evaluate(()=>{window.__vitaIconGame.overview.icon_data=location.origin+'/missing-vita-icon.png';window.__updateTheme(s=>({vita:{...s.vita,art:'portrait'}}));});await p.waitForFunction(()=>!document.querySelector('.dht-vita-game-icon'));await p.evaluate(()=>window.__updateTheme(s=>({vita:{...s.vita,art:'icon'}})));await p.waitForFunction(()=>{const e=document.querySelector('.dht-vita-game-icon');return e?.getAttribute('src')?.includes('library_600x900')&&e.complete&&e.naturalWidth>0;},{},{timeout:5000}).catch(async error=>{console.log(await p.evaluate(()=>({icons:[...document.querySelectorAll('.dht-vita-game-icon')].slice(0,3).map(e=>({src:e.getAttribute('src'),loaded:e.complete,width:e.naturalWidth})),art:window.__getThemeLibrary().games[0].art,setting:window.__getThemeSettings().vita.art})));throw error;});
await p.evaluate(()=>window.__updateTheme(s=>({animations:false,vita:{...s.vita,art:'portrait',motion:true,sway:'gentle'}})));assert.equal(await p.locator('.dht-bubble-icon').first().evaluate(n=>getComputedStyle(n).animationName),'none');assert.equal(await p.locator('.dht-bubble-focus').first().evaluate(n=>getComputedStyle(n).animationName),'none');
await p.emulateMedia({reducedMotion:'reduce'});await p.evaluate(()=>window.__updateTheme({animations:true}));assert.equal(await p.locator('.dht-bubble-icon').first().evaluate(n=>getComputedStyle(n).animationName),'none');assert.equal(await p.locator('.dht-bubble-float').first().evaluate(n=>getComputedStyle(n).animationName),'none');
assert.deepEqual(errors,[]);console.log('PASS Vita crop stability, seven styles, D-pad focus, square icons/cover fallback and disabled/reduced motion');
}finally{await browser.close();server.closeAllConnections();server.close();}
