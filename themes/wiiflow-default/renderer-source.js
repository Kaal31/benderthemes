import * as T from 'three';
import { importedFlow } from './importedFlow.js';
import {interfaceExtension} from './interfaceExtension.js';
import {frameTiming} from './frameTiming.js';
(() => {
 const stage=document.getElementById('stage'),covers=document.getElementById('covers');
 // Maintained runtime rules also reach imports that still contain older style.css.
 const toolbarStyle=document.createElement('style');toolbarStyle.textContent='#scene header{display:flex;flex-wrap:wrap;gap:6px 8px;justify-content:flex-start;align-items:center}#scene header #filter{order:0;flex:none}#scene header #logo-style{order:1;flex:none}#scene header #coverflow-controls,#scene header #import-layout{order:2;min-width:0;max-width:170px;flex:0 1 auto}#scene header #theme-audio{order:3;flex:none}#scene header #motion-controls,#scene header #animation-speed{order:4;flex:none}#scene header #count{order:5;margin-left:auto;flex:none;white-space:nowrap}#scene header #logo-style,#scene header #import-layout,#scene header #theme-audio,#scene header #animation-speed{position:static!important;inset:auto!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';document.head.append(toolbarStyle);

 const backgroundScene=document.getElementById('scene'),backgroundLayer=document.createElement('div');backgroundLayer.id='wiiflow-background';backgroundLayer.setAttribute('aria-hidden','true');document.body.prepend(backgroundLayer);
 const backgroundStyle=document.createElement('style');backgroundStyle.textContent='#wiiflow-background{position:fixed;inset:0;z-index:0;pointer-events:none;background-position:center;background-size:cover;background-repeat:no-repeat;display:none}#scene{z-index:1}body.hide-navigation-arrows #previous,body.hide-navigation-arrows #next{display:none!important}body[data-background-fit="extend"] #wiiflow-background{display:block;inset:-12px;filter:blur(4px)}body[data-background-fit="fill"] #wiiflow-background{display:block}body[data-background-fit="fill"] #scene{background-image:none!important;background-color:transparent!important}';document.head.append(backgroundStyle);
 const sharpBackground=document.createElement('div');sharpBackground.id='wiiflow-sharp-background';sharpBackground.setAttribute('aria-hidden','true');backgroundScene.prepend(sharpBackground);
 const blendStyle=document.createElement('style');blendStyle.textContent='#wiiflow-sharp-background{position:absolute;inset:0;z-index:-1;pointer-events:none;background-position:center;background-size:100% 100%;display:none}body[data-background-fit="extend"] #scene{background-image:none!important;background-color:transparent!important}body[data-background-fit="extend"] #wiiflow-sharp-background{display:block;mask-image:linear-gradient(to right,transparent,#000 var(--blend-x,0px),#000 calc(100% - var(--blend-x,0px)),transparent),linear-gradient(to bottom,transparent,#000 var(--blend-y,0px),#000 calc(100% - var(--blend-y,0px)),transparent);mask-composite:intersect}';document.head.append(blendStyle);
 function updateBackgroundBlend(){const scale=Math.min(innerWidth/640,innerHeight/480);sharpBackground.style.setProperty('--blend-x',innerWidth>640*scale+1?'32px':'0px');sharpBackground.style.setProperty('--blend-y',innerHeight>480*scale+1?'32px':'0px');}
 window.addEventListener('resize',updateBackgroundBlend);updateBackgroundBlend();
 let backgroundImage=getComputedStyle(backgroundScene).backgroundImage;
 function refreshBackground(){backgroundImage=backgroundScene.style.backgroundImage||backgroundImage;backgroundLayer.style.backgroundImage=backgroundImage;sharpBackground.style.backgroundImage=backgroundImage;}
 function applyBackgroundFit(value){document.body.dataset.backgroundFit=['extend','fill'].includes(value)?value:'original';refreshBackground();}
 new MutationObserver(refreshBackground).observe(backgroundScene,{attributes:true,attributeFilter:['style']});
 document.addEventListener('wiiflow-background-fit',event=>applyBackgroundFit(event.detail));
 let renderer;
 try {renderer=new T.WebGLRenderer({alpha:true,antialias:true});} catch {document.getElementById('subtitle').textContent='WebGL unavailable; using compatibility view.';return;}
 renderer.setPixelRatio(Math.min(2.5,devicePixelRatio*Math.min(innerWidth/640,innerHeight/480)));renderer.setSize(640,480);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.domElement.id='case-renderer';stage.prepend(renderer.domElement);document.body.classList.add('webgl');

 const scene=new T.Scene(),sourceShadowScene=new T.Scene(),camera=new T.PerspectiveCamera(45,640/480,.1,100);
 // Default coverflow: stock 70-degree side angles and .35-unit spacing.
 camera.position.set(0,-.05,7.600009918);camera.lookAt(0,-.05,0);camera.setViewOffset(640,480,0,55,640,480);
 scene.add(new T.HemisphereLight(0xffffff,0x414954,1.25));const light=new T.DirectionalLight(0xffffff,2.2);light.position.set(-3,5,6);scene.add(light);
 const gameData=new Map();const logos=new Map();const floorY=window.WiiFlowImport?-.82:-.8,reflectionMatrix=new T.Matrix4().makeScale(1,-1,1);reflectionMatrix.setPosition(0,2*floorY,0);const entries=new Map(),loader=new T.TextureLoader(),ray=new T.Raycaster(),pointer=new T.Vector2();
 let paperCase=false,framelessCase=false,grayCaseFrame=false,realisticCaseEdges=true,swapCaseSides=false;
 function applyCaseEdge(entry){
 const edgeSignature=[paperCase,framelessCase,grayCaseFrame,realisticCaseEdges,swapCaseSides,entry.coverImage,entry.coverResource?.texture];
 if(entry.edgeSignature&&edgeSignature.every((value,i)=>value===entry.edgeSignature[i]))return;
 entry.edgeSignature=edgeSignature;
 if(paperCase&&entry.coverImage&&!entry.paperTexture){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=768;const c=canvas.getContext('2d');c.drawImage(entry.coverImage,0,0,512,768);c.strokeStyle='#f6f2e2';c.lineWidth=2;c.strokeRect(1,1,510,766);entry.paperTexture=new T.CanvasTexture(canvas);entry.paperTexture.colorSpace=T.SRGBColorSpace;entry.textures.push(entry.paperTexture);}
 const frontTexture=paperCase?entry.paperTexture:entry.coverResource?.texture;if(frontTexture){entry.front.material.map=frontTexture;entry.front.material.needsUpdate=true;entry.mirror.children[1].material.map=frontTexture;entry.mirror.children[1].material.needsUpdate=true;}
const reversed=realisticCaseEdges&&swapCaseSides;entry.textures[0].repeat.x=reversed?-1:1;entry.textures[0].offset.x=reversed?1:0;entry.front.scale.set(framelessCase?1.05/1.038:paperCase?1.05/1.038:grayCaseFrame?.98/1.038:1,framelessCase?1.5/1.488:paperCase?1.5/1.488:grayCaseFrame?1.41/1.488:1,1);entry.mirror.children[1].scale.copy(entry.front.scale);for(const box of [entry.box,entry.mirror.children[0]]){box.scale.x=realisticCaseEdges&&swapCaseSides?-1:1;for(const i of [0,1]){const material=box.material[i],opening=realisticCaseEdges&&i===0,map=opening?entry.openingTexture:entry.textures[1];if(material.map!==map){material.map=map;material.needsUpdate=true;}material.metalness=opening?.05:0;}for(const i of [2,3,4]){const material=box.material[i],map=i<4&&realisticCaseEdges?entry.capTextures[i-2]:null;if(material.map!==map){material.map=map;material.needsUpdate=true;}material.color.setHex(i<4&&realisticCaseEdges?0xffffff:grayCaseFrame?0xe5e7e9:0x24282d);material.roughness=grayCaseFrame?.32:.42;}if(paperCase){if(!entry.paperSpineTexture){const image=entry.textures[1].image,canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const c=canvas.getContext('2d');c.drawImage(image,0,0);c.strokeStyle='#f6f2e2';c.lineWidth=3;c.beginPath();c.moveTo(2,0);c.lineTo(2,canvas.height);c.moveTo(canvas.width-2,0);c.lineTo(canvas.width-2,canvas.height);c.stroke();entry.paperSpineTexture=new T.CanvasTexture(canvas);entry.paperSpineTexture.colorSpace=T.SRGBColorSpace;entry.textures.push(entry.paperSpineTexture);}box.material[1].map=entry.paperSpineTexture;box.material[1].needsUpdate=true;}}}
 let flattenedLogos=false,logoRestored=false,fastMotion=false,motionRestored=false;
 let raf=0,last=0,active=true,flipped=false,dragging=false,startX=0,dragAngle=0,dragTilt=0,startY=0,startAngle=0,startTilt=0,dragMoved=false,rotationPointer=null;
 const geometry=new T.BoxGeometry(1.05,1.5,.14),artGeometry=new T.PlaneGeometry(1.038,1.488),shadowGeometry=new T.PlaneGeometry(1.5,.4);
 const extension=interfaceExtension(window.WiiFlowImport,invalidate);
 const flow=importedFlow(scene,camera,window.ThemeHub,invalidate);document.addEventListener('wiiflow-layout',()=>sync());
 const timing=frameTiming(window.ThemeHub,()=>({
  visibleCases:[...entries.values()].filter(entry=>entry.group.visible).length,
  cachedCovers:coverCache.size,
  width:renderer.domElement.width,height:renderer.domElement.height,
  libraryGames:window.ThemeHub.state?.games?.length??0,
 }));
 function labelTexture(name,spine=false,front=false){const canvas=document.createElement('canvas');canvas.width=spine?128:512;canvas.height=768;const ctx=canvas.getContext('2d');ctx.fillStyle='#e5e6e7';ctx.fillRect(0,0,canvas.width,768);ctx.fillStyle='#37404c';ctx.font=spine?'26px Arial':'bold 32px Arial';ctx.textAlign='center';const words=name.match(/.{1,20}(?:\s|$)|.{1,20}/g)||[name];words.forEach((line,i)=>ctx.fillText(line.trim(),canvas.width/2,spine?130+i*50:150+i*45,canvas.width-16));if(!spine){ctx.fillStyle='#a1a5ad';ctx.fillRect(40,480,432,2);ctx.font='22px Arial';ctx.fillText('STEAM LIBRARY',256,550);ctx.fillText(front?'Front artwork unavailable':'Back artwork unavailable',256,600);}const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture;}
 let automaticSpineStyle='enhanced';
 function paintSpine(texture,name,image,logo,detail=0){
  if(texture.automaticSpineStyle!==automaticSpineStyle){texture.automaticSpineStyle=automaticSpineStyle;texture.spineSignature=null;texture.image=document.createElement('canvas');}
  return automaticSpineStyle==='classic'?paintLegacySpine(texture,name,image,logo,detail):paintEnhancedSpine(texture,name,image,logo,detail);
 }
 function paintLegacySpine(texture,name,image,logo,detail=0){
  const signature=[name,image,logo,texture.importedImage,flattenedLogos];if(texture.spineSignature&&signature.every((v,i)=>v===texture.spineSignature[i]))return;texture.spineSignature=signature;
  if(texture.importedImage&&!flattenedLogos){const canvas=texture.image;canvas.width=256;canvas.height=1536;canvas.getContext('2d').drawImage(texture.importedImage,0,0,256,1536);texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.needsUpdate=true;return;}

  const canvas=texture.image;canvas.width=256;canvas.height=1536;const ctx=canvas.getContext('2d');ctx.scale(2,2);let rgb=[43,61,79];
  if(image){try{const sample=document.createElement('canvas');sample.width=sample.height=12;const c=sample.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0,12,12);const pixels=c.getImageData(0,0,12,12).data;let r=0,g=0,b=0,n=0;for(let i=0;i<pixels.length;i+=4){const brightness=(pixels[i]+pixels[i+1]+pixels[i+2])/3;if(brightness>25&&brightness<225){r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];n++;}}if(n)rgb=[r/n,g/n,b/n].map(v=>Math.round(Math.min(205,v*1.2+18)));}catch{/* Cross-origin artwork keeps the neutral fallback. */}}
  ctx.fillStyle=`rgb(${rgb.join(',')})`;ctx.fillRect(0,0,128,768);
  const shine=ctx.createLinearGradient(0,0,128,0);shine.addColorStop(0,'#0007');shine.addColorStop(.15,'#fff2');shine.addColorStop(.48,'#fff0');shine.addColorStop(1,'#0008');ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.save();ctx.translate(64,384);ctx.rotate(Math.PI/2);ctx.fillStyle='#ffffff';let size=66;ctx.font=`bold ${size}px Arial`;while(ctx.measureText(name).width>690&&size>24){ctx.font=`bold ${--size}px Arial`;}ctx.fillText(name,0,0,690);ctx.restore();
  if(logo){try{
   const crop=document.createElement('canvas');crop.width=logo.width;crop.height=logo.height;const c=crop.getContext('2d',{willReadFrequently:true});c.drawImage(logo,0,0);const mask=c.getImageData(0,0,crop.width,crop.height),pixels=mask.data;if(flattenedLogos){for(let i=0;i<pixels.length;i+=4){const light=Math.max(pixels[i],pixels[i+1],pixels[i+2]);pixels[i+3]=Math.round(pixels[i+3]*Math.max(0,Math.min(1,(light-38)/120)));pixels[i]=249;pixels[i+1]=241;pixels[i+2]=221;}c.putImageData(mask,0,0);}let x0=crop.width,y0=crop.height,x1=0,y1=0;
   for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++)if(pixels[(y*crop.width+x)*4+3]>24){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
   if(x1>x0&&y1>y0){const w=x1-x0+1,h=y1-y0+1,k=Math.min(710/w,110/h);ctx.save();ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle=`rgb(${rgb.join(',')})`;ctx.fillRect(0,0,128,768);ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);ctx.translate(64,384);ctx.rotate(Math.PI/2);ctx.globalAlpha=1;ctx.drawImage(crop,x0,y0,w,h,-w*k/2,-h*k/2,w*k,h*k);ctx.restore();}
  }catch{/* Tainted or empty logo keeps the readable title. */}}
  ctx.save();ctx.globalAlpha=.2;ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);ctx.restore();
  ctx.fillStyle='#ffffff30';ctx.fillRect(9,12,110,2);ctx.fillRect(9,754,110,2);
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.needsUpdate=true;
 }
 function paintEnhancedSpine(texture,name,image,logo,detail=0){
  const distant=detail>=4;const signature=[name,image,logo,texture.importedImage,flattenedLogos,distant];if(texture.spineSignature&&signature.every((v,i)=>v===texture.spineSignature[i]))return;texture.spineSignature=signature;const cached=texture.spineVariants?.find(v=>signature.every((item,i)=>item===v.signature[i]));if(cached){texture.image=cached.canvas;texture.needsUpdate=true;return;}
  if(texture.importedImage){const canvas=texture.image;canvas.width=256;canvas.height=1536;canvas.getContext('2d').drawImage(texture.importedImage,0,0,256,1536);texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.needsUpdate=true;return;}

  const canvas=document.createElement('canvas');texture.image=canvas;canvas.width=256;canvas.height=1536;const ctx=canvas.getContext('2d');ctx.scale(2,2);let rgb=[43,61,79];
  if(image){try{const sample=document.createElement('canvas');sample.width=sample.height=12;const c=sample.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0,12,12);const pixels=c.getImageData(0,0,12,12).data;const bins=new Map();for(let i=0;i<pixels.length;i+=4){const rgb0=[pixels[i],pixels[i+1],pixels[i+2]],hi=Math.max(...rgb0),lo=Math.min(...rgb0);if(hi<40||lo>225)continue;const key=rgb0.map(v=>v>>5).join(',');let bin=bins.get(key);if(!bin){bin={sum:[0,0,0],weight:0};bins.set(key,bin);}const weight=1+(hi-lo)/55;bin.weight+=weight;rgb0.forEach((v,j)=>bin.sum[j]+=v*weight);}const chosen=[...bins.values()].sort((a,b)=>b.weight-a.weight)[0];if(chosen){rgb=chosen.sum.map(v=>v/chosen.weight);const peak=Math.max(...rgb),boost=Math.max(1,155/peak);rgb=rgb.map(v=>Math.round(Math.min(230,v*boost+8)));}}catch{/* Cross-origin artwork keeps the neutral fallback. */}}
  ctx.fillStyle=`rgb(${rgb.join(',')})`;ctx.fillRect(0,0,128,768);
  const shine=ctx.createLinearGradient(0,0,128,0);shine.addColorStop(0,'#0007');shine.addColorStop(.15,'#fff2');shine.addColorStop(.48,'#fff0');shine.addColorStop(1,'#0008');ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.save();ctx.translate(64,384);ctx.rotate(Math.PI/2);const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;ctx.fillStyle=luminance>155?'#10151b':'#ffffff';let size=distant?78:66;ctx.font=`bold ${size}px Arial`;while(ctx.measureText(name).width>690&&size>24){ctx.font=`bold ${--size}px Arial`;}ctx.fillText(name,0,0,690);ctx.restore();
  if(logo&&!distant){try{
   const crop=document.createElement('canvas');crop.width=logo.width;crop.height=logo.height;const c=crop.getContext('2d',{willReadFrequently:true});c.drawImage(logo,0,0);const mask=c.getImageData(0,0,crop.width,crop.height),pixels=mask.data;if(flattenedLogos){for(let i=0;i<pixels.length;i+=4){const light=Math.max(pixels[i],pixels[i+1],pixels[i+2]);pixels[i+3]=Math.round(pixels[i+3]*Math.max(0,Math.min(1,(light-38)/120)));pixels[i]=249;pixels[i+1]=241;pixels[i+2]=221;}c.putImageData(mask,0,0);}let x0=crop.width,y0=crop.height,x1=0,y1=0;
   for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++)if(pixels[(y*crop.width+x)*4+3]>24){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
   if(x1>x0&&y1>y0){const w=x1-x0+1,h=y1-y0+1,k=Math.min(710/w,110/h),length=Math.min(710,w*k*1.6);ctx.save();ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle=`rgb(${rgb.join(',')})`;ctx.fillRect(0,0,128,768);ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);ctx.translate(64,384);ctx.rotate(Math.PI/2);ctx.globalAlpha=1;ctx.shadowColor='#000b';ctx.shadowBlur=3;ctx.shadowOffsetY=1;ctx.drawImage(crop,x0,y0,w,h,-length/2,-h*k/2,length,h*k);ctx.restore();}
  }catch{/* Tainted or empty logo keeps the readable title. */}}
  ctx.save();ctx.globalAlpha=.2;ctx.fillStyle=shine;ctx.fillRect(0,0,128,768);ctx.restore();
  ctx.fillStyle='#ffffff30';ctx.fillRect(9,12,110,2);ctx.fillRect(9,754,110,2);
  texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.needsUpdate=true;(texture.spineVariants??=[]).push({signature,canvas});if(texture.spineVariants.length>4)texture.spineVariants.shift();
 }
 function paintBack(entry){
  if(!entry.backRequested)return;
  const game=gameData.get(entry.button.dataset.appid)||{name:entry.button.getAttribute('aria-label')};const signature=[game.name,game.installed,entry.backImage,entry.heroImage,entry.coverImage,entry.landscapeImage,entry.extraImage];if(entry.backSignature&&signature.every((v,i)=>v===entry.backSignature[i]))return;entry.backSignature=signature;const canvas=entry.textures[0].image;canvas.width=768;canvas.height=1152;const c=canvas.getContext('2d');
  if(entry.backImage){c.drawImage(entry.backImage,0,0,768,1152);entry.textures[0].needsUpdate=true;invalidate();return;}
  const image=entry.heroImage||entry.coverImage,accent='#c6ab70';
  c.fillStyle='#182029';c.fillRect(0,0,768,1152);
  function picture(img,x,y,w,h,pan=.5){if(!img)return;const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,r=Math.max(w/iw,h/ih);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(img,x+(w-iw*r)*pan,y+(h-ih*r)*.5,iw*r,ih*r);c.restore();}
  function text(value,x,y,width,size=20,color='#f1eee5',lineHeight=size*1.3,maxLines=8){c.fillStyle=color;c.font=`${size>=30?'bold ':''}${size}px Arial`;let line='',lines=0;for(const word of String(value).split(/\s+/)){if(c.measureText(line+word).width>width&&line){c.fillText(line.trim(),x,y);y+=lineHeight;line='';if(++lines>=maxLines)return y;}line+=word+' ';}if(line)c.fillText(line.trim(),x,y);return y+lineHeight;}
  c.fillStyle='#182029';c.fillRect(0,0,768,630);
  c.fillStyle=accent;c.fillRect(26,26,5,110);text(game.name.toUpperCase(),46,62,672,40,'#fff1cb',45,3);
  picture(image,30,165,708,330);c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(30,165,708,330);
  text('YOUR COLLECTION. YOUR NEXT ADVENTURE.',30,535,708,24,accent,29,1);
  text('A custom library edition of '+game.name+'. Select this case to play or view game details.',30,573,708,19,'#f1eee5',25,2);
  c.fillStyle='#d6d2c5';c.fillRect(0,630,768,522);
  const facts=[['PLATFORM','PC / Steam'],['LIBRARY',game.installed?'INSTALLED':'OWNED'],['COLLECTION ID',String(game.appid||'--')]];
  facts.forEach(([label,value],i)=>{const x=26+i*244;c.fillStyle='#25313a';c.fillRect(x,653,231,74);text(label,x+12,676,209,13,'#c9c4b1');text(value,x+12,709,209,22,'#ffffff');});
  text('STEAM LIBRARY EDITION',28,768,710,29,'#27333d');
  const minutes=Number(game.playtime),details=[game.installed?'Available on this device. Launch and installation are handled by Steam.':'Select this game to open the available Steam launch or installation action.',Number.isFinite(minutes)&&minutes>0?`Recorded playtime: ${Math.floor(minutes/60)} hours ${Math.floor(minutes%60)} minutes.`:'Playtime information is not available for this edition.','Cover design assembled automatically from available library artwork and metadata. Artwork panels may be crops of the cover or hero image.'];
  let y=800;for(const paragraph of details)y=text(paragraph,28,y,710,18,'#303a41',23,3)+9;
  c.fillStyle='#a7a69c';c.fillRect(28,970,712,2);
  text('CUSTOM PRINT / GENERATED COVER',28,1001,450,20,'#25313a');
  text('Unofficial personal-library packaging. Not an original retail scan. Game names, logos and artwork belong to their respective owners. Features, ratings, publisher credits and legal notices are not inferred.',28,1026,450,12,'#424a4c',16,5);
  c.fillStyle='#faf8ec';c.fillRect(520,988,220,136);c.fillStyle='#20262a';
  // Decorative catalog stripes encode only the library app ID, not a retail barcode.
  const code=String(game.appid||0);let x=535;for(let i=0;i<60&&x<725;i++){const n=Number(code[i%code.length])||0,w=1+(n+i)%3;if(i%2===0)c.fillRect(x,1002,w,77);x+=w+1;}
  text('LIBRARY '+code,534,1101,195,15,'#20262a');
  entry.textures[0].needsUpdate=true;invalidate();
 }
 const parkedCases=new Map(),coverCache=new Map();let preloadTimer=0,preloadEpoch=0,cacheDisposed=false,preloadRunning=false;
 const coverBudget=96*1024*1024;
 const portableQueue=[],portablePending=new Map(),portableResults=new Map();let portableTimer=0,portableRunning=0,portableLast=0;
 function pumpPortable(){
  clearTimeout(portableTimer);if(cacheDisposed||portableRunning>=2||!portableQueue.length)return;
  const delay=130-(performance.now()-portableLast);
  if(delay>0){portableTimer=setTimeout(pumpPortable,delay);return;}
  const job=portableQueue.shift();portableLast=performance.now();portableRunning++;
  Promise.resolve().then(()=>window.ThemeHub.request('gameArtwork',{appid:job.id,kind:'portrait'})).then(job.resolve,()=>job.resolve(null)).finally(()=>{portableRunning--;portablePending.delete(job.key);pumpPortable();});pumpPortable();
 }
 function requestPortableCover(id,signature){
  const key=id+':'+signature;
  if(portableResults.has(key))return Promise.resolve(portableResults.get(key));
  if(portablePending.has(key))return portablePending.get(key);
  const result=new Promise(resolve=>portableQueue.push({id,key,resolve:value=>{
   if(value?.url){
    portableResults.set(key,value);
    let bytes=[...portableResults.values()].reduce((sum,item)=>sum+item.url.length,0);
    while(portableResults.size>24||bytes>24*1024*1024){
     const oldest=portableResults.keys().next().value;
     bytes-=portableResults.get(oldest).url.length;
     portableResults.delete(oldest);
    }
   }
   resolve(value);
  }}));
  portablePending.set(key,result);pumpPortable();return result;
 }
 function trimCoverCache(){let bytes=[...coverCache.values()].reduce((n,r)=>n+r.bytes,0);for(const [url,r]of coverCache){if(coverCache.size<=32&&bytes<=coverBudget)break;if(r.users||!r.texture)continue;coverCache.delete(url);bytes-=r.bytes;r.texture.dispose();}}
 function coverResource(url){let r=coverCache.get(url);if(r){coverCache.delete(url);coverCache.set(url,r);return r;}r={users:0,bytes:0,texture:null,promise:null};coverCache.set(url,r);r.promise=new Promise(resolve=>loader.load(url,texture=>{if(cacheDisposed||coverCache.get(url)!==r){texture.dispose();resolve(null);return;}const original=texture.image,limit=1024,ratio=Math.min(1,limit/Math.max(original.naturalWidth||original.width,original.naturalHeight||original.height));if(ratio<1){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round((original.naturalWidth||original.width)*ratio));canvas.height=Math.max(1,Math.round((original.naturalHeight||original.height)*ratio));canvas.getContext('2d').drawImage(original,0,0,canvas.width,canvas.height);texture.image=canvas;texture.needsUpdate=true;}texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());r.texture=texture;r.bytes=(texture.image.naturalWidth||texture.image.width)*(texture.image.naturalHeight||texture.image.height)*4*4/3;renderer.initTexture(texture);resolve(texture);trimCoverCache();},undefined,()=>{r.settled=true;coverCache.delete(url);resolve(null);invalidate();}));return r;}
 function parkCase(id,e){scene.remove(e.group,e.mirror);if(e.importShadow)e.importShadow.visible=false;parkedCases.delete(id);parkedCases.set(id,e);while(parkedCases.size>8){const [key,old]=parkedCases.entries().next().value;parkedCases.delete(key);release(old);}}
 function preloadNearby(){
  // Throttle rather than debounce: holding a direction must not starve prefetch.
  if(preloadTimer||preloadRunning||cacheDisposed)return;
  preloadTimer=setTimeout(async()=>{preloadTimer=0;if(cacheDisposed||!active)return;
   const epoch=preloadEpoch,games=window.WiiFlowImport?.libraryGames||window.ThemeHub.state?.games||[],selected=covers.querySelector('.selected')?.dataset.appid,index=games.findIndex(g=>String(g.appid)===selected);if(index<0)return;
   const visible=new Set([...covers.children].map(button=>button.dataset.appid)),nearby=[];
   for(let n=1;n<=Math.min(games.length-1,60)&&nearby.length<6;n++)for(const direction of [1,-1]){const g=games[(index+n*direction+games.length)%games.length];if(!visible.has(String(g.appid))&&!nearby.includes(g))nearby.push(g);if(nearby.length>=6)break;}
   preloadRunning=true;try{for(let i=0;i<nearby.length&&epoch===preloadEpoch&&!cacheDisposed;i+=2)await Promise.all(nearby.slice(i,i+2).map(async game=>{
    if(game.shortcut)return; // Keep the host transfer queue available for visible cases.
    const url=game.art?.portrait?.[0]||game.art?.landscape?.[0];
    if(url&&!cacheDisposed)await coverResource(url).promise;
   }));}finally{preloadRunning=false;}
  },60);
 }
 function frontSources(button){const art=gameData.get(button.dataset.appid)?.art||{},urls=[...(art.portrait||[]),...(art.landscape||[]),...(art.hero||[])];if(!urls.length)urls.push(button.querySelector('.front img')?.src);return [...new Set(urls.filter(Boolean))];}
 const caseTextures=new Map();
 function sharedCaseTexture(key,create){let texture=caseTextures.get(key);if(!texture){texture=create();texture.userData.sharedCase=true;caseTextures.set(key,texture);}return texture;}
 function make(button){
  const name=button.getAttribute('aria-label'),group=new T.Group(),mirror=new T.Group();
  // The default shelf only shows fronts and spines. Keep the texture identity
  // (including its mirror and UVs), but allocate the full back on inspection.
  const backCanvas=document.createElement('canvas');backCanvas.width=backCanvas.height=1;
  const back=new T.CanvasTexture(backCanvas);back.colorSpace=T.SRGBColorSpace;
  const frontPlaceholder=labelTexture(name,false,true),spine=labelTexture(name,true),plastic=new T.MeshStandardMaterial({color:0x24282d,roughness:.42,metalness:.05});
  paintSpine(spine,name);
  const spineMaterial=new T.MeshStandardMaterial({map:spine,roughness:.48,metalness:0});
  const openingTexture=sharedCaseTexture('opening',()=>{const openingCanvas=document.createElement('canvas');openingCanvas.width=96;openingCanvas.height=512;const oc=openingCanvas.getContext('2d');
  const edgeGradient=oc.createLinearGradient(0,0,96,0);edgeGradient.addColorStop(0,'#343a41');edgeGradient.addColorStop(.15,'#22272d');edgeGradient.addColorStop(.48,'#13171c');edgeGradient.addColorStop(.52,'#07090c');edgeGradient.addColorStop(.56,'#293039');edgeGradient.addColorStop(1,'#343b44');oc.fillStyle=edgeGradient;oc.fillRect(0,0,96,512);
  oc.fillStyle='#555d67';oc.fillRect(12,5,2,502);oc.fillRect(82,5,2,502);oc.fillStyle='#070a0e';oc.fillRect(44,0,5,512);for(const y of [90,406]){oc.fillRect(35,y,26,16);oc.fillStyle='#454d57';oc.fillRect(39,y+2,18,2);oc.fillStyle='#070a0e';}
  const texture=new T.CanvasTexture(openingCanvas);texture.colorSpace=T.SRGBColorSpace;return texture;});const openingMaterial=new T.MeshStandardMaterial({map:openingTexture,roughness:.48,metalness:.05});
  const capTextures=[];const capMaterials=[false,true].map(bottom=>{const texture=sharedCaseTexture(bottom?'bottom':'top',()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');
   const g=c.createLinearGradient(0,0,0,96);g.addColorStop(0,'#626b75');g.addColorStop(.12,'#353d46');g.addColorStop(.44,'#242b33');g.addColorStop(.49,'#11161c');g.addColorStop(.54,'#303841');g.addColorStop(.9,'#353d46');g.addColorStop(1,'#5d6670');c.fillStyle=g;c.fillRect(0,0,512,96);
   c.fillStyle='#080c11';c.fillRect(10,45,492,5);c.fillStyle='#6b7580';c.fillRect(12,9,488,2);c.fillRect(12,84,488,2);c.fillStyle='#171d24';for(const x of [12,488]){c.fillRect(x,12,12,70);c.fillStyle='#59636e';c.fillRect(x+2,16,2,60);c.fillStyle='#171d24';}if(bottom){c.fillStyle='#11171e';c.fillRect(224,37,64,18);c.fillStyle='#505b67';c.fillRect(232,39,48,2);}
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture;});capTextures.push(texture);return new T.MeshStandardMaterial({map:texture,roughness:.42,metalness:.05});});
  const mats=[openingMaterial,spineMaterial,capMaterials[0],capMaterials[1],plastic,new T.MeshStandardMaterial({map:back,roughness:.6})];
  const box=new T.Mesh(geometry,mats);group.add(box);
  const shadowTexture=sharedCaseTexture('shadow',()=>{const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=64;const sc=shadowCanvas.getContext('2d'),gradient=sc.createRadialGradient(64,32,2,64,32,60);gradient.addColorStop(0,'#0009');gradient.addColorStop(1,'#0000');sc.fillStyle=gradient;sc.fillRect(0,0,128,64);return new T.CanvasTexture(shadowCanvas);}),shadow=new T.Mesh(shadowGeometry,new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}));shadow.position.set(0,-.749,-.04);shadow.rotation.x=-Math.PI/2;group.add(shadow);

  const front=new T.Mesh(artGeometry,new T.MeshBasicMaterial({map:frontPlaceholder}));front.position.z=.072;group.add(front);
  const mirrorBox=box.clone(),mirrorFront=front.clone();mirror.add(mirrorBox,mirrorFront);mirror.matrixAutoUpdate=false;
  for(const m of [mirrorBox,mirrorFront]){m.material=Array.isArray(m.material)?m.material.map(x=>x.clone()):m.material.clone();for(const material of Array.isArray(m.material)?m.material:[m.material]){material.transparent=true;material.opacity=.16;material.depthWrite=false;material.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 reflectionWorld;').replace('#include <project_vertex>','#include <project_vertex>\nreflectionWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 reflectionWorld;').replace('#include <dithering_fragment>',`#include <dithering_fragment>\nfloat depth=${floorY}-reflectionWorld.y;if(depth < 0.0) discard;gl_FragColor.a *= (1.0-smoothstep(0.0,${flow?'1.3':'0.85'},depth));`);};}}
  group.userData.id=button.dataset.appid;box.userData.id=button.dataset.appid;front.userData.id=button.dataset.appid;
  const importShadow=flow?new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,opacity:0,depthTest:false,depthWrite:false})):null;if(importShadow){importShadow.renderOrder=-100;sourceShadowScene.add(importShadow);shadow.visible=false;}
  scene.add(group,mirror);const entry={button,group,mirror,front,box,shadow,importShadow,openingTexture,capTextures,textures:[back,spine,shadowTexture,openingTexture,...capTextures,frontPlaceholder],materials:mats,target:new T.Vector3(),angle:0};
  const url=button.querySelector('.front img')?.src;entry.frontUrl=url;entry.frontSettled=false;
  const candidates=frontSources(button);entry.artSignature=JSON.stringify(candidates);
  const loadFront=async()=>{
   let portableAttempted=false;
   const game=gameData.get(button.dataset.appid);
   if(game?.shortcut&&window.ThemeHub.request&&!game.art?.override){
    portableAttempted=true;
    try{const result=await requestPortableCover(Number(button.dataset.appid),entry.artSignature);if(result?.url)candidates.unshift(result.url);}catch{}
   }
   for(const source of candidates){
    if(entry.released)return;
    const resource=coverResource(source);resource.users++;entry.coverResource=resource;
    const texture=await resource.promise;
    if(entry.released)return;
    if(!texture){resource.users--;entry.coverResource=null;continue;}
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    paintSpine(spine,name,texture.image,entry.logoImage,entry.spineDetail||0);entry.coverImage=texture.image;paintBack(entry);
    front.material.map=texture;front.material.needsUpdate=true;mirrorFront.material.map=texture;mirrorFront.material.needsUpdate=true;
    applyCaseEdge(entry);entry.frontSettled=true;invalidate();return;
   }
   // Steam's custom shortcut images may display in Steam's own DOM but fail
   // CORS/CSP checks in an imported theme's WebGL texture loader. Ask the host
   // for bounded image bytes, using only the selected game's known artwork.
   if(!portableAttempted&&(game?.shortcut||window.WiiFlowImport)&&window.ThemeHub.request&&!entry.released){
    try{
     const result=await requestPortableCover(Number(button.dataset.appid),entry.artSignature);
     if(!entry.released&&result?.url){
      const resource=coverResource(result.url);resource.users++;entry.coverResource=resource;
      const texture=await resource.promise;
      if(entry.released)return;
      if(texture){entry.coverImage=texture.image;paintSpine(spine,name,texture.image,entry.logoImage,entry.spineDetail||0);paintBack(entry);front.material.map=texture;front.material.needsUpdate=true;mirrorFront.material.map=texture;mirrorFront.material.needsUpdate=true;applyCaseEdge(entry);}
      else{resource.users--;entry.coverResource=null;}
     }
    }catch{/* Keep the named cover when Steam has no readable custom art. */}
   }
   entry.frontSettled=true;invalidate();
  };void loadFront();

  applyCaseEdge(entry);
  return entry;
 }
 function release(e){e.released=true;if(e.coverResource)e.coverResource.users--;scene.remove(e.group,e.mirror);if(e.importShadow){sourceShadowScene.remove(e.importShadow);e.importShadow.material.dispose();}e.textures.forEach(t=>{if(!t.userData.sharedCase)t.dispose();});const mats=new Set();[e.group,e.mirror].forEach(g=>g.traverse(n=>{if(n.isMesh)(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>mats.add(m));}));mats.forEach(m=>m.dispose());trimCoverCache();}
 function sync(){
  const started=performance.now();
  const buttons=[...covers.children],selected=buttons.find(b=>b.classList.contains('selected'));if(!selected){entries.forEach(release);entries.clear();invalidate();timing.sync(performance.now()-started);return;}
  const flat=document.getElementById('layout').getAttribute('aria-pressed')==='true',open=document.body.classList.contains('game-open');
  for(const [id,e] of entries)if(!buttons.includes(e.button)){parkCase(id,e);entries.delete(id);}
  buttons.forEach((button,index)=>{const id=button.dataset.appid;let e=entries.get(id);const artSignature=JSON.stringify(frontSources(button));if(e&&e.artSignature!==artSignature){release(e);entries.delete(id);e=null;}if(!e){e=parkedCases.get(id);if(e){parkedCases.delete(id);if(e.artSignature!==artSignature){release(e);e=null;}else{e.button=button;e.offset=undefined;e.nativeState=null;e.stackClearance=0;e.spinGap=0;scene.add(e.group,e.mirror);applyCaseEdge(e);paintSpine(e.textures[1],button.getAttribute('aria-label'),e.coverImage,e.logoImage);}}if(!e)e=make(button);entries.set(id,e);e.group.position.set(0,-.05,0);}
   // Imported layouts can expose a back at any angle, including mid-spin.
   if(window.WiiFlowImport||((open||flipped||dragAngle||dragTilt)&&button===selected)){
    // WebGL2 allocates immutable storage on first render. Release the 1px
    // allocation before the first full-sized upload, preserving the map object.
    if(!e.backRequested)e.textures[0].dispose();
    e.backRequested=true;
    paintBack(e);
   }
   if(e.backRequested)for(const [key,url] of [['landscape',gameData.get(id)?.art?.landscape?.[0]],['extra',gameData.get(id)?.art?.hero?.[1]||gameData.get(id)?.art?.landscape?.[1]]]){if(url&&e[key+'Url']!==url){e[key+'Url']=url;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(entries.get(id)!==e&&parkedCases.get(id)!==e)return;e[key+'Image']=img;paintBack(e);};img.src=url;}}
   for(const key of e.backRequested?['back','spine']:['spine']){const url=gameData.get(id)?.art?.[key]?.[0];if(url&&e[key+'ImportUrl']!==url){e[key+'ImportUrl']=url;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(entries.get(id)!==e&&parkedCases.get(id)!==e)return;if(key==='back'){e.backImage=img;paintBack(e);}else{e.textures[1].importedImage=img;paintSpine(e.textures[1],button.getAttribute('aria-label'),e.coverImage,e.logoImage,e.spineDetail||0);invalidate();}};img.src=url;}}
   const heroUrl=gameData.get(id)?.art?.hero?.[0]||gameData.get(id)?.art?.landscape?.[0];if(e.backRequested&&heroUrl&&e.heroUrl!==heroUrl){e.heroUrl=heroUrl;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(entries.get(id)!==e&&parkedCases.get(id)!==e)return;e.heroImage=img;paintBack(e);};img.src=heroUrl;}
   const logoUrl=logos.get(id);if(logoUrl&&e.logoUrl!==logoUrl){e.logoUrl=logoUrl;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(entries.get(id)!==e&&parkedCases.get(id)!==e)return;e.logoImage=img;paintSpine(e.textures[1],button.getAttribute('aria-label'),e.coverImage,img,e.spineDetail||0);invalidate();};img.src=logoUrl;}
   // DOM order is retained during navigation; recover the signed carousel offset.
   const x=Number(button.style.transform.match(/translate3d\(([-\d.]+)/)?.[1]||0),offset=Number(button.dataset.offset??0),d=Math.abs(offset);
   const previousDetail=e.spineDetail;e.spineDetail=d;if((previousDetail>=4)!==(d>=4))paintSpine(e.textures[1],button.getAttribute('aria-label'),e.coverImage,e.logoImage,d);
   e.target.set(offset===0?(open?-.8:0):Math.sign(offset)*(flat?d*1.2:1.6+(d-1)*.35),-.05,offset===0?4.1:3.1);
   const imported=window.WiiFlowImport?.layout;
   if(imported&&!open&&!flat){const side=offset<0?'left':'right',center=imported.center_pos||[0,-.05,4.1],pos=offset===0?center:imported[side+'_pos'],spacer=imported[side+'_spacer']||[offset<0?-.35:.35,0,0];
    if(pos){e.target.set(pos[0]+(offset?spacer[0]*(d-1):0),-.05+pos[1]-center[1]+(offset?spacer[1]*(d-1):0),4.1+pos[2]-center[2]+(offset?spacer[2]*(d-1):0));}
   }
   // A cyclic shelf reuses its far-edge case at the opposite edge. Never
   // animate that recycled case across the visible carousel.
   const wrapped=e.offset!==undefined&&Math.abs(offset-e.offset)>1&&Math.sign(offset)!==Math.sign(e.offset);
   const snapToSlot=e.offset===undefined||wrapped;
   e.offset=offset;
   const shadowRange=window.WiiFlowImport?.shadowDistance;e.shadowTarget=shadowRange?Math.max(0,Math.min(1,(shadowRange.fadeUntil-Math.abs(offset))/(shadowRange.fadeUntil-shadowRange.fullUntil))):1;
   e.reflectAllowed=!open;e.tilt=offset===0&&open?-.11+dragTilt:0;e.angle=offset===0?(open?-32:0)+(flipped?180:0)+dragAngle:flat?0:offset<0?70:-70;if(imported&&!open&&!flat){const angles=imported[offset===0?'center_angle':offset<0?'left_angle':'right_angle'];if(angles){e.angle=angles[1];e.tilt=angles[0]*Math.PI/180;}}
   e.group.visible=e.mirror.visible=!open||offset===0;
   if(flow)flow.apply(e,offset,open,flipped,dragAngle,dragTilt);
   if(snapToSlot){e.group.position.copy(e.target);e.group.rotation.set(e.tilt||0,e.angle*Math.PI/180,e.roll||0);if(e.flowScale)e.group.scale.copy(e.flowScale);e.oscRotation=null;e.oscPosition=null;}
  });preloadNearby();invalidate();timing.sync(performance.now()-started);
 }
 function draw(now){raf=0;if(!active||document.hidden||window.WiiFlowImport?.sourceMenuOpen){timing.pause();return;}const started=performance.now();const delta=last?Math.min(50,now-last):16.67;last=now;const ease=1-Math.exp(-delta/(fastMotion?67:document.body.classList.contains('game-open')?280:180));let moving=false;const still=matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('still');
  flow?.beforeFrame(entries);
  for(const e of entries.values()){const a=e.angle*Math.PI/180;if(!flow&&!still&&(e.group.position.distanceTo(e.target)>.001||Math.abs(e.group.rotation.y-a)>.001)){e.group.position.lerp(e.target,ease);e.group.rotation.y+=(a-e.group.rotation.y)*ease;moving=true;}else{e.group.position.copy(e.target);e.group.rotation.y=a;}
   const sourceShadow=flow?0:1;const shadowReturn=window.WiiFlowImport?.spinClearance===true?Math.max(0,1-(e.spinRemaining||0)/35):1;const shadowTarget=(e.shadowTarget??1)*shadowReturn*sourceShadow;if(Math.abs(e.shadow.material.opacity-shadowTarget)>.001)moving=true;e.shadow.material.opacity=still?shadowTarget:e.shadow.material.opacity+(shadowTarget-e.shadow.material.opacity)*ease;e.shadow.visible=e.shadow.material.opacity>.002;
   const tilt=e.tilt||0;e.group.rotation.x=still?tilt:e.group.rotation.x+(tilt-e.group.rotation.x)*ease;if(!flow&&Math.abs(e.group.rotation.x-tilt)>.001)moving=true;
   const reflectionTarget=e.reflectAllowed?(flow?flow.reflectionAlpha():.13):0;
   e.reflectionOpacity=still?reflectionTarget:(e.reflectionOpacity??0)+(reflectionTarget-(e.reflectionOpacity??0))*Math.min(1,ease*2);
   if(Math.abs(e.reflectionOpacity-reflectionTarget)>.002)moving=true;
   e.mirror.traverse(node=>{if(node.isMesh)for(const material of Array.isArray(node.material)?node.material:[node.material])material.opacity=e.reflectionOpacity;});
   e.mirror.visible=e.group.visible&&e.reflectionOpacity>.002;
  }if(flow)moving=flow.frame(now,ease,still,entries,fastMotion?2.7:1)||moving;
  for(const e of entries.values()){e.group.updateMatrix();e.mirror.matrix.multiplyMatrices(reflectionMatrix,e.group.matrix);e.mirror.matrixWorldNeedsUpdate=true;}
  for(const entry of entries.values()){const up=new T.Vector3(0,1,0).applyQuaternion(entry.group.quaternion);if(up.y<.85||(window.WiiFlowImport?.spinClearance===true&&entry.spinRemaining>35))entry.shadow.visible=false;}
  extension?.viewport(renderer,camera);
  // WiiFlow draws a scaled cover silhouette in screen space behind the cases,
  // not a contact patch on a horizontal floor (CCoverFlow::_drawCover).
  if(flow)for(const entry of entries.values()){
   const shadow=entry.importShadow,style=flow.shadowStyle(entry.offset);if(!shadow)continue;
   shadow.visible=entry.group.visible&&style.opacity>0&&style.scale>0;
   if(!shadow.visible)continue;
   shadow.material.color.setHex(style.color);shadow.material.opacity=style.opacity;
   shadow.position.copy(entry.group.position);shadow.quaternion.copy(entry.group.quaternion);shadow.scale.copy(entry.group.scale).multiply(new T.Vector3(1+(style.scale-1)*1.5/1.05,style.scale,style.scale));
   const projected=shadow.position.clone().project(camera);projected.x+=2*style.x/(parseFloat(renderer.domElement.style.width)||640);projected.y-=2*style.y/(parseFloat(renderer.domElement.style.height)||480);shadow.position.copy(projected.unproject(camera));
   entry.shadow.visible=false;
  }
  const renderStarted=performance.now();
  if(flow){renderer.render(sourceShadowScene,camera);renderer.autoClear=false;}
  renderer.render(scene,camera);renderer.autoClear=true;
  const renderMs=performance.now()-renderStarted;
  if(entries.size){const selected=[...entries.values()].find(e=>e.button.classList.contains("selected"));if(selected&&(selected.coverImage||selected.frontSettled))document.getElementById("stage").setAttribute("data-preview-render-ready","");}
  // Export the actual rendered case, rather than guessing its screen-space pose.
  if(document.body.classList.contains('game-open')&&!stage.dataset.previewModel){
   const entry=[...entries.values()].find(e=>e.offset===0&&!Number(e.button.dataset.row)&&e.group.visible);
   if(entry&&(entry.coverImage||entry.frontSettled)&&entry.group.position.distanceTo(entry.target)<.001&&Math.abs(entry.group.rotation.y-entry.angle*Math.PI/180)<.001&&Math.abs(entry.group.rotation.x-(entry.tilt||0))<.001){
    entry.box.updateWorldMatrix(true,false);const points=[];
    for(const x of [-.525,.525])for(const y of [-.75,.75])for(const z of [-.073,.073])points.push(new T.Vector3(x,y,z).applyMatrix4(entry.box.matrixWorld).project(camera));
    const canvas=renderer.domElement,r=canvas.getBoundingClientRect(),left=Math.max(0,Math.floor(Math.min(...points.map(p=>(p.x+1)*canvas.width/2))-2)),top=Math.max(0,Math.floor(Math.min(...points.map(p=>(1-p.y)*canvas.height/2))-2)),right=Math.min(canvas.width,Math.ceil(Math.max(...points.map(p=>(p.x+1)*canvas.width/2))+2)),bottom=Math.min(canvas.height,Math.ceil(Math.max(...points.map(p=>(1-p.y)*canvas.height/2))+2));
    const shot=document.createElement('canvas');shot.width=right-left;shot.height=bottom-top;
    if(shot.width&&shot.height){shot.getContext('2d').drawImage(canvas,left,top,shot.width,shot.height,0,0,shot.width,shot.height);stage.dataset.previewModel=JSON.stringify({x:r.left+left/canvas.width*r.width,y:r.top+top/canvas.height*r.height,width:shot.width/canvas.width*r.width,height:shot.height/canvas.height*r.height,image:shot.toDataURL()});}
   }
  }else if(!document.body.classList.contains('game-open'))delete stage.dataset.previewModel;
  // Reflected meshes use the same camera and source transforms as their cases.
  // A screen-space flip cannot preserve perspective or depth between cases.
  timing.frame(now,moving,performance.now()-started,renderMs);
  if(moving)invalidate();
 }
 function invalidate(){if(active&&!document.hidden&&!window.WiiFlowImport?.sourceMenuOpen&&!raf)raf=requestAnimationFrame(draw);}
 document.addEventListener('wiiflow-source-visibility',()=>{timing.pause();invalidate();});document.addEventListener('visibilitychange',()=>{last=0;timing.pause();invalidate();});
 window.addEventListener('resize',()=>{renderer.setPixelRatio(Math.min(2.5,devicePixelRatio*Math.min(innerWidth/640,innerHeight/480)));renderer.setSize(640,480);invalidate();});
 // Selection and the open state often change within one input event.
 const changes=new MutationObserver(sync);
 changes.observe(covers,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 renderer.domElement.style.touchAction='none';
 renderer.domElement.addEventListener('pointerdown',e=>{
  if(rotationPointer!==null||e.button!==0)return;
  startX=e.clientX;startY=e.clientY;startAngle=dragAngle;startTilt=dragTilt;dragMoved=false;dragging=true;rotationPointer=e.pointerId;
  if(document.body.classList.contains('game-open')){e.stopPropagation();renderer.domElement.setPointerCapture(e.pointerId);}
 });
 renderer.domElement.addEventListener('pointermove',e=>{
  if(!dragging||e.pointerId!==rotationPointer||!document.body.classList.contains('game-open'))return;
  e.preventDefault();e.stopPropagation();const scale=renderer.domElement.getBoundingClientRect().width/640;
  const dx=(e.clientX-startX)/scale,dy=(e.clientY-startY)/scale;if(Math.abs(dx)+Math.abs(dy)>5)dragMoved=true;
  dragAngle=startAngle+dx*.75;dragTilt=Math.max(-1,Math.min(1,startTilt+dy*.006));sync();
  // Track the finger directly rather than waiting for the selection easing.
  for(const entry of entries.values())if(entry.group.visible){entry.group.rotation.y=entry.angle*Math.PI/180;entry.group.rotation.x=entry.tilt;}invalidate();
 });
 function finishDrag(e,cancelled=false){
  if(e.pointerId!==rotationPointer)return;const open=document.body.classList.contains('game-open');
  if(open)e.stopPropagation();if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);
  rotationPointer=null;dragging=false;if(cancelled||dragMoved||Math.abs(e.clientX-startX)>12)return;
  if(open)return;
  const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects([...entries.values()].filter(e=>e.group.visible).map(e=>e.group),true)[0];if(hit)entries.get(hit.object.userData.id)?.button.click();
 }
 renderer.domElement.addEventListener('pointerup',e=>finishDrag(e));renderer.domElement.addEventListener('pointercancel',e=>finishDrag(e,true));
 document.addEventListener('wiiflow-case-rotate',e=>{
  if(!document.body.classList.contains('game-open')||window.WiiFlowImport?.sourceMenuOpen)return;
  const {yaw,tilt}=e.detail||{};if(!Number.isFinite(yaw)||!Number.isFinite(tilt))return;
  dragAngle+=yaw;dragTilt=Math.max(-1,Math.min(1,dragTilt+tilt));sync();
  for(const entry of entries.values())if(entry.group.visible){entry.group.rotation.y=entry.angle*Math.PI/180;entry.group.rotation.x=entry.tilt;}invalidate();
 });
 renderer.domElement.addEventListener('wheel',e=>{if(!document.body.classList.contains('game-open'))return;e.preventDefault();e.stopPropagation();dragAngle+=e.deltaX*.35+e.deltaY*.2;sync();},{passive:false});
 window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f'&&document.body.classList.contains('game-open'))flip.click();if(e.key==='Escape'){flipped=false;flip.setAttribute('aria-pressed','false');dragAngle=0;dragTilt=0;sync();}});
 const flip=document.createElement('button');flip.id='rotate-case';flip.type='button';flip.textContent='Rotate case';flip.setAttribute('aria-pressed','false');flip.onclick=()=>{flipped=!flipped;flip.setAttribute('aria-pressed',String(flipped));sync();};document.querySelector('.actions').append(flip);
 const logoToggle=document.createElement('button');logoToggle.id='logo-style';logoToggle.type='button';
 function updateLogoStyle(){logoToggle.textContent='Logos: '+(flattenedLogos?'Flattened':'Original');logoToggle.setAttribute('aria-pressed',String(flattenedLogos));for(const e of entries.values())paintSpine(e.textures[1],e.button.getAttribute('aria-label'),e.coverImage,e.logoImage,e.spineDetail||0);invalidate();}
 logoToggle.onclick=()=>{flattenedLogos=!flattenedLogos;logoRestored=true;window.ThemeHub.save({flattenedLogos});updateLogoStyle();};document.querySelector('header').append(logoToggle);updateLogoStyle();
 const motionToggle=document.createElement('button');motionToggle.id='animation-speed';motionToggle.type='button';
 function updateMotion(){motionToggle.textContent=fastMotion?'Fast':'Smooth';motionToggle.setAttribute('aria-pressed',String(fastMotion));motionToggle.setAttribute('aria-label','Transition speed: '+(fastMotion?'Fast':'Smooth'));motionToggle.title='Changes transition speed; the coverflow layout stays the same.';}
 motionToggle.onclick=()=>{fastMotion=!fastMotion;motionRestored=true;window.ThemeHub.save({fastMotion});updateMotion();invalidate();};(document.getElementById('motion-controls')||document.querySelector('header')).append(motionToggle);updateMotion();
 function receiveArtState(state){const nextSpineStyle=state.saved?.automaticSpineStyle==='classic'?'classic':'enhanced';if(nextSpineStyle!==automaticSpineStyle){automaticSpineStyle=nextSpineStyle;for(const e of entries.values())paintSpine(e.textures[1],e.button.getAttribute('aria-label'),e.coverImage,e.logoImage,e.spineDetail||0);}realisticCaseEdges=state.saved?.realisticCaseEdges!==false;swapCaseSides=state.saved?.swapCaseSides===true;grayCaseFrame=state.saved?.caseEdge==='gray';framelessCase=state.saved?.caseEdge==='frameless';paperCase=state.saved?.caseEdge==='paper';document.body.classList.toggle('gray-case-frame',grayCaseFrame);for(const entry of entries.values())applyCaseEdge(entry);document.body.classList.toggle('hide-navigation-arrows',state.saved?.hideNavigationArrows===true);const saved={backgroundFit:'fill',extendInterface:true,extendCoverflow:true,artworkMapping:'automatic',continueCoverPattern:false,...window.WiiFlowImport?.defaults,...state.saved};extension?.setState(saved);applyBackgroundFit(saved.backgroundFit);document.getElementById('title').style.visibility=state.saved?.hideCoverTitle===true?'hidden':'';if(!motionRestored){fastMotion=state.saved?.fastMotion===true;motionRestored=true;updateMotion();}if(!logoRestored){flattenedLogos=state.saved?.flattenedLogos===true;logoRestored=true;updateLogoStyle();}for(const game of state.games||[]){gameData.set(String(game.appid),game);if(game.art?.logo?.[0])logos.set(String(game.appid),game.art.logo[0]);}sync();}
 window.ThemeHub.on('state',receiveArtState);if(window.ThemeHub.state)receiveArtState(window.ThemeHub.state);
 window.ThemeHub.on('activity',value=>{active=value;timing.pause();if(active)invalidate();else{cancelAnimationFrame(raf);raf=0;}});
 document.addEventListener('visibilitychange',()=>{active=!document.hidden;if(active)invalidate();});
 window.ThemeHub.on('dispose',()=>{changes.disconnect();timing.dispose();window.removeEventListener('resize',updateBackgroundBlend);cacheDisposed=true;clearTimeout(portableTimer);for(const job of portableQueue.splice(0))job.resolve(null);portablePending.clear();portableResults.clear();preloadEpoch++;clearTimeout(preloadTimer);cancelAnimationFrame(raf);entries.forEach(release);parkedCases.forEach(release);parkedCases.clear();for(const resource of coverCache.values())resource.texture?.dispose();coverCache.clear();caseTextures.forEach(texture=>texture.dispose());caseTextures.clear();geometry.dispose();artGeometry.dispose();shadowGeometry.dispose();flow?.dispose();extension?.dispose();renderer.dispose();});sync();
})();

