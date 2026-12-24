import type {SwitchPane} from '../switchThemes';
export function switchLastHomeSelection(gameCount:number,launcherVisible:boolean){
 return Math.max(0,gameCount-(launcherVisible?0:1));
}
/** Home's icon slots supply a button-instance scale. Identity slots retain the
 * shared button root; a custom instance scale replaces that shared value. */
export function switchGameInstanceScale(slot:number|undefined,root:number|undefined){
 return slot===undefined||slot===1?root??1:slot;
}
/** Child translations live in their parent's rotated/scaled coordinate frame. */
export function switchGameAnchor(root:SwitchPane|undefined,game:SwitchPane|undefined){
 const rad=Math.PI/180,rx=(root?.Rotation?.X??0)*rad,ry=(root?.Rotation?.Y??0)*rad,rz=(root?.Rotation?.Z??0)*rad;
 const x=(game?.Position?.X??0)*(root?.Scale?.X??1),y=(game?.Position?.Y??0)*(root?.Scale?.Y??1),z=game?.Position?.Z??0;
 const zx=x*Math.cos(rz)-y*Math.sin(rz),zy=x*Math.sin(rz)+y*Math.cos(rz),yx=zx*Math.cos(ry)+z*Math.sin(ry),yz=-zx*Math.sin(ry)+z*Math.cos(ry);
 return {x:640+(root?.Position?.X??0)+yx,y:360-(root?.Position?.Y??0)-(zy*Math.cos(rx)-yz*Math.sin(rx))};
}

/** Pan a continuous row in its own coordinate frame, including vertical rows.
 * Imported launchers can have a different pitch from the game slots. */
export function switchVisibleRowScroll({scroll,anchor,x,y,width,height,viewportWidth,viewportHeight,rotation}:{scroll:number;anchor:{x:number;y:number};x:number;y:number;width:number;height:number;viewportWidth:number;viewportHeight:number;rotation:{X:number;Y:number;Z:number}}){
 const rad=Math.PI/180,rx=rotation.X*rad,ry=rotation.Y*rad,rz=-rotation.Z*rad;
 const a=Math.cos(ry)*Math.cos(rz),b=-Math.cos(ry)*Math.sin(rz),c=Math.cos(rx)*Math.sin(rz)+Math.sin(rx)*Math.sin(ry)*Math.cos(rz),d=Math.cos(rx)*Math.cos(rz)-Math.sin(rx)*Math.sin(ry)*Math.sin(rz);
 let lower=-Infinity,upper=Infinity;
 for(const [origin,axis,cross,limit] of [[anchor.x,a,b,viewportWidth],[anchor.y,c,d,viewportHeight]]){
  if(Math.abs(axis)<1e-7)continue;
  const half=Math.min((Math.abs(axis)*Math.abs(width)+Math.abs(cross)*Math.abs(height))/2,limit/2);
  const center=origin+axis*x+cross*y;
  const ends=[(center-half)/axis,(center-(limit-half))/axis].sort((m,n)=>m-n);
  lower=Math.max(lower,ends[0]);upper=Math.min(upper,ends[1]);
 }
 return lower<=upper?Math.max(lower,Math.min(upper,scroll)):scroll;
}
