import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer();
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const previewUrl=process.env.LAUNCH_PREVIEW_FILE ? new URL(process.env.LAUNCH_PREVIEW_FILE,url).href : url;
 await page.goto(previewUrl+'?theme=psp&still=1');
 await page.locator('[data-dht-root]').first().waitFor();
 await page.evaluate(()=>{
  const ui=document.createElement('iframe');
  ui.id='launch-ui';
  ui.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:99999';
  document.body.append(ui);
  window.__setLaunchUiDocument(ui.contentDocument);
  window.__events={life:[],focus:[],task:[],error:[]};
  const register=kind=>fn=>{
   window.__events[kind].push(fn);
   return {unregister(){window.__events[kind]=window.__events[kind].filter(x=>x!==fn)}};
  };
  window.__actionDetails=[];
  window.SteamClient={
   Apps:{
    RunGame:()=>Promise.resolve(),
    GetGameActionDetails:(appId,callback)=>window.__actionDetails.push({appId,callback}),
    RegisterForGameActionTaskChange:register('task'),
    RegisterForGameActionShowError:register('error'),
   },
   GameSessions:{RegisterForAppLifetimeNotifications:register('life')},
   System:{UI:{RegisterForFocusChangeEvents:register('focus')}},
   Overlay:{SetOverlayState(){}},
  };
  window.__stopReturn=window.__startGameReturn();
  window.__stopPortal=window.__startLaunchPortal();
  window.__beginNativeLaunch(window.__libraryGame(1000));
 });
 const ui=page.frameLocator('#launch-ui');
 const surface=ui.locator('[data-theme-launch-portal] .dht-launch');
 await surface.waitFor();
 assert.equal(await surface.getAttribute('data-console'),'psp');
 assert.equal(await page.locator('.dht-launch').count(),0,'Only Steam UI shows the launch surface');

 const task=name=>page.evaluate(name=>window.__events.task.forEach(fn=>fn(9,'1000','LaunchApp',name)),name);
 await page.evaluate(()=>{
  window.SteamUIStore={WindowStore:{GamepadUIMainWindowInstance:{m_history:{location:{pathname:'/library/app/1000'}}}}};
 });
 await task('ShowCheckSystem');
 await page.waitForTimeout(350);
 assert.equal(await surface.isVisible(),true,'PSP launch survives automatic checks and native route changes');
 assert.equal(await page.evaluate(()=>window.__actionDetails[0].appId),1000);
 await task('CreatingProcess');
 await page.evaluate(()=>window.__actionDetails.shift().callback({strTaskName:'ShowCheckSystem',bWaitingForUI:true}));
 await surface.getByText('Starting game…').waitFor();

 await task('ShowInstallDialog');
 await surface.waitFor({state:'detached'});
 await page.evaluate(()=>window.__actionDetails.shift().callback({strTaskName:'ShowInstallDialog',bWaitingForUI:true}));
 assert.equal(await surface.count(),0,'A Steam prompt can receive input');
 await task('WaitingGameWindow');
 await surface.waitFor();
 await page.evaluate(()=>{
  window.__events.life.forEach(fn=>fn({unAppID:1000,bRunning:true}));
  window.__events.focus.forEach(fn=>fn({focusedApp:{appid:1000,windowid:0},rgFocusable:[]}));
 });
 assert.equal(await surface.isVisible(),true,'An app without a focused window does not dismiss PSP launch');
 await page.evaluate(()=>{
  window.__events.focus.forEach(fn=>fn({focusedApp:{appid:1000,windowid:44},rgFocusable:[]}));
 });
 await page.waitForFunction(()=>window.__launchState()===null);
 await surface.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>window.__events.life.length),1,'Session observer remains after launch observers are removed');
 await page.evaluate(()=>{
  window.__returned=0;
  window.addEventListener('themehub-game-return',()=>window.__returned++);
  window.__events.life.forEach(fn=>fn({unAppID:1000,bRunning:false}));
 });
 await page.waitForFunction(()=>window.__returned>0);
 await page.evaluate(()=>{window.__stopReturn();window.__stopPortal()});
 assert.equal(await ui.locator('[data-theme-launch-portal]').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS PSP launch survives Steam preparation and route changes, yields to prompts and hands off to a focused window');
} finally {
 await browser.close();
 server.closeAllConnections();
 server.close();
}
