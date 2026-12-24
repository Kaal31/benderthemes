import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {Game} from '../host';
import {loadAchievements,useAchievementList} from '../../../activity';
import {loadScreenshots,TrailerVideo,type Shot} from '../../../media';
import {loadStoreDetails} from '../../../store';
import {fmtLastPlayed,fmtPlaytime} from '../../../library';
import type {DetailsHandle} from './GameDetails';
import {PreviewIcon} from './PreviewChrome';

export type PreviewPage='achievements'|'screenshots'|'trailer'|'options';
interface Props {game:Game;page:PreviewPage;store:boolean;onBack:()=>void;onNative:()=>void}
const LABELS:Record<PreviewPage,string>={achievements:'Achievements',screenshots:'Screenshots',trailer:'Watch trailer',options:'Game options'};
export const PreviewPages=forwardRef<DetailsHandle,Props>(function PreviewPages({game,page,store,onBack,onNative},ref){
 const ach=useAchievementList(page==='achievements'?game:undefined,0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[shots,setShots]=useState<Shot[]>([]),[promotional,setPromotional]=useState(false),[index,setIndex]=useState(0),[filter,setFilter]=useState(0),[revision,setRevision]=useState(0),[selected,setSelected]=useState(-1),[allowed,setAllowed]=useState(false),[ready,setReady]=useState(false),[paused,setPaused]=useState(false),[muted,setMuted]=useState(false);
 const body=useRef<HTMLDivElement>(null);
 const bounded=<T,>(request:Promise<T>)=>new Promise<T>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Steam is taking too long to respond. Try again.')),12000);request.then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});});
 useEffect(()=>{
  let live=true;setBusy(page!=='options');setError('');setShots([]);setPromotional(false);setIndex(0);setFilter(0);setSelected(-1);setAllowed(false);setReady(false);setPaused(false);setMuted(false);body.current?.scrollTo(0,0);
  const load=async()=>{
   if(page==='options')return;
   if(page==='achievements'){if(!game.shortcut)await bounded(loadAchievements(game));return;}
   if(page==='screenshots'){
    const local=store?[]:(await bounded(loadScreenshots())).filter(shot=>shot.appid===game.appid);
    if(!live)return;
    if(local.length){setShots(local);return;}
    if(!store||game.shortcut)return;
    const data=await bounded(loadStoreDetails(game.appid));
    if(!data)throw Error('Screenshots are unavailable or excluded by your Steam content preferences.');
    if(live){setPromotional(true);setShots(data.screenshots.map(url=>({appid:game.appid,url,created:0,caption:'Steam Store screenshot',w:0,h:0})));}return;
   }
   if(game.shortcut)throw Error('Steam trailers are not available for non-Steam shortcuts.');
   const data=await bounded(loadStoreDetails(game.appid));
   if(!data)throw Error('The trailer is unavailable or excluded by your Steam content preferences.');
   if(!data.hasTrailer)throw Error('Steam does not list a trailer for this game.');
   if(live)setAllowed(true);
  };
  load().catch(e=>{if(live)setError(e instanceof Error?e.message:'Steam data could not be loaded.');}).finally(()=>{if(live)setBusy(false);});
  return()=>{live=false;};
 },[page,game.appid,game.shortcut,store,revision]);
 useEffect(()=>{
  if(page!=='trailer'||!allowed||ready||error)return;
  const timer=setTimeout(()=>{setError('The trailer could not start. Try again.');setAllowed(false);},20000);
  return()=>clearTimeout(timer);
 },[page,allowed,ready,error]);
 const video=()=>body.current?.querySelector('video');
 useEffect(()=>{
  if(!ready||page!=='trailer')return;
  const el=video();if(!el)return;
  const sync=()=>{setPaused(el.paused);setMuted(el.muted);};
  for(const name of ['play','pause','volumechange','ended'])el.addEventListener(name,sync);
  sync();return()=>{for(const name of ['play','pause','volumechange','ended'])el.removeEventListener(name,sync);};
 },[ready,page]);
 const togglePause=()=>{const el=video();if(!el)return;if(el.paused){el.play().then(()=>setPaused(false)).catch(()=>setError('Playback could not resume. Try again.'));}else{el.pause();setPaused(true);}};
 const toggleMute=()=>{const el=video();if(el){el.muted=!el.muted;setMuted(el.muted);}};
 const seek=(seconds:number)=>{const el=video();if(el&&Number.isFinite(el.duration))el.currentTime=Math.max(0,Math.min(el.duration,el.currentTime+seconds));};
 const moveShot=(delta:number)=>setIndex(i=>Math.max(0,Math.min(shots.length-1,i+delta)));
 const actions=[...(error?[{label:'Retry',run:()=>setRevision(v=>v+1)}]:[]),
  ...(page==='achievements'&&ach.items.length?[{label:['All achievements','Unlocked only','Locked only'][filter],run:()=>{setFilter(v=>(v+1)%3);body.current?.scrollTo(0,0);}}]:[]),
  ...(page==='screenshots'&&shots.length>1?[{label:'Previous',run:()=>moveShot(-1)},{label:'Next',run:()=>moveShot(1)}]:[]),
  ...(page==='trailer'&&ready&&!error?[{label:paused?'Play':'Pause',run:togglePause},{label:muted?'Unmute':'Mute',run:toggleMute},{label:'-10 sec',run:()=>seek(-10)},{label:'+10 sec',run:()=>seek(10)}]:[]),
  ...(page==='options'?[{label:'Open Steam options',run:onNative}]:[]),{label:'Back to cover',run:onBack}];
 useImperativeHandle(ref,()=>({fire(button){
  if(button==='b'){onBack();return;}
  if(page==='screenshots'&&selected===-1&&(button==='left'||button==='right')){moveShot(button==='left'?-1:1);return;}
  if(button==='left'){setSelected(-1);return;}
  if(button==='right'){setSelected(0);return;}
  if(button==='up'||button==='down'){
   if(selected===-1){const el=body.current;if(button==='down'&&el&&el.scrollTop+el.clientHeight>=el.scrollHeight-2)setSelected(0);else el?.scrollBy({top:button==='up'?-140:140,behavior:'smooth'});}
   else setSelected(i=>Math.max(-1,Math.min(actions.length-1,i+(button==='up'?-1:1))));
  }else if(button==='a'){if(selected===-1&&page==='trailer'&&ready)togglePause();else if(selected===-1)setSelected(0);else actions[selected]?.run();}
 }}));
 const visibleAchievements=ach.items.filter(a=>filter===1?a.achieved:filter===2?!a.achieved:true);
 const shot=shots[index];
 return <section className="fh-game-details fh-preview-page" role="dialog" aria-label={LABELS[page]+': '+game.name}>
  <header><span className="fh-details-eyebrow">{store?'STEAM STORE':'GAME LIBRARY'} / {LABELS[page].toUpperCase()}</span><h1>{game.name}</h1></header>
  <div className="fh-details-body" ref={body} tabIndex={0} aria-label={LABELS[page]+' content'} data-selected={selected===-1} onFocus={()=>setSelected(-1)}>
   {busy&&<p role="status">Loading {LABELS[page].toLowerCase()}...</p>}{error&&<p role="alert">{error}</p>}
   {page==='achievements'&&!busy&&!error&&<>
    {game.shortcut?<p>Steam achievements are not available for non-Steam shortcuts.</p>:<><p>{ach.total?`${ach.unlocked} / ${ach.total} unlocked (${ach.percent}%)`:'No achievements are available from Steam for this game.'}</p>{ach.total>0&&<progress max={ach.total} value={ach.unlocked} aria-label="Achievement progress"/>}
    {!ach.items.length&&ach.total>0&&<p>Steam has progress counts but has not provided the achievement list.</p>}
    {ach.items.length>0&&!visibleAchievements.length&&<p>No achievements match this filter.</p>}
    <div className="fh-achievements">{visibleAchievements.map(a=><article key={a.id} data-unlocked={a.achieved}>{a.image?<img src={a.image} alt="" loading="lazy"/>:<span className="fh-achievement-glyph"><PreviewIcon name="Achievements"/></span>}<div><h2>{a.name}</h2><p>{a.desc}</p><small>{a.achieved?'Unlocked':'Locked'}{a.achieved&&a.time>0?' / '+new Date(a.time*1000).toLocaleDateString():''}{Number.isFinite(a.percent)?' / '+Number(a.percent).toFixed(1)+'% of players':''}</small></div></article>)}</div></>}
   </>}
   {page==='screenshots'&&!busy&&!error&&<>{shot?<><p>{promotional?'Steam Store screenshots':'Your Steam screenshots'} / {index+1} of {shots.length}</p><img className="fh-shot" src={shot.url} alt={shot.caption||game.name+' screenshot '+(index+1)} onError={e=>{e.currentTarget.hidden=true;setError('This screenshot could not be opened.');}}/><p>{shot.caption}</p>{shot.created>0&&<small>{new Date(shot.created*1000).toLocaleString()}</small>}</>:<p>{store?'Steam does not provide screenshots for this game.':'No local Steam screenshots for this game yet.'}</p>}</>}
   {page==='trailer'&&allowed&&!error&&<><div className="fh-inline-trailer"><TrailerVideo appid={game.appid} sound loop={false} quality="low" style={{width:'100%',height:'100%',objectFit:'contain'}} onReady={()=>{setReady(true);const el=video();if(el)el.controls=true;}} onEnded={()=>setPaused(true)} onNone={()=>{setError('Steam trailer playback is unavailable.');setAllowed(false);}}/></div>{!ready&&<p role="status">Preparing trailer...</p>}<p>A - Play / Pause</p></>}
   {page==='options'&&<><dl><div><dt>Type</dt><dd>{game.shortcut?'Non-Steam shortcut':'Steam game'}</dd></div><div><dt>Installation</dt><dd>{game.installed?'Installed':'Not installed'}</dd></div><div><dt>Play time</dt><dd>{fmtPlaytime(game.playtime,game.lastPlayed,true)}</dd></div><div><dt>Last played</dt><dd>{game.lastPlayed?fmtLastPlayed(game.lastPlayed):'Never'}</dd></div></dl><p>Open Steam options to manage properties, compatibility, controller configuration or installation using Steam’s controls.</p></>}
  </div>
  <footer><div className="fh-details-actions">{actions.map((item,i)=><button key={item.label} data-selected={selected===i} onPointerEnter={()=>setSelected(i)} onFocus={()=>setSelected(i)} onClick={item.run}><PreviewIcon name={item.label}/><span>{item.label}</span></button>)}</div><small>{page==='screenshots'?'Left/right: pictures / Down: actions':'Up/down: scroll / Right: actions'} / B: back to cover</small></footer>
 </section>;
});
export const PREVIEW_PAGES_CSS=`
.fh-achievements{display:grid;gap:0;margin-top:16px}.fh-achievements article{display:flex;gap:12px;padding:17px 0;border:0;border-bottom:1px solid #a7b4c433;background:transparent}.fh-achievements article[data-unlocked=true] h2{color:#a91a30}.fh-achievements article>img,.fh-achievement-glyph{width:44px;height:44px;flex:none;border:2px solid #fff;object-fit:cover;box-sizing:border-box}.fh-achievement-glyph{display:grid;place-items:center;background:#d7dfec;color:#78869e}.fh-achievements article[data-unlocked=true] .fh-achievement-glyph{background:#b8192f12;color:#a91a30}.fh-achievements article[data-unlocked=false]>img{filter:grayscale(1);opacity:.65}.fh-achievements article>div{min-width:0}.fh-achievements h2{margin:0 0 5px;font-size:17px;line-height:1.25;color:#3f4a61;text-transform:none;letter-spacing:0}.fh-achievements p{font-size:15px;line-height:1.45;margin:0 0 8px;color:#768199}.fh-achievements small{font-size:11px;line-height:1.45;color:#8a95a8}.fh-preview-page progress{width:100%;accent-color:#b8192f;height:6px;border:0;border-radius:0;background:#cbd3e1}.fh-shot{width:100%;max-height:360px;object-fit:contain;background:#263147;border:4px solid white;box-sizing:border-box;box-shadow:0 6px 16px #27334d20}.fh-inline-trailer{width:100%;aspect-ratio:16/9;background:#171c2e;margin:12px 0;position:relative;overflow:hidden;border:3px solid #fff;box-sizing:border-box;box-shadow:0 6px 16px #27334d20}
`;
