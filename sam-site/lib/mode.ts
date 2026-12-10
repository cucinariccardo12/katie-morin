"use client";

import { useSyncExternalStore } from "react";

/** The room's lights. "light" = lights on (paintings), "dark" = lights off (the light works glow). */
export type Mode = "light" | "dark";
const KEY = "km-mode";
const EVENT = "km-mode";

export function getMode(): Mode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

export function setMode(m: Mode) {
  const html = document.documentElement;
  html.classList.add("switching");
  html.dataset.mode = m;
  try { localStorage.setItem(KEY, m); } catch {}
  window.dispatchEvent(new Event(EVENT));
  window.clearTimeout((setMode as unknown as { t?: number }).t);
  (setMode as unknown as { t?: number }).t = window.setTimeout(() => html.classList.remove("switching"), 4000);
}

export function toggleMode() {
  setMode(getMode() === "dark" ? "light" : "dark");
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export function useMode(): Mode {
  return useSyncExternalStore(subscribe, getMode, () => "light");
}

/** Runs before first paint (inlined in <head>) so a returning visitor's room is already dark. */
export const modeScript = `try{var m=localStorage.getItem("${KEY}");if(m==="dark")document.documentElement.dataset.mode="dark";}catch(e){}requestAnimationFrame(function(){requestAnimationFrame(function(){document.documentElement.classList.add("ready")})});`;
