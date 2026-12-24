import {createPortal} from 'react-dom';
import {getUiDocument} from './cssvars';
import {createCompatibleRoot} from './reactRoot';
import {reportError} from './diag';
import {useLaunchState,LaunchView} from './launch';
import {useSettings} from './settings';

let active=false;
export const launchPortalActive=()=>active;
function LaunchPortal(){
 const launch=useLaunchState(),settings=useSettings();
 // Steam's install/compatibility prompts must remain interactive.
 if(!launch||launch.waitingUI||!settings.enabled)return null;
 const ui = getUiDocument();
 const body = ui?.defaultView && !ui.defaultView.closed ? ui.body : document.body;
 return createPortal(
  <div data-theme-launch-portal="true" style={{position:'fixed',inset:0,zIndex:2147483000,pointerEvents:'none'}}>
   <style>{'[data-theme-launch-portal]>.dht-launch,[data-theme-launch-portal]>.dht-gameboot{pointer-events:auto}'}</style>
   <LaunchView value={launch} settings={settings}/>
  </div>,
  body??document.body,
 );
}
/** Survives Steam navigating away from the patched Home during RunGame. */
export function startLaunchPortal(){
 const node=document.createElement('div');
 let root:ReturnType<typeof createCompatibleRoot> = null;
 try {
  root=createCompatibleRoot(node);
  if(!root)return()=>{};
  document.body.appendChild(node);root.render(<LaunchPortal/>);active=true;
 } catch(error) {
  try{root?.unmount();}catch{/* A failed optional surface must not prevent plugin startup. */}
  node.remove();reportError('launch overlay',error);return()=>{};
 }
 return()=>{active=false;try{root?.unmount();}finally{node.remove()}};
}
