// Room shortcuts live in Unique settings; the triggers belong to the theme switcher.
export type RoomAction = "lamp" | "tv";
let handler: ((action: RoomAction) => void) | null = null;
export function registerRoomControls(next: (action: RoomAction) => void) {
  handler = next;
  return () => { if (handler === next) handler = null; };
}
export function runRoomAction(action: RoomAction) { handler?.(action); }
