import type {SwitchPane} from '../switchThemes';
/** Child translations live in their parent's rotated/scaled coordinate frame. */
export function switchGameAnchor(root:SwitchPane|undefined,game:SwitchPane|undefined){
 const rad=Math.PI/180,rx=(root?.Rotation?.X??0)*rad,ry=(root?.Rotation?.Y??0)*rad,rz=(root?.Rotation?.Z??0)*rad;
 const x=(game?.Position?.X??0)*(root?.Scale?.X??1),y=(game?.Position?.Y??0)*(root?.Scale?.Y??1),z=game?.Position?.Z??0;
 const zx=x*Math.cos(rz)-y*Math.sin(rz),zy=x*Math.sin(rz)+y*Math.cos(rz),yx=zx*Math.cos(ry)+z*Math.sin(ry),yz=-zx*Math.sin(ry)+z*Math.cos(ry);
 return {x:640+(root?.Position?.X??0)+yx,y:360-(root?.Position?.Y??0)-(zy*Math.cos(rx)-yz*Math.sin(rx))};
}
