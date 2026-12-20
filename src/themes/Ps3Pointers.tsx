import type {P3tSkin} from '../skins';

/** Cursor assets belong to pointer interaction; controller focus stays the XMB selection. */
export function Ps3Pointers({pointers}:{pointers:P3tSkin['pointers']}){
 if(!pointers||!Object.keys(pointers).length)return null;
 const cursor=(name:string,fallback:string)=>{
  const p=pointers[name];if(!p)return fallback;
  // JSON string quoting keeps unusual filenames out of CSS syntax.
  return `url(${JSON.stringify(p.image)}) ${Math.round(p.x)} ${Math.round(p.y)}, ${fallback}`;
 };
 const root='[data-dht-root][data-dht-theme="ps3"]';
 const arrow=cursor('pointer_arrow','auto'),finger=cursor('pointer_finger','pointer'),click=cursor('pointer_click','pointer'),pen=cursor('pointer_pen','text');
 const action=':is(button,a,[role=button],.dht-xmb-cat,.dht-xmb-item)';
 return <style data-ps3-imported-pointers="">{`${root},${root} *{cursor:${arrow}}${root} ${action},${root} ${action} *{cursor:${finger}}${root} ${action}:active,${root} ${action}:active *{cursor:${click}}${root} :is(input,textarea,[contenteditable=true]){cursor:${pen}}${root} [draggable=true],${root} [draggable=true] *{cursor:${cursor('pointer_hand','grab')}}${root} [draggable=true]:active,${root} [draggable=true]:active *{cursor:${cursor('pointer_grab','grabbing')}}`}</style>;
}
