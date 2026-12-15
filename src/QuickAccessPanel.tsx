import { localizeLabel, t } from "./i18n";
import {useLoadedPluginNames} from "./pluginPresence";
import {ButtonItem,DropdownItem,Focusable,PanelSection,PanelSectionRow,SliderField,TextField,ToggleField,Navigation} from "@decky/ui";
import {callable} from "@decky/api";
import {ReactNode,useEffect,useLayoutEffect,useRef,useState} from "react";
import type {MenuItem} from "./common";
import {resourceSettingsItems,supportedPluginItems,globalAudioItems,globalSettingsItems,refreshThemeLists,themeSettingsItems} from "./themeSettingsMenu";
import {applyPreset,currentLook,presetAvailable,PRESET_GROUPS,refreshPresets,usePresets} from "./presets";
import {THEMES,onSettingsChange,sharedSettingsKey,updateSettings,useSettings} from "./settings";
import {openMarketplace} from "./marketplaceState";
import {showNativeSteamHome,showThemedHomeAgain} from "./Home";
import {retryHome,useHomeFailure} from "./compatibility";
import {refreshPacks} from "./steam";
import {downloadLine,useDownloads} from "./downloads";
import {openSteam} from "./library";
import {themeDownloadProgress,type PackProgress} from "./themePacks";
import {useAvatarRendererMode} from './x360AvatarSettings';

const communityProgress=callable<[],PackProgress>("community_progress");
type Page="theme"|"global"|"audio"|"downloads"|"troubleshooting"|"plugins";
type Level={title:string;items:()=>MenuItem[];selected?:number;scroll?:number};
const TITLES:Record<Page,string>={theme:"Settings",global:"Global settings",audio:"Audio · all themes",downloads:"Downloads",troubleshooting:"Troubleshooting",plugins:"Supported plugins"};

/** Render the same live definitions used by every themed settings menu. */
function SettingRow({item,activate}:{item:MenuItem;activate:()=>void}) {
  const c=item.control,label=localizeLabel(item.value!==undefined?item.label.split(":")[0]:item.label);
  const description=[item.scope,item.description].filter((text):text is string=>!!text).map(localizeLabel).join(" · ");
  if(c?.kind==="slider")return <SliderField label={label} description={description} min={c.min} max={c.max} step={c.step} value={c.get()} showValue disabled={item.disabled} onChange={c.set}/>;
  if(c?.kind==="text")return <TextSetting label={label} value={c.get()} set={c.set}/>;
  if(item.checked!==undefined&&item.keepOpen&&!item.sub)return <ToggleField label={label} description={description} checked={item.checked} disabled={item.disabled} onChange={()=>item.action?.()}/>;
  return <ButtonItem layout="below" disabled={item.disabled} description={description||undefined} onClick={activate}>{label}{item.value!==undefined?` · ${localizeLabel(String(item.value))}`:""}{item.sub?" ›":item.checked===true?" ✓":""}</ButtonItem>;
}
function TextSetting({label,value,set}:{label:string;value:string;set:(v:string)=>void}){
  const [draft,setDraft]=useState(value);
  useEffect(()=>setDraft(value),[value]);
  return <><TextField label={label} value={draft} onChange={(e:any)=>setDraft(e.target.value)} onBlur={()=>set(draft)}/><ButtonItem layout="below" onClick={()=>set(draft)}>{t("qamSaveCurrentField",{field:label.toLocaleLowerCase()})}</ButtonItem></>;
}
function DownloadStatus(){
  const steam=useDownloads();
  const [packs,setPacks]=useState<PackProgress[]>([]),[error,setError]=useState("");
  useEffect(()=>{let live=true;let timer:ReturnType<typeof setTimeout>;
    const poll=async()=>{const results=await Promise.allSettled([themeDownloadProgress(),communityProgress()]);if(!live)return;
      setPacks(results.flatMap(r=>r.status==="fulfilled"&&r.value?[r.value]:[]));
      setError(results.some(r=>r.status==="rejected")?localizeLabel("Theme download status is unavailable. Open ThemeHub to check your download."):"");
      timer=setTimeout(()=>void poll(),1500);};void poll();return()=>{live=false;clearTimeout(timer);};},[]);
  const active=packs.filter(p=>p.busy),messages=packs.filter(p=>!p.busy&&p.message);const games=steam.items.filter(d=>!d.completed);
  return <>
    {!active.length&&!games.length&&!error&&<PanelSectionRow><div role="status" style={{padding:14}}>{localizeLabel("No active downloads")}</div></PanelSectionRow>}
    {active.map((p,i)=><PanelSectionRow key={i}><div role="status" style={{padding:14}}><strong>{p.id||localizeLabel("Theme download")}</strong><p>{p.message}</p>{p.percent>=0&&<progress aria-label={localizeLabel("Theme download progress")} max={100} value={p.percent}/>}</div></PanelSectionRow>)}
    {messages.map((p,i)=><PanelSectionRow key={'message'+i}><div role="status" style={{padding:14}}>{p.message}</div></PanelSectionRow>)}
    {error&&<PanelSectionRow><div role="status" style={{padding:14}}>{error}</div></PanelSectionRow>}
    {games.map(d=><PanelSectionRow key={d.appid}><ButtonItem layout="below" onClick={()=>openSteam("downloads")}>{`Steam · ${d.appid}: ${downloadLine(d)}`}</ButtonItem></PanelSectionRow>)}
    <PanelSectionRow><ButtonItem layout="below" onClick={()=>{openMarketplace();Navigation.Navigate("/deck-home-themes");Navigation.CloseSideMenus();}}>{localizeLabel("Manage ThemeHub downloads")}</ButtonItem></PanelSectionRow>
    <PanelSectionRow><ButtonItem layout="below" onClick={()=>openSteam("downloads")}>{localizeLabel("Steam downloads")}</ButtonItem></PanelSectionRow>
  </>;
}

export function QuickAccessPanel({diagnostics,importTheme,updates}:{diagnostics:ReactNode;importTheme:ReactNode;updates:(advanced:boolean)=>ReactNode}){
  useAvatarRendererMode();
  useLoadedPluginNames();
  const s=useSettings(),failure=useHomeFailure(),presets=usePresets();
  const [page,setPage]=useState<Page|null>(null),[levels,setLevels]=useState<Level[]>([]),[,rerender]=useState(0),[notice,setNotice]=useState("");
  const root=useRef<HTMLDivElement>(null),returnFocus=useRef<string|null>(null),pageScroll=useRef<Record<string,number>>({});
  const activeLook=currentLook(s);
  const looks:{label:string;options:{data:string;label:string}[]}[]=PRESET_GROUPS.map(company=>({label:company,options:presets.filter(p=>p.company===company&&p.origin==="default"&&(presetAvailable(p)||p.look===activeLook)).map(p=>({data:p.look,label:p.label}))})).filter(g=>g.options.length);
  if(!looks.some(group=>group.options.some(option=>option.data===activeLook)))looks.unshift({label:localizeLabel("Current theme"),options:[{data:activeLook,label:THEMES.find(theme=>theme.id===s.theme)?.name??s.activeTheme??s.theme}]});
  const refresh=async()=>{setNotice(localizeLabel("Rescanning…"));try{await Promise.all([refreshPacks(),refreshPresets()]);refreshThemeLists();setNotice(localizeLabel("Packs and theme files refreshed."));}catch(e){setNotice(t("qamRescanError",{error:String(e)}));}};
  useEffect(()=>{refreshThemeLists();void refreshPresets();return onSettingsChange(()=>rerender(v=>v+1));},[]);
  const setRootPage=(next:Page)=>{
    returnFocus.current=next;
    const items=next==="theme"?themeSettingsItems:next==="global"?globalSettingsItems:next==="audio"?globalAudioItems:next==="plugins"?supportedPluginItems:next==="downloads"?resourceSettingsItems:()=>[];
    setLevels([{title:localizeLabel(TITLES[next]),items}]);setPage(next);
  };
  const settingsTarget=sharedSettingsKey(s),previousTarget=useRef(settingsTarget);
  useLayoutEffect(()=>{
    if(previousTarget.current===settingsTarget)return;
    previousTarget.current=settingsTarget;
    // Nested rows can capture a layout or imported file. Rebuild before they can edit the old target.
    if(page==="theme"||page==="global"||page==="audio"){returnFocus.current="setting-0";setPage(null);setLevels([]);}
  },[settingsTarget,page]);
  const scrollHost=()=>{
    const panel=root.current;
    for(let node=panel?.parentElement;node;node=node.parentElement){
      const overflow=node.ownerDocument.defaultView?.getComputedStyle(node).overflowY;
      if(overflow==="auto"||overflow==="scroll")return node;
    }
    return panel?.ownerDocument.scrollingElement;
  };
  const remember=()=>{const level=levels[levels.length-1];if(level)level.scroll=scrollHost()?.scrollTop??0;};
  const back=()=>{remember();if(levels.length>1)setLevels(v=>v.slice(0,-1));else{setPage(null);setLevels([]);}};
  useLayoutEffect(()=>{
    const host=root.current;if(!host)return;
    const focusKey=page?String(levels[levels.length-1]?.selected??0):returnFocus.current;
    const wrapper=host.querySelector<HTMLElement>(page?`[data-qam-setting="${focusKey}"]`:`[data-qam-page="${focusKey}"]`);
    const firstEnabled=(container:Element|null|undefined)=>Array.from(container?.querySelectorAll<HTMLElement>('button,input,[tabindex="0"],[role="button"]')??[]).find(element=>!element.matches(':disabled')&&!element.closest('[aria-disabled="true"]'));
    const target=firstEnabled(wrapper)??(page?Array.from(host.querySelectorAll('[data-qam-setting]')).map(firstEnabled).find(Boolean):undefined);
    target?.focus({preventScroll:true});
    const scroll=scrollHost();
    if(scroll)scroll.scrollTop=page?levels[levels.length-1]?.scroll??0:pageScroll.current.root??0;
  },[page,levels.length]);
  const open=(next:Page)=>{pageScroll.current.root=scrollHost()?.scrollTop??0;setRootPage(next);};
  const openSetting=(item:MenuItem,index:number)=>{
    if(item.disabled)return;
    if(!item.sub){item.action?.();return;}
    pageScroll.current.root=scrollHost()?.scrollTop??0;
    returnFocus.current="setting-"+index;
    setLevels([{title:localizeLabel(item.label.split(":")[0]),items:item.sub}]);setPage("theme");
  };
  const activate=(item:MenuItem,index:number)=>{
    if(item.disabled)return;remember();const level=levels[levels.length-1];if(level)level.selected=index;
    if(item.sub){setLevels(v=>[...v,{title:localizeLabel(item.label.split(":")[0]),items:item.sub!}]);return;}
    item.action?.();if(item.afterAction==="back"||(item.checked!==undefined&&!item.keepOpen))back();
    else if(item.afterAction==="close"){setPage(null);setLevels([]);Navigation.CloseSideMenus();}
    else rerender(v=>v+1);
  };
  const level=levels[levels.length-1],items=level?.items()??[];
  return <Focusable ref={root} className="dht-qam-panel" data-qam-page-active={page??"home"} style={{minWidth:0,paddingBottom:"max(16px, env(safe-area-inset-bottom))"}} onKeyDown={e=>{if(page&&e.key==="Escape"&&!((e.target as HTMLElement).closest('input,textarea,select'))){e.preventDefault();e.stopPropagation();back();}}} onCancel={e=>{if(page){e.preventDefault();e.stopPropagation();back();}}}>
    {page?<>
      <div className="dht-qam-heading" style={{background:"#0e141b",padding:12,borderBottom:"1px solid #ffffff30"}}>
        <div style={{fontSize:12,opacity:.7,marginBottom:6}}>{[localizeLabel("Quick Access"),...(page==="theme"?[localizeLabel("Settings")]:[]),...levels.slice(0,-1).map(l=>l.title)].join(" › ")}</div>
        <ButtonItem layout="below" onClick={back}>← {t("back")}</ButtonItem>
      </div>
      <PanelSection title={level?.title}>
        {items.map((item,index)=><PanelSectionRow key={index}><div data-qam-setting={index} style={item.sectionBreak?{marginTop:18,paddingTop:10,borderTop:"1px solid currentColor"}:undefined} onFocusCapture={()=>{if(level)level.selected=index;}}><SettingRow item={item} activate={()=>activate(item,index)}/></div></PanelSectionRow>)}
        {page==="downloads"&&levels.length===1&&<DownloadStatus/>}
        {page==="troubleshooting"&&levels.length===1&&<>
          <PanelSectionRow><ButtonItem layout="below" onClick={()=>void refresh()}>{localizeLabel("Rescan packs and theme files")}</ButtonItem></PanelSectionRow>
          {notice&&<PanelSectionRow><div role="status" style={{padding:14}}>{notice}</div></PanelSectionRow>}
          <PanelSectionRow><ButtonItem layout="below" onClick={retryHome}>{localizeLabel("Retry themed home")}</ButtonItem></PanelSectionRow>
          <PanelSectionRow><ButtonItem layout="below" onClick={showNativeSteamHome}>{localizeLabel("Go to Steam Home")}</ButtonItem></PanelSectionRow>
          <PanelSectionRow><ButtonItem layout="below" onClick={()=>{showThemedHomeAgain();Navigation.CloseSideMenus();Navigation.Navigate("/deck-home-themes");}}>{localizeLabel("Open themed home")}</ButtonItem></PanelSectionRow>
          {importTheme}{diagnostics}
        </>}
      </PanelSection>
    </>:<><PanelSection>
      <PanelSectionRow><ToggleField label={localizeLabel("Themed home screen")} checked={s.enabled} onChange={v=>updateSettings({enabled:v})}/></PanelSectionRow>
      <PanelSectionRow><ToggleField label={t("steamHomeBackgroundToggle")} checked={s.steamHomeWallpaperEnabled} onChange={steamHomeWallpaperEnabled=>updateSettings({steamHomeWallpaperEnabled})}/></PanelSectionRow>
      <PanelSectionRow><ToggleField label={localizeLabel("Themed Quick Access")} checked={s.quickAccessSkin!==false} onChange={v=>updateSettings({quickAccessSkin:v})}/></PanelSectionRow>
      <PanelSectionRow><ToggleField label={localizeLabel("Themed store")} checked={s.themedStore!==false} onChange={themedStore=>updateSettings({themedStore})}/></PanelSectionRow>
      <PanelSectionRow><ToggleField label={localizeLabel("Disable screensavers for all themes")} checked={s.screensaversDisabled===true} onChange={screensaversDisabled=>updateSettings({screensaversDisabled})}/></PanelSectionRow>
    </PanelSection><div data-qam-updates="">{updates(s.advancedSettings===true)}</div><PanelSection>
      <PanelSectionRow><ButtonItem layout="below" onClick={()=>{openMarketplace();Navigation.Navigate("/deck-home-themes");Navigation.CloseSideMenus();}}>{localizeLabel("Open ThemeHub")}</ButtonItem></PanelSectionRow>
      <PanelSectionRow><DropdownItem label={t("settingsTheme")} rgOptions={looks} selectedOption={activeLook} onChange={o=>{const preset=presets.find(p=>p.id===o.data);if(preset)applyPreset(preset);}}/></PanelSectionRow>
    </PanelSection><PanelSection title={localizeLabel("Settings")}>
      {themeSettingsItems().map((item,index)=><PanelSectionRow key={index}><div data-qam-page={"setting-"+index} style={item.sectionBreak?{marginTop:18,paddingTop:10,borderTop:"1px solid currentColor"}:undefined}><SettingRow item={item} activate={()=>openSetting(item,index)}/></div></PanelSectionRow>)}
    </PanelSection><PanelSection>
      <PanelSectionRow><ToggleField label={localizeLabel("Advanced settings")} description={localizeLabel("Show supported plugins, downloads, release channel and troubleshooting.")} checked={s.advancedSettings===true} onChange={advancedSettings=>updateSettings({advancedSettings})}/></PanelSectionRow>
      {s.advancedSettings&&([...(supportedPluginItems().length?["plugins"]:[]),"downloads","troubleshooting"] as Page[]).map(next=><PanelSectionRow key={next}><div data-qam-page={next}><ButtonItem layout="below" onClick={()=>open(next)}>{localizeLabel(TITLES[next])} ›</ButtonItem></div></PanelSectionRow>)}
      {failure&&<PanelSectionRow><div role="status" style={{padding:14,color:"#ffb4a7"}}>{failure}</div></PanelSectionRow>}
    </PanelSection></>}
  </Focusable>;
}
