import {getSettings,updateSettings,Settings} from "./settings";
import {loadedPluginNames} from "./pluginPresence";
export const pluginIntegrationEnabled=(id:string,s:Settings=getSettings())=>s.pluginIntegrations?.[id]!==false;
export const setPluginIntegration=(id:string,value:boolean)=>updateSettings(s=>({pluginIntegrations:{...s.pluginIntegrations,[id]:value}}));
export const OPTIONAL_PLUGIN_INTEGRATIONS=[
 {id:"guided",name:"Guided",match:/^(Guided|Guided ?360)$/i,description:"Sync the current theme’s appearance with Guided."},
 {id:"themedeck",name:"ThemeDeck",match:/^ThemeDeck$/i,description:"Play its assigned music for focused games."},
 {id:"protondb",name:"ProtonDB Badges",match:/^(ProtonDB Badges|protondb-decky)$/i,description:"Show ProtonDB badges in the current theme."},
 {id:"audio-loader",name:"AudioLoader",match:/^(Audio Loader|AudioLoader)$/i,description:"Hand off menu audio while ThemeHub owns playback."},
 {id:"css-loader",name:"CSS Loader",match:/^(CSS Loader|CSSLoader)$/i,description:"Give CSS Loader keyboard themes priority."},
 {id:"steamgriddb",name:"SteamGridDB",match:/^steamgriddb$/i,description:"Offer its native artwork tools from game options."},
 {id:"hltb",name:"HowLongToBeat",match:/^(HLTB for Deck|HowLongToBeat|How Long to Beat)$/i,description:"Offer its native completion-time panel from game options."},
 {id:"achievement-customizer",name:"Achievement Customizer",match:/^Achievement[ _-]Customizer$/i,description:"Let this plugin own achievement notifications."},
 {id:"finally",name:"Finally Achievement Plugin",match:/finally.*achievement/i,description:"Let this plugin own achievement notifications."},
 {id:"deckscapes",name:"DeckScapes",match:/^DeckScapes$/i,description:"Show its weather effects over themed home; avoid duplicate Santa snowfall."},
 {id:"continue",name:"Continue?",match:/^Continue\??$/i,description:"Use its cached per-game backgrounds directly in supported game backdrops. Explicit ThemeHub assignments take priority."},
] as const;
export function detectedPluginIntegrations(names=loadedPluginNames()) {
 return OPTIONAL_PLUGIN_INTEGRATIONS.filter(p=>names.some(n=>p.match.test(n)));
}
