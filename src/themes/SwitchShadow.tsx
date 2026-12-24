import {useId,useLayoutEffect,useRef} from 'react';
import type {SwitchEffect} from '../switchThemes';
import {switchShadowAlpha} from './switchShadowKernel';

const shadowRasters = new Map<string, ImageData>();
const rasterBudget = 8 * 1024 * 1024;
let rasterBytes = 0;

/** Analytic native shadow pass. Its alpha follows the pane's paint alpha,
 * independently of the pane's content and its descendants. */
export function SwitchShadow({effect,alpha,animated=false,motionKey='',volumeProperty,silhouette=false}:{effect:SwitchEffect;alpha?:string;animated?:boolean;motionKey?:string;volumeProperty?:string;silhouette?:boolean}){
 const signature=[effect.shadow,effect.radius,effect.shadowFunction,effect.shadowDraw,effect.shadowColor?.join(','),effect.shadowOpacity,effect.shadowAngle,effect.shadowDistance,silhouette].join('|');
 const host=useRef<HTMLSpanElement>(null),canvas=useRef<HTMLCanvasElement>(null),volume=useRef<SVGFEFuncAElement>(null),filterId='nx-shadow-'+useId().replace(/[^a-zA-Z0-9]/g,'');
 useLayoutEffect(()=>{
  let frame=0,previousVolume='';
  const update=()=>{
   const target=host.current,transfer=volume.current,raster=canvas.current;if(!target||!transfer||!raster)return;
   const value=volumeProperty?getComputedStyle(target).getPropertyValue(volumeProperty).trim():'';
   const multiplier=value?Math.max(0,Number(value)):effect.shadowOpacity??1;
   const slope=String(multiplier);
   if(slope!==previousVolume){
    previousVolume=slope;
    transfer.setAttribute('slope',slope);
    // CSS opacity can reduce alpha without a separate SVG filter pass.
    raster.style.opacity=multiplier<=1?slope:'1';
    raster.style.filter=multiplier<=1?'none':`url(#${filterId})`;
   }
   if(animated)frame=requestAnimationFrame(update);
  };
  // Parent layout effects install the animation/disabled terminal pose after
  // child effects. Read once on the next frame in either mode.
  frame=requestAnimationFrame(update);return()=>cancelAnimationFrame(frame);
 },[animated,motionKey,volumeProperty,effect.shadowOpacity,effect.shadowDraw,effect.shadow,filterId]);
 useLayoutEffect(()=>{
  const parent=host.current,target=canvas.current;if(!parent||!target)return;
  const context=target.getContext('2d');if(!context)return;
  let previous='';
  const observer=new ResizeObserver(([{contentRect}])=>{
   const width=Math.round(contentRect.width),height=Math.round(contentRect.height),size=effect.shadow??0;
   const key=[width,height].join();if(key===previous)return;previous=key;
   if(width<=0||height<=0||size<=0){target.width=target.height=1;return;}
   const fullWidth=width+size*2,fullHeight=height+size*2,density=Math.min(1,1024/fullWidth,1024/fullHeight);
   target.width=Math.max(1,Math.ceil(fullWidth*density));target.height=Math.max(1,Math.ceil(fullHeight*density));
   const rasterWidth=target.width,rasterHeight=target.height;
   const rasterKey=key+'|'+signature;
   let image=shadowRasters.get(rasterKey);
   if(!image){
   image=context.createImageData(rasterWidth,rasterHeight);
   const color=effect.shadowColor??[0,0,0,136];
   const radius=effect.radius??0,fn=effect.shadowFunction??0;
   // The kernel is symmetric. The pixels deep inside the pane are clear,
   // and away from the corners each straight edge has one alpha per row.
   const corner=Math.max(radius,size);
   const straightX=Math.max(0,width/2-corner),straightY=Math.max(0,height/2-corner);
   for(let y=0;y<Math.ceil(rasterHeight/2);y++){
    const py=fullHeight/2-(y+.5)*fullHeight/rasterHeight;
    const straightYEdge=py<straightY;
    const upper=y*rasterWidth,lower=(rasterHeight-1-y)*rasterWidth;
    const end=straightYEdge?Math.min(Math.ceil(rasterWidth/2),Math.ceil((size+corner)*rasterWidth/fullWidth)):Math.ceil(rasterWidth/2);
    const horizontalAlpha=straightYEdge?0:switchShadowAlpha(0,py,width,height,size,radius,fn,silhouette);
    for(let x=0;x<end;x++){
     const px=fullWidth/2-(x+.5)*fullWidth/rasterWidth;
     const alpha=px<straightX?horizontalAlpha:switchShadowAlpha(px,straightYEdge?0:py,width,height,size,radius,fn,silhouette);
     if(!alpha)continue;
     const mirror=rasterWidth-1-x;
     for(const pixel of [upper+x,upper+mirror,lower+x,lower+mirror]){
      const at=pixel*4;
      image.data[at]=color[0]??0;image.data[at+1]=color[1]??0;image.data[at+2]=color[2]??0;
      image.data[at+3]=alpha*(color[3]??255);
     }
    }
   }
   while(rasterBytes+image.data.byteLength>rasterBudget){
    const oldest=shadowRasters.keys().next().value!;
    rasterBytes-=shadowRasters.get(oldest)!.data.byteLength;
    shadowRasters.delete(oldest);
   }
   shadowRasters.set(rasterKey,image);
   rasterBytes+=image.data.byteLength;
   }
   context.putImageData(image,0,0);
   const angle=effect.shadowAngle??0,distance=effect.shadowDistance??0;
   Object.assign(target.style,{left:`${-size+Math.cos(angle)*distance}px`,top:`${-size+Math.sin(angle)*distance}px`,width:`${fullWidth}px`,height:`${fullHeight}px`});
  });
  observer.observe(parent);return()=>observer.disconnect();
 },[signature]);
 if(effect.shadowDraw===false||!effect.shadow)return null;
 return <span ref={host} data-nx-shadow-function={effect.shadowFunction??0} style={{position:'absolute',inset:0,pointerEvents:'none',opacity:alpha}}><svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}><defs><filter id={filterId} colorInterpolationFilters="sRGB"><feComponentTransfer><feFuncA ref={volume} type="linear" slope={effect.shadowOpacity??1}/></feComponentTransfer></filter></defs></svg><canvas ref={canvas} aria-hidden="true" style={{position:'absolute',pointerEvents:'none',filter:`url(#${filterId})`}}/></span>;
}
