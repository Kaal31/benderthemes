import {useRef,useState} from 'react';
import type {ImgHTMLAttributes,ReactNode} from 'react';

/** Reserve the image box, but never paint an undecoded/broken browser image. */
export function SafeImage({src,style,fallback,onLoad,onError,...props}:ImgHTMLAttributes<HTMLImageElement>&{fallback?:ReactNode}){
 const [loaded,setLoaded]=useState(-1);
 const source=useRef({src,revision:0});
 if(source.current.src!==src)source.current={src,revision:source.current.revision+1};
 const revision=source.current.revision,ready=!!src&&loaded===revision;
 if(!src)return <>{fallback??null}</>;
 return <>{!ready&&fallback}<img {...props} key={src} src={src} alt={props.alt??''}
  style={{...style,...(!ready?{visibility:'hidden',opacity:0,...(fallback!==undefined?{display:'none'}:{})}:{})}}
  onLoad={event=>{const image=event.currentTarget;onLoad?.(event);void (image.decode?.()??Promise.resolve()).then(()=>{if(source.current.revision===revision&&image.isConnected&&image.naturalWidth>0)setLoaded(revision);},()=>{if(source.current.revision===revision)setLoaded(-1);});}}
  onError={event=>{event.currentTarget.style.visibility='hidden';event.currentTarget.style.opacity='0';setLoaded(-1);onError?.(event);}}
 /></>;
}
