import type { World } from "./scene/world";

// A gesture belongs to the object it started on. Don't let the click after a
// remote press, a brush stroke or a spin also activate whatever is behind it.
export function bindRoomInput(stage: HTMLElement, room: World, active: () => boolean) {
  const win = stage.ownerDocument.defaultView;
  let pointer: { id:number; kind:"tap"|"stroke"|"spin"; x:number; y:number; time:number } | undefined;
  const down = (e:PointerEvent) => {
    if (pointer || e.button !== 0 || !active()) return;
    const {clientX:x,clientY:y,pointerId:id} = e;
    if (room.remoteClick(x,y)) return;
    if (room.state === "keyboard" && room.kbPressAt(x,y)) return;
    if ((room.state === "draw" || room.state === "inspect") && room.clickProp(x,y)) return;
    const stroke = room.state === "draw" && room.drawAt(x,y,"down");
    const spin = !stroke && ["inspect","draw","keyboard"].includes(room.state);
    if (spin) room.dragging = true;
    pointer = {id,kind:stroke?"stroke":spin?"spin":"tap",x,y,time:performance.now()};
    try { stage.setPointerCapture(id); } catch { /* pointer already released */ }
  };
  const move = (e:PointerEvent) => {
    if (!active()) return;
    const {clientX:x,clientY:y} = e;
    if (!pointer) {
      if (room.state === "draw") room.drawAt(x,y,"hover");
      else if (e.pointerType === "mouse" && !e.buttons) room.hover(x,y);
      return;
    }
    if (pointer.id !== e.pointerId) return;
    if (pointer.kind === "stroke") room.drawAt(x,y,"move");
    if (pointer.kind === "spin") {
      const time = performance.now();
      room.drag(x-pointer.x,y-pointer.y,Math.max(.001,(time-pointer.time)/1000));
      pointer = {...pointer,x,y,time};
    }
  };
  const end = (e?:PointerEvent) => {
    if (!pointer || (e && pointer.id !== e.pointerId)) return;
    const p=pointer;
    pointer=undefined;
    const elapsed=performance.now()-p.time;
    const up=e?.type==="pointerup" && active();
    if (p.kind==="stroke") room.drawAt(e?.clientX??p.x,e?.clientY??p.y,"up");
    else if (p.kind==="spin") room.release(!!up && elapsed<80);
    else if (up && elapsed<450 && Math.hypot(e.clientX-p.x,e.clientY-p.y)<8) room.tap(e.clientX,e.clientY);
  };
  let wheel=0;
  const scroll = (e:WheelEvent) => {
    if (!active() || !room.pensOut) return;
    e.preventDefault();
    wheel+=e.deltaY*(e.deltaMode===0?1:16);
    if (Math.abs(wheel)>=40) { room.scrollPens(Math.sign(wheel)); wheel=0; }
  };
  const key = (e:KeyboardEvent) => {
    if (!active() || room.state!=="typing" || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (e.key.length!==1 && !["Escape","Enter","Backspace"].includes(e.key)) return;
    if ((e.target as Element)?.closest?.('input,textarea,[contenteditable="true"]')) return;
    if (room.physicalKey(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  const cancel = () => end();
  stage.addEventListener("pointerdown",down);
  stage.addEventListener("pointermove",move);
  stage.addEventListener("pointerup",end);
  stage.addEventListener("pointercancel",end);
  stage.addEventListener("lostpointercapture",end);
  stage.addEventListener("wheel",scroll,{passive:false});
  win?.addEventListener("keydown",key,true);
  win?.addEventListener("blur",cancel);
  return () => {
    cancel();
    stage.removeEventListener("pointerdown",down);
    stage.removeEventListener("pointermove",move);
    stage.removeEventListener("pointerup",end);
    stage.removeEventListener("pointercancel",end);
    stage.removeEventListener("lostpointercapture",end);
    stage.removeEventListener("wheel",scroll);
    win?.removeEventListener("keydown",key,true);
    win?.removeEventListener("blur",cancel);
  };
}
