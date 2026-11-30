import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
const entry=`import React from 'react';import{createRoot}from'react-dom/client';import{useSwitchPaneMotion}from'./src/themes/switchConversion';
const root=createRoot(document.getElementById('root'));
const track=(property,keys)=>({property,interpolation:'hermite',keys:keys.map(([frame,value,slope=0])=>({frame,value,slope}))});
const ready={pane:'cover',event:'ready',frames:10,loop:false,tracks:[track(16,[[0,0,25.5],[10,255]])]};
const pulse={pane:'cover',event:'active',frames:200,loop:true,tracks:[track(8,[[0,290],[100,275],[200,290]])]};
function Probe({active=true,enabled=true,alpha='opacity',mixed=false}){
 const motions=mixed?[{...ready,tracks:[track(0,[[0,0],[10,20]])]},{...pulse,tracks:[track(6,[[0,1],[100,.9],[200,1]])]}]:[ready,pulse];
 const ref=useSwitchPaneMotion(motions,'cover',['ready',...(active?['active']:[])],enabled,{},1,1,false,'',undefined,alpha);
 return <div ref={ref} id='cover' style={{width:256,height:256,background:'red',...(alpha!=='opacity'?{opacity:'var('+alpha+',1)'}:{})}}/>;
}
window.renderProbe=options=>root.render(<Probe {...options}/>);window.disposeProbe=()=>root.unmount();`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife'}),browser=await launch();
try{
 for(const alpha of ['opacity','--nx-test-alpha']){
  const page=await browser.newPage();await page.setContent('<div id="root"></div>');await page.addScriptTag({content:built.outputFiles[0].text});await page.evaluate(alpha=>window.renderProbe({alpha}),alpha);
  await page.waitForFunction(()=>document.querySelector('#cover')?.getAnimations().length===2);
  const samples=await page.locator('#cover').evaluate(async el=>{
   const players=el.getAnimations();players.forEach(p=>p.pause());const samples=[];
   window.reveal=players.find(p=>p.effect.getTiming().iterations===1);
   for(const time of [500,3335,3400,6670,10000]){players.forEach(p=>p.currentTime=time);await new Promise(requestAnimationFrame);samples.push(Number(getComputedStyle(el).opacity));}return samples;
  });assert.ok(samples.every(value=>value>.99),'Cover reveal must not repeat with the size pulse: '+samples);
  await page.evaluate(alpha=>window.renderProbe({alpha,active:false}),alpha);await page.waitForFunction(()=>document.querySelector('#cover').getAnimations().length===1);
  assert.equal(await page.evaluate(()=>document.querySelector('#cover').getAnimations()[0]===window.reveal),true,'Focus changes keep the already completed reveal');
  await page.evaluate(alpha=>window.renderProbe({alpha,enabled:false}),alpha);await page.waitForFunction(()=>document.querySelector('#cover').getAnimations().length===0);
  assert.equal(await page.locator('#cover').evaluate(e=>getComputedStyle(e).opacity),'1');
  await page.close();
 }
 const page=await browser.newPage();await page.setContent('<div id="root"></div>');await page.addScriptTag({content:built.outputFiles[0].text});await page.evaluate(()=>window.renderProbe({mixed:true}));await page.waitForTimeout(450);
 const first=await page.locator('#cover').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).toFloat64Array().join(','));await page.waitForTimeout(250);
 const pose=await page.locator('#cover').evaluate(e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return {x:m.m41,scale:m.m11,raw:m.toFloat64Array().join(',')}});
 assert.equal(pose.x,20,'One-time translation holds while scale loops');assert.notEqual(pose.raw,first,'Looping scale continues');
 await page.evaluate(()=>window.disposeProbe());assert.equal(await page.locator('#cover').count(),0);
 console.log('PASS independent reveal/focus timelines, custom alpha, disabled motion, focus changes and mixed transform clocks');
}finally{await browser.close();}
