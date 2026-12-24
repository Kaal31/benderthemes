// @ts-nocheck
export function mountGameAmp(document,window,pages,services,emit,size,timers){
 const {setTimeout,clearTimeout,setInterval,clearInterval}=timers;
 const location=window.location;
 'use strict';
 const $=id=>document.getElementById(id),send=m=>emit(m);
 let recentKey=null;
 let games=[],selected=0,received=false,clock24=true,settings={sounds:true},zone=0,control=0,requestId=0;
 const pending=new Map();
 const meterBars=Array.from({length:16},(_,i)=>{const bar=document.createElement('i');bar.style.setProperty('--h',(5+Math.abs(Math.sin(i*.7))*12)+'px');bar.style.setProperty('--delay',(-i*.09)+'s');$('audio-meter').append(bar);return bar;});
 let audioTimer,previewMode=false,windowControl=0;
 const windows=[];const topWindow=()=>windows.at(-1);const windowOpen=()=>windows.length>0;
 let lastAudio=0,spectrumEnd=3;
 function idleAudio(){ $('audio-meter').classList.add('idle');$('visualizer').classList.remove('audio-active');$('visualizer').querySelectorAll('i').forEach(b=>b.style.height='');$('audio-status').textContent='THEME AUDIO / IDLE';}
 function visualizerMode(){return settings.styles?.gameamp?.visualizerMode==='waveform'?'waveform':'bars';}
 async function setVisualizer(value){const result=await services('gameampVisualizer',{value});settings.styles={...settings.styles,gameamp:{...settings.styles?.gameamp,visualizerMode:result.mode}};return result.mode;}
 function audio(bands,waveform=[],spectrum=[]){clearTimeout(audioTimer);const values=Array.from({length:16},(_,i)=>{const n=Number(bands?.[i]);return Number.isFinite(n)?Math.max(0,Math.min(255,n)):0;});if(values.some(n=>n>2))lastAudio=performance.now();const active=lastAudio>0&&performance.now()-lastAudio<300,mode=visualizerMode();
 $('audio-meter').classList.toggle('idle',!active);$('visualizer').classList.toggle('audio-active',active);$('visualizer').classList.toggle('waveform',mode==='waveform');meterBars.forEach((bar,i)=>bar.style.height=values[i]/255*18+'px');
 const detail=spectrum.length===58?spectrum:values;const maximum=Math.max(1,...detail),last=detail.reduce((end,v,i)=>v>Math.max(3,maximum*.08)?i:end,0);spectrumEnd+=(Math.max(detail.length===58?12:2,last)-spectrumEnd)*.2;
 const samples=Array.from({length:58},(_,i)=>Number.isFinite(waveform[i])?waveform[i]:0),peak=Math.max(.002,...samples.map(Math.abs));
 $('visualizer').querySelectorAll('i').forEach((bar,i)=>{const position=i/57*spectrumEnd,left=Math.floor(position),fraction=position-left;const level=detail[left]*(1-fraction)+(detail[Math.min(detail.length-1,left+1)]||0)*fraction;bar.style.height=!active?'':mode==='waveform'?(1+Math.abs(samples[i])/peak*31)+'px':Math.pow(Math.min(1,level/255),1.5)*33+'px';});
 $('audio-status').textContent=active?'THEME AUDIO / LIVE':'THEME AUDIO / IDLE';audioTimer=setTimeout(idleAudio,1500);}
 idleAudio();
 function request(args){return services('settings',args||{});}
 let noticeTimer;
 function notice(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,3000);}
 const resolvedArtwork=new Map();
 function image(g,portrait=false){
  if(!g)return null;
  const kinds=portrait?['portrait','landscape','hero']:['landscape','portrait','hero'];
  const candidates=[...new Set(kinds.flatMap(kind=>g.art?.[kind]||[]))].filter(url=>{try{return ['http:','https:','file:','data:','blob:'].includes(new URL(url,location.href).protocol);}catch{return false;}});
  // Keep the letter in place while URLs fail or host artwork is resolving.
  // A connected <img> can paint the browser's broken-image glyph between
  // retries. Only insert it once the selected source has actually decoded.
  const fallback=document.createElement('span');fallback.className='fallback';fallback.textContent=g.name.slice(0,1);
  if(!candidates.length&&!g.shortcut)return fallback;
  const img=document.createElement('img');img.alt='';let next=0,hostAttempt=false,revision=0;
  const advance=()=>{revision++;if(next<candidates.length){img.src=candidates[next++];return;}
   if(!g.shortcut||hostAttempt)return;
   hostAttempt=true;
   const kind=portrait?'portrait':'landscape',key=g.appid+':'+kind;
   let resolved=resolvedArtwork.get(key);
   if(!resolved){resolved=services('gameArtwork',{appid:g.appid,kind}).then(r=>r?.url||'').catch(()=>'');if(resolvedArtwork.size>=64)resolvedArtwork.delete(resolvedArtwork.keys().next().value);resolvedArtwork.set(key,resolved);}
   resolved.then(url=>{if(url){revision++;img.src=url;}});
  };
  img.onload=async()=>{const loaded=revision;try{await img.decode();if(loaded===revision&&img.naturalWidth>0)fallback.replaceWith(img);}catch{if(loaded===revision)advance();}};
  img.onerror=advance;advance();return fallback;
 }
 let shelfKey='',albumKey='';
 function hours(n){n=Math.max(0,Number(n)||0);return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');}
 function save(){send({type:'save',data:{lastAppid:games[selected]?.appid}});}
 function choose(i){if(!games.length)return;selected=(i+games.length)%games.length;save();render();send({type:'sound',name:'move'});}
 function launch(){const g=games[selected];if(g){if(g.installed)send({type:'sound',name:'launch'});send({type:'launch',appid:g.appid});}}
 function details(){const g=games[selected];if(g)openPage('details',g);}
 function render(){const g=games[selected];$('game-title').textContent=g?.name.toUpperCase()||'YOUR LIBRARY';$('game-subtitle').textContent=g?'STEAM LIBRARY / '+(g.shortcut?'NON-STEAM':g.installed?'READY TO PLAY':'NOT INSTALLED'):'STEAM DECK / GAMEAMP';$('install-status').hidden=!!g;$('install-status').textContent=g?'':received?'NO GAMES FOUND':'WAITING FOR STEAM…';$('count').textContent=games.length+' GAMES';$('playtime').textContent=g?hours(g.playtime):'--:--';$('last-played').textContent=g?.lastPlayed?new Date(g.lastPlayed*1000).toLocaleDateString([],{month:'short',day:'numeric'}).toUpperCase():'NEVER';$('selection').textContent=games.length?String(selected+1).padStart(2,'0')+' / '+String(games.length).padStart(2,'0'):'SELECT A GAME';$('play').querySelector('strong').textContent=g&&!g.installed?'INSTALL':'PLAY';$('play').disabled=$('details').disabled=!g;$('empty').hidden=games.length>0;const nextAlbum=JSON.stringify([g?.appid,g?.art]);if(nextAlbum!==albumKey){albumKey=nextAlbum;$('album').replaceChildren();const cover=image(g,true);if(cover)$('album').append(cover);}
 const start=Math.min(Math.floor(selected/5)*5,Math.max(0,games.length-5)),visibleGames=games.slice(start,start+5),nextShelf=JSON.stringify(visibleGames.map(g=>[g.appid,g.name,g.art]));if(nextShelf!==shelfKey){shelfKey=nextShelf;$('shelf').replaceChildren();visibleGames.forEach((game,i)=>{const b=document.createElement('button');b.className='game'+(start+i===selected?' selected':'');b.dataset.lightKey='game:'+game.appid;b.setAttribute('aria-label',game.name);b.setAttribute('aria-pressed',String(start+i===selected));const img=image(game);if(img)b.append(img);else{const f=document.createElement('span');f.className='fallback';f.textContent=game.name.slice(0,1);b.append(f);}const name=document.createElement('span');name.className='name';name.textContent=game.name.toUpperCase();b.append(name);b.onclick=()=>{zone=0;choose(start+i);};b.onfocus=()=>send({type:'focus',appid:game.appid});b.ondblclick=launch;$('shelf').append(b);});}for(const [i,b] of [...$('shelf').children].entries()){const on=start+i===selected;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));}
 const recentGames=[...games].filter(g=>g.lastPlayed>0).sort((a,b)=>b.lastPlayed-a.lastPlayed).slice(0,8);
 const key=JSON.stringify(recentGames.map(g=>[g.appid,g.name,g.lastPlayed,g.playtime,g.art]));
 if(key!==recentKey){
  const scroll=$('recent').scrollTop,focused=document.activeElement?.closest('.recent-row')?.dataset.lightKey;
  recentKey=key;
 $('recent').replaceChildren();recentGames.forEach((game,i)=>{const b=document.createElement('button');b.className='recent-row';b.dataset.lightKey='recent:'+game.appid;const rank=document.createElement('span');rank.textContent=(i+1)+'.';b.append(rank);const img=image(game,true);b.append(img||document.createElement('span'));const name=document.createElement('span');name.className='recent-name';name.textContent=game.name.toUpperCase();const time=document.createElement('small');time.textContent=hours(game.playtime);b.append(name,time);b.onfocus=()=>{zone=2;control=i;send({type:'focus',appid:game.appid});};b.onclick=()=>{zone=2;control=i;choose(games.findIndex(g=>g.appid===game.appid));};$('recent').append(b);});if(!$('recent').children.length)$('recent').textContent='  No recently played games.';
  $('recent').scrollTop=scroll;
  if(focused){const row=[...$('recent').querySelectorAll('.recent-row')].find(b=>b.dataset.lightKey===focused);row?.focus({preventScroll:true});}
 }

 if(zone===2&&!windowOpen())focusControl();send({type:'focus',appid:windowOpen()?null:g?.appid??null});send({type:'hints',a:g?.installed?'Play':'Install',x:'Game details',y:'Theme options'});
 }
 $('previous').onclick=()=>choose(selected-1);$('next').onclick=()=>choose(selected+1);$('page-prev').onclick=()=>choose(Math.max(0,selected-5));$('page-next').onclick=()=>choose(Math.min(games.length-1,selected+5));$('play').onclick=launch;$('details').onclick=details;$('home').onclick=()=>{zone=0;choose(0);};document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{if(['store','friends','settings','library','options','downloads'].includes(b.dataset.open))openPage(b.dataset.open);else send({type:'open',place:b.dataset.open});});
 function windowButtons(){return [...(topWindow()?.node.querySelectorAll('button,input')||[]),...document.querySelectorAll('.transport button,footer button')].filter(b=>!b.disabled&&b.getClientRects().length);}
 function windowFocus(){const buttons=windowButtons();windowControl=Math.max(0,Math.min(windowControl,buttons.length-1));const b=buttons[windowControl];b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest',inline:'nearest'});}
 document.querySelectorAll('.transport button,footer button').forEach(b=>b.addEventListener('focus',()=>{if(windowOpen())windowControl=windowButtons().indexOf(b);}));
 function syncPageLights(){document.querySelectorAll('footer button').forEach(button=>{const open=button.id==='home'?!windowOpen():windows.some(w=>w.page===button.dataset.open);button.classList.toggle('page-open',open);if(button.id==='home')button.setAttribute('aria-current',open?'page':'false');else button.setAttribute('aria-expanded',String(open));});}
 function syncWindows(){$('dashboard').classList.toggle('window-mode',windowOpen());syncPageLights();send({type:'focus',appid:windowOpen()?null:games[selected]?.appid??null});[...$('dashboard').children].forEach(el=>{if(!el.classList.contains('page-window')&&el!==$('notice')&&el.tagName!=='FOOTER'&&!el.classList.contains('player'))el.inert=windowOpen();});windows.forEach((w,i)=>{w.node.style.zIndex=30+i;w.node.style.transform=`translate(${(i%4)*16}px,${(i%4)*12}px)`;});}
 function openPage(page,game=games[selected]){const node=$('page-window').cloneNode(true);node.removeAttribute('id');node.hidden=false;const title=node.querySelector('.window-title');title.id='window-title-'+(++requestId);title.textContent='GAMEAMP / '+page.toUpperCase();node.setAttribute('aria-labelledby',title.id);const content=document.createElement('div');node.querySelector('.window-content').append(content);$('dashboard').append(node);const w={node,page,clean:()=>{},returnFocus:document.activeElement};windows.push(w);windowControl=0;syncWindows();node.querySelector('.window-close').onclick=()=>closeWindow(w);node.addEventListener('focusin',()=>{if(topWindow()!==w){windows.splice(windows.indexOf(w),1);windows.push(w);syncWindows();}windowControl=windowButtons().indexOf(document.activeElement);});w.clean=pages.mount(content,page,{games,selected:game,openPage,visualizerMode,setVisualizer,nativeOptions:()=>send({type:'open',place:'options'}),nativeDetails:g=>send({type:'details',appid:g.appid}),preview:previewMode,launch:g=>{if(g.installed)send({type:'sound',name:'launch'});send({type:'launch',appid:g.appid});},focus:()=>{if(topWindow()===w&&!node.contains(document.activeElement))windowFocus();},setting:(key,value)=>{settings[key]=value;if(key==='clock24'){clock24=value;tick();}if(key==='animations')document.body.classList.toggle('still',!value);syncAudio();}});node.querySelector('.window-close').focus();}
 function closeWindow(w){const index=windows.indexOf(w);if(index<0)return;w.clean();windows.splice(index,1);w.node.remove();syncWindows();windowControl=0;if(topWindow())windowFocus();else if(w.returnFocus?.isConnected)w.returnFocus.focus({preventScroll:true});else $('shelf').querySelector('.selected')?.focus({preventScroll:true});}
 async function setting(key,value){try{settings={...settings,...await request({key,value})};syncAudio();}catch(e){notice(e.message);syncAudio();}}
 function syncAudio(){$('sound-toggle').textContent=settings.sounds?'SOUND ON':'MUTED';$('sound-toggle').setAttribute('aria-pressed',String(!!settings.sounds));$('sfx').value=settings.sfxVolume??40;$('music').value=settings.musicVolume??40;}
 $('sound-toggle').onclick=()=>setting('sounds',!settings.sounds);$('sfx').onchange=e=>setting('sfxVolume',Number(e.target.value));$('music').onchange=e=>setting('musicVolume',Number(e.target.value));
 function focusControl(){const buttons=zoneControls();control=Math.max(0,Math.min(control,buttons.length-1));const b=buttons[control];if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});}}
 function inputs(btn){if(windowOpen()){if(btn==='b')return;else if(btn==='a')windowButtons()[windowControl]?.click();else if(['up','down','left','right'].includes(btn)){windowControl+=['up','left'].includes(btn)?-1:1;windowFocus();}return;}if(btn==='b'){send({type:'open',place:'steamHome'});return;}if(btn==='y'){send({type:'open',place:'options'});return;}if(btn==='x'){if(zone===2)zoneControls()[control]?.click();details();return;}if(btn==='l1'||btn==='r1'){zone=0;choose(selected+(btn==='l1'?-5:5));return;}
 if(btn==='a'){if(zone===0)launch();else if(zone===2){zoneControls()[control]?.click();launch();}else zoneControls()[control]?.click();return;}
 if(btn==='up'||btn==='down'){if(zone===2&&btn==='down'&&control<zoneControls().length-1)control++;else if(zone===2&&btn==='up'&&control>0)control--;else{zone=Math.max(0,Math.min(3,zone+(btn==='down'?1:-1)));if(zone===2&&!$('recent').children.length)zone=btn==='down'?3:1;control=0;}}
 else if(btn==='left'||btn==='right'){if(zone===0){choose(selected+(btn==='left'?-1:1));return;}if(zone===2){if(btn==='right'){zone=1;control=4;}else return;}else control+=btn==='left'?-1:1;}else return;
 if(zone===0){document.activeElement?.blur();return;}focusControl();send({type:'sound',name:'move'});}
 function zoneControls(){return zone===1?[...document.querySelectorAll('.transport button,.library-filter,.audio button,.audio input')]:zone===2?[...document.querySelectorAll('.recent-row')]:[...document.querySelectorAll('.transport button,footer button')];}
 window.addEventListener('keydown',e=>{if(windowOpen()&&e.key==='Tab'){e.preventDefault();windowControl+=e.shiftKey?-1:1;if(windowControl<0)windowControl=windowButtons().length-1;else if(windowControl>=windowButtons().length)windowControl=0;windowFocus();return;}if(e.target.tagName==='INPUT'&&e.key!=='Escape')return;const btn={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'a',Escape:'b',x:'x',y:'y'}[e.key];if(btn){e.preventDefault();inputs(btn);}});
 function state(m){const id=received?games[selected]?.appid:m.saved?.lastAppid;games=[...(m.games||[])];selected=Math.max(0,games.findIndex(g=>g.appid===id));settings={...settings,...m.settings};clock24=!!m.settings?.clock24;document.body.classList.toggle('still',m.settings?.animations===false);if(!received&&m.capabilities?.pages)request().then(s=>{settings={...settings,...s};syncAudio();}).catch(e=>notice(e.message));previewMode=!!m.preview;received=true;syncAudio();render();tick();}
 function tick(){$('clock').textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:!clock24});}
 function resize(){const s=Math.min(size.width/1280,size.height/800);$('dashboard').style.transform=`scale(${s})`;$('dashboard').style.left=(size.width-1280*s)/2+'px';$('dashboard').style.top=(size.height-800*s)/2+'px';}
 for(let i=0;i<58;i++){const bar=document.createElement('i');bar.style.setProperty('--h',(5+Math.abs(Math.sin(i*.39))*23+Math.sin(i)*4)+'px');bar.style.setProperty('--delay',(-i*.07)+'s');$('visualizer').append(bar);}
 resize();tick();const clockTimer=setInterval(tick,10000);render();syncPageLights();
 return {state,input:inputs,audio,resize,destroy(){windows.forEach(w=>w.clean());clearInterval(clockTimer);clearTimeout(audioTimer);clearTimeout(noticeTimer);}};

}
