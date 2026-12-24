import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';

const file=new URL('../src/themes/retrovision/volumeButtons.ts',import.meta.url);
const {code}=await transform(await readFile(file,'utf8'),{loader:'ts',format:'iife',globalName:'meter'});
const browser=await launch(['--mute-audio']);
try {
  const page=await browser.newPage();
  await page.setContent('<div class="WcupY86KdX0-">Steam</div>');
  await page.addScriptTag({content:code});
  await page.clock.install();
  await page.evaluate(()=>{
    window.values=[];
    window.events=[];
    window.level=.25;
    window.api={
      GetDevices:async()=>({activeOutputDeviceId:12,vecDevices:[{id:12,flOutputVolume:window.level}]}),
      RegisterForDeviceVolumeChanged(fn){window.changed=fn;return {unregister(){delete window.changed;}};}
    };
    window.start=api=>meter.listenForOutputVolume(api,value=>values.push(value),document,{
      readSystem:async()=>window.nativeLevel,
      log:s=>events.push(s)
    });
    window.stopMeter=start(api);
  });
  const levels=()=>page.evaluate(()=>values);
  assert.deepEqual(await levels(),[]);
  await page.evaluate(()=>{changed(12,0,.72);changed(15,1,.66);level=.30;changed(12,1,level);});
  assert.deepEqual(await levels(),[30]);
  await page.clock.runFor(1900);
  assert.equal(await page.locator('.WcupY86KdX0-').isVisible(),true);
  await page.evaluate(()=>{level=0;});
  await page.clock.runFor(900);
  assert.deepEqual(await levels(),[30,0]);
  await page.evaluate(()=>{
    stopMeter();
    window.nativeLevel=65;
    window.stopMeter=start(undefined);
  });
  assert.deepEqual(await levels(),[30,0]);
  await page.evaluate(()=>{nativeLevel=30;});
  await page.clock.runFor(400);
  assert.deepEqual(await levels(),[30,0,30]);
  await page.evaluate(()=>{stopMeter();nativeLevel=45;});
  await page.clock.runFor(2000);
  assert.deepEqual(await levels(),[30,0,30]);
  assert.equal(await page.locator('.WcupY86KdX0-').isVisible(),true);
  await page.evaluate(()=>{
    window.stopMeter=start({GetDevices:()=>new Promise(()=>{})});
  });
  await page.clock.runFor(1300);
  await page.evaluate(()=>{nativeLevel=50;});
  await page.clock.runFor(1800);
  assert.deepEqual(await levels(),[30,0,30,50]);
  await page.evaluate(()=>stopMeter());
  console.log('PASS Retrovision output changes without button callbacks, silent startup, mute, missing and stalled Steam Audio, cleanup');
} finally {await browser.close();}
