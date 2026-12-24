import {useId} from "react";

/** Authored channel illustrations, kept independent of the optional console pack. */
export function WiiServiceChannel({place}:{place:string}) {
 const id=useId().replace(/:/g,'');
 return <div className="wii-channel-art" style={{position:'absolute',inset:0,overflow:'hidden',background:'#f5f7f8'}}>
  <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" style={{display:'block',width:'100%',height:'100%'}} aria-hidden="true">
   <defs>
    <linearGradient id={id+'paper'} x2="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#e7edf0"/></linearGradient>
    <linearGradient id={id+'blue'} x2=".3" y2="1"><stop stopColor="#7dd9f1"/><stop offset=".5" stopColor="#34b0d8"/><stop offset="1" stopColor="#2384b6"/></linearGradient>
    <radialGradient id={id+'globe'} cx=".34" cy=".24" r=".8"><stop stopColor="#e3faff"/><stop offset=".38" stopColor="#79d0ee"/><stop offset="1" stopColor="#258ec4"/></radialGradient>
   </defs>
   <rect width="320" height="180" fill={'url(#'+id+'paper)'}/>
   {place==='friends'?<>
    {[{x:110,y:58,s:.78,skin:'#e7b992',hair:'#675144',shirt:'#adc6ce'},{x:210,y:58,s:.78,skin:'#dfb393',hair:'#54453e',shirt:'#b9c6d6'},{x:160,y:49,s:1,skin:'#efc9a6',hair:'#65564b',shirt:'#8fb4c5'}].map((p,i)=><g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
     <path d="M-25 66Q-26 37 0 35Q26 37 25 66Z" fill={p.shirt}/>
     <ellipse rx="20" ry="26" fill={p.skin}/><path d="M-20-3Q-26-29 0-29Q25-26 20 0L12-13Q1-6-11-17L-17 1Z" fill={p.hair}/>
     <ellipse cx="-7" cy="2" rx="1.7" ry="2.2" fill="#484444"/><ellipse cx="7" cy="2" rx="1.7" ry="2.2" fill="#484444"/>
     <path d="M-5 15Q0 18 5 15" fill="none" stroke="#a47b66" strokeWidth="1.5" strokeLinecap="round"/>
    </g>)}
    <text x="160" y="153" textAnchor="middle" fill="#7f8b91" fontFamily="Arial,sans-serif" fontSize="27" letterSpacing="1">Friends</text>
   </>:place==='store'?<>
    <path d="M124 55V42Q124 14 160 14Q196 14 196 42V55" fill="none" stroke="#53b9d8" strokeWidth="9"/>
    <path d="M108 48H212L221 119Q221 126 212 126H108Q99 126 99 119Z" fill={'url(#'+id+'blue)'} stroke="#4ca7c6" strokeWidth="1.5"/>
    <path d="M109 49H211L209 57H111Z" fill="#b1ecf8" opacity=".6"/>
    <path d="M129 78L134 104L144 83L154 104L159 78M174 86V104M188 86V104" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="174" cy="77" r="2.8" fill="#fff"/><circle cx="188" cy="77" r="2.8" fill="#fff"/>
    <text x="160" y="157" textAnchor="middle" fill="#6399ac" fontFamily="Arial,sans-serif" fontSize="24">Shop Channel</text>
   </>:place==='browser'?<>
    <circle cx="160" cy="70" r="51" fill={'url(#'+id+'globe)'} stroke="#79bbd7" strokeWidth="1.7"/>
    <g fill="none" stroke="#e6faff" strokeWidth="2.2" opacity=".9"><ellipse cx="160" cy="70" rx="23" ry="50"/><ellipse cx="160" cy="70" rx="43" ry="50"/><path d="M111 70H209M118 45Q160 57 202 45M118 95Q160 83 202 95M160 20V120"/></g>
    <ellipse cx="144" cy="44" rx="18" ry="10" fill="#fff" opacity=".25" transform="rotate(-30 144 44)"/>
    <text x="160" y="157" textAnchor="middle" fill="#6399ac" fontFamily="Arial,sans-serif" fontSize="24">Internet Channel</text>
   </>:<>
    <circle cx="160" cy="70" r="48" fill={'url(#'+id+'paper)'} stroke="#aabac3" strokeWidth="2"/><circle cx="160" cy="70" r="10" fill="#ced9df" stroke="#91a5b1" strokeWidth="2"/>
    <text x="160" y="157" textAnchor="middle" fill="#7f8b91" fontFamily="Arial,sans-serif" fontSize="24">Game Library</text>
   </>}
  </svg>
 </div>;
}
