// The themes that come with the plugin, written in the same format as community
// themes. Their artwork comes from the Hub's resource packs, so their slots are
// empty: an empty slot means "the layout's own default".
// Ids match the preset ids the plugin used before the engine, so nothing a user
// had selected changes.
import type { ThemeManifest } from "./manifest";

const t = (id: string, name: string, company: ThemeManifest["company"], layout: ThemeManifest["layout"], layoutOptions?: ThemeManifest["layoutOptions"]): ThemeManifest => ({
  schema: 1,
  id,
  name,
  author: "ThemeHub",
  company,
  layout,
  ...(layoutOptions ? { layoutOptions } : {}),
});

export const BUILTIN_THEMES: ThemeManifest[] = [
  t("ios6", "iOS 6 Classic", "Community", "ios6"),
  t("gameamp", "GameAmp", "Authored themes", "gameamp"),
  t("old-beta-big-picture", "Old Beta Big Picture", "Authored themes", "old-beta-big-picture"),
  t("old-big-picture", "Old Big Picture", "Authored themes", "old-big-picture"),

  t("retrovision", "Retrovision", "Authored themes", "retrovision"),
  t("paper-home", "Paper Home", "Authored themes", "paper-home"),
  t("feisar-home", "Feisar Home", "Authored themes", "feisar-home"),
  t("reading","Reading Room","Authored themes","reading"),
  t("onyx", "Onyx Wheel", "Authored themes", "onyx"),
  t("silver", "Silver Wheel", "Authored themes", "silver"),
  t("wii", "Wii", "Nintendo", "wii"),
  t("wiiu", "Wii U", "Nintendo", "wiiu"),
  t("switch", "Switch", "Nintendo", "switch"),
  t("n3ds", "Nintendo 3DS", "Nintendo", "n3ds"),
  t("vita", "PS Vita · Default", "Sony", "vita", { vitaLook: "" }),
  t("vita-look:sakura", "PS Vita · Sakura", "Sony", "vita", { vitaLook: "sakura" }),
  t("ps1", "PS1", "Sony", "ps1"),
  t("ps2", "PS2", "Sony", "ps2"),
  t("ps3", "PS3 · Original wave", "Sony", "ps3"),
  t("psp", "PSP", "Sony", "psp"),
  t("ps4", "PS4", "Sony", "ps4"),
  t("ps5", "PS5", "Sony", "ps5"),
  t("xbox", "Xbox", "Microsoft", "xbox"),
  t("x360:blades", "Xbox 360 · Blades (2005)", "Microsoft", "x360", { x360Style: "blades" }),
  t("x360:nxe", "Xbox 360 · NXE (2008)", "Microsoft", "x360", { x360Style: "nxe" }),
  t("x360:kinect", "Xbox 360 · Kinect (2010)", "Microsoft", "x360", { x360Style: "kinect" }),
  t("x360:metro", "Xbox 360 · Metro (2011)", "Microsoft", "x360", { x360Style: "metro" }),
  t("aero", "Aero", "Authored themes", "aero"),
  t("aero2", "Aero v.2", "Authored themes", "aero2"),
  t("dial", "Alien Dial", "Authored themes", "dial"),
  t("castle", "Floating Castle", "Authored themes", "castle"),
  t("republic", "Galactic Republic", "Authored themes", "republic"),
  t("nazarick", "Nazarick", "Authored themes", "nazarick"),
  t("pain", "Six Paths", "Authored themes", "pain"),
  t("minecraft", "Block Worlds", "Authored themes", "minecraft"),
  t("iisu", "iiSU style", "Authored themes", "iisu"),
];
