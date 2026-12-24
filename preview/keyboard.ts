// preview/keyboard.html: Steam's on-screen keyboard mock with the keyboard skin of a look applied the
// same way the plugin does it (startKeyboardSkins: settings -> look -> <style id="dht-kb-skin">).
//   ?theme=ps3            a ThemeId (default ps3); ?x360=blades for the Blades skin
//   ?off=1                the "Keyboard skin" setting off (Steam's own keyboard)
//   ?loader=1             a CSS Loader keyboard theme is present (ours must step aside)
//   ?focus=g&touched=a&toggled=CapsLock   key states
import { seedSettings } from "../src/settings";
import { startKeyboardSkins } from "../src/keyboardSkins";
import { keyboardHtml, STEAM_KEYBOARD_CSS } from "./keyboardMock";
import { FALLBACK_CLASSES } from "../src/keyboardSkins";

const q = new URLSearchParams(location.search);
(window as any).__dhtKeyboardPreview = true;
const steam = document.createElement("style");
// the container (not skinned) spans the screen width like Steam's VirtualKeyboardContainer at the bottom of Big Picture
steam.textContent = STEAM_KEYBOARD_CSS + `.${FALLBACK_CLASSES.VirtualKeyboardContainer}{width:100%;display:flex;justify-content:center}`;
document.head.appendChild(steam);
if (q.get("loader")) {
  const st = document.createElement("style");
  st.className = "css-loader-style";
  st.textContent = `.DefaultTheme .${FALLBACK_CLASSES.KeyboardKey}{border-radius:30px}`;
  document.head.appendChild(st);
}
document.body.innerHTML = `<div id="kbwrap" style="position:fixed;left:0;right:0;bottom:0">${keyboardHtml({ focus: q.get("focus") ?? "g", touched: q.get("touched") ?? undefined, toggled: q.get("toggled") ?? undefined })}</div>`;
seedSettings({ enabled: true, theme: (q.get("theme") ?? "ps3") as any, keyboardSkin: !q.get("off"), x360: { style: (q.get("x360") as any) ?? "metro", guideSide: "right" } } as any);
startKeyboardSkins();

if (q.has("interactive")) {
  document.body.insertAdjacentHTML("afterbegin", '<main style="padding:32px;color:#dcecf5;font:18px Segoe UI,sans-serif"><label>Try the keyboard <input aria-label="Try the keyboard" autocomplete="off" style="margin-left:12px;padding:8px;font:inherit"></label></main>');
  const input = document.querySelector<HTMLInputElement>("main input")!;
  const hitArea = `.${FALLBACK_CLASSES.KeyboardKeyHitArea}`;
  let shift = false, caps = false;
  const wrap=document.querySelector<HTMLElement>("#kbwrap")!;
  const contacts=new Map<number,HTMLElement>();
  wrap.addEventListener('pointerdown',event=>{
    const key=(event.target as Element).closest(hitArea)?.querySelector<HTMLElement>('[data-key]');
    if(!key)return;
    contacts.set(event.pointerId,key);key.classList.add(FALLBACK_CLASSES.Touched);
  });
  const release=(event:PointerEvent)=>{
    const key=contacts.get(event.pointerId);contacts.delete(event.pointerId);
    if(key&&![...contacts.values()].includes(key))key.classList.remove(FALLBACK_CLASSES.Touched);
  };
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  window.addEventListener('blur',()=>{for(const key of contacts.values())key.classList.remove(FALLBACK_CLASSES.Touched);contacts.clear();});
  document.querySelector("#kbwrap")?.addEventListener("click", event => {
    const key = (event.target as Element).closest(hitArea)?.querySelector<HTMLElement>("[data-key]");
    if (!key) return;
    const label = key.dataset.key!;
    if (label === "Shift" || label === "CapsLock") {
      if (label === "Shift") shift = !shift;
      else caps = !caps;
      key.classList.toggle(FALLBACK_CLASSES.ToggleOn, label === "Shift" ? shift : caps);
      return;
    }
    input.focus();
    const {selectionStart, selectionEnd} = input;
    const start = selectionStart ?? input.value.length, end = selectionEnd ?? start;
    if (label === "Backspace") input.setRangeText("", start === end ? Math.max(0,start-1) : start, end, "end");
    else if (label === "ArrowLeft" || label === "ArrowRight") {
      const caret = Math.min(input.value.length, Math.max(0, start + (label === "ArrowLeft" ? -1 : 1)));
      input.setSelectionRange(caret, caret);
    } else if (label.length === 1) {
      const shifted = key.querySelector(`.${FALLBACK_CLASSES.ShiftedLabel}`)?.textContent;
      const character = /^[a-z]$/.test(label) ? shift !== caps ? label.toUpperCase() : label : shift && shifted ? shifted : label;
      input.setRangeText(character, start, end, "end");
      shift = false;
      document.querySelectorAll(`[data-key="Shift"]`).forEach(key => key.classList.remove(FALLBACK_CLASSES.ToggleOn));
    }
  });
}
