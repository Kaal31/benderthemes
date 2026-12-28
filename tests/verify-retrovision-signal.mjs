// Run the real Python TV bridge against an isolated, offline browser page.
// A silent canvas supplies a picture. No real channels or Steam sessions are opened.
import { launch } from './browser.mjs';
import { createServer } from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const server=createServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {port}=server.address();
await new Promise(resolve=>server.close(resolve));
const token=randomBytes(16).toString('hex');
const browser=await launch(['--mute-audio','--remote-debugging-port='+port]);
try {
  const p=await browser.newPage();
  const target='https://spelunkr.tv/test-channel?retrovision='+token;
  await p.route('**/*',r=>r.request().url()===target
    ?r.fulfill({contentType:'text/html',body:'<video class="stage-video" muted></video>'}):r.abort());
  await p.goto(target);
  // Exercise an actual rejected source in Chromium, without requesting a
  // programme. Only capability flags may leave the channel page.
  await p.evaluate(()=>{document.querySelector('video').src='/broken.mp4?private=redacted';});
  await p.waitForFunction(()=>document.querySelector('video').error?.code===4);
  const {stdout:player}=await promisify(execFile)(process.env.PYTHON||'python',['-X','utf8','-c',
    "import sys;sys.path.insert(0,'py_modules');import retrovision_cable;print(retrovision_cable.PLAYER)"]);
  const failed=await p.evaluate(player.trim()+'('+JSON.stringify(token)+',"test-channel",0,false,"crt",-1)');
  assert.equal(failed.error,4);
  assert.equal(failed.mp4,true);
  assert.equal(typeof failed.h264,'boolean');
  assert.equal(typeof failed.aac,'boolean');
  assert.doesNotMatch(JSON.stringify(failed),/broken\.mp4|redacted/);
  for (const mode of ['crt','glass','fullscreen']) {
    const update=level=>p.evaluate(player.trim()+'('+JSON.stringify(token)+',"test-channel",0,false,"'+mode+'",'+level+')');
    await update(0);
    assert.match(await p.locator('#retrovision-volume').innerText(),/ 0%$/);
    const lines=await p.evaluate(()=>getComputedStyle(document.body,"::after").backgroundImage);
    assert.equal(lines.includes("repeating-linear-gradient"),mode==="glass");
    await update(87);
    assert.match(await p.locator('#retrovision-volume').innerText(),/ 87%$/);
    await update(-1);
    assert.equal(await p.locator('#retrovision-volume').count(),0);
  }
  await p.goto(target);
  await p.evaluate(()=>{
    const canvas=document.createElement('canvas'),v=document.querySelector('video');
    canvas.width=640;canvas.height=480;
    const ctx=canvas.getContext('2d');
    setInterval(()=>{
      ['white','yellow','cyan','lime','magenta','red','blue','black'].forEach((color,i)=>{
        ctx.fillStyle=color;ctx.fillRect(i*80,0,80,480);
      });
      ctx.fillStyle='#10102c';ctx.fillRect(0,170,640,140);
      ctx.fillStyle='white';ctx.font='bold 40px monospace';ctx.fillText('RETROVISION TEST',125,253);
    },60);
    // Hold at metadata until the bridge requests playback.
    const play=v.play.bind(v);
    v.play=()=>{v.srcObject=canvas.captureStream(12);return play();};
  });
  const {stdout}=await promisify(execFile)(process.env.PYTHON||'python',['-c',`
import asyncio, sys
sys.path.insert(0,'py_modules')
import retrovision_cable as cable
cable.PORT=int(sys.argv[1])
token=sys.argv[2]
async def main():
    assert not cable._channel_page("0"*32,"test-channel")
    assert not cable._channel_page(token,"different-channel")
    stages=set()
    try:
        for _ in range(80):
            f=await cable.heartbeat(token,"test-channel","crt",0,False,0,-1)
            stages.add(f["stage"])
            if f["data"] and f["status"] and f["status"]["playing"]:
                print(f["data"])
                break
            await asyncio.sleep(.1)
        else:
            raise AssertionError(stages)

        # Force a compositor failure after successful playback. The controller
        # should still be able to use the live browser view and pause it.
        original=cable._Connection.call
        async def fail_capture(self, method, params=None):
            if method=="Page.captureScreenshot":
                raise RuntimeError("simulated capture failure")
            return await original(self,method,params)
        cable._Connection.call=fail_capture
        for _ in range(40):
            f=await cable.heartbeat(token,"test-channel","crt",0,False,f["seq"],-1)
            stages.add(f["stage"])
            if f["stage"]=="capture-unavailable":
                assert f["status"]["playing"]
                await cable.heartbeat(token,"test-channel","glass",0,False,f["seq"],65)
                await asyncio.sleep(.5)
                assert cable._signal.mode=="crt" and cable._signal.glass
                assert cable._signal.stage=="capture-unavailable"
                return
            await asyncio.sleep(.1)
        raise AssertionError(stages)
    finally:
        await cable.stop(token)
asyncio.run(main())
`,String(port),token],{timeout:20000});
  const bytes=Buffer.from(stdout.trim(),'base64');
  assert.equal(bytes.readUInt16BE(0),0xffd8);
  await mkdir('out',{recursive:true});
  await writeFile('out/retrovision-signal.jpg',bytes);
  assert.equal(await p.locator('video').evaluate(v=>v.paused&&v.muted),true);
  console.log('PASS Retrovision matches only its own view, starts a paused channel, captures a frame, survives capture failure and stops it');
} finally { await browser.close(); }
