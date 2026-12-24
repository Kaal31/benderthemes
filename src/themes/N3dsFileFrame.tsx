/** The theme texture is one half of the frame, with a one-pixel sampling gutter.
 * Mirror it around the centre, as the HOME Menu/editor preview does, instead of
 * stretching the narrow source texture over the entire software tile. */
export function N3dsFileFrame({src,small=false}:{src:string;small?:boolean}){
 const width=small?25:36,height=small?50:72,half=width-2,h=height-3;
 const side=(mirror:boolean)=><svg x={half} width={half} height={h} viewBox={`1 1 ${half} ${h}`} preserveAspectRatio="none" overflow="hidden" transform={mirror?`translate(${half*2} 0) scale(-1 1)`:undefined}><image href={src} width={width} height={height}/></svg>;
 return <svg data-n3ds-imported-file-frame="" aria-hidden="true" viewBox={`0 0 ${half*2} ${h}`} preserveAspectRatio="none" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>{side(true)}{side(false)}</svg>;
}
