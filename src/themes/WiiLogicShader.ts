/** Boolean framebuffer operations expressed per byte for WebGL 1 and 2. */
export function wiiLogicShader(operation:number){
 const expressions=['0.','a*b','a*(1.-b)','a','(1.-a)*b','b','a+b-2.*a*b','min(1.,a+b)','1.-min(1.,a+b)','1.-a-b+2.*a*b','1.-b','min(1.,a+1.-b)','1.-a','min(1.,1.-a+b)','1.-a*b','1.'];
 const expression=expressions[operation&15];
 return {
  declarations:`uniform sampler2D logicDestination;uniform vec2 logicViewport;float logicByte(float source,float destination){float s=floor(clamp(source,0.,1.)*255.+.5),d=floor(clamp(destination,0.,1.)*255.+.5),result=0.,weight=1.;for(int i=0;i<8;i++){float a=mod(s,2.),b=mod(d,2.);result+=(${expression})*weight;s=floor(s/2.);d=floor(d/2.);weight*=2.;}return result/255.;}`,
  output:'vec4 logicDst=texture2D(logicDestination,gl_FragCoord.xy/logicViewport);gl_FragColor=vec4(logicByte(prev.r,logicDst.r),logicByte(prev.g,logicDst.g),logicByte(prev.b,logicDst.b),logicByte(prev.a,logicDst.a));'
 };
}
