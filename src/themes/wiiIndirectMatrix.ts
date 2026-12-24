/** Match the layout engine's shared exponent selection for a GX indirect matrix. */
export function wiiIndirectMatrix(srt:number[]){
 const [x,y,angle,sx,sy]=srt,r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 const values=[c*sx,-s*sy,x,s*sx,c*sy,y];
 let magnitude=Math.max(...values.map(Math.abs)),exponent=0;
 while(magnitude>=1&&exponent<46){magnitude/=2;exponent++;}
 while(magnitude<.5&&exponent> -17){magnitude*=2;exponent--;}
 const scale=2**exponent;
 // GX stores signed coefficients with ten fractional bits, truncating toward zero.
 const quantized=values.map(v=>Math.trunc(v/scale*1024)/1024*scale);
 return {values:quantized,exponent,dynamicScale:scale/256};
}
