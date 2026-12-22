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
const social=await b.newPage({viewport:{width:440,height:800}});
await social.goto(new URL('/preview/qam.html?theme=wiiu&nativeStructure=1',url).href);
await social.waitForFunction(()=>window.__qamSettings);
await social.evaluate(()=>{
  const header=document.querySelector('.preview-qam-native-title');
  header.className='quickaccessmenu_Title_fixture';
  header.style.background='#000';
  const fixture=document.createElement('div');
  fixture.className='quickaccessmenu_FriendsListTabPanel_fixture';
  fixture.innerHTML=`<style>.quickaccessmenu_Title_fixture::before{content:"";background:#000}</style>
    <div class="quickaccessmenu_FriendsTitle_fixture" style="color:white;background:black">Favorites</div>
    <div class="deck_PanelSectionTitle_fixture" style="color:white"><span style="color:white">Plugin update</span></div>
    <button id="deck-cta" class="DialogButton gpfocus"><span style="color:white">Open ThemeHub</span></button>
    <div role="tablist" style="border:2px solid blue"><button role="tab" aria-label="Friends" style="width:44px;height:36px;padding:18px 1px 0">
      <svg width="16" height="16" style="margin-top:12px"><circle cx="8" cy="8" r="6"/></svg></button></div>
    <div role="button" tabindex="0" id="friend-row"><button class="DialogButton"><span class="friend_PersonaName_fixture">A friend</span></button></div>
    <div class="quickaccessmenu_QuickAccessNotifications_fixture"><span class="notificationcontent_StandardNotificationTitle_fixture" style="color:white">Cloud Error</span></div>`;
  const steam=document.createElement('div');
  steam.className='tab_Friends';
  steam.innerHTML='<div class="FriendsListAndChatsSteamDeck"><div role="button" class="Focusable"><button style="border:1px solid black"><span style="color:white">Online</span></button></div></div>';
  document.querySelector('.preview-qam-scroll').prepend(fixture,steam);
});
const checkSocial=async theme=>{
  await social.evaluate(id=>{const [theme,style]=id.split(":");window.__qamUpdate({theme,activeTheme:theme,...(style?{x360:{...window.__qamSettings().x360,style}}:{})})},theme);
  await social.waitForTimeout(130);
  const styles=await social.evaluate(()=>{
    const css=(selector,pseudo)=>getComputedStyle(document.querySelector(selector),pseudo);
    const header='.quickaccessmenu_Title_fixture';
    const tab=document.querySelector('[role=tab]');
    const a=tab.getBoundingClientRect(),icon=tab.querySelector('svg').getBoundingClientRect();
    return {steamLabel:css('.tab_Friends span').color,steamBorder:css('.tab_Friends button').borderTopColor,heading:css('.deck_PanelSectionTitle_fixture span').color,cta:css('#deck-cta span').color,tabFrame:css('[role=tablist]').borderTopColor,header:css(header).backgroundColor,veil:css(header,'::before').backgroundColor,
      title:css('.quickaccessmenu_FriendsTitle_fixture').color,notification:css('.notificationcontent_StandardNotificationTitle_fixture').color,
      outer:css('#friend-row').borderTopColor,inner:css('#friend-row button').borderTopColor,
      x:icon.left+icon.width/2-a.left-a.width/2,y:icon.top+icon.height/2-a.top-a.height/2};
  });
  assert.notEqual(styles.header,'rgb(0, 0, 0)',theme+' native header');
  assert.equal(styles.veil,'rgba(0, 0, 0, 0)',theme+' native header overlay');
  if(['wii','wiiu','x360:nxe','x360:kinect','switch','n3ds'].includes(theme)){
    for(const key of ['heading','cta','notification','steamLabel'])assert.notEqual(styles[key],'rgb(255, 255, 255)',theme+' '+key+' on a light panel');
    assert.equal(styles.steamBorder,'rgba(0, 0, 0, 0)');
    assert.equal(styles.tabFrame,'rgba(0, 0, 0, 0)');
    await social.screenshot({path:out+'/'+theme.replace(':','-')+'-social.png'});
    assert.equal(styles.inner,'rgba(0, 0, 0, 0)');assert.notEqual(styles.outer,styles.inner);
    assert.notEqual(styles.title,'rgb(255, 255, 255)');assert.notEqual(styles.notification,'rgb(255, 255, 255)');
    assert(Math.abs(styles.x)<1&&Math.abs(styles.y)<1,theme+' friends tab icon '+JSON.stringify(styles));
  }
};
let checked=0;for(const theme of themes){await p.evaluate(theme=>window.__qamUpdate({theme:theme.split(':')[0],activeTheme:theme.split(':')[0],...(theme.startsWith('x360:')?{x360:{...window.__qamSettings().x360,style:theme.split(':')[1]}}:{})}),theme);for(const focus of[false,true]){await p.locator('.preview-qam-tab').nth(2).evaluate((e,focus)=>{e.classList.toggle('gpfocus',focus);e.classList.toggle('preview-qam-active',focus);if(focus)e.focus();else e.blur()},focus);const offsets=await p.locator('.preview-qam-tab').nth(2).evaluate(e=>{const a=e.getBoundingClientRect(),z=e.querySelector('svg').getBoundingClientRect();return {x:z.x+z.width/2-a.x-a.width/2,y:z.y+z.height/2-a.y-a.height/2}});assert(Math.abs(offsets.x)<1&&Math.abs(offsets.y)<1,theme+' focus='+focus+' '+JSON.stringify(offsets));}assert.equal(await p.locator('.preview-qam-native-title').count(),1);assert.equal(await p.locator('[data-dht-qam-title]').count(),1);const headerPaint=await p.locator('.preview-qam-native-title').evaluate(e=>{const cs=getComputedStyle(e);return cs.backgroundImage!=='none'||cs.backgroundColor!=='rgb(0, 0, 0)'});assert(headerPaint,theme+' Decky title stays themed');const titles=await p.locator('.preview-qam-native-title').evaluateAll(es=>es.map(e=>getComputedStyle(e,'::after').content));assert(titles.every(v=>['none','normal','""'].includes(v)),theme+' generated subtitle leaked into native title');if(['ios6','feisar-home','ps5','retrovision','ps1','x360'].includes(theme))await p.screenshot({path:out+'/'+theme+'.png'});
await headerIcons.evaluate(theme=>window.__qamUpdate({theme:theme.split(':')[0],activeTheme:theme.split(':')[0],...(theme.startsWith('x360:')?{x360:{...window.__qamSettings().x360,style:theme.split(':')[1]}}:{})}),theme);
await checkHeaderIcons(headerIcons,theme,['Decky Store','Decky Settings']);
await checkHeaderIcons(p,theme,['Back to Decky plugins']);
await checkSocial(theme);checked++;}await p.evaluate(()=>window.__qamUpdate({theme:'retrovision',activeTheme:'retrovision'}));const panel=p.locator('.dht-qam-panel');await panel.getByRole('button',{name:'Screen and layout ›',exact:true}).click();await panel.getByRole('button',{name:'Room interface ›',exact:true}).click();assert.equal(await panel.getByRole('checkbox',{name:'Hide footer',exact:true}).count(),0,'Footer control belongs to the Settings cassette, not Quick Access');await p.screenshot({path:out+'/retrovision-room-controls.png'});await panel.getByRole('button',{name:'← Back',exact:true}).click();await panel.getByRole('button',{name:'Settings cassette ›',exact:true}).click();await panel.getByRole('checkbox',{name:'Hide footer',exact:true}).check();assert.equal(await p.evaluate(()=>window.__qamSettings().frameData.retrovision.hideFooter),true);console.log('PASS themed native headers, icon centering before/after focus across '+checked+' themes and shared Retrovision cassette controls');}finally{await b.close();server.closeAllConnections();server.close()}
