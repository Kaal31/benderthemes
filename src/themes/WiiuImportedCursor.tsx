import {useEffect,useRef,useState} from 'react';

/** A theme's pointer is used for pointer input, never painted over D-pad focus. */
export function WiiuImportedCursor({image,heldImage,glowImage,heldGlowImage,color,controllerHide}:{image?:string;heldImage?:string;glowImage?:string;heldGlowImage?:string;color?:string;controllerHide?:{current:(()=>void)|null}}){
 const node=useRef<HTMLImageElement>(null),glow=useRef<HTMLImageElement>(null),[held,setHeld]=useState(false);
 useEffect(()=>{
  const img=node.current,root=img?.parentElement;if(!img||!root||!image)return;
  const doc=root.ownerDocument;
  const hide=()=>{img.style.visibility='hidden';if(glow.current)glow.current.style.visibility='hidden';delete root.dataset.wiiuPointerActive;setHeld(false);};
  if(controllerHide)controllerHide.current=hide;
  const move=(event:PointerEvent)=>{
   if(event.pointerType==='touch'){hide();return;}
   const bounds=root.getBoundingClientRect();
   if(!bounds.width||!bounds.height)return;
   const x=(event.clientX-bounds.left)*root.offsetWidth/bounds.width;
   const y=(event.clientY-bounds.top)*root.offsetHeight/bounds.height;
   img.style.transform=`translate(${x-28}px,${y-12}px)`;img.style.visibility='visible';if(glow.current){glow.current.style.transform=img.style.transform;glow.current.style.visibility='visible';}root.dataset.wiiuPointerActive='true';
  };
  const down=(event:PointerEvent)=>event.pointerType==='touch'?hide():setHeld(true),up=()=>setHeld(false);
  root.addEventListener('pointermove',move);root.addEventListener('pointerleave',hide);
  root.addEventListener('pointerdown',down);doc.addEventListener('pointerup',up);doc.addEventListener('pointercancel',hide);doc.addEventListener('keydown',hide);doc.defaultView?.addEventListener('blur',hide);
  return()=>{hide();if(controllerHide)controllerHide.current=null;root.removeEventListener('pointermove',move);root.removeEventListener('pointerleave',hide);root.removeEventListener('pointerdown',down);doc.removeEventListener('pointerup',up);doc.removeEventListener('pointercancel',hide);doc.removeEventListener('keydown',hide);doc.defaultView?.removeEventListener('blur',hide);};
 },[image,glowImage,controllerHide]);
 const style={position:'absolute' as const,left:0,top:0,width:96,height:96,objectFit:'contain' as const,pointerEvents:'none' as const,visibility:'hidden' as const,zIndex:30};
 return image?<>{glowImage&&<img ref={glow} data-wiiu-imported-cursor-glow="" src={held&&heldGlowImage?heldGlowImage:glowImage} alt="" style={style}/>}<img ref={node} data-wiiu-imported-cursor="" src={held&&heldImage?heldImage:image} alt="" style={{...style,filter:!glowImage&&color?`drop-shadow(0 0 2px ${color}) drop-shadow(0 0 1px ${color})`:undefined}}/></>:null;
}
