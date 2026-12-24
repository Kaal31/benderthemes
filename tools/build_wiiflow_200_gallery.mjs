// Compact browse/preview contact sheets for the 200-layout renderer audit.
import {launch} from '../tests/browser.mjs';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'out/wiiflow-200'),all=JSON.parse(readFileSync(resolve(root,'report.json')));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const uri=f=>'data:image/png;base64,'+readFileSync(resolve(root,f)).toString('base64');
const css='body{margin:0;background:#101925;color:white;font:11px Arial}main{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px}article{border:1px solid #456;border-radius:6px;padding:4px;min-width:0}h3{font-size:11px;word-break:break-all;height:26px;margin:0}section{display:flex;gap:3px}img{width:49%;height:132px;object-fit:contain}';
const b=await launch();try{const p=await b.newPage({viewport:{width:2000,height:900}});for(const aspect of ['wide','4-3']){
 const rows=all.filter(r=>r.aspect===aspect);
 for(let at=0;at<rows.length;at+=20){
  if(rows.length-at<20)continue;
  const path=resolve(root,'overview-'+aspect+'-'+String(at/20+1).padStart(2,'0')+'.jpg');if(existsSync(path)&&!process.env.WIIFLOW_GALLERY_REBUILD)continue;
  await p.setContent('<style>'+css+'</style><main>'+rows.slice(at,at+20).map((r,i)=>'<article><h3>'+String(at+i+1)+'. '+esc(r.id)+' · '+aspect+'</h3><section><img src="'+uri(r.capture)+'"><img src="'+uri(r.preview)+'"></section></article>').join('')+'</main>');
  await p.waitForFunction(()=>[...document.images].every(i=>i.complete));await p.screenshot({path,fullPage:true,type:'jpeg',quality:90});console.log(path);
 }
}}finally{await b.close();}
writeFileSync(resolve(root,'index.html'),'<!doctype html><meta charset="utf-8"><title>200 WiiFlow layouts</title><style>'+css+'</style><h1>200 distinct complete source arrangements</h1><p>'+all.length+' / 400 full-renderer cases. Browsing left, selected preview right. Numbered test art and default UI; original theme backgrounds/buttons are not included. Captures use animations off. Close source variants count when their complete geometry differs.</p><main>'+all.map(r=>'<article><h3 title="'+esc(r.source)+'">'+esc(r.id)+' · '+r.aspect+'</h3><p>'+esc(r.source)+'</p><section><img loading="lazy" src="'+esc(r.capture)+'"><img loading="lazy" src="'+esc(r.preview)+'"></section></article>').join('')+'</main>');
console.log('Built gallery:',all.length,'browse/preview pairs');
