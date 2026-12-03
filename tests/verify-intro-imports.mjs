import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const stubs={
 '@decky/api':`export const callable=name=>(...args)=>window.rpc(name,...args);export const openFilePicker=async()=>({realpath:window.pick});export const toaster={toast:m=>window.notices.push(m)};`,
 '@decky/ui':`export const showModal=m=>window.modal=m;export const ConfirmModal=()=>null;export const TextField=()=>null;`,
 './settings':`export const getSettings=()=>window.settings;export const updateSettings=p=>{Object.assign(window.settings,typeof p==='function'?p(window.settings):p);window.draw?.();};export const DEFAULTS={},LOOK_KEYS=[],THEMES=[];export const themeFx=()=>({});export const cleanLook=x=>x;`,
 '../settings':`export const getSettings=()=>window.settings;`,
 '../input':`export const pushModalInput=()=>()=>{};`,
 './diag':`export const logInfo=m=>window.logs.push(m);`,
 '../diag':`export const logInfo=m=>window.logs.push(m);`,
};
const result=await build({stdin:{contents:`
 import React from 'react';import{createRoot}from'react-dom/client';
 import{introVideoItems,refreshIntroVideos,useImportedIntro}from'./src/introVideoLibrary';
 import{introSkinKey,selectedIntroFile}from'./src/introIdentity';import{VideoIntro}from'./src/engine/VideoIntro';
 const root=createRoot(document.getElementById('root'));
 window.settings={theme:'switch',switchTheme:'forest',vita:{look:''},x360:{style:'metro'},sfxVolume:80};window.logs=[];window.notices=[];window.items=introVideoItems;window.key=introSkinKey;window.selectedIntroFile=selectedIntroFile;
 function Preview(){const s=window.settings,url=useImportedIntro(s);return <VideoIntro identity={introSkinKey(s)} url={url}/>;}
 window.draw=()=>root.render(<Preview/>);window.refresh=refreshIntroVideos;window.stop=()=>root.unmount();
 `,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',plugins:[{name:'fixture',setup(b){b.onResolve({filter:/.*/},a=>a.path in stubs?{path:a.path,namespace:'fixture'}:null);b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:stubs[a.path],loader:'tsx',resolveDir:process.cwd()}));}}]});
mkdirSync('out/intro-imports',{recursive:true});writeFileSync('out/intro-imports/index.html','<div id="root"></div><script>'+result.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url.replace('/preview/preview.html','/out/intro-imports/index.html'));
 await p.evaluate(()=>{window.library=[];window.rpc=async(name,...args)=>{if(name==='list_intro_videos')return window.library;if(name==='read_intro_video')return '/defaults/assets/console-intros/switch.webm';if(name==='import_intro_video'){window.source=args[0];return new Promise(resolve=>window.finishImport=()=>{const item={file:'a'.repeat(24)+'.webm',name:'My intro',author:'Creator'};window.library=[item];resolve({ok:true,item});});}};window.draw();window.pick='/home/deck/Downloads/startup.webm';window.forestKey=window.key(window.settings);window.items().find(i=>i.label==='Import video from Downloads').action();});
 await p.waitForFunction(()=>window.source?.endsWith('startup.webm'));
 await p.evaluate(()=>{window.settings.switchTheme='neon';window.draw();window.finishImport();});
 await p.waitForFunction(()=>window.settings.skinIntroVideos?.[window.forestKey]);
 assert.equal(await p.locator('video').count(),0,'Import completion does not assign a video to a skin switched to during download');
 await p.evaluate(()=>{window.settings.switchTheme='forest';window.draw();});await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
 await p.evaluate(()=>{window.settings.switchTheme='neon';window.draw();});await p.locator('video').waitFor({state:'detached'});
 await p.evaluate(()=>window.items().find(i=>i.label.startsWith('My intro')).action());await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
 await p.evaluate(()=>document.querySelector('video').dispatchEvent(new Event('ended')));await p.locator('video').waitFor({state:'detached'});
 await p.evaluate(()=>window.items().find(i=>i.label==='Play assigned video').action());await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
 await p.evaluate(()=>window.items().find(i=>i.label==='Theme / skin default').action());await p.locator('video').waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>Object.keys(window.settings.skinIntroVideos).length),1,'Restoring one skin default preserves the other skin');
 console.log('PASS local import, original-skin assignment, explicit reuse, replay and per-skin reset');
 await p.evaluate(()=>{window.items().find(i=>i.label==='Import from Steam Deck Repo').action();window.modal.props.children.props.onChange({target:{value:'https://steamdeckrepo.com/post/E1Zza/gamecube'}});window.modal.props.onOK();});
 await p.waitForFunction(()=>window.source==='https://steamdeckrepo.com/post/E1Zza/gamecube');await p.evaluate(()=>window.finishImport());
 await p.waitForFunction(()=>window.settings.skinIntroVideos?.[window.key(window.settings)]);
 // Exercise the real console-file identity mapping, including nested skin paths.
 const keys=await p.evaluate(()=>['psp','ps3','ps4','vita','switch','wii','wiiu','n3ds','xbox','x360'].map(theme=>{const a={theme,vita:{skin:'one'},xmb:{psp:'one',p3t:'one'},x360:{style:'metro',skin:'one'},switchTheme:'one',wiiuTheme:'one',ps4Skin:'one',wiiSkin:'one',n3dsSkin:'one',xboxSkin:'one'},b=JSON.parse(JSON.stringify(a));b.vita.skin=b.xmb.psp=b.xmb.p3t=b.x360.skin=b.switchTheme=b.wiiuTheme=b.ps4Skin=b.wiiSkin=b.n3dsSkin=b.xboxSkin='two';return [theme,window.key(a)!==window.key(b)];}));
 assert.ok(keys.every(([,different])=>different),JSON.stringify(keys));
 await p.evaluate(()=>{window.settings.switchTheme='';window.draw();});await p.locator('video').waitFor({state:'detached'});
 await p.evaluate(()=>{window.settings.switchTheme='forest';window.draw();});await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
 console.log('PASS leaving an imported skin stops its intro immediately; returning plays that skin intro again');
 const fallback=await p.evaluate(()=>{const s={...window.settings,switchTheme:'skin-without-intro',skinIntroVideos:{[JSON.stringify(['switch',''])]:'b'.repeat(24)+'.webm'}};const base=window.selectedIntroFile(s);s.skinIntroVideos[window.key(s)]='c'.repeat(24)+'.webm';return [base,window.selectedIntroFile(s)];});assert.deepEqual(fallback,['b'.repeat(24)+'.webm','c'.repeat(24)+'.webm'],'Skin intro overrides console intro; absent skin intro keeps console intro');
 await p.evaluate(()=>window.stop());assert.deepEqual(errors,[]);console.log('PASS Steam Deck Repo import action and skin isolation for all 10 console importers');
}finally{await browser.close();server.closeAllConnections();server.close();}
