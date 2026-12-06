import{launch}from'./browser.mjs';import{startPreviewServer}from'../preview/server.mjs';import assert from'node:assert/strict';import{mkdirSync}from'node:fs';const out='out/qam-native-layout';mkdirSync(out,{recursive:true});const {server,url}=await startPreviewServer();const b=await launch();try{const p=await b.newPage({viewport:{width:440,height:800},recordVideo:{dir:out+'/recordings',size:{width:440,height:800}}});await p.goto(new URL('/preview/qam.html?theme=feisar-home&nativeStructure=1',url).href);await p.waitForFunction(()=>window.__qamSettings);const themes=await p.evaluate(()=>[...window.__qamThemes.filter(t=>!['frame','native'].includes(t.id)).map(t=>t.id),'x360:blades','x360:nxe','x360:kinect']);
const headerIcons=await b.newPage({viewport:{width:440,height:800}});
await headerIcons.goto(new URL('/preview/qam.html?theme=x360&nativeStructure=plugins',url).href);
await headerIcons.waitForFunction(()=>window.__qamSettings);
const checkHeaderIcons=async (page,theme,labels)=>{
  for(const label of labels){
    const button=page.getByRole('button',{name:label,exact:true});
    for(const focused of [false,true]){
      const geometry=await button.evaluate((element,focused)=>{
        element.classList.toggle('gpfocus',focused);
        if(focused)element.focus();else element.blur();
        const button=element.getBoundingClientRect(),icon=element.querySelector('svg').getBoundingClientRect();
        return {width:button.width,height:button.height,x:icon.x+icon.width/2-button.x-button.width/2,y:icon.y+icon.height/2-button.y-button.height/2};
      },focused);
      assert(geometry.width===40&&geometry.height===28&&Math.abs(geometry.x)<1&&Math.abs(geometry.y)<1,
        theme+' '+label+' focus='+focused+' '+JSON.stringify(geometry));
    }
  }
};
let checked=0;for(const theme of themes){await p.evaluate(theme=>window.__qamUpdate({theme:theme.split(':')[0],activeTheme:theme.split(':')[0],...(theme.startsWith('x360:')?{x360:{...window.__qamSettings().x360,style:theme.split(':')[1]}}:{})}),theme);for(const focus of[false,true]){await p.locator('.preview-qam-tab').nth(2).evaluate((e,focus)=>{e.classList.toggle('gpfocus',focus);e.classList.toggle('preview-qam-active',focus);if(focus)e.focus();else e.blur()},focus);const offsets=await p.locator('.preview-qam-tab').nth(2).evaluate(e=>{const a=e.getBoundingClientRect(),z=e.querySelector('svg').getBoundingClientRect();return {x:z.x+z.width/2-a.x-a.width/2,y:z.y+z.height/2-a.y-a.height/2}});assert(Math.abs(offsets.x)<1&&Math.abs(offsets.y)<1,theme+' focus='+focus+' '+JSON.stringify(offsets));}assert.equal(await p.locator('.preview-qam-native-title').count(),1);assert.equal(await p.locator('[data-dht-qam-title]').count(),1);const headerPaint=await p.locator('.preview-qam-native-title').evaluate(e=>{const cs=getComputedStyle(e);return cs.backgroundImage!=='none'||cs.backgroundColor!=='rgb(0, 0, 0)'});assert(headerPaint,theme+' Decky title stays themed');const titles=await p.locator('.preview-qam-native-title').evaluateAll(es=>es.map(e=>getComputedStyle(e,'::after').content));assert(titles.every(v=>['none','normal','""'].includes(v)),theme+' generated subtitle leaked into native title');if(['ios6','feisar-home','ps5','retrovision','ps1','x360'].includes(theme))await p.screenshot({path:out+'/'+theme+'.png'});
await headerIcons.evaluate(theme=>window.__qamUpdate({theme:theme.split(':')[0],activeTheme:theme.split(':')[0],...(theme.startsWith('x360:')?{x360:{...window.__qamSettings().x360,style:theme.split(':')[1]}}:{})}),theme);
await checkHeaderIcons(headerIcons,theme,['Decky Store','Decky Settings']);
await checkHeaderIcons(p,theme,['Back to Decky plugins']);
checked++;}await p.evaluate(()=>window.__qamUpdate({theme:'retrovision',activeTheme:'retrovision'}));const panel=p.locator('.dht-qam-panel');await panel.getByRole('button',{name:'Theme settings ›',exact:true}).click();await panel.getByRole('button',{name:'Unique settings ›',exact:true}).click();await panel.getByRole('button',{name:'Room interface ›',exact:true}).click();assert.equal(await panel.getByRole('checkbox',{name:'Hide footer',exact:true}).count(),0,'Footer control belongs to the Settings cassette, not Quick Access');await p.screenshot({path:out+'/retrovision-room-controls.png'});await panel.getByRole('button',{name:'← Back',exact:true}).click();await panel.getByRole('button',{name:'Settings cassette ›',exact:true}).click();await panel.getByRole('checkbox',{name:'Hide footer',exact:true}).check();assert.equal(await p.evaluate(()=>window.__qamSettings().frameData.retrovision.hideFooter),true);console.log('PASS themed native headers, icon centering before/after focus across '+checked+' themes and shared Retrovision cassette controls');}finally{await b.close();server.closeAllConnections();server.close()}
