"use client";

import { useSyncExternalStore } from "react";
import { works } from "./works";

/** The room's lights: "light" = paintings lit, "dark" = light works glowing. */
export type Mode = "light" | "dark";

const KEY = "km-mode";
const EVENT = "km-mode";

export function getMode(): Mode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

export function setMode(mode: Mode, persist = true) {
  const html = document.documentElement;
  html.dataset.mode = mode;
  if (persist) {
    try {
      localStorage.setItem(KEY, mode);
    } catch {}
  }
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

const LIGHT_PATHS = JSON.stringify(
  works.filter((work) => work.kind === "light").map((work) => `/works/${work.slug}`),
);

/**
 * Runs before first paint: the wall always opens on the glow works in the dark, a work's page
 * opens in the light it lives in (light works dark, paintings lit), and the commission page opens
 * with the lights on.
 */
export const modeScript = `try{var m=localStorage.getItem("${KEY}");var p=location.pathname.replace(/\\/$/,"");var L=${LIGHT_PATHS};var d=document.documentElement.dataset;if(p.indexOf("/commission")===0){d.mode="light";}else if(L.indexOf(p)>=0){d.mode="dark";}else if(p.indexOf("/works/")===0){d.mode="light";}else if(p===""||m==="dark"){d.mode="dark";}}catch(e){}`;
