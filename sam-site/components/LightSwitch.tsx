"use client";

import { useEffect } from "react";
import { toggleMode, useMode } from "@/lib/mode";

/** A short mechanical click, made on the spot (no audio file). */
function click(on: boolean) {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const len = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = on ? 2400 : 1700;
    const g = ctx.createGain();
    g.gain.value = 0.35;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
    src.onended = () => ctx.close();
  } catch {}
}

/** A wall plate with a rocker. `size="wall"` is the one in the room; the small one sits in the header. */
export default function LightSwitch({ size = "small" }: { size?: "small" | "wall" }) {
  const mode = useMode();
  const on = mode === "light";

  useEffect(() => {
    if (size !== "small") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "l" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      click(!getModeIsLight());
      toggleMode();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [size]);

  return (
    <button
      type="button"
      onClick={() => { click(!on); toggleMode(); }}
      className={`switch switch-${size}`}
      aria-pressed={!on}
      aria-label={on ? "Turn the lights off to see the light works" : "Turn the lights on to see the paintings"}
      title={on ? "Lights off (L)" : "Lights on (L)"}
    >
      <span className="plate" data-on={on ? "1" : "0"}>
        <span className="track"><span className="knob" /></span>
      </span>
    </button>
  );
}

function getModeIsLight() {
  return document.documentElement.dataset.mode !== "dark";
}
