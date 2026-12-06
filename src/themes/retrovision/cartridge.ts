import { callable } from "@decky/api";
import { artworkCandidates } from "../../artworkCandidates";
import type { Game } from "../../library";

export const CARTRIDGE_PLUGIN = /^(Cartridge|Steam Deck Cartridge)$/i;

type Drive = { uuid: string; mount_id?: string; label?: string };
type State = { current_account?: string | number; cards?: Drive[] };
type CardGame = { name: string; system?: string; rom?: string; rel?: string; existing_appid?: number; art?: Record<string, string>; removed?: boolean };
type Results = { games?: CardGame[] };
type CardImage = { b64?: string; ext?: string };

export type CartridgeDisplay = { id: string; title: string; covers: string[] };
type Reader = (method: "get_state" | "make_preview" | "foreign_games" | "new_games" | "card_art", ...args: string[]) => Promise<unknown>;
const readShortcutCover = callable<[number, number, "portrait" | "landscape"], string>("read_steam_shortcut_cover");

function deckyReader(method: Parameters<Reader>[0], ...args: string[]): Promise<unknown> {
  const backend = (window as any).DeckyBackend ?? (window.opener as any)?.DeckyBackend;
  // Use Decky's RPC directly. Connecting a second frontend as Cartridge would replace its event listeners.
  return backend?.call("loader/call_plugin_method", "Cartridge", method, ...args) ?? Promise.reject(new Error("Decky RPC unavailable"));
}

function candidates(result: unknown) {
  const games = (result as Results | null)?.games;
  return Array.isArray(games) ? games.filter(g => g && typeof g.name === "string" && g.name.trim() && !g.removed) : [];
}

function cardArtwork(image: unknown): string {
  const { b64, ext } = (image as CardImage | null) ?? {};
  if (typeof b64 !== "string" || b64.length > 12 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return "";
  if (ext === "jpg" || ext === "jpeg") return `data:image/jpeg;base64,${b64}`;
  return ext === "png" || ext === "webp" ? `data:image/${ext};base64,${b64}` : "";
}

export function watchCartridges(
  library: () => Iterable<Game>,
  publish: (cartridge: CartridgeDisplay | null) => void,
  read: Reader = deckyReader,
): () => void {
  let stopped = false, timer: ReturnType<typeof setTimeout>;
  let currentDrive = "", known = new Set<string>(), last = "", nextLookup = 0;
  const send = (value: CartridgeDisplay | null) => {
    const signature = value ? JSON.stringify(value) : "";
    if (stopped || signature === last) return;
    last = signature;
    publish(value);
  };
  const quiet = (method: Parameters<Reader>[0], ...args: string[]) => Promise.resolve().then(() => read(method, ...args)).catch(() => null);
  async function poll() {
    try {
      const state = await read("get_state") as State | null;
      if (stopped || !Array.isArray(state?.cards)) return;
      const attached = new Map(state.cards.filter(c => typeof c?.uuid === "string" && c.uuid).map(c => [`${c.uuid}:${c.mount_id ?? ""}`, c]));
      const fresh = [...attached.keys()].filter(key => !known.has(key));
      known = new Set(attached.keys());
      const id = fresh[fresh.length - 1] ?? (attached.has(currentDrive) ? currentDrive : attached.keys().next().value ?? "");
      if (id !== currentDrive) { currentDrive = id; nextLookup = 0; }
      const drive = attached.get(id);
      if (!drive) { send(null); return; }
      if (Date.now() < nextLookup) return;

      const sources = await Promise.all([
        quiet("foreign_games", drive.uuid), quiet("make_preview", drive.uuid), quiet("new_games", drive.uuid),
      ]);
      if (stopped) return;
      const games = sources.flatMap(candidates);
      const game = games.find(g => g.system === "n64") ?? games[0];
      const title = game?.name ?? drive.label ?? "Cartridge";
      const libraryGames = [...library()].filter(item => item.shortcut);
      const sameTitle = libraryGames.filter(item => item.name.trim().toLowerCase() === title.trim().toLowerCase());
      const shortcut = game && (game.existing_appid
        ? libraryGames.find(item => (item.appid >>> 0) === (game.existing_appid! >>> 0))
        : sameTitle.length === 1 ? sameTitle[0] : undefined);
      const account = Number(state.current_account);
      const appid = shortcut?.appid ?? game?.existing_appid;
      const artPath = game?.art?.grid_p ?? game?.art?.grid ?? game?.art?.hero;
      const [portrait, landscape, image] = await Promise.all([
        appid && Number.isInteger(account) && account > 0 && account <= 0xffffffff ? readShortcutCover(account, appid >>> 0, "portrait").catch(() => "") : "",
        appid && Number.isInteger(account) && account > 0 && account <= 0xffffffff ? readShortcutCover(account, appid >>> 0, "landscape").catch(() => "") : "",
        typeof artPath === "string" && artPath.startsWith(".cartridge/art/") ? quiet("card_art", drive.uuid, artPath) : null,
      ]);
      const covers = [portrait, landscape, ...(shortcut ? artworkCandidates(shortcut, "covers") : []), cardArtwork(image)].filter(Boolean);
      send({ id, title, covers: [...new Set(covers)] });
      nextLookup = Date.now() + (covers.length ? 24000 : 4500);
    } catch {
      // Preserve the last known cartridge during a temporary Decky connection failure.
    } finally {
      if (!stopped) timer = setTimeout(poll, 1400);
    }
  }
  void poll();
  return () => { stopped = true; clearTimeout(timer); };
}
