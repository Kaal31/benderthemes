import type {ReactNode} from 'react';

const PATHS:Record<string,ReactNode>={
 play:<path d="m9 5 11 7-11 7Z"/>,
 options:<><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></>,
 details:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></>,
 achievements:<><path d="M8 3h8v6a4 4 0 0 1-8 0ZM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v5m-4 3h8m-7-3h6"/></>,
 screenshots:<><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 4 3 4-6 4 5"/></>,
 trailer:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4Z"/></>,
 store:<><path d="m5 8 1 12h12l1-12ZM8 8V6a4 4 0 0 1 8 0v2"/></>,
 back:<path d="m10 5-7 7 7 7M3 12h18"/>,
 pause:<path d="M8 5v14M16 5v14"/>,
 audio:<><path d="M4 9h4l5-4v14l-5-4H4ZM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14"/></>,
 previous:<path d="m15 5-7 7 7 7"/>,
 next:<path d="m9 5 7 7-7 7"/>,
 retry:<><path d="M20 10a8 8 0 1 0 0 5M20 4v6h-6"/></>,
};
export function PreviewIcon({name}:{name:string}){
 const key=/Properties|options/i.test(name)?'options':/achievement|locked only/i.test(name)?'achievements':/screenshot/i.test(name)?'screenshots':/trailer/i.test(name)?'trailer':/details/i.test(name)?'details':/store/i.test(name)?'store':/back/i.test(name)?'back':/pause/i.test(name)?'pause':/mute/i.test(name)?'audio':/previous|-10 sec/i.test(name)?'previous':/next|\+10 sec/i.test(name)?'next':/retry/i.test(name)?'retry':'play';
 return <svg className="fh-action-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[key]}</svg>;
}
