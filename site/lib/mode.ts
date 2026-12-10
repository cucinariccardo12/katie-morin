"use client";

import { useSyncExternalStore } from "react";

/** The room's lights: "light" = paintings lit, "dark" = light works glowing. */
export type Mode = "light" | "dark";

const KEY = "km-mode";
const EVENT = "km-mode";

export function getMode(): Mode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

export function setMode(mode: Mode) {
  const html = document.documentElement;
  html.dataset.mode = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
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

/** Runs before first paint, so a returning visitor's room is already dark. */
export const modeScript = `try{var m=localStorage.getItem("${KEY}");if(m==="dark")document.documentElement.dataset.mode="dark";}catch(e){}`;
