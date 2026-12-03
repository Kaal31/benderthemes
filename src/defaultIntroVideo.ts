import {callable} from '@decky/api';
export interface DefaultIntroResult {ok:boolean;url?:string|null;error?:string}
const request=callable<[string,boolean],DefaultIntroResult>('default_intro_video');
const preparing=new Map<string,Promise<DefaultIntroResult>>();
/** Hub installs and first-open recovery share one download. The backend reuses verified cached media. */
export function defaultIntroVideo(theme:string,download=false):Promise<DefaultIntroResult>{
 const existing=preparing.get(theme);if(existing)return existing;
 const operation=new Promise<DefaultIntroResult>(resolve=>{
  const timer=setTimeout(()=>resolve({ok:false,url:null,error:'Startup video preparation timed out'}),download?60000:10000);
  Promise.resolve().then(()=>request(theme,download)).then(result=>{clearTimeout(timer);resolve(result);},error=>{clearTimeout(timer);resolve({ok:false,url:null,error:String(error)});});
 });
 if(!download)return operation;
 preparing.set(theme,operation);void operation.finally(()=>{if(preparing.get(theme)===operation)preparing.delete(theme);});
 return operation;
}
