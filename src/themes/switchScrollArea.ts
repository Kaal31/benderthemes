import type {SwitchEffect} from '../switchThemes';

/** Convert a point in the menu's coordinate system into the scroll hit pane.
 * N_ScrollArea is an input rectangle, not a parent of the game artwork. */
export function switchScrollPoint(area:SwitchEffect|undefined,x:number,y:number):[number,number]|undefined{
 const r=area?.Rotation,rad=Math.PI/180,cx=Math.cos((r?.X??0)*rad),sx=Math.sin((r?.X??0)*rad),cy=Math.cos((r?.Y??0)*rad),sy=Math.sin((r?.Y??0)*rad),cz=Math.cos((r?.Z??0)*rad),sz=Math.sin((r?.Z??0)*rad);
 const a=cy*cz,b=-cy*sz,c=cx*sz+sx*sy*cz,d=cx*cz-sx*sy*sz,det=a*d-b*c,scaleX=area?.Scale?.X??1,scaleY=area?.Scale?.Y??1;
 if(Math.abs(det)<1e-8||Math.abs(scaleX)<1e-8||Math.abs(scaleY)<1e-8)return;
 x-=area?.Position?.X??0;y-=area?.Position?.Y??0;
 return [(d*x-b*y)/det/scaleX,(-c*x+a*y)/det/scaleY];
}
export function switchScrollContains(area:SwitchEffect|undefined,x:number,y:number){
 const point=switchScrollPoint(area,x,y);
 return area?.Visible!==false&&!!point&&Math.abs(point[0])<=(area?.Size?.X??1280)/2&&Math.abs(point[1])<=(area?.Size?.Y??720)/2;
}
