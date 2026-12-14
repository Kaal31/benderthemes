// Browser stand-ins for @decky/ui so the themes run in a normal page.
// Keyboard: arrows = D-pad, Enter = Ⓐ, Esc/Backspace = Ⓑ, X = Ⓧ, Y = Ⓨ/△, M = ≡, Q/E = L1/R1 (hold Q + arrows = theme switcher), Z/C = L2/R2.
import {createPreviewPadPoller} from "../controllerInput";
import { CSSProperties, ReactNode, forwardRef, useEffect, useLayoutEffect, useRef } from "react";
export function ProgressBarWithInfo({ nProgress, sOperationText }: any) { return <div>{sOperationText}<progress value={nProgress} max={100} /></div>; }

export enum GamepadButton {
  INVALID = 0, OK = 1, CANCEL = 2, SECONDARY = 3, OPTIONS = 4, BUMPER_LEFT = 5, BUMPER_RIGHT = 6, TRIGGER_LEFT = 7, TRIGGER_RIGHT = 8,
  DIR_UP = 9, DIR_DOWN = 10, DIR_LEFT = 11, DIR_RIGHT = 12, SELECT = 13, START = 14,
}

type Handlers = Record<string, ((e: any) => void) | undefined>;
const stack: { current: Handlers }[] = [];

function ev(button: number, repeat: boolean) {
  return { detail: { button, is_repeat: repeat }, preventDefault() {}, stopPropagation() {} };
}
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (k) => {
    const top = stack[stack.length - 1]?.current;
    if (!top) return;
    if ((k.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable="true"]') && k.key !== 'Escape') return;
    const r = k.repeat;
    const dirs: Record<string, number> = { ArrowUp: 9, ArrowDown: 10, ArrowLeft: 11, ArrowRight: 12, PageUp: 11, PageDown: 12 };
    if (dirs[k.key]) return k.preventDefault(), top.onGamepadDirection?.(ev(dirs[k.key], r));
    const key = k.key.toLowerCase();
    if (k.key === "Enter" || key === "a") return k.preventDefault(), top.onOKButton?.(ev(1, r));
    if (k.key === "Escape" || k.key === "Backspace" || key === "b") {
      const e = ev(2, r);
      top.onButtonDown?.(e);
      return;
    }
    if (key === "x") return top.onSecondaryButton?.(ev(3, r));
    if (key === "y" || key === "t") return top.onOptionsButton?.(ev(4, r));
    if (key === "m") return top.onMenuButton?.(ev(14, r));
    if (key === "q") return top.onButtonDown?.(ev(5, r));
    if (key === "e") return top.onButtonDown?.(ev(6, r));
    if (key === "z" || k.key === "[") return top.onButtonDown?.(ev(7, r));
    if (key === "c" || k.key === "]") return top.onButtonDown?.(ev(8, r));
  });
  // Match Steam's button releases, including the trigger-held theme switcher.
  window.addEventListener("keyup", (k) => {
    const top = stack[stack.length - 1]?.current;
    const key = k.key.toLowerCase();
    if (key === "q") top?.onButtonUp?.(ev(5, false));
    if (key === "e") top?.onButtonUp?.(ev(6, false));
    if (key === "z" || k.key === "[") top?.onButtonUp?.(ev(7, false));
    if (key === "c" || k.key === "]") top?.onButtonUp?.(ev(8, false));
  });
  const dispatchPreviewButton=(button:number,repeat=false,source='Preview buttons')=>{
    const top=stack[stack.length-1]?.current;if(!top)return;
    if(!repeat)window.dispatchEvent(new CustomEvent('preview-input-observed',{detail:{button,source}}));
    if((window as any).__previewEmulateSteamFocus){
      const name=[9,10,11,12].includes(button)?'vgp_ondirection':({1:'vgp_onok',3:'vgp_onsecondaryaction',4:'vgp_onoptions',14:'vgp_onmenu'} as Record<number,string>)[button]??'vgp_onbuttondown';
      document.activeElement?.dispatchEvent(new CustomEvent(name,{bubbles:true,cancelable:true,detail:{button,is_repeat:repeat,source:0}}));return;
    }
    const e=ev(button,repeat);
    if([9,10,11,12].includes(button))top.onGamepadDirection?.(e);
    else if(button===1)top.onOKButton?.(e);
    else if(button===3)top.onSecondaryButton?.(e);
    else if(button===4)top.onOptionsButton?.(e);
    else if(button===14)top.onMenuButton?.(e);
    else top.onButtonDown?.(e);
  };
  window.addEventListener('preview-controller-input',(event:Event)=>dispatchPreviewButton((event as CustomEvent<number>).detail));
  const samplePad=createPreviewPadPoller((button,repeat)=>dispatchPreviewButton(button,repeat,'Gamepad'),button=>stack[stack.length-1]?.current.onButtonUp?.(ev(button,false)));
  const pollGamepad=(now:number)=>{
    if(!document.hidden){
      try{samplePad(Array.from(navigator.getGamepads?.()??[]),now);}catch{/* Browser policy may disable the Gamepad API. Keyboard input remains available. */}
    }else samplePad([],now);
    requestAnimationFrame(pollGamepad);
  };
  // Node tests import this stub with a minimal window, without a browser frame loop.
  if(typeof requestAnimationFrame === "function") requestAnimationFrame(pollGamepad);
}

export const Focusable=forwardRef<HTMLDivElement,any>(function Focusable(props,forwardedRef) {
  const surface=useRef<HTMLDivElement|null>(null);
  useLayoutEffect(()=>{if((window as any).__previewEmulateSteamFocus&&props.navRef){
    props.navRef.current={TakeFocus:()=>{surface.current?.focus({preventScroll:true});return true;}};
    const names:Record<string,string>={vgp_ondirection:'onGamepadDirection',vgp_onok:'onOKButton',vgp_onsecondaryaction:'onSecondaryButton',vgp_onoptions:'onOptionsButton',vgp_onmenu:'onMenuButton',vgp_onbuttondown:'onButtonDown'};
    const listeners=Object.entries(names).map(([name,prop])=>{const listener=(e:Event)=>entry.current.current[prop]?.(e);surface.current?.addEventListener(name,listener);return {name,listener};});
    return()=>{listeners.forEach(({name,listener})=>surface.current?.removeEventListener(name,listener));props.navRef.current=null;};
  }},[]);
  const entry = useRef<{ current: Handlers }>({ current: props });
  entry.current.current = props; // latest handlers every render
  useEffect(() => {
    stack.push(entry.current);
    return () => {
      stack.splice(stack.indexOf(entry.current), 1);
    };
  }, []);
  const { style, children } = props;
  return <div ref={node=>{surface.current=node;if(typeof forwardedRef==='function')forwardedRef(node);else if(forwardedRef)forwardedRef.current=node;}} className={props.className} data-qam-page-active={props["data-qam-page-active"]} onKeyDown={props.onKeyDown} onFocusCapture={props.onFocusCapture} tabIndex={(window as any).__previewEmulateSteamFocus?0:undefined} style={style as CSSProperties}>{children as ReactNode}</div>;
});

const toast = (msg: string) => (window as any).__previewToast?.(msg);
export const Navigation = {
  Navigate: (p: string) => toast(`Navigate → ${p}`),
  NavigateBack: () => toast("Back"),
  NavigateToLibraryTab: () => toast("Steam Library"),
  NavigateToSteamWeb: (u: string) => toast(`Steam web → ${u}`),
  NavigateToChat: () => toast("Friends & Chat"),
  NavigateToExternalWeb: (u: string) => toast(`Browser → ${u}`),
  OpenPowerMenu: () => toast("Power menu"),
  OpenMainMenu: () => toast("Steam menu"),
  OpenQuickAccessMenu: () => {
    if (window.dispatchEvent(new Event("preview-native-qam", { cancelable: true }))) toast("Quick Access → Deck Home Themes settings");
  },
  CloseSideMenus: () => {},
};
export const showContextMenu = () => toast("Steam's game menu");
export const showModal = (el: any) => {
  const name = window.prompt(el?.props?.strTitle ?? "Name", "");
  if (name !== null) {
    // hand the typed text to the dialog's text field, as typing into it on the Deck would
    const kids = [el?.props?.children].flat();
    if (name) kids.forEach((c: any) => c?.props?.onChange?.({ target: { value: name } }));
    el?.props?.onOK?.();
  }
  return { Close() {} };
};
export const ConfirmModal = (p: any) => <div>{p.children}</div>;
export const TextField = (_p: any) => null;
export const staticClasses = { Title: "" };
export const PanelSection = (p: any) => <div>{p.children}</div>;
export const PanelSectionRow = (p: any) => <div>{p.children}</div>;
export const ButtonItem = (p: any) => <button onClick={p.onClick}>{p.children}</button>;
export const DropdownItem = () => null;
export const SliderField = () => null;
export const ToggleField = () => null;
export const findClassModule = (f: (m: any) => boolean) => {
  const m = { FooterLegend: "dhtPreviewFooterLegend" };
  return f(m) ? m : undefined;
};

// Reading Room intercepts the physical Steam menu only in the real client.
export const Router = {};
export function replacePatch(object:any,property:string,handler:(args:any[])=>any){const original=object[property];object[property]=(...args:any[])=>handler(args);return {unpatch(){object[property]=original;}};}

// Resolved Steam class maps for the QAM skin preview and lifecycle tests.
export const quickAccessMenuClasses={QuickAccessMenu:"preview-qam",Tabs:"preview-qam-tabs",Tab:"preview-qam-tab",ActiveTab:"preview-qam-active",Title:"preview-qam-native-title",HeaderContainer:"preview-qam-header",TabContentColumn:"preview-qam-scroll"};
export const quickAccessControlsClasses={PanelSectionTitle:"qam-section-title"};
export const gamepadDialogClasses={Field:"qam-row",FieldLabel:"qam-field-label",FieldDescription:"qam-description",ToggleRail:"qam-toggle-rail",ToggleSwitch:"qam-toggle-switch",On:"qam-toggle-on"};
export const gamepadSliderClasses={SliderTrack:"qam-slider-track",SliderHandle:"qam-slider-handle"};
