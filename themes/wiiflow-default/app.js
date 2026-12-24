(() => {
  'use strict';
  const hub=window.ThemeHub, $=id=>document.getElementById(id);
  let platform=null;let all=[],games=[],selected=0,installed=false,flat=false,restored=false,zone=0,control=0,gameOpen=false;
  const availableControls=()=>(gameOpen?[...document.querySelectorAll('.actions button')]:[$('options'),$('home'),$('layout'),$('imported-info'),$('previous'),$('next'),$('filter'),$('logo-style'),$('import-layout'),$('animation-speed'),$('theme-audio')]).filter(b=>b&&!b.disabled&&b.getClientRects().length&&getComputedStyle(b).display!=='none'&&getComputedStyle(b).visibility!=='hidden'&&Number(getComputedStyle(b).opacity)>0);
  // Zone 0 browses covers, 1 selects bottom/actions, and 2 selects the top row.
  const controls=()=>availableControls().filter(b=>gameOpen||(zone===2?b.closest('header'):!b.closest('header')));
  function leaveControls(){document.body.classList.remove('controls');zone=0;clearControlFocus();document.activeElement?.blur();}
  function enterControls(row){document.body.classList.add('controls');zone=row;control=0;if(!controls().length)zone=row===2?1:2;focusControl();}
  function clearControlFocus(){document.querySelectorAll('[data-wiiflow-focused]').forEach(b=>b.removeAttribute('data-wiiflow-focused'));}
  function markControl(button){clearControlFocus();if(button)button.setAttribute('data-wiiflow-focused','true');}
  function focusControl(){const list=controls();control=Math.max(0,Math.min(control,list.length-1));const button=list[control];markControl(button);button?.focus({preventScroll:true});}
  const current=()=>games[selected];
  const browseStep=()=>window.WiiFlowImport?.browseStep?.()||1;
  let gridRow=0;
  function artwork(game){return game.art?.portrait?.[0]||game.art?.landscape?.[0]||'';}
  function face(game){
    const front=document.createElement('div');front.className='front';
    const fallback=document.createElement('span');fallback.className='fallback';fallback.textContent=game.name;front.append(fallback);
    const url=artwork(game);
    if(url){try{if(!['https:','http:','data:','blob:','file:'].includes(new URL(url,location.href).protocol))return front;}catch{return front;}
      const img=document.createElement('img');img.alt='';img.src=url;img.onload=()=>fallback.remove();img.onerror=()=>img.remove();front.append(img);}
    return front;
  }
  let saveTimer=0;
  function persist(){clearTimeout(saveTimer);saveTimer=0;hub.save({lastAppid:current()?.appid,installedOnly:installed,flat});}
  function persistSelection(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,240);}
  hub.on('activity',active=>{if(!active&&saveTimer)persist();});
  hub.on('dispose',()=>clearTimeout(saveTimer));
  function focusGame(){hub.send({type:'focus',appid:current()?.appid??null});}
  let lastHint="";
  function render(){
    const game=current();if(!game){gameOpen=false;document.body.classList.remove('game-open');}const old=new Map([...$('covers').children].map(n=>[n.dataset.appid,n])),used=new Set();
    if(window.WiiFlowImport){window.WiiFlowImport.libraryGames=games;window.WiiFlowImport.libraryCount=games.length;window.WiiFlowImport.libraryIndex=selected;}
    const visible=Math.min((window.WiiFlowImport||window.WiiFlowDefault)?.slotColumns?.((window.WiiFlowImport||window.WiiFlowDefault).layout)||Math.max(1,Math.min(31,Math.round(window.WiiFlowImport?.layout?.columns_4_3||window.WiiFlowImport?.layout?.columns||13))),games.length),start=window.WiiFlowImport?.layout?.library_stack?-selected:-Math.floor((visible-1)/2);
    const slots=window.WiiFlowImport?.coverSlots?.(games.length,gameOpen)||Array.from({length:visible},(_,n)=>({index:start+n,offset:start+n,row:0}));
    for(const {index:slot,offset,row} of slots.sort((a,b)=>Math.abs(a.index)-Math.abs(b.index))){
      const i=((selected+slot)%games.length+games.length)%games.length,g=games[i];
      const key=String(g.appid),previous=old.get(key),cached=previous?._art===artwork(g)?previous:null,button=cached||document.createElement('button');if(previous&&!cached)previous.remove();button._art=artwork(g);button.dataset.appid=key;used.add(key);button.className='cover'+(slot===0?' selected':'');button.setAttribute('aria-label',g.name);button.setAttribute('aria-pressed',String(slot===0));button.tabIndex=-1;
      button.dataset.offset=String(offset);button.dataset.row=String(row);button.dataset.slot=String(slot);const distance=Math.abs(offset),x=offset===0?0:Math.sign(offset)*(flat?distance*132:133+(distance-1)*31);
      const z=offset===0?0:-45-(distance-1)*5,angle=offset===0?0:flat?0:offset<0?124:-56;
      button.style.transform=`translate(-50%,-50%) translate3d(${x}px,${offset===0?0:-1}px,${z}px) rotateY(${angle}deg)`;button.style.zIndex=String(10-Math.abs(offset));
      if(!cached){const box=document.createElement('div');box.className='case';box.append(face(g));
      const spine=document.createElement('div');spine.className='spine';const frontImg=box.querySelector('img');if(frontImg){const img=frontImg.cloneNode();img.onerror=()=>img.remove();spine.append(img);}box.append(spine);const back=document.createElement('div');back.className='back';box.append(back);button.append(box);
      const reflection=document.createElement('div');reflection.className='reflection';reflection.setAttribute('aria-hidden','true');reflection.append(face(g));const reflectedBack=document.createElement('div');reflectedBack.className='back';reflection.append(reflectedBack);button.append(reflection);$('covers').append(button);}
      button.style.filter=`brightness(${offset===0?1:Math.max(.35,1-distance*.1)})`;
      button.onclick=()=>{if(i===selected)select();else choose(i);};
    }
    for(const [key,node] of old)if(!used.has(key))node.remove();
    $('title').textContent=game?.name||'Your library is empty';$('subtitle').textContent=game?(game.installed?'Ready to play':'Available to install')+'  •  Steam library':'Try switching to All games.';
    $('position').textContent=game?`${String(selected+1).padStart(2,'0')} / ${String(games.length).padStart(2,'0')}`:'';
    $('count').textContent=`Total Games: ${games.length}`;$('filter').textContent=installed?'Installed':'All games';$('filter').setAttribute('aria-pressed',String(installed));
    $('layout').querySelector('span').textContent=flat?'Flat flow':'Cover flow';$('layout').setAttribute('aria-label','Cover arrangement: '+(flat?'Flat flow':'Cover flow'));$('layout').setAttribute('aria-pressed',String(flat));
    $('play').disabled=$('details').disabled=!game;$('previous').disabled=$('next').disabled=games.length<2;
    $('play').textContent=game&&!game.installed?'↓ Install':'▶ Play';$('empty').hidden=!!games.length;$('empty').textContent='No games in this view.';
    const hint=gameOpen?(game?.installed?'Play':'Install'):'Select';
    if(hint!==lastHint){lastHint=hint;hub.send({type:'hints',a:hint,x:'Game details',y:'Options'});}focusGame();
  }
  function choose(i){if(!games.length)return;if(window.WiiFlowImport?.slottingBusy)return;gameOpen=false;document.body.classList.remove('game-open','controls');selected=(i+games.length)%games.length;zone=0;clearControlFocus();document.activeElement?.blur();persistSelection();hub.sound('move');render();}
  function select(){if(!current())return;if(saveTimer)persist();if(gameOpen)return launch();gameOpen=true;document.body.classList.add('game-open');zone=1;control=0;document.body.classList.remove('controls');hub.sound('select');render();focusControl();}
  function launch(){if(current()){if(current().installed)hub.sound('launch');hub.launch(current().appid);}}
  function details(){if(current())hub.send({type:'details',appid:current().appid});}
  function filter(){const appid=current()?.appid;games=all.filter(g=>(!installed||g.installed)&&(!platform||(platform.source==='collection'&&platform.appids.includes(Number(g.appid)))||String(g.pluginMagic||g.platformId||g.platform||'').toLowerCase()===platform.target||platform.source==='all'));selected=Math.max(0,games.findIndex(g=>g.appid===appid));render();}
  $('previous').onclick=()=>{gridRow=0;choose(selected-browseStep());};$('next').onclick=()=>{gridRow=0;choose(selected+browseStep());};$('play').onclick=launch;$('details').onclick=details;
  $('filter').onclick=()=>{installed=!installed;filter();persist();};$('layout').onclick=()=>{flat=!flat;persist();render();};$('home').onclick=()=>hub.open('steamHome');$('options').onclick=()=>hub.open('options');
  let touchX=null;$('stage').addEventListener('pointerdown',e=>{touchX=gameOpen?null:e.clientX;});$('stage').addEventListener('pointerup',e=>{if(!gameOpen&&touchX!==null&&Math.abs(e.clientX-touchX)>Math.min(innerWidth/640,innerHeight/480)*35){choose(selected+(e.clientX<touchX?1:-1));suppressClick=true;setTimeout(()=>suppressClick=false,0);}touchX=null;});$('stage').addEventListener('pointercancel',()=>touchX=null);
  let suppressClick=false;$('stage').addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('focusin',e=>{if(availableControls().includes(e.target)){zone=!gameOpen&&e.target.closest('header')?2:1;control=controls().indexOf(e.target);markControl(e.target);if(!gameOpen)document.body.classList.add('controls');}});
  hub.on('input',({btn})=>{
    if(saveTimer&&['a','b','x','y','menu'].includes(btn))persist();
    if(window.WiiFlowImport?.sourceMenuOpen)return;
    if(btn==='y'||btn==='menu')return hub.open('options');if(btn==='x')return details();if(btn==='b'){gameOpen=false;zone=0;clearControlFocus();document.body.classList.remove('game-open','controls');document.activeElement?.blur();render();return;}
    if(gameOpen&&(btn==='up'||btn==='down'||btn==='left'||btn==='right'||btn==='a')){
      const list=controls();
      if(btn==='a'){list[control]?.click();return;}
      if(!list.length||btn==='left'||btn==='right')return;
      const next=Math.max(0,Math.min(control+(btn==='up'?-1:1),list.length-1));
      if(next!==control)hub.sound('move');
      control=next;focusControl();return;
    }
    if(window.WiiFlowImport?.layout?.library_stack&&!gameOpen&&!zone){
      if(btn==='l1'||btn==='r1'){window.WiiFlowImport.shiftStackColumn?.(btn==='l1'?-1:1);return;}
      if(btn==='up'||btn==='down'){choose(selected+(btn==='up'?1:-1));return;}
    }
    if(!zone&&!gameOpen&&browseStep()>1&&(btn==='up'||btn==='down')){
      const delta=btn==='up'?-1:1,half=Math.floor(browseStep()/2);
      if(Math.abs(gridRow+delta)<=half){gridRow+=delta;choose(selected+delta);return;}
      gridRow=0;enterControls(delta<0?2:1);return;
    }
    if(btn==='down'){if(zone===2)leaveControls();else if(!zone)enterControls(1);return;}if(btn==='up'){if(zone===1)leaveControls();else if(!zone)enterControls(2);return;}
    if(btn==='l1'||btn==='r1')return choose(selected+(btn==='l1'?-5:5));
    if(btn==='left'||btn==='right'){const delta=btn==='left'?-1:1;if(zone){const list=controls();control=(control+delta+list.length)%list.length;focusControl();}else{gridRow=0;choose(selected+delta*browseStep());}}
    if(btn==='a'){if(zone)controls()[control]?.click();else select();}
  });
  let lastWheel=0;document.getElementById('stage').addEventListener('wheel',e=>{e.preventDefault();if(gameOpen)return;if(performance.now()-lastWheel<180||Math.abs(e.deltaX)+Math.abs(e.deltaY)<8)return;lastWheel=performance.now();choose(selected+((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)>0?1:-1)*browseStep());},{passive:false});
  hub.on('state',state=>{
    if(state.saved?.importedCollectionId){const c=state.collections?.find(c=>String(c.id)===String(state.saved.importedCollectionId));platform=c?{source:'collection',target:String(c.id),title:c.name,appids:(c.appids||[]).map(Number)}:null;}else if(platform?.source==='collection'&&!state.collections?.some(c=>String(c.id)===platform.target))platform=null;
    if(state.previewAppid){installed=false;platform=null;gameOpen=true;zone=1;control=0;document.body.classList.add('game-open');}
    all=Array.isArray(state.games)?state.games:[];document.body.classList.toggle('still',state.settings?.animations===false);
    const appid=restored?current()?.appid:state.saved?.lastAppid;
    if(!restored){installed=state.saved?.installedOnly===true;flat=state.saved?.flat===true;restored=true;}
    games=all.filter(g=>(!installed||g.installed)&&(!platform||(platform.source==='collection'&&platform.appids.includes(Number(g.appid)))||String(g.pluginMagic||g.platformId||g.platform||'').toLowerCase()===platform.target||platform.source==='all'));selected=Math.max(0,games.findIndex(g=>g.appid===(state.previewAppid||appid)));render();
    connecting.hidden=true;
    connecting.style.display='none';
  });
  hub.on('error',message=>{$('subtitle').textContent=String(message);});
  // Older converted skins kept the connection message inside the 4:3 stage.
  let connecting=$('wiiflow-connecting');
  if(!connecting){
    const empty=$('empty');
    connecting=empty.cloneNode(true);
    connecting.id='wiiflow-connecting';
    connecting.style.cssText='position:absolute;inset:0;z-index:90;display:grid;place-items:center;margin:0;padding:24px;text-align:center;font-size:clamp(18px,3.75vh,36px);color:#ddd;background:radial-gradient(ellipse at 48% -20%,#434648 0,#292c2d 36%,#171919 66%,#0e1010 100%)';
    document.body.prepend(connecting);
    empty.hidden=true;
  }
  function resize(){document.documentElement.style.setProperty('--scale',Math.min(innerWidth/640,innerHeight/480));}
  resize();window.addEventListener('resize',resize);
  document.addEventListener('pointermove',e=>{if(!gameOpen&&!zone){const show=e.clientY>innerHeight*.83||e.clientY<innerHeight*.12;if(document.body.classList.contains('controls')!==show)document.body.classList.toggle('controls',show);}});
  document.addEventListener('wiiflow-layout',()=>{if(restored)render();});
  document.addEventListener('wiiflow-platform',e=>{platform=e.detail;filter();$('empty').textContent='No games in '+platform.title+'.';});
  hub.connect({keyboard:true,autoBack:false});
})();
