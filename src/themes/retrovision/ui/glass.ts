import { logInfo } from "../../../diag";
import type { SteamPage } from "../scene/world";
import { drawVolume, TV_W, TV_H } from "../scene/osd";
import { quadTransform } from "./quadTransform";

export const WIDTH = 900, HEIGHT = 668;
type Quad = {x:number;y:number}[] | null;

// The corners move with the camera. Move the page in place so lists and
// videos aren't remounted or rendered through React on every room frame.
export class TapeGlass {
  private element: HTMLDivElement | null = null;
  private corners: Quad = null;
  private keyboard: number | null = null;
  private visible?: boolean;
  private page: SteamPage | null = null;

  private meter: HTMLCanvasElement | null = null;
  private level?: number;
  mountMeter = (canvas:HTMLCanvasElement|null) => {
    this.meter=canvas;
    this.paintMeter();
  };
  volume = (level?:number) => {
    if (level === this.level) return;
    this.level=level;
    this.paintMeter();
  };
  private paintMeter() {
    const canvas=this.meter;
    if (!canvas) return;
    canvas.hidden=this.level===undefined;
    if (this.level===undefined) return;
    const ctx=canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0,0,TV_W,TV_H);
    drawVolume(ctx,this.level);
  }

  mount = (element:HTMLDivElement|null) => {
    this.element=element;
    this.visible=undefined;
    this.place();
  };
  select(page:SteamPage|null){
    if(this.page)logInfo(`[retrovision] cassette=${this.page} event=eject`);
    this.volume(undefined);
    this.page=page;
    this.corners=null;
    this.keyboard=null;
    if(page)logInfo(`[retrovision] cassette=${page} event=insert`);
  }
  move = (corners:Quad) => {
    this.corners=corners;
    this.place();
  };
  clip = (top:number|null) => {
    this.keyboard=top;
    this.place();
  };
  private place(){
    const el=this.element, q=this.corners;
    if(!el || !this.page || !el.parentElement)return;
    const box=el.parentElement.getBoundingClientRect();
    const visible=!!q && box.width>0 && box.height>0;
    if(visible!==this.visible){
      this.visible=visible;
      logInfo(`[retrovision] cassette=${this.page} glass=${visible?"visible":"hidden"}`);
    }
    el.style.visibility=visible?"visible":"hidden";
    if(!q || !visible)return;
    const sx=el.parentElement.clientWidth/box.width, sy=el.parentElement.clientHeight/box.height;
    el.style.transform=quadTransform(WIDTH,HEIGHT,q.map(p=>({x:(p.x-box.left)*sx,y:(p.y-box.top)*sy})));
    if (this.meter) this.meter.style.top=this.keyboard===null?"0":"-45%";
    el.parentElement.style.clipPath=this.keyboard===null?"none":`inset(0 0 ${Math.max(0,(box.bottom-this.keyboard)*sy)}px 0)`;
  }
}
