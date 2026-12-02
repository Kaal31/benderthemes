import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {Game} from '../host';
import {loadStoreDetails,type StoreDetails} from '../../../store';

export interface DetailsHandle {fire(button:string):void}
interface Props {game:Game;store:boolean;onBack:()=>void;onStore:()=>void;onTrailer:()=>void}
export const GameDetails=forwardRef<DetailsHandle,Props>(function GameDetails({game,store,onBack,onStore,onTrailer},ref){
 const [data,setData]=useState<StoreDetails|null>(null),[busy,setBusy]=useState(!game.shortcut),[error,setError]=useState(''),[revision,setRevision]=useState(0),[selected,setSelected]=useState(-1);
 const body=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let live=true;setData(null);setError('');setBusy(!game.shortcut);setSelected(-1);body.current?.scrollTo(0,0);
  if(!game.shortcut)loadStoreDetails(game.appid).then(value=>{if(live){setData(value);if(!value)setError('Details are unavailable or excluded by your Steam content preferences.');}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Steam details could not be loaded.');}).finally(()=>{if(live)setBusy(false);});
  return()=>{live=false;};
 },[game.appid,game.shortcut,revision]);
 const actions=[...(error?[{label:'Retry',run:()=>setRevision(v=>v+1)}]:[]),...(!game.shortcut?[{label:'View in Steam Store',run:onStore}]:[]),...(store&&data?.hasTrailer?[{label:'Watch trailer',run:onTrailer}]:[]),{label:'Back to cover',run:onBack}];
 useImperativeHandle(ref,()=>({fire(button){
  if(button==='b'){onBack();return;}
  if(button==='left'){setSelected(-1);return;}
  if(button==='right'){setSelected(0);return;}
  if(button==='up'||button==='down'){
   if(selected<0){const el=body.current;if(button==='down'&&el&&el.scrollTop+el.clientHeight>=el.scrollHeight-2)setSelected(0);else el?.scrollBy({top:button==='up'?-140:140,behavior:'smooth'});}
   else setSelected(i=>Math.max(-1,Math.min(actions.length-1,i+(button==='up'?-1:1))));
  }else if(button==='a'){if(selected<0)setSelected(0);else actions[selected]?.run();}
 }}));
 return <section className="fh-game-details" role="dialog" aria-label={'Game details: '+game.name}>
  <header><span className="fh-details-eyebrow">FEISAR / {store?'STORE':'LIBRARY'} DATA</span><h1>{data?.name??game.name}</h1>{store&&data&&<div className="fh-details-price">{!!data.discount&&<b>-{data.discount}%</b>}{data.originalText&&<del>{data.originalText}</del>}<strong>{data.free?'Free to Play':data.priceText}</strong></div>}</header>
  <div className="fh-details-body" ref={body} tabIndex={0} data-selected={selected===-1} aria-label="Game information" onFocus={()=>setSelected(-1)}>
   {busy&&<p role="status">Loading Steam game details...</p>}
   {error&&<p role="alert">{error}</p>}
   {game.shortcut&&<p>Steam Store information is not available for this non-Steam shortcut.</p>}
   {data&&<>
    {store&&<p className="fh-details-summary">{data.short}</p>}
    <dl>{[["Genres",data.genres.join(' / ')],["Release",data.release],["Developer",data.developers.join(', ')],["Publisher",data.publishers.join(', ')],["Platforms",data.platforms.join(' / ')],["Metacritic",data.metacritic===undefined?'':String(data.metacritic)]].filter(([,value])=>!!value).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {store&&data.description&&data.description!==data.short&&<div className="fh-details-description"><h2>About this game</h2><p>{data.description}</p></div>}
    {store&&!!data.screenshots.length&&<div className="fh-details-screenshots"><h2>Screenshots</h2>{data.screenshots.slice(0,4).map((src,i)=><img key={src+':'+i} src={src} alt={game.name+' screenshot '+(i+1)} loading="lazy"/>)}</div>}
   </>}
   <dl><div><dt>Library status</dt><dd>{game.shortcut?'Non-Steam shortcut':game.installed?'Installed':'Not installed'}</dd></div>{game.playtime>0&&<div><dt>Play time</dt><dd>{Math.floor(game.playtime/60)}h {game.playtime%60}m</dd></div>}</dl>
  </div>
  <footer><div className="fh-details-actions">{actions.map((item,i)=><button key={item.label} data-selected={selected===i} onPointerEnter={()=>setSelected(i)} onFocus={()=>setSelected(i)} onClick={item.run}>{item.label}</button>)}</div><small>D-pad up/down: scroll / Right: actions / B: back to cover</small></footer>
 </section>;
});

export const DETAILS_CSS=`
.fh-game-details{position:absolute;z-index:14;left:1160px;top:135px;width:465px;height:685px;display:flex;flex-direction:column;box-sizing:border-box;padding:22px;background:linear-gradient(125deg,#f8fafff5,#dce2f1f2);border:2px solid #fff;box-shadow:0 12px 35px #29335130;color:var(--ink);clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px);animation:fh-actions-in .22s ease-out}
.fh-game-details header{padding-bottom:12px;border-bottom:2px solid #b8192f}.fh-details-eyebrow{font-size:13px;letter-spacing:.2em;color:#b8192f;font-weight:800}.fh-game-details h1{font-size:26px;line-height:1.12;margin:8px 0}.fh-details-price{display:flex;gap:10px;align-items:center;font-size:18px;flex-wrap:wrap}.fh-details-price b{background:#b8192f;color:white;padding:3px 7px}.fh-details-price del{opacity:.6}
.fh-details-body{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;margin:12px 0;padding:10px;font-size:18px;line-height:1.5;outline:2px solid transparent;scrollbar-color:#b8192f #d3d9e5;user-select:text}.fh-details-body[data-selected=true],.fh-details-body:focus-visible{outline-color:#b8192f55}.fh-details-body p{margin:0 0 16px}.fh-details-description p{white-space:pre-line}.fh-game-details h2{font-size:20px;margin:20px 0 10px;color:#a8172b}.fh-game-details dl{margin:14px 0}.fh-game-details dl>div{padding:7px 0;border-bottom:1px solid #8e99b433}.fh-game-details dt{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#747b96}.fh-game-details dd{margin:0;font-weight:600}.fh-details-screenshots img{width:100%;height:auto;border:2px solid #fff;box-sizing:border-box;margin-bottom:10px}
.fh-details-actions{display:flex;flex-wrap:wrap;gap:7px}.fh-details-actions button{font-family:inherit;font-size:16px;font-weight:600;color:var(--ink);padding:10px 12px;cursor:pointer;border:1px solid white;background:linear-gradient(120deg,#fff,#d2d9e9);clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)}.fh-details-actions button[data-selected=true],.fh-details-actions button:focus-visible{background:#b8192f;color:white}.fh-game-details footer small{display:block;font-size:12px;margin-top:10px;opacity:.7}
`;
