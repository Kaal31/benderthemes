import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {Game} from '../host';
import {loadStoreDetails,type StoreDetails} from '../../../store';
import {PreviewIcon} from './PreviewChrome';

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
  <header><span className="fh-details-eyebrow">{store?'STEAM STORE':'GAME LIBRARY'} / DETAILS</span><h1>{data?.name??game.name}</h1>{store&&data&&<div className="fh-details-price">{!!data.discount&&<b>-{data.discount}%</b>}{data.originalText&&<del>{data.originalText}</del>}<strong>{data.free?'Free to Play':data.priceText}</strong></div>}</header>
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
  <footer><div className="fh-details-actions">{actions.map((item,i)=><button key={item.label} data-selected={selected===i} onPointerEnter={()=>setSelected(i)} onFocus={()=>setSelected(i)} onClick={item.run}><PreviewIcon name={item.label}/><span>{item.label}</span></button>)}</div><small>D-pad up/down: scroll / Right: actions / B: back to cover</small></footer>
 </section>;
});

export const DETAILS_CSS=`
.fh-preview,.fh-game-details{position:absolute;left:1160px;width:465px;box-sizing:border-box;color:var(--ink,#3f4260);animation:fh-actions-in .24s ease-out}
.fh-preview header,.fh-game-details header{position:relative;box-sizing:border-box;padding:19px 22px 20px;border-top:3px solid #b8192f;border-bottom:1px solid #ffffffdc;background:linear-gradient(108deg,#ffffffad,#f2f5fb35);clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.fh-details-eyebrow{display:block;font-size:12px;line-height:1.5;letter-spacing:.18em;color:#a91a30;font-weight:800}
.fh-preview h1,.fh-game-details h1{font-size:29px;line-height:1.14;letter-spacing:-.03em;font-weight:700;margin:10px 0 0;text-shadow:0 1px 0 #fff7;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.fh-preview{z-index:12;top:205px;max-height:595px;display:flex;flex-direction:column}
.fh-preview-actions{display:grid;gap:7px;margin:15px 0 0;overflow:auto;min-height:0;padding:1px 0 4px}
.fh-preview button,.fh-details-actions button{font-family:inherit;cursor:pointer;color:inherit;border-radius:0;transition:background .14s ease,color .14s ease;text-align:left}
.fh-preview-actions button{position:relative;display:flex;align-items:center;gap:15px;min-height:53px;width:100%;padding:12px 22px;font-size:18px;font-weight:600;line-height:1.3;background:linear-gradient(106deg,#ffffffbf,#eef3fa65);border:0;border-top:1px solid #fff;border-bottom:1px solid #bcc7d53b;clip-path:polygon(0 0,100% 0,calc(100% - 15px) 100%,0 100%)}
.fh-action-icon{flex:none;opacity:.7}.fh-action-chevron{margin-left:auto;color:#8e9bb1;font-size:25px;font-weight:300;line-height:1}.fh-preview-actions button>span:not(.fh-action-chevron){min-width:0}
.fh-preview-actions button[data-primary=true]{color:#a91a30;font-weight:700}.fh-preview-actions button[data-selected=true],.fh-preview-actions button:focus-visible{background:linear-gradient(105deg,#a71930,#c83149);color:#fff;border-top-color:#fff9;border-bottom-color:#a71930;outline:none;box-shadow:inset 4px 0 0 #ffd4db}
.fh-preview-actions button[data-selected=true] .fh-action-chevron,.fh-preview-actions button[data-selected=true] .fh-action-icon{color:#fff;opacity:1}
.fh-preview footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 0 0;margin-top:4px}
.fh-preview .fh-preview-back{display:inline-flex;align-items:center;gap:9px;padding:4px 8px 4px 0;min-height:32px;background:transparent;border:0;font-size:14px;font-weight:600;color:#637087;text-shadow:0 1px #fff8}.fh-preview-back:focus-visible{outline:2px solid #b8192f;outline-offset:4px}
.fh-back-key{display:inline-grid;place-items:center;width:21px;height:21px;border:1px solid #8f99af;border-radius:50%;font-size:11px;font-weight:800}.fh-panel-mark{display:none}
.fh-game-details{z-index:14;top:135px;height:685px;display:flex;flex-direction:column}
.fh-game-details header{flex:none;background:linear-gradient(108deg,#ffffffdc,#edf2f9a8);border-bottom:0}
.fh-details-price{display:flex;gap:10px;align-items:center;font-size:20px;flex-wrap:wrap;margin-top:14px}.fh-details-price b{background:#a91a30;color:white;padding:4px 8px;font-size:14px;transform:skewX(-8deg)}.fh-details-price del{opacity:.5;font-size:14px}
.fh-details-body{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;margin:8px 0;padding:20px 22px;font-size:18px;line-height:1.55;outline:none;border-left:2px solid #fff9;background:linear-gradient(108deg,#ffffffde,#eaf0f9b5);scrollbar-color:#a7b1c4 #e1e7f0;scrollbar-width:thin;user-select:text}
.fh-details-body[data-selected=true]{border-left-color:#b8192f66}.fh-details-body:focus-visible{border-left-color:#b8192f;box-shadow:inset 0 0 0 1px #b8192f33}
.fh-details-body p{margin:0 0 17px}.fh-details-summary{font-size:19px;line-height:1.55;color:#3e4961}.fh-details-description p{white-space:pre-line;color:#566078}.fh-game-details h2{font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin:24px 0 13px;color:#a91a30}
.fh-game-details dl{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;margin:0 0 20px}.fh-game-details dl>div{padding:12px 0;border-bottom:1px solid #8e99b42b;min-width:0}.fh-game-details dt{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7b859b;margin-bottom:5px;font-weight:700}.fh-game-details dd{margin:0;font-size:16px;line-height:1.4;font-weight:600;overflow-wrap:anywhere}
.fh-details-screenshots img{width:100%;height:auto;border:3px solid #fff;box-sizing:border-box;margin-bottom:10px;box-shadow:0 3px 12px #27334d12}
.fh-game-details footer{padding:13px 0 0;flex:none}.fh-details-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.fh-details-actions button{display:flex;align-items:center;gap:10px;min-height:44px;font-size:14px;font-weight:600;padding:10px 14px;border:0;border-top:1px solid #fff;border-bottom:1px solid #a7b5c433;background:linear-gradient(106deg,#ffffffd9,#edf3faa3);clip-path:polygon(0 0,100% 0,calc(100% - 11px) 100%,0 100%)}
.fh-details-actions .fh-action-icon{width:18px;height:18px}.fh-details-actions button[data-selected=true],.fh-details-actions button:focus-visible{background:linear-gradient(105deg,#a71930,#c83149);color:#fff;box-shadow:inset 3px 0 0 #ffd4db;outline:none}
.fh-game-details footer small{display:block;font-size:11px;line-height:1.5;margin-top:10px;color:#78869e;text-shadow:0 1px #ffffffa0;letter-spacing:.01em}
.fh-details-body [role=status]{display:flex;align-items:center;gap:10px;font-size:16px;color:#6c7890;padding:12px 0}.fh-details-body [role=status]::before{content:"";width:12px;height:12px;border:2px solid #aeb7c7;border-top-color:#b8192f;border-radius:50%;animation:fh-panel-spin 1s linear infinite}
.fh-details-body [role=alert]{padding:14px;border-left:3px solid #b8192f;background:#b8192f08;font-size:16px;color:#7b3545}
@keyframes fh-actions-in{from{opacity:0;translate:14px 0}to{opacity:1;translate:0 0}}@keyframes fh-panel-spin{to{rotate:360deg}}
@media(prefers-reduced-motion:reduce){.fh-preview,.fh-game-details{animation:none}.fh-preview button,.fh-details-actions button{transition:none}.fh-details-body [role=status]::before{animation:none}}
`;
