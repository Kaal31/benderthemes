import {startPluginIntegrations} from "./pluginIntegrations";
import {startLaunchPortal} from './launchPortal';
import { startGuidedSync } from "./guidedSync";
import {startGameSessionReturn,onThemeGameExit} from './gameSessionReturn';
import {chooseRandomTheme} from './randomTheme';
import {getSettings} from './settings';
import { startThemeScreensavers } from "./themeScreensavers";
import { startAchievementPopups } from "./achievementPopups";
import {stopSilverPad} from "./themes/silverPad";
import { ButtonItem, Navigation, PanelSection, PanelSectionRow } from "@decky/ui";
import { definePlugin, openFilePicker, routerHook } from "@decky/api";
import { importThemeZip, onThemesChanged, userThemes } from "./engine/registry";
import { useEffect, useState } from "react";
import { HomeSwitch, SafeBoundary, showThemedHomeAgain, ThemedHome } from "./Home";
import { loadLibrary } from "./library";
import { useDiag, logInfo, reportError } from "./diag";
import { Updates } from "./Updates";
const PLUGIN_VERSION = "__DHT_VERSION__";
import { restoreFooter } from "./steam";
import { openMarketplace } from "./marketplaceState";
import { initSettings, useSettings } from "./settings";
import { refreshPacks, restoreHeader, soundDiag } from "./steam";
import { getUiDocument } from "./cssvars";
import { useOtherPlugins } from "./otherPlugins";
import { startKeyboardSkins } from "./keyboardSkins";
import { startExperimentalDiagnostics } from "./experimentalDiagnostics";
import { applyPreset, getPresets, refreshPresets } from "./presets";
import {startQuickAccessSkins} from "./quickAccessSkins";
import { QuickAccessPanel } from "./QuickAccessPanel";

const ROUTE = "/deck-home-themes";
const HOME_ROUTE = "/library/home";

const HomeIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="7" cy="8" r="4" />
    <circle cx="16.5" cy="7" r="3" opacity=".75" />
    <circle cx="13" cy="16" r="5" opacity=".9" />
  </svg>
);

/** Community themes (docs/THEME-FORMAT.md): pick a theme .zip; the plugin checks it and copies it into its themes folder. */
function AddThemeRow() {
  const [msg, setMsg] = useState("");
  const [, setRev] = useState(0);
  useEffect(() => onThemesChanged(() => setRev((r) => r + 1)), []); // refused zips change after a Rescan
  const add = async () => {
    try {
      const picked = await openFilePicker(0 as any /* FileSelectionType.FILE */, "/home/deck/Downloads", true, true, undefined, ["zip"]);
      if (!picked?.realpath) return;
      setMsg("Checking…");
      const r = await importThemeZip(picked.realpath);
      if (r.ok) {
        await refreshPresets();
        const p = getPresets().find((x) => x.id === r.id);
        if (p) applyPreset(p);
        setMsg(`Added ${r.name || r.id}`);
      } else setMsg(`Not added: ${r.error ?? "unknown reason"}`);
    } catch {
      setMsg("");
    }
  };
  const refused = userThemes.errors;
  return (
    <PanelSectionRow>
      <ButtonItem layout="below" description={msg || `A community theme as a .zip (theme.json inside). Or copy a theme folder / .zip into ${userThemes.dir || "the plugin's themes folder"} and Rescan.${refused.length ? ` Refused: ${refused.map((e) => `${e.file} (${e.error})`).join("; ")}` : ""}`} onClick={() => void add()}>
        Add a theme from a file
      </ButtonItem>
    </PanelSectionRow>
  );
}

function Panel() {
  return <QuickAccessPanel diagnostics={<Diagnostics />} importTheme={<AddThemeRow />} updates={advanced=><Updates advanced={advanced} showCommunityUpdates={false} onManageThemes={() => { openMarketplace(); Navigation.Navigate(ROUTE); Navigation.CloseSideMenus(); }} />} />;
}

function Diagnostics() {
  const d = useDiag();
  const lib = loadLibrary(useSettings().source, "recent", 9999);
  const others = useOtherPlugins();
  const row = (k: string, v: string, bad?: boolean) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "2px 0" }}>
      <span style={{ color: "#8b929a" }}>{k}</span>
      <span style={{ color: bad ? "#ff8a80" : "#dcdedf", textAlign: "right", wordBreak: "break-word" }}>{v}</span>
    </div>
  );
  return (
    <PanelSection title="Diagnostics">
      <PanelSectionRow><div style={{fontSize:12}}>Experimental diagnostics run automatically for thirty minutes after plugin load. Keyboard, input lifecycle and idle overlay events share the Decky log at ~/homebrew/logs/DeckHomeThemes. Messages and typed text are excluded.</div></PanelSectionRow>
      <PanelSectionRow>
        <div>
          {row("Version", PLUGIN_VERSION)}
          {row("Settings (backend)", d.settingsBackend, d.settingsBackend !== "ok")}
          {row("Steam home patched", d.homePatchRenders ? `yes (${d.homePatchRenders}×)` : "not yet — open Steam's Home", !d.homePatchRenders)}
          {row("Themed home shown", d.themedMounts ? `${d.themedMounts}×` : "not yet", !d.themedMounts)}
          {row("Sound", soundDiag(useSettings().theme))}
          {row("Library", `${lib.games.length} games · ${lib.apps.length} apps · ${lib.collections.length} collections`, !lib.games.length)}
          {others.homes.length > 0 && row("Also replacing Home", `${others.homes.join(", ")}: only one home can show. Turn off its home option or this plugin.`, true)}
          {others.music.length > 0 && row("Other music", `${others.music.join(", ")} paused while theme music plays`)}
          {others.support.map(p => <div key={p.name}>{row(p.name, `${p.mode}: ${p.detail}`, p.mode === "conflict")}</div>)}
          {row("Last error", d.lastError || "none", !!d.lastError)}
        </div>
      </PanelSectionRow>
    </PanelSection>
  );
}


export default definePlugin(() => {
  logInfo(`frontend loaded v${PLUGIN_VERSION}`);
  const settingsReady=initSettings();
  let disposed=false;
  const stopQuickAccessSkins=startQuickAccessSkins();
  const stopPluginIntegrations=startPluginIntegrations();
  const stopLaunchPortal=startLaunchPortal();
  const stopGameReturn=startGameSessionReturn(showThemedHomeAgain);
  const stopRandomExit=onThemeGameExit(()=>{void chooseRandomTheme(()=>!disposed).catch(error=>reportError('random theme',error))});
  void Promise.resolve(settingsReady).then(()=>{if(!disposed&&getSettings().randomThemeOnStartup)return chooseRandomTheme(()=>!disposed);return undefined;}).catch(error=>reportError('startup theme',error));
  const stopScreensavers = startThemeScreensavers();
  const stopDiagnostics = startExperimentalDiagnostics();
  const stopAchievementPopups = startAchievementPopups();
  const stopGuidedSync = startGuidedSync();
  refreshPacks();
  refreshPresets();
  let stopKeyboardSkins: (() => void) | null = null;
  try {
    stopKeyboardSkins = startKeyboardSkins();
  } catch (e) {
    reportError("keyboard skin", e);
  }
  routerHook.addRoute(
    ROUTE,
    () => (
      <SafeBoundary where="page" fallback={<div style={{ padding: 48, color: "#ccc" }}>ThemeHub: something went wrong. See Quick Access → Troubleshooting → Diagnostics.</div>}>
        <ThemedHome standalone />
      </SafeBoundary>
    ),
    { exact: true },
  );
  let patch: any = null;
  try {
    patch = routerHook.addPatch(HOME_ROUTE, (props: any) => {
      try {
        const original = props.children;
        if (original != null && original?.type !== HomeSwitch) props.children = <HomeSwitch original={original} />;
      } catch (e) {
        reportError("home patch", e);
      }
      return props;
    });
  } catch (e) {
    reportError("addPatch", e);
  }
  return {
    name: "ThemeHub",
    titleView: <div data-dht-qam-title="">ThemeHub</div>,
    content: (
      <SafeBoundary fallback={<div style={{ padding: 16, color: "#ccc" }}>Settings failed to load.</div>}>
        <Panel />
      </SafeBoundary>
    ),
    icon: <HomeIcon />,
    onDismount() {
      stopPluginIntegrations();
      stopQuickAccessSkins();
      disposed=true;stopGameReturn();stopRandomExit();stopLaunchPortal();
      stopScreensavers();
      stopDiagnostics();
      stopAchievementPopups();
      stopGuidedSync();
      stopSilverPad();
      routerHook.removeRoute(ROUTE);
      if (patch) routerHook.removePatch(HOME_ROUTE, patch);
      stopKeyboardSkins?.();
      try {
        restoreHeader(getUiDocument() ?? document);
        restoreFooter(getUiDocument() ?? document);
      } catch {
        /* ignore */
      }
    },
  };
});
